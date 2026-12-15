const fs = require('fs');
let code = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

// Remove the low-stock GET routes from the bottom
code = code.replace(
`// 3. Low Stock Telemetry & Alerts
sellerRouter.get("/catalog/low-stock", (req, res) => processGetLowStock(req, res, "store_artisan_01"));
sellerRouter.get("/:storeId/catalog/low-stock", (req, res) => processGetLowStock(req, res, req.params.storeId));
`,
''
);

// Insert low-stock GET routes right BEFORE line 1927: sellerRouter.get(["/catalog/:id"
const target = 'sellerRouter.get(["/catalog/:id", "/:storeId/catalog/:id"],';
const insertion = `// GET /api/seller/catalog/low-stock & /:storeId/catalog/low-stock (MUST be before :id to prevent param collision)
sellerRouter.get(["/catalog/low-stock", "/:storeId/catalog/low-stock"], (req, res) => processGetLowStock(req, res, req.params.storeId));

${target}`;

code = code.replace(target, insertion);

// Also for orders/cancelled, make sure both ["/orders/cancelled", "/:storeId/orders/cancelled"] are registered before /:storeId/orders
code = code.replace(
`// 2. Cancelled Orders Telemetry
sellerRouter.get("/orders/cancelled", (req, res) => processGetCancelledOrders(req, res, "store_artisan_01"));
sellerRouter.get("/:storeId/orders/cancelled", (req, res) => processGetCancelledOrders(req, res, req.params.storeId));
`,
''
);

const ordersTarget = '// GET /api/seller/:storeId/orders (Multi-Field Filter, Sorting & Pagination)\nsellerRouter.get("/:storeId/orders",';
const ordersInsertion = `// GET /api/seller/orders/cancelled & /:storeId/orders/cancelled (Precedes /:storeId/orders)
sellerRouter.get(["/orders/cancelled", "/:storeId/orders/cancelled"], (req, res) => processGetCancelledOrders(req, res, req.params.storeId));

${ordersTarget}`;

code = code.replace(ordersTarget, ordersInsertion);

fs.writeFileSync('src/routes/sellerRoutes.ts', code, 'utf8');
console.log('Successfully repositioned route handlers before parameterized endpoints!');

