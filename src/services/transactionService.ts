/**
 * Transaction, Payment, Refund, Payout & Ledger Service (Flow 12)
 *
 * Core Entities:
 *   - payments: multi-payment support per order (split, installments)
 *   - refunds: partial & full refunds per payment/order
 *   - transactions: immutable double-entry ledger movements
 *   - payouts: disbursements to merchant bank account
 *   - fees: platform commission, processing fee, GST TCS & TDS
 *
 * Requirements:
 *   - One order can have multiple payments
 *   - One payment can have multiple refunds
 *   - Ledger must reconcile: (Payments - Refunds - Fees - Payouts === Current Balance)
 *   - Hooks emitted: payment.succeeded, payment.failed, refund.created, transaction.recorded
 */

import { db } from '../db/database.js';
import {
  PaymentRecord,
  RefundRecord,
  TransactionRecord,
  PayoutRecord,
  FeeBreakdown,
  LedgerReconciliationResult,
} from '../db/schema.js';
import { emit } from '../hooks/registry.js';
import { logger } from '../observability/logger.js';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';

export interface RecordPaymentInput {
  storeId: string;
  orderId: string;
  amount: number;
  currency?: string;
  paymentMethod?: string;
  provider?: string;
  providerPaymentId?: string;
  customerEmail?: string;
  customerName?: string;
  metadata?: Record<string, any>;
  deductFees?: boolean;
}

export interface RecordRefundInput {
  storeId: string;
  orderId: string;
  paymentId?: string;
  amount: number;
  currency?: string;
  reason?: string;
  restock?: boolean;
  providerRefundId?: string;
}

export interface RecordPayoutInput {
  storeId: string;
  amount: number;
  currency?: string;
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    ifsc: string;
    holderName: string;
  };
  scheduledFor?: string;
}

export class TransactionService {
  /**
   * Calculate statutory and processing fees breakdown for a transaction.
   * Standard Indian e-commerce / payment gateway benchmark:
   * - 2% Payment processing (Razorpay/UPI/Card)
   * - 1% Platform marketplace fee
   * - 0.5% GST TCS (Section 52 CGST)
   * - 0.1% TDS (Section 194-O Income Tax)
   */
  public static calculateFees(amount: number): FeeBreakdown {
    const paymentProcessingFee = Number((amount * 0.02).toFixed(2));
    const platformCommission = Number((amount * 0.01).toFixed(2));
    const gstTcs = Number((amount * 0.005).toFixed(2));
    const tds194O = Number((amount * 0.001).toFixed(2));
    const totalFees = Number(
      (paymentProcessingFee + platformCommission + gstTcs + tds194O).toFixed(2)
    );
    return {
      platformCommission,
      paymentProcessingFee,
      gstTcs,
      tds194O,
      totalFees,
    };
  }

  /**
   * Get current net balance for a store from the transaction ledger.
   */
  public static getCurrentBalance(storeId: string): number {
    const storeTransactions = db.transactions.filter(
      (t: TransactionRecord) => t.storeId === storeId && t.status === 'completed'
    );
    const balance = storeTransactions.reduce(
      (acc: number, t: TransactionRecord) => acc + Number(t.amount || 0),
      0
    );
    return Number(balance.toFixed(2));
  }

  // =========================================================================
  // 1. RECORD TRANSACTION LEDGER ENTRY
  // =========================================================================

  /**
   * Internal helper to record an immutable ledger transaction with running balance.
   */
  public static async recordTransaction(input: {
    storeId: string;
    orderId?: string;
    paymentId?: string;
    refundId?: string;
    payoutId?: string;
    type: 'payment' | 'refund' | 'payout' | 'fee' | 'adjustment';
    amount: number; // positive = credit, negative = debit
    currency?: string;
    description: string;
    metadata?: Record<string, any>;
    status?: 'completed' | 'pending' | 'failed';
  }): Promise<TransactionRecord> {
    const now = new Date().toISOString();
    const currentBalance = this.getCurrentBalance(input.storeId);
    const balanceAfter = Number((currentBalance + input.amount).toFixed(2));

    const txn: TransactionRecord = {
      id: `txn_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      storeId: input.storeId,
      orderId: input.orderId,
      paymentId: input.paymentId,
      refundId: input.refundId,
      payoutId: input.payoutId,
      type: input.type,
      amount: input.amount,
      currency: input.currency || 'INR',
      balanceAfter,
      description: input.description,
      status: input.status || 'completed',
      metadata: input.metadata,
      createdAt: now,
    };

    db.transactions.push(txn);
    db.save();

    // Supabase sync
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('transactions').insert({
          id: txn.id,
          store_id: txn.storeId,
          order_id: txn.orderId,
          payment_id: txn.paymentId,
          refund_id: txn.refundId,
          payout_id: txn.payoutId,
          type: txn.type,
          amount: txn.amount,
          currency: txn.currency,
          balance_after: txn.balanceAfter,
          description: txn.description,
          status: txn.status,
          created_at: txn.createdAt,
        });
      } catch (err: any) {
        logger.warn('Failed to insert transaction into Supabase', { error: err?.message });
      }
    }

    // Emit hook
    await emit('transaction.recorded', {
      transactionId: txn.id,
      storeId: txn.storeId,
      type: txn.type,
      amount: txn.amount,
      balanceAfter: txn.balanceAfter,
      orderId: txn.orderId,
    });

    return txn;
  }

  // =========================================================================
  // 2. PROCESS SUCCESSFUL PAYMENT
  // =========================================================================

  /**
   * Record a payment receipt for an order.
   * Logic:
   * - One order can have multiple payments (split/installments)
   * - Creates payment record
   * - Creates positive credit transaction for gross amount
   * - Creates fee debit transaction for total fees
   * - Updates order paymentStatus
   * - Emits payment.succeeded and transaction.recorded
   */
  public static async recordPaymentSuccess(input: RecordPaymentInput): Promise<{
    payment: PaymentRecord;
    creditTransaction: TransactionRecord;
    feeTransaction?: TransactionRecord;
  }> {
    const { storeId, orderId, amount } = input;
    const now = new Date().toISOString();
    const currency = input.currency || 'INR';

    const order = db.orders.find((o: any) => o.id === orderId && o.storeId === storeId);
    if (!order) {
      throw new Error(`Order "${orderId}" not found for store "${storeId}".`);
    }

    const fees = this.calculateFees(amount);
    const netAmount = Number((amount - (input.deductFees !== false ? fees.totalFees : 0)).toFixed(2));

    const paymentId = `pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const payment: PaymentRecord = {
      id: paymentId,
      storeId,
      orderId,
      orderNumber: order.orderNumber,
      amount,
      currency,
      status: 'succeeded',
      paymentMethod: input.paymentMethod || order.paymentMethod || 'UPI',
      provider: input.provider || 'razorpay',
      providerPaymentId: input.providerPaymentId || `pay_ext_${Date.now()}`,
      customerEmail: input.customerEmail || order.customer?.email || order.customerEmail,
      customerName: input.customerName || order.customer?.name,
      fees,
      netAmount,
      metadata: input.metadata || {},
      createdAt: now,
      updatedAt: now,
    };

    db.payments.push(payment);
    db.save();

    // 1. Credit gross payment to ledger
    const creditTransaction = await this.recordTransaction({
      storeId,
      orderId,
      paymentId: payment.id,
      type: 'payment',
      amount,
      currency,
      description: `Payment received for order ${order.orderNumber || orderId}`,
      metadata: { provider: payment.provider, providerPaymentId: payment.providerPaymentId },
    });

    // 2. Deduct platform & statutory fees
    let feeTransaction: TransactionRecord | undefined;
    if (input.deductFees !== false && fees.totalFees > 0) {
      feeTransaction = await this.recordTransaction({
        storeId,
        orderId,
        paymentId: payment.id,
        type: 'fee',
        amount: -fees.totalFees,
        currency,
        description: `Fees deducted for payment ${payment.id} (Commission + Gateway + GST TCS + TDS)`,
        metadata: { feeBreakdown: fees },
      });
    }

    // 3. Update order payment status
    const allOrderPayments = db.payments.filter(
      (p: PaymentRecord) => p.orderId === orderId && p.status === 'succeeded'
    );
    const totalPaid = allOrderPayments.reduce(
      (acc: number, p: PaymentRecord) => acc + Number(p.amount || 0),
      0
    );
    const orderTotal = Number(order.totalAmount || order.total || 0);

    if (totalPaid >= orderTotal) {
      order.paymentStatus = 'paid';
    } else {
      order.paymentStatus = 'partially_paid';
    }
    order.updatedAt = now;
    db.save();

    // 4. Emit hooks
    await emit('payment.succeeded', {
      paymentId: payment.id,
      storeId,
      orderId,
      amount: payment.amount,
      currency: payment.currency,
      netAmount: payment.netAmount,
      customerEmail: payment.customerEmail,
    });

    return { payment, creditTransaction, feeTransaction };
  }

  /**
   * Record a failed payment attempt.
   * Emits payment.failed hook.
   */
  public static async recordPaymentFailure(input: {
    storeId: string;
    orderId: string;
    amount: number;
    failureReason: string;
    paymentMethod?: string;
    provider?: string;
  }): Promise<PaymentRecord> {
    const { storeId, orderId, amount, failureReason } = input;
    const now = new Date().toISOString();

    const order = db.orders.find((o: any) => o.id === orderId && o.storeId === storeId);
    const paymentId = `pay_failed_${Date.now()}`;
    const payment: PaymentRecord = {
      id: paymentId,
      storeId,
      orderId,
      orderNumber: order?.orderNumber,
      amount,
      currency: 'INR',
      status: 'failed',
      paymentMethod: input.paymentMethod || 'UPI',
      provider: input.provider || 'razorpay',
      fees: { platformCommission: 0, paymentProcessingFee: 0, gstTcs: 0, tds194O: 0, totalFees: 0 },
      netAmount: 0,
      failureReason,
      createdAt: now,
      updatedAt: now,
    };

    db.payments.push(payment);
    db.save();

    await emit('payment.failed', {
      paymentId: payment.id,
      storeId,
      orderId,
      amount,
      failureReason,
    });

    return payment;
  }

  // =========================================================================
  // 3. PROCESS REFUND
  // =========================================================================

  /**
   * Process a refund against an order and payment.
   * Logic:
   * - One payment can have multiple partial refunds
   * - Validates refund does not exceed total paid minus existing refunds
   * - Creates refund record
   * - Updates payment status ('partially_refunded' or 'refunded')
   * - Creates negative transaction on ledger
   * - Emits refund.created and transaction.recorded
   */
  public static async processRefund(input: RecordRefundInput): Promise<{
    refund: RefundRecord;
    debitTransaction: TransactionRecord;
  }> {
    const { storeId, orderId, amount } = input;
    const now = new Date().toISOString();

    const order = db.orders.find((o: any) => o.id === orderId && o.storeId === storeId);
    if (!order) {
      throw new Error(`Order "${orderId}" not found for store "${storeId}".`);
    }

    // Find payments for this order
    const orderPayments = db.payments.filter(
      (p: PaymentRecord) => p.orderId === orderId && p.status !== 'failed'
    );
    let targetPayment = input.paymentId
      ? orderPayments.find((p: PaymentRecord) => p.id === input.paymentId)
      : orderPayments[0];

    // Compute existing refunds for this order
    const existingOrderRefunds = db.refunds.filter(
      (r: RefundRecord) => r.orderId === orderId && r.status === 'succeeded'
    );
    const totalRefundedSoFar = existingOrderRefunds.reduce(
      (acc: number, r: RefundRecord) => acc + Number(r.amount || 0),
      0
    );
    const totalPaid = orderPayments.reduce(
      (acc: number, p: PaymentRecord) => acc + Number(p.amount || 0),
      0
    );

    const maxRefundable = totalPaid > 0 ? totalPaid - totalRefundedSoFar : (order.totalAmount || order.total || 0) - totalRefundedSoFar;
    if (amount > maxRefundable) {
      throw new Error(
        `Refund amount ₹${amount} exceeds maximum refundable balance of ₹${maxRefundable}.`
      );
    }

    const refundId = `ref_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const refund: RefundRecord = {
      id: refundId,
      storeId,
      orderId,
      paymentId: targetPayment?.id,
      amount,
      currency: input.currency || 'INR',
      status: 'succeeded',
      reason: input.reason || 'Customer requested refund',
      restock: Boolean(input.restock),
      providerRefundId: input.providerRefundId || `ref_ext_${Date.now()}`,
      processedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    db.refunds.push(refund);
    db.save();

    // 1. Record negative ledger transaction
    const debitTransaction = await this.recordTransaction({
      storeId,
      orderId,
      paymentId: targetPayment?.id,
      refundId: refund.id,
      type: 'refund',
      amount: -amount, // negative debit
      currency: refund.currency,
      description: `Refund processed for order ${order.orderNumber || orderId}: ₹${amount}`,
      metadata: { reason: refund.reason, restock: refund.restock },
    });

    // 2. Update payment status if target payment exists
    if (targetPayment) {
      const paymentRefunds = db.refunds.filter(
        (r: RefundRecord) => r.paymentId === targetPayment!.id && r.status === 'succeeded'
      );
      const totalPaymentRefunded = paymentRefunds.reduce(
        (acc: number, r: RefundRecord) => acc + Number(r.amount || 0),
        0
      );

      if (totalPaymentRefunded >= targetPayment.amount) {
        targetPayment.status = 'refunded';
      } else {
        targetPayment.status = 'partially_refunded';
      }
      targetPayment.updatedAt = now;
      db.save();
    }

    // 3. Update order payment status
    const newTotalRefunded = totalRefundedSoFar + amount;
    const orderTotal = Number(order.totalAmount || order.total || 0);
    if (newTotalRefunded >= orderTotal) {
      order.paymentStatus = 'refunded';
      order.status = 'refunded';
    } else {
      order.paymentStatus = 'partially_refunded';
      order.status = 'partially_refunded';
    }
    order.updatedAt = now;
    db.save();

    // 4. Emit hooks
    await emit('refund.created', {
      refundId: refund.id,
      storeId,
      orderId,
      paymentId: targetPayment?.id,
      amount: refund.amount,
      reason: refund.reason,
    });

    return { refund, debitTransaction };
  }

  // =========================================================================
  // 4. PROCESS PAYOUT (MERCHANT DISBURSEMENT)
  // =========================================================================

  /**
   * Disburse accumulated store earnings to the merchant's bank account.
   * Validates that merchant has sufficient balance.
   */
  public static async createPayout(input: RecordPayoutInput): Promise<{
    payout: PayoutRecord;
    debitTransaction: TransactionRecord;
  }> {
    const { storeId, amount } = input;
    const now = new Date().toISOString();

    const currentBalance = this.getCurrentBalance(storeId);
    if (amount > currentBalance) {
      throw new Error(
        `Insufficient ledger balance. Requested payout ₹${amount} exceeds available balance ₹${currentBalance}.`
      );
    }

    // Small NEFT/IMPS payout transfer fee (flat ₹5 or 0)
    const payoutFee = 5;
    const netPayout = Math.max(0, Number((amount - payoutFee).toFixed(2)));

    const payoutId = `payout_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const payout: PayoutRecord = {
      id: payoutId,
      storeId,
      amount,
      currency: input.currency || 'INR',
      status: 'paid',
      bankDetails: input.bankDetails || {
        bankName: 'HDFC Bank',
        accountNumber: '**** **** 8821',
        ifsc: 'HDFC0000123',
        holderName: 'Merchant Store',
      },
      utrNumber: `UTR${Date.now()}${Math.floor(100 + Math.random() * 900)}`,
      feesDeducted: payoutFee,
      netAmount: netPayout,
      scheduledFor: input.scheduledFor || now,
      paidAt: now,
      createdAt: now,
      updatedAt: now,
    };

    db.payouts.push(payout);
    db.save();

    // Record negative debit transaction for payout
    const debitTransaction = await this.recordTransaction({
      storeId,
      payoutId: payout.id,
      type: 'payout',
      amount: -amount, // negative debit
      currency: payout.currency,
      description: `Payout to bank account ${payout.bankDetails?.bankName} (UTR: ${payout.utrNumber})`,
      metadata: { utrNumber: payout.utrNumber, netAmount: payout.netAmount },
    });

    return { payout, debitTransaction };
  }

  // =========================================================================
  // 5. LEDGER RECONCILIATION
  // =========================================================================

  /**
   * Reconcile the financial ledger for a store.
   * Proves mathematically that:
   *   grossPayments - totalRefunds - totalFees - totalPayouts === currentMerchantBalance
   */
  public static reconcileLedger(storeId: string): LedgerReconciliationResult {
    const storeTransactions = db.transactions.filter(
      (t: TransactionRecord) => t.storeId === storeId && t.status === 'completed'
    );

    let grossPayments = 0;
    let totalRefunds = 0;
    let totalFees = 0;
    let totalPayouts = 0;

    for (const t of storeTransactions) {
      const amt = Math.abs(Number(t.amount || 0));
      switch (t.type) {
        case 'payment':
          grossPayments += amt;
          break;
        case 'refund':
          totalRefunds += amt;
          break;
        case 'fee':
          totalFees += amt;
          break;
        case 'payout':
          totalPayouts += amt;
          break;
      }
    }

    grossPayments = Number(grossPayments.toFixed(2));
    totalRefunds = Number(totalRefunds.toFixed(2));
    totalFees = Number(totalFees.toFixed(2));
    totalPayouts = Number(totalPayouts.toFixed(2));

    const calculatedBalance = Number(
      (grossPayments - totalRefunds - totalFees - totalPayouts).toFixed(2)
    );
    const ledgerBalance = this.getCurrentBalance(storeId);
    const discrepancy = Number(Math.abs(calculatedBalance - ledgerBalance).toFixed(2));
    const isReconciled = discrepancy === 0;

    return {
      storeId,
      isReconciled,
      grossPayments,
      totalRefunds,
      totalFees,
      totalPayouts,
      calculatedBalance,
      ledgerBalance,
      discrepancy,
      transactionCount: storeTransactions.length,
      reconciledAt: new Date().toISOString(),
    };
  }

  // =========================================================================
  // 6. QUERIES & LISTINGS
  // =========================================================================

  public static listTransactions(storeId: string, filters: any = {}) {
    let list = db.transactions.filter((t: TransactionRecord) => t.storeId === storeId);

    if (filters.orderId) {
      list = list.filter((t: TransactionRecord) => t.orderId === filters.orderId);
    }
    if (filters.paymentId) {
      list = list.filter((t: TransactionRecord) => t.paymentId === filters.paymentId);
    }
    if (filters.type && filters.type !== 'ALL') {
      list = list.filter((t: TransactionRecord) => t.type === filters.type);
    }
    if (filters.status) {
      list = list.filter((t: TransactionRecord) => t.status === filters.status);
    }
    if (filters.startDate) {
      list = list.filter((t: TransactionRecord) => new Date(t.createdAt) >= new Date(filters.startDate));
    }
    if (filters.endDate) {
      list = list.filter((t: TransactionRecord) => new Date(t.createdAt) <= new Date(filters.endDate));
    }

    // Sort newest first
    list.sort(
      (a: TransactionRecord, b: TransactionRecord) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const total = list.length;
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    return {
      items: list.slice(offset, offset + limit),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      currentBalance: this.getCurrentBalance(storeId),
    };
  }

  public static listPayments(storeId: string, orderId?: string): PaymentRecord[] {
    let list = db.payments.filter((p: PaymentRecord) => p.storeId === storeId);
    if (orderId) {
      list = list.filter((p: PaymentRecord) => p.orderId === orderId);
    }
    return list.sort(
      (a: PaymentRecord, b: PaymentRecord) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public static listRefunds(storeId: string, orderId?: string): RefundRecord[] {
    let list = db.refunds.filter((r: RefundRecord) => r.storeId === storeId);
    if (orderId) {
      list = list.filter((r: RefundRecord) => r.orderId === orderId);
    }
    return list.sort(
      (a: RefundRecord, b: RefundRecord) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public static listPayouts(storeId: string): PayoutRecord[] {
    return db.payouts
      .filter((p: PayoutRecord) => p.storeId === storeId)
      .sort(
        (a: PayoutRecord, b: PayoutRecord) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }
}

