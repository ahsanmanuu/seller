/**
 * Transaction, Payment, Refund, Payout & Ledger API Routes (Flow 12)
 *
 * Endpoints:
 * - GET  /api/transactions            - List & filter ledger transactions
 * - GET  /api/transactions/ledger     - Chronological double-entry ledger stream
 * - GET  /api/transactions/summary    - Financial summary & current balance
 * - GET  /api/transactions/reconcile  - Mathematical reconciliation audit
 * - GET  /api/transactions/payments   - List payments (by store or order)
 * - POST /api/transactions/payments   - Record successful payment (multi-payment support)
 * - GET  /api/transactions/refunds    - List refunds
 * - POST /api/transactions/refunds    - Process partial or full refund
 * - GET  /api/transactions/payouts    - List merchant payouts
 * - POST /api/transactions/payouts    - Disburse payout to seller bank account
 */

import { Router, Request, Response } from 'express';
import { TransactionService } from '../services/transactionService.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/auth.js';
import { tenantContextMiddleware, requireStoreRole } from '../middleware/tenantContext.js';
import {
  createPaymentSchema,
  createRefundSchema,
  createPayoutSchema,
  transactionQuerySchema,
} from '../schemas/transactionSchemas.js';

export const transactionRoutes = Router();

transactionRoutes.use(requireAuth);
transactionRoutes.use(tenantContextMiddleware);

// =========================================================================
// 1. LEDGER TRANSACTIONS & SUMMARY
// =========================================================================

/**
 * GET /api/transactions/summary
 * Merchant financial overview: current balance, gross payments, refunds, fees, payouts.
 */
transactionRoutes.get(
  '/transactions/summary',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const reconciliation = TransactionService.reconcileLedger(storeId);
      return res.json({
        success: true,
        summary: {
          currentBalance: reconciliation.ledgerBalance,
          grossPayments: reconciliation.grossPayments,
          totalRefunds: reconciliation.totalRefunds,
          totalFees: reconciliation.totalFees,
          totalPayouts: reconciliation.totalPayouts,
          isReconciled: reconciliation.isReconciled,
          transactionCount: reconciliation.transactionCount,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/transactions/reconcile
 * Audit endpoint: mathematically verifies that Payments - Refunds - Fees - Payouts === Balance.
 */
transactionRoutes.get(
  '/transactions/reconcile',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = TransactionService.reconcileLedger(storeId);
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/transactions/ledger
 * Continuous ledger movements with running balanceAfter.
 */
transactionRoutes.get(
  '/transactions/ledger',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = TransactionService.listTransactions(storeId, {
        limit: 100,
        ...req.query,
      });
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/transactions
 * List & search transactions with filters and pagination.
 */
transactionRoutes.get(
  '/transactions',
  requireStoreRole('staff'),
  validateRequest({ query: transactionQuerySchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = TransactionService.listTransactions(storeId, req.query);
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 2. PAYMENTS (MULTI-PAYMENT SUPPORT PER ORDER)
// =========================================================================

/**
 * GET /api/transactions/payments
 */
transactionRoutes.get(
  '/transactions/payments',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const orderId = req.query.orderId ? String(req.query.orderId) : undefined;
      const payments = TransactionService.listPayments(storeId, orderId);
      return res.json({ success: true, payments, count: payments.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/transactions/payments
 * Record successful payment receipt.
 */
transactionRoutes.post(
  '/transactions/payments',
  requireStoreRole('staff'),
  validateRequest({ body: createPaymentSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = await TransactionService.recordPaymentSuccess({
        storeId,
        ...req.body,
      });
      return res.status(201).json({ success: true, ...result });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 3. REFUNDS (MULTI-REFUND SUPPORT PER PAYMENT)
// =========================================================================

/**
 * GET /api/transactions/refunds
 */
transactionRoutes.get(
  '/transactions/refunds',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const orderId = req.query.orderId ? String(req.query.orderId) : undefined;
      const refunds = TransactionService.listRefunds(storeId, orderId);
      return res.json({ success: true, refunds, count: refunds.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/transactions/refunds
 * Process refund & record negative ledger entry.
 */
transactionRoutes.post(
  '/transactions/refunds',
  requireStoreRole('admin'),
  validateRequest({ body: createRefundSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = await TransactionService.processRefund({
        storeId,
        ...req.body,
      });
      return res.status(201).json({ success: true, ...result });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 4. PAYOUTS (DISBURSEMENTS)
// =========================================================================

/**
 * GET /api/transactions/payouts
 */
transactionRoutes.get(
  '/transactions/payouts',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const payouts = TransactionService.listPayouts(storeId);
      return res.json({ success: true, payouts, count: payouts.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/transactions/payouts
 * Create payout to seller bank account.
 */
transactionRoutes.post(
  '/transactions/payouts',
  requireStoreRole('admin'),
  validateRequest({ body: createPayoutSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = await TransactionService.createPayout({
        storeId,
        ...req.body,
      });
      return res.status(201).json({ success: true, ...result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }
);

