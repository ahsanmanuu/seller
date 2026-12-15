/**
 * Customer / User Management Routes (Flow 11)
 *
 * Endpoints:
 * - GET    /api/customers                     - List & search store customers (with filters, pagination, LTV)
 * - POST   /api/customers                     - Create customer manually (enforces uniqueness per store/email)
 * - GET    /api/customers/export              - Bulk export customers data (CSV / JSON)
 * - GET    /api/customers/:customerId         - View customer profile
 * - PATCH  /api/customers/:customerId         - Update customer profile
 * - DELETE /api/customers/:customerId         - Delete / GDPR erasure
 * - GET    /api/customers/:customerId/orders  - View orders of a customer
 * - GET    /api/customers/:customerId/addresses - View customer addresses
 * - POST   /api/customers/:customerId/addresses - Add customer address
 * - GET    /api/customers/:customerId/notes   - View customer notes
 * - POST   /api/customers/:customerId/notes   - Add note to customer
 * - POST   /api/customers/:customerId/refund  - Issue refund for customer order
 * - GET    /api/customers/:customerId/export  - Export single customer data (GDPR)
 * - POST   /api/customers/:customerId/gdpr    - GDPR Right to be Forgotten request
 */

import { Router, Request, Response } from 'express';
import { CustomerService } from '../services/customerService.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/auth.js';
import { tenantContextMiddleware, requireStoreRole } from '../middleware/tenantContext.js';
import {
  createCustomerSchema,
  updateCustomerSchema,
  addCustomerNoteSchema,
  customerAddressInputSchema,
  customerRefundRequestSchema,
  gdprRequestSchema,
  customerQuerySchema,
} from '../schemas/customerSchemas.js';

export const customerRoutes = Router();

customerRoutes.use(requireAuth);
customerRoutes.use(tenantContextMiddleware);

// =========================================================================
// 1. LIST & BULK EXPORT
// =========================================================================

/**
 * GET /api/customers
 * Query store customers with search, segment, loyalty tier, spend range & pagination.
 */
customerRoutes.get(
  '/customers',
  requireStoreRole('staff'),
  validateRequest({ query: customerQuerySchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = CustomerService.listCustomers(storeId, req.query as any);
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * GET /api/customers/export
 * Bulk export customers for the active store (GDPR / CRM backup).
 */
customerRoutes.get(
  '/customers/export',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const result = CustomerService.listCustomers(storeId, { limit: 1000 });
      const format = req.query.format === 'csv' ? 'csv' : 'json';

      if (format === 'csv') {
        const headers = ['ID', 'CustomerCode', 'Name', 'Email', 'Phone', 'City', 'TotalSpent', 'TotalOrders', 'LoyaltyTier', 'Segment', 'Status', 'CreatedAt'];
        const rows = result.items.map((c) => [
          c.id,
          c.customerCode || '',
          `"${c.name.replace(/"/g, '""')}"`,
          c.email,
          c.phone || '',
          c.primaryAddress?.city || '',
          c.totalSpent,
          c.totalOrders,
          c.loyaltyTier,
          c.segment,
          c.status,
          c.createdAt,
        ]);
        const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="customers_${storeId}_${Date.now()}.csv"`);
        return res.send(csv);
      }

      return res.json({
        success: true,
        storeId,
        exportedAt: new Date().toISOString(),
        total: result.total,
        customers: result.items,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 2. CREATE CUSTOMER (MANUAL ENTRY)
// =========================================================================

/**
 * POST /api/customers
 * Manual entry of a new customer. Enforces uniqueness per (storeId, email).
 */
customerRoutes.post(
  '/customers',
  requireStoreRole('staff'),
  validateRequest({ body: createCustomerSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customer = await CustomerService.createCustomer(storeId, req.body);
      return res.status(201).json({ success: true, customer });
    } catch (err: any) {
      const status = /already exists/i.test(err.message) ? 409 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 3. SINGLE CUSTOMER CRUD & PROFILE
// =========================================================================

/**
 * GET /api/customers/:customerId
 */
customerRoutes.get(
  '/customers/:customerId',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const customer = CustomerService.getCustomer(storeId, customerId);
      if (!customer) {
        return res.status(404).json({ success: false, error: 'Customer not found.' });
      }
      return res.json({ success: true, customer });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * PATCH /api/customers/:customerId
 */
customerRoutes.patch(
  '/customers/:customerId',
  requireStoreRole('staff'),
  validateRequest({ body: updateCustomerSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const customer = await CustomerService.updateCustomer(storeId, customerId, req.body);
      return res.json({ success: true, customer });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : /already exists/i.test(err.message) ? 409 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

/**
 * DELETE /api/customers/:customerId
 * GDPR erasure or hard delete.
 */
customerRoutes.delete(
  '/customers/:customerId',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const anonymizeOnly = req.query.hard !== 'true';
      const result = await CustomerService.deleteCustomerGDPR(storeId, customerId, {
        anonymizeOnly,
        reason: (req.query.reason as string) || 'Seller deleted customer',
      });
      return res.json(result);
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 4. CUSTOMER ORDERS
// =========================================================================

/**
 * GET /api/customers/:customerId/orders
 */
customerRoutes.get(
  '/customers/:customerId/orders',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const orders = CustomerService.getCustomerOrders(storeId, customerId);
      return res.json({ success: true, orders, count: orders.length });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 500;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 5. CUSTOMER ADDRESSES
// =========================================================================

/**
 * GET /api/customers/:customerId/addresses
 */
customerRoutes.get(
  '/customers/:customerId/addresses',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const addresses = CustomerService.getCustomerAddresses(storeId, customerId);
      return res.json({ success: true, addresses, count: addresses.length });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 500;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/customers/:customerId/addresses
 */
customerRoutes.post(
  '/customers/:customerId/addresses',
  requireStoreRole('staff'),
  validateRequest({ body: customerAddressInputSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const address = await CustomerService.addCustomerAddress(storeId, customerId, req.body);
      return res.status(201).json({ success: true, address });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 6. CUSTOMER NOTES
// =========================================================================

/**
 * GET /api/customers/:customerId/notes
 */
customerRoutes.get(
  '/customers/:customerId/notes',
  requireStoreRole('staff'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const customer = CustomerService.getCustomer(storeId, customerId);
      if (!customer) {
        return res.status(404).json({ success: false, error: 'Customer not found.' });
      }
      return res.json({ success: true, notes: customer.notes || [] });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/customers/:customerId/notes
 */
customerRoutes.post(
  '/customers/:customerId/notes',
  requireStoreRole('staff'),
  validateRequest({ body: addCustomerNoteSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const note = await CustomerService.addCustomerNote(
        storeId,
        customerId,
        req.body.content,
        {
          id: req.tenant?.userId || req.body.authorId,
          name: req.body.authorName || 'Seller Staff',
        }
      );
      return res.status(201).json({ success: true, note });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 7. ISSUE REFUND FOR CUSTOMER
// =========================================================================

/**
 * POST /api/customers/:customerId/refund
 * Issues a refund for an order belonging to this customer and automatically recalculates LTV.
 */
customerRoutes.post(
  '/customers/:customerId/refund',
  requireStoreRole('admin'),
  validateRequest({ body: customerRefundRequestSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const { orderId, amount, reason, restock } = req.body;
      const result = await CustomerService.issueCustomerRefund(
        storeId,
        customerId,
        orderId,
        amount,
        reason,
        restock
      );

      if (!result.success) {
        return res.status(400).json(result);
      }
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// =========================================================================
// 8. GDPR DATA EXPORT & ERASURE REQUEST
// =========================================================================

/**
 * GET /api/customers/:customerId/export
 * Export full customer dossier in compliant JSON format.
 */
customerRoutes.get(
  '/customers/:customerId/export',
  requireStoreRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const bundle = CustomerService.exportCustomerData(storeId, customerId);
      return res.json({ success: true, ...bundle });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 500;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);

/**
 * POST /api/customers/:customerId/gdpr
 * Handle formal GDPR deletion or erasure request.
 */
customerRoutes.post(
  '/customers/:customerId/gdpr',
  requireStoreRole('admin'),
  validateRequest({ body: gdprRequestSchema }),
  async (req: Request, res: Response) => {
    try {
      const storeId = req.tenant!.storeId;
      const customerId = String(req.params.customerId);
      const { type, reason, anonymizeOnly } = req.body;

      if (type === 'export') {
        const bundle = CustomerService.exportCustomerData(storeId, customerId);
        return res.json({ success: true, type: 'export', ...bundle });
      }

      const result = await CustomerService.deleteCustomerGDPR(storeId, customerId, {
        anonymizeOnly,
        reason,
      });
      return res.json({ type: 'delete', ...result });
    } catch (err: any) {
      const status = /not found/i.test(err.message) ? 404 : 400;
      return res.status(status).json({ success: false, error: err.message });
    }
  }
);
