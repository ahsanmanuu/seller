const fs = require('fs');
let code = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

const newRoutes = `

// ==========================================
// CANCEL ORDER & LOW STOCK REPLENISHMENT SUITE
// ==========================================

// Helper functions for cancel order & restock
function processCancelOrder(req: any, res: any, storeIdParam?: string) {
  const orderId = req.params.id;
  const { reason, customReason, refundMode, refundAmount, autoRestock, notifyCustomer, notes } = req.body;
  if (!reason) {
    return res.status(400).json({ success: false, error: "Cancellation reason is required" });
  }
  const updated = db.cancelOrder(orderId, {
    orderId,
    reason,
    customReason,
    refundMode,
    refundAmount: refundAmount !== undefined ? Number(refundAmount) : undefined,
    autoRestock: autoRestock !== false,
    notifyCustomer: notifyCustomer !== false,
    notes
  });
  if (!updated) {
    return res.status(404).json({ success: false, error: "Order not found" });
  }
  return res.json({
    success: true,
    message: \`Order #\${updated.orderNumber} successfully cancelled! Refund of ₹\${updated.cancellationDetails?.refundAmount} initiated via \${updated.cancellationDetails?.refundMode}.\`,
    order: updated
  });
}

function processGetCancelledOrders(req: any, res: any, storeIdParam?: string) {
  const storeId = storeIdParam || req.params.storeId || "store_artisan_01";
  const cancelled = db.getCancelledOrders(storeId);
  const totalRefunded = cancelled.reduce((acc, o) => acc + (o.cancellationDetails?.refundAmount || o.totalAmount), 0);
  const reasonBreakdown: Record<string, number> = {};
  cancelled.forEach(o => {
    const r = o.cancellationDetails?.reason || "OTHER";
    reasonBreakdown[r] = (reasonBreakdown[r] || 0) + 1;
  });
  const totalOrders = db.orders.filter(o => o.storeId === storeId).length;
  const cancellationRate = totalOrders > 0 ? Number(((cancelled.length / totalOrders) * 100).toFixed(1)) : 0;
  return res.json({
    success: true,
    count: cancelled.length,
    totalRefunded,
    cancellationRate,
    reasonBreakdown,
    orders: cancelled
  });
}

function processRestockProduct(req: any, res: any) {
  const productId = req.params.id;
  const quantity = Number(req.body.quantity || req.body.quantityToAdd || 10);
  const note = req.body.note || req.body.supplierNote;
  if (isNaN(quantity) || quantity <= 0) {
    return res.status(400).json({ success: false, error: "Valid restock quantity is required" });
  }
  const updated = db.restockProduct(productId, quantity, note);
  if (!updated) {
    return res.status(404).json({ success: false, error: "Product not found" });
  }
  return res.json({
    success: true,
    message: \`Successfully replenished +\${quantity} units for "\${updated.title}". Available stock: \${updated.stockQuantity} units.\`,
    product: updated
  });
}

function processGetLowStock(req: any, res: any, storeIdParam?: string) {
  const storeId = storeIdParam || req.params.storeId || "store_artisan_01";
  const lowStockProducts = db.getLowStockProducts(storeId);
  const valueAtRisk = lowStockProducts.reduce((acc, p) => acc + (p.basePrice * (p.suggestedReorderQuantity || 20)), 0);
  const avgDaysRemaining = lowStockProducts.length > 0 
    ? Math.round(lowStockProducts.reduce((acc, p) => acc + (p.daysOfStockRemaining || 2), 0) / lowStockProducts.length)
    : 0;
  return res.json({
    success: true,
    count: lowStockProducts.length,
    valueAtRisk,
    avgDaysRemaining,
    products: lowStockProducts
  });
}

// 1. Cancel Order Endpoints
sellerRouter.post("/orders/:id/cancel", (req, res) => processCancelOrder(req, res, "store_artisan_01"));
sellerRouter.post("/:storeId/orders/:id/cancel", (req, res) => processCancelOrder(req, res, req.params.storeId));

// 2. Cancelled Orders Telemetry
sellerRouter.get("/orders/cancelled", (req, res) => processGetCancelledOrders(req, res, "store_artisan_01"));
sellerRouter.get("/:storeId/orders/cancelled", (req, res) => processGetCancelledOrders(req, res, req.params.storeId));

// 3. Low Stock Telemetry & Alerts
sellerRouter.get("/catalog/low-stock", (req, res) => processGetLowStock(req, res, "store_artisan_01"));
sellerRouter.get("/:storeId/catalog/low-stock", (req, res) => processGetLowStock(req, res, req.params.storeId));

// 4. Quick Product Restock Endpoints
sellerRouter.post("/catalog/:id/restock", (req, res) => processRestockProduct(req, res));
sellerRouter.post("/:storeId/catalog/:id/restock", (req, res) => processRestockProduct(req, res));

// 5. Bulk Product Restock Endpoint
sellerRouter.post("/catalog/bulk-restock", (req, res) => {
  const items = req.body.items || [];
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, error: "Array of restock items required" });
  }
  const updated: any[] = [];
  for (const item of items) {
    if (!item.productId) continue;
    const qty = Number(item.quantity || 10);
    const prod = db.restockProduct(item.productId, qty, item.note);
    if (prod) updated.push(prod);
  }
  return res.json({
    success: true,
    count: updated.length,
    message: \`Successfully replenished \${updated.length} product(s)!\`,
    products: updated
  });
});
sellerRouter.post("/:storeId/catalog/bulk-restock", (req, res) => {
  const items = req.body.items || [];
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, error: "Array of restock items required" });
  }
  const updated: any[] = [];
  for (const item of items) {
    if (!item.productId) continue;
    const qty = Number(item.quantity || 10);
    const prod = db.restockProduct(item.productId, qty, item.note);
    if (prod) updated.push(prod);
  }
  return res.json({
    success: true,
    count: updated.length,
    message: \`Successfully replenished \${updated.length} product(s)!\`,
    products: updated
  });
});
`;

code = code.trimEnd() + "\n" + newRoutes;
fs.writeFileSync('src/routes/sellerRoutes.ts', code, 'utf8');
console.log('Successfully added Cancel Order and Low Stock routes to sellerRoutes.ts!');

