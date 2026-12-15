/**
 * Flow 12: Transactions / Payments / Refunds / Payouts / Ledger Test Suite
 *
 * Comprehensive tests for:
 *   1. Zod input validation schemas for payments, refunds, payouts, and transaction queries
 *   2. Multi-payment support per order with automatic fee deductions and order payment status tracking
 *   3. Payment failure recording and payment.failed hook emission without balance alteration
 *   4. Multi-refund support per payment/order with negative ledger transactions and refundable balance validation
 *   5. Merchant payout creation with balance validation, UTR generation, and ledger debit
 *   6. Mathematical ledger reconciliation invariant (Payments - Refunds - Fees - Payouts === Balance)
 *   7. Transaction queries, pagination, filtering, and store-isolated listing
 *   8. Lifecycle hook emissions (payment.succeeded, payment.failed, refund.created, transaction.recorded)
 */

import "./setupTestEnv.js";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { TransactionService } from "../services/transactionService.js";
import { db } from "../db/database.js";
import { on, HookEvent } from "../hooks/registry.js";
import {
  createPaymentSchema,
  createRefundSchema,
  createPayoutSchema,
  transactionQuerySchema,
} from "../schemas/transactionSchemas.js";

const STORE_ID = "store_test_transaction_flow";

describe("Flow 12: Transactions, Payments, Refunds, Payouts & Ledger", () => {
  const emittedHooks: Array<{ event: HookEvent; payload: any }> = [];

  // Register hook listeners to verify event emission
  on("payment.succeeded", (payload) => {
    emittedHooks.push({ event: "payment.succeeded", payload });
  });
  on("payment.failed", (payload) => {
    emittedHooks.push({ event: "payment.failed", payload });
  });
  on("refund.created", (payload) => {
    emittedHooks.push({ event: "refund.created", payload });
  });
  on("transaction.recorded", (payload) => {
    emittedHooks.push({ event: "transaction.recorded", payload });
  });

  before(() => {
    // Ensure test store exists
    if (!db.stores.some((s) => s.id === STORE_ID)) {
      db.stores.push({
        id: STORE_ID,
        name: "Transaction Flow Store",
        slug: "tx-test-store",
        owner_email: "seller@test.com",
        created_at: new Date().toISOString(),
      } as any);
    }
  });

  // =========================================================================
  // 1. ZOD SCHEMA VALIDATION
  // =========================================================================
  describe("Zod Validation Schemas", () => {
    it("createPaymentSchema validates positive amount and defaults", () => {
      const valid = createPaymentSchema.safeParse({
        orderId: "ord_001",
        amount: 2500,
      });
      assert.equal(valid.success, true);
      if (valid.success) {
        assert.equal(valid.data.currency, "INR");
        assert.equal(valid.data.paymentMethod, "UPI");
        assert.equal(valid.data.provider, "razorpay");
      }

      // Negative or zero amount must fail
      const negative = createPaymentSchema.safeParse({
        orderId: "ord_001",
        amount: -50,
      });
      assert.equal(negative.success, false);

      const zero = createPaymentSchema.safeParse({
        orderId: "ord_001",
        amount: 0,
      });
      assert.equal(zero.success, false);

      // Missing orderId must fail
      const missingOrder = createPaymentSchema.safeParse({
        amount: 100,
      });
      assert.equal(missingOrder.success, false);
    });

    it("createRefundSchema validates refund inputs", () => {
      const valid = createRefundSchema.safeParse({
        orderId: "ord_001",
        amount: 500,
        reason: "Defective item",
      });
      assert.equal(valid.success, true);
      if (valid.success) {
        assert.equal(valid.data.restock, false);
      }

      const invalidAmount = createRefundSchema.safeParse({
        orderId: "ord_001",
        amount: -10,
      });
      assert.equal(invalidAmount.success, false);
    });

    it("createPayoutSchema validates payout inputs", () => {
      const valid = createPayoutSchema.safeParse({
        amount: 5000,
        bankDetails: {
          bankName: "HDFC Bank",
          accountNumber: "1234567890",
          ifsc: "HDFC0001234",
          holderName: "Merchant Enterprise",
        },
      });
      assert.equal(valid.success, true);

      const invalid = createPayoutSchema.safeParse({
        amount: -100,
      });
      assert.equal(invalid.success, false);
    });

    it("transactionQuerySchema validates pagination and type filter", () => {
      const parsed = transactionQuerySchema.parse({
        type: "payment",
        page: "2",
        limit: "50",
      });
      assert.equal(parsed.type, "payment");
      assert.equal(parsed.page, 2);
      assert.equal(parsed.limit, 50);
    });
  });

  // =========================================================================
  // 2. MULTI-PAYMENT & FEES BREAKDOWN
  // =========================================================================
  describe("Multi-Payment Support & Fee Deduction", () => {
    const orderId = `ord_tx_${Date.now()}`;
    const totalOrderAmount = 10000;

    it("records partial payment (₹6,000 of ₹10,000) and marks order partially_paid", async () => {
      // Create order in db
      db.orders.push({
        id: orderId,
        storeId: STORE_ID,
        customerId: "cust_tx_01",
        customer: { name: "Aditya Roy", email: "aditya@test.com" },
        items: [{ title: "Luxury Pashmina", quantity: 1, unitPrice: totalOrderAmount }],
        subtotal: totalOrderAmount,
        total: totalOrderAmount,
        paymentStatus: "pending",
        status: "placed",
        createdAt: new Date().toISOString(),
      } as any);

      // Payment 1: ₹6,000 via UPI (partial payment)
      const p1Result = await TransactionService.recordPaymentSuccess({
        storeId: STORE_ID,
        orderId,
        amount: 6000,
        currency: "INR",
        paymentMethod: "UPI",
        provider: "razorpay",
        providerPaymentId: `pay_rzp_part1_${Date.now()}`,
      });

      assert.ok(p1Result.payment.id);
      assert.equal(p1Result.payment.status, "succeeded");
      assert.equal(p1Result.payment.amount, 6000);

      // Standard fees: 2% gateway (120), 1% commission (60), 0.5% GST TCS (30), 0.1% TDS (6) = 216
      assert.equal(p1Result.payment.fees.totalFees, 216);
      assert.equal(p1Result.payment.netAmount, 6000 - 216);

      // Verify transactions created: 1 gross credit (+6000), 1 fee debit (-216)
      assert.equal(p1Result.creditTransaction.amount, 6000);
      assert.equal(p1Result.creditTransaction.type, "payment");
      assert.ok(p1Result.feeTransaction);
      assert.equal(p1Result.feeTransaction.amount, -216);
      assert.equal(p1Result.feeTransaction.type, "fee");

      // Verify order was marked partially_paid
      const orderAfterP1 = db.orders.find((o) => o.id === orderId);
      assert.equal(orderAfterP1?.paymentStatus, "partially_paid");

      // Verify hook emitted
      const p1Hook = emittedHooks.find(
        (h) => h.event === "payment.succeeded" && h.payload.paymentId === p1Result.payment.id
      );
      assert.ok(p1Hook, "payment.succeeded hook should be emitted for payment 1");
    });

    it("records second payment (₹4,000) and marks order paid", async () => {
      // Payment 2: Remaining ₹4,000 via CARD
      const p2Result = await TransactionService.recordPaymentSuccess({
        storeId: STORE_ID,
        orderId,
        amount: 4000,
        currency: "INR",
        paymentMethod: "CARD",
        provider: "razorpay",
        providerPaymentId: `pay_rzp_part2_${Date.now()}`,
      });

      assert.ok(p2Result.payment.id);
      assert.equal(p2Result.payment.status, "succeeded");
      assert.equal(p2Result.payment.amount, 4000);

      // Standard fees on 4000: 2% (80) + 1% (40) + 0.5% (20) + 0.1% (4) = 144
      assert.equal(p2Result.payment.fees.totalFees, 144);
      assert.equal(p2Result.payment.netAmount, 4000 - 144);

      // Verify order is now fully paid
      const orderAfterP2 = db.orders.find((o) => o.id === orderId);
      assert.equal(orderAfterP2?.paymentStatus, "paid");

      // Verify hook emitted
      const p2Hook = emittedHooks.find(
        (h) => h.event === "payment.succeeded" && h.payload.paymentId === p2Result.payment.id
      );
      assert.ok(p2Hook, "payment.succeeded hook should be emitted for payment 2");
    });
  });

  // =========================================================================
  // 3. PAYMENT FAILURE HANDLING
  // =========================================================================
  describe("Payment Failure Handling", () => {
    it("records payment failure, emits payment.failed, and does not alter ledger balance", async () => {
      const initialBalance = TransactionService.getCurrentBalance(STORE_ID);

      const failedPayment = await TransactionService.recordPaymentFailure({
        storeId: STORE_ID,
        orderId: "ord_failed_test",
        amount: 5000,
        paymentMethod: "UPI",
        provider: "phonepe",
        failureReason: "Payment declined by customer bank due to insufficient funds",
      });

      assert.equal(failedPayment.status, "failed");
      assert.equal(failedPayment.netAmount, 0);
      assert.match(failedPayment.failureReason!, /insufficient funds/);

      // Balance must be unchanged
      const balanceAfterFailure = TransactionService.getCurrentBalance(STORE_ID);
      assert.equal(balanceAfterFailure, initialBalance);

      // Verify payment.failed hook emitted
      const failHook = emittedHooks.find(
        (h) => h.event === "payment.failed" && h.payload.paymentId === failedPayment.id
      );
      assert.ok(failHook, "payment.failed hook must be emitted");
    });
  });

  // =========================================================================
  // 4. MULTI-REFUND SUPPORT & REFUNDABLE LIMITS
  // =========================================================================
  describe("Multi-Refund Support & Invariants", () => {
    it("processes partial refund (₹2,500) and updates payment status to partially_refunded", async () => {
      // Find the first payment of ₹6,000
      const payments = TransactionService.listPayments(STORE_ID);
      const p1 = payments.find((p) => p.amount === 6000 && p.status === "succeeded");
      assert.ok(p1, "Payment of 6000 should exist in db");

      const balanceBeforeRefund = TransactionService.getCurrentBalance(STORE_ID);

      // Refund 1: Partial refund of ₹2,500
      const refund1Result = await TransactionService.processRefund({
        storeId: STORE_ID,
        orderId: p1.orderId,
        paymentId: p1.id,
        amount: 2500,
        reason: "Customer returned 1 damaged accessory",
      });

      assert.ok(refund1Result.refund.id);
      assert.equal(refund1Result.refund.amount, 2500);
      assert.equal(refund1Result.refund.status, "succeeded");

      // Verify payment updated to partially_refunded
      const updatedPayment = db.payments.find((p) => p.id === p1.id);
      assert.equal(updatedPayment?.status, "partially_refunded");

      // Verify negative transaction recorded on ledger
      assert.equal(refund1Result.debitTransaction.type, "refund");
      assert.equal(refund1Result.debitTransaction.amount, -2500);

      // Balance should be debited by exactly 2500
      const balanceAfterR1 = TransactionService.getCurrentBalance(STORE_ID);
      assert.equal(balanceAfterR1, Number((balanceBeforeRefund - 2500).toFixed(2)));

      // Verify refund.created hook emitted
      const rHook = emittedHooks.find(
        (h) => h.event === "refund.created" && h.payload.refundId === refund1Result.refund.id
      );
      assert.ok(rHook, "refund.created hook must be emitted");
    });

    it("processes second refund (₹3,500) and marks payment refunded", async () => {
      const payments = TransactionService.listPayments(STORE_ID);
      const p1 = payments.find((p) => p.amount === 6000);
      assert.ok(p1);

      // Refund 2: ₹3,500
      const refund2Result = await TransactionService.processRefund({
        storeId: STORE_ID,
        orderId: p1.orderId,
        paymentId: p1.id,
        amount: 3500,
        reason: "Customer requested complete cancellation of remaining items",
      });

      assert.equal(refund2Result.refund.status, "succeeded");

      const updatedPayment = db.payments.find((p) => p.id === p1.id);
      assert.equal(updatedPayment?.status, "refunded");
    });

    it("rejects refund exceeding maximum refundable balance", async () => {
      const payments = TransactionService.listPayments(STORE_ID);
      const p1 = payments.find((p) => p.amount === 6000);
      assert.ok(p1);

      // Total paid on order was 10,000. Refunded so far: 2500 + 3500 = 6000.
      // Max remaining on order is 4,000. Attempting to refund 5,000 must reject!
      await assert.rejects(
        async () => {
          await TransactionService.processRefund({
            storeId: STORE_ID,
            orderId: p1.orderId,
            amount: 5000,
            reason: "Excess refund attempt",
          });
        },
        /exceeds maximum refundable balance/i
      );
    });
  });

  // =========================================================================
  // 5. MERCHANT PAYOUTS
  // =========================================================================
  describe("Merchant Payouts (Disbursements)", () => {
    it("rejects payout exceeding current available balance", async () => {
      const currentBalance = TransactionService.getCurrentBalance(STORE_ID);

      await assert.rejects(
        async () => {
          await TransactionService.createPayout({
            storeId: STORE_ID,
            amount: currentBalance + 50000,
          });
        },
        /insufficient ledger balance/i
      );
    });

    it("creates payout, generates UTR number, debits ledger, and deducts transfer fee", async () => {
      const balanceBefore = TransactionService.getCurrentBalance(STORE_ID);
      assert.ok(balanceBefore >= 1000, "Should have sufficient balance from payments");

      const payoutResult = await TransactionService.createPayout({
        storeId: STORE_ID,
        amount: 1000,
        bankDetails: {
          bankName: "HDFC Bank",
          accountNumber: "9876543210",
          ifsc: "HDFC0001234",
          holderName: "Merchant Store Owner",
        },
      });

      assert.ok(payoutResult.payout.id);
      assert.equal(payoutResult.payout.amount, 1000);
      assert.equal(payoutResult.payout.status, "paid");
      assert.ok(payoutResult.payout.utrNumber?.startsWith("UTR"));
      assert.equal(payoutResult.payout.feesDeducted, 5); // flat fee
      assert.equal(payoutResult.payout.netAmount, 995); // 1000 - 5

      // Verify debit transaction
      assert.equal(payoutResult.debitTransaction.type, "payout");
      assert.equal(payoutResult.debitTransaction.amount, -1000);

      // Verify ledger balance was reduced by 1000
      const balanceAfter = TransactionService.getCurrentBalance(STORE_ID);
      assert.equal(balanceAfter, Number((balanceBefore - 1000).toFixed(2)));
    });
  });

  // =========================================================================
  // 6. LEDGER RECONCILIATION INVARIANT
  // =========================================================================
  describe("Ledger Reconciliation Invariant", () => {
    it("mathematically verifies that Payments - Refunds - Fees - Payouts === Balance with 0 discrepancy", () => {
      const reconciliation = TransactionService.reconcileLedger(STORE_ID);

      assert.equal(reconciliation.isReconciled, true, "Ledger must be 100% reconciled");
      assert.equal(reconciliation.discrepancy, 0, "Discrepancy must be exactly 0");
      assert.ok(reconciliation.transactionCount > 0);

      // Mathematical proof
      const formulaResult = Number(
        (
          reconciliation.grossPayments -
          reconciliation.totalRefunds -
          reconciliation.totalFees -
          reconciliation.totalPayouts
        ).toFixed(2)
      );

      assert.equal(
        reconciliation.ledgerBalance,
        formulaResult,
        `Ledger balance ${reconciliation.ledgerBalance} must equal formula result ${formulaResult}`
      );
      assert.equal(reconciliation.ledgerBalance, reconciliation.calculatedBalance);
    });
  });

  // =========================================================================
  // 7. LISTING & FILTERING
  // =========================================================================
  describe("Listing, Filtering & Search", () => {
    it("listTransactions filters by type and paginates", () => {
      const allTxns = TransactionService.listTransactions(STORE_ID, { limit: 100 });
      assert.ok(allTxns.items.length > 0);
      assert.equal(allTxns.total, allTxns.items.length);

      const paymentTxns = TransactionService.listTransactions(STORE_ID, { type: "payment" });
      assert.ok(paymentTxns.items.every((t) => t.type === "payment"));

      const feeTxns = TransactionService.listTransactions(STORE_ID, { type: "fee" });
      assert.ok(feeTxns.items.every((t) => t.type === "fee"));

      const refundTxns = TransactionService.listTransactions(STORE_ID, { type: "refund" });
      assert.ok(refundTxns.items.every((t) => t.type === "refund"));

      const payoutTxns = TransactionService.listTransactions(STORE_ID, { type: "payout" });
      assert.ok(payoutTxns.items.every((t) => t.type === "payout"));
    });

    it("listPayments, listRefunds, and listPayouts are scoped to store", () => {
      const payments = TransactionService.listPayments(STORE_ID);
      assert.ok(payments.every((p) => p.storeId === STORE_ID));

      const refunds = TransactionService.listRefunds(STORE_ID);
      assert.ok(refunds.every((r) => r.storeId === STORE_ID));

      const payouts = TransactionService.listPayouts(STORE_ID);
      assert.ok(payouts.every((p) => p.storeId === STORE_ID));
    });
  });
});
