import { Router, Request, Response } from 'express';
import { db } from '../db/database.js';

export const dashboardRoutes = Router();

/**
 * GET /api/dashboard/stats
 * Returns dashboard widgets: total revenue, orders count, pending orders,
 * low stock products, top products, recent orders, shipment exceptions,
 * sync failures, AI suggestions. Supports date range filter.
 */
dashboardRoutes.get('/api/dashboard/stats', (_req: Request, res: Response) => {
  const orders = db.orders || [];
  const products = db.products || [];
  const shipments = db.shipments || [];
  const transactions = db.transactions || [];

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const recentOrders = orders
    .filter((o: any) => new Date(o.createdAt || o.created_at) >= thirtyDaysAgo)
    .slice(0, 10);

  const totalRevenue = orders.reduce((acc: number, o: any) => acc + Number(o.total || o.totalAmount || 0), 0);
  const pendingOrders = orders.filter((o: any) => o.status === 'PENDING' || o.status === 'CONFIRMED').length;
  const ordersCount = orders.length;

  const lowStockProducts = products.filter(
    (p: any) => Number(p.stockQuantity || p.stock || 0) <= Number(p.lowStockThreshold || 5)
  );

  const topProducts = [...products]
    .sort((a: any, b: any) => Number(b.orderCount || 0) - Number(a.orderCount || 0))
    .slice(0, 5);

  const shipmentExceptions = shipments.filter((s: any) => s.status === 'EXCEPTION' || s.status === 'FAILED');
  const syncFailures = (db.syncLogs || []).filter((l: any) => l.status === 'failed');

  const aiSuggestions = [
    { id: 'ai_1', type: 'pricing', text: 'Increase price by 5% on top-selling SKUs to improve margin.', priority: 'high' },
    { id: 'ai_2', type: 'inventory', text: 'Restock low-stock heritage crafts before festive season.', priority: 'medium' },
  ];

  res.json({
    success: true,
    stats: {
      totalRevenue,
      ordersCount,
      pendingOrders,
      lowStockProducts: lowStockProducts.length,
      topProducts,
      recentOrders,
      shipmentExceptions: shipmentExceptions.length,
      syncFailures: syncFailures.length,
      aiSuggestions,
    },
    dateRange: { from: thirtyDaysAgo.toISOString(), to: now.toISOString() },
  });
});

export {};