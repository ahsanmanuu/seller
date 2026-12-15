const fs = require('fs');
let code = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

code = code.replace(
  'sellerRouter.get(["/catalog/low-stock", "/:storeId/catalog/low-stock"], (req, res) => processGetLowStock(req, res, req.params.storeId));',
  'sellerRouter.get(["/catalog/low-stock", "/:storeId/catalog/low-stock"], (req, res) => processGetLowStock(req, res, typeof req.params.storeId === "string" ? req.params.storeId : undefined));'
);

code = code.replace(
  'sellerRouter.get(["/orders/cancelled", "/:storeId/orders/cancelled"], (req, res) => processGetCancelledOrders(req, res, req.params.storeId));',
  'sellerRouter.get(["/orders/cancelled", "/:storeId/orders/cancelled"], (req, res) => processGetCancelledOrders(req, res, typeof req.params.storeId === "string" ? req.params.storeId : undefined));'
);

fs.writeFileSync('src/routes/sellerRoutes.ts', code, 'utf8');
console.log('Fixed req.params.storeId type casting');

