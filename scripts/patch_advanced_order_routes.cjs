const fs = require('fs');

let code = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

const targetStart = '// GET /api/seller/:storeId/orders (Rich Filter, Search, Pagination & Tab Counts)';
const targetEnd = '// GET /api/seller/:storeId/orders/analytics (Charts, Velocity & Courier Benchmark)';

const startIdx = code.indexOf(targetStart);
const endIdx = code.indexOf(targetEnd);

if (startIdx === -1 || endIdx === -1) {
  console.error('Target route markers not found in sellerRoutes.ts');
  process.exit(1);
}

const replacement = `// GET /api/seller/:storeId/orders (Multi-Field Filter, Sorting & Pagination)
sellerRouter.get("/:storeId/orders", (req, res) => {
  const { storeId } = req.params;
  const {
    status, courier, channel, payment, region, city, customer, orderId,
    date, startDate, endDate, minAmount, maxAmount, slaAdherence,
    search, sortBy, sortOrder
  } = req.query as Record<string, string>;

  let allStoreOrders = db.orders.filter((o) => o.storeId === storeId);

  // If sparse, trigger auto seed fleet
  if (allStoreOrders.length < 10 && (db as any).seedOrdersFleet) {
    (db as any).seedOrdersFleet();
    allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  }

  // Dynamic counts across operational tabs (computed over entire fleet)
  const counts = {
    all: allStoreOrders.length,
    processing: allStoreOrders.filter(o => o.orderStatus === "PROCESSING" || o.orderStatus === "PENDING" || o.orderStatus === "CONFIRMED").length,
    shipped: allStoreOrders.filter(o => o.orderStatus === "SHIPPED").length,
    outForDelivery: allStoreOrders.filter(o => o.orderStatus === "OUT_FOR_DELIVERY").length,
    delivered: allStoreOrders.filter(o => o.orderStatus === "DELIVERED").length,
    ndr: allStoreOrders.filter(o => o.orderStatus === "NDR_PENDING").length,
    rto: allStoreOrders.filter(o => o.orderStatus === "RTO_INITIATED" || o.orderStatus === "RTO_DELIVERED").length,
    cancelled: allStoreOrders.filter(o => o.orderStatus === "CANCELLED").length
  };

  // Region breakdown
  const regionCounts: Record<string, number> = {
    NORTH: allStoreOrders.filter(o => o.region === "NORTH" || o.customer?.region === "NORTH").length,
    SOUTH: allStoreOrders.filter(o => o.region === "SOUTH" || o.customer?.region === "SOUTH").length,
    EAST: allStoreOrders.filter(o => o.region === "EAST" || o.customer?.region === "EAST").length,
    WEST: allStoreOrders.filter(o => o.region === "WEST" || o.customer?.region === "WEST").length,
    CENTRAL: allStoreOrders.filter(o => o.region === "CENTRAL" || o.customer?.region === "CENTRAL").length,
    NORTH_EAST: allStoreOrders.filter(o => o.region === "NORTH_EAST" || o.customer?.region === "NORTH_EAST").length
  };

  let filtered = [...allStoreOrders];

  // 1. Status Filter
  if (status && status !== "ALL") {
    if (status === "PROCESSING") {
      filtered = filtered.filter(o => o.orderStatus === "PROCESSING" || o.orderStatus === "PENDING" || o.orderStatus === "CONFIRMED");
    } else if (status === "SHIPPED") {
      filtered = filtered.filter(o => o.orderStatus === "SHIPPED");
    } else if (status === "OUT_FOR_DELIVERY") {
      filtered = filtered.filter(o => o.orderStatus === "OUT_FOR_DELIVERY");
    } else if (status === "DELIVERED") {
      filtered = filtered.filter(o => o.orderStatus === "DELIVERED");
    } else if (status === "NDR_PENDING") {
      filtered = filtered.filter(o => o.orderStatus === "NDR_PENDING");
    } else if (status === "RTO") {
      filtered = filtered.filter(o => o.orderStatus === "RTO_INITIATED" || o.orderStatus === "RTO_DELIVERED");
    } else {
      filtered = filtered.filter(o => o.orderStatus === status);
    }
  }

  // 2. Courier Partner Filter
  if (courier && courier !== "ALL") {
    filtered = filtered.filter(o =>
      o.logistics?.carrierCode?.toLowerCase() === courier.toLowerCase() ||
      o.logistics?.carrier?.toLowerCase().includes(courier.toLowerCase())
    );
  }

  // 3. Sales Channel Filter
  if (channel && channel !== "ALL") {
    filtered = filtered.filter(o => o.channel?.toLowerCase() === channel.toLowerCase());
  }

  // 4. Payment Method Filter
  if (payment && payment !== "ALL") {
    filtered = filtered.filter(o => o.paymentMethod?.toLowerCase() === payment.toLowerCase());
  }

  // 5. Region Filter
  if (region && region !== "ALL") {
    filtered = filtered.filter(o =>
      (o.region && o.region.toUpperCase() === region.toUpperCase()) ||
      (o.customer?.region && o.customer.region.toUpperCase() === region.toUpperCase())
    );
  }

  // 6. City Filter
  if (city && city !== "ALL" && city.trim()) {
    const qCity = city.trim().toLowerCase();
    filtered = filtered.filter(o => o.customer.city.toLowerCase().includes(qCity));
  }

  // 7. Customer Filter (name, phone, email)
  if (customer && customer.trim()) {
    const qCust = customer.trim().toLowerCase();
    filtered = filtered.filter(o =>
      o.customer.name.toLowerCase().includes(qCust) ||
      o.customer.phone.includes(qCust) ||
      o.customer.email.toLowerCase().includes(qCust)
    );
  }

  // 8. Order ID Filter
  if (orderId && orderId.trim()) {
    const qId = orderId.trim().toLowerCase();
    filtered = filtered.filter(o =>
      o.orderNumber.toLowerCase().includes(qId) ||
      o.id.toLowerCase().includes(qId) ||
      (o.logistics?.awbNumber && o.logistics.awbNumber.toLowerCase().includes(qId))
    );
  }

  // 9. Exact Calendar Date Filter (YYYY-MM-DD)
  if (date && date.trim()) {
    const targetDateStr = date.trim();
    filtered = filtered.filter(o => o.createdAt.startsWith(targetDateStr));
  }

  // 10. Date Range Filter
  if (startDate) {
    const startMs = new Date(startDate).getTime();
    filtered = filtered.filter(o => new Date(o.createdAt).getTime() >= startMs);
  }
  if (endDate) {
    const endMs = new Date(endDate).getTime() + 86400000;
    filtered = filtered.filter(o => new Date(o.createdAt).getTime() <= endMs);
  }

  // 11. Amount Range Filter
  if (minAmount) {
    const minVal = parseFloat(minAmount);
    if (!isNaN(minVal)) filtered = filtered.filter(o => o.totalAmount >= minVal);
  }
  if (maxAmount) {
    const maxVal = parseFloat(maxAmount);
    if (!isNaN(maxVal)) filtered = filtered.filter(o => o.totalAmount <= maxVal);
  }

  // 12. SLA Adherence Filter
  if (slaAdherence && slaAdherence !== "ALL") {
    filtered = filtered.filter(o => o.logistics?.slaAdherence === slaAdherence);
  }

  // 13. Omnipresent Global Search
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(o =>
      o.orderNumber.toLowerCase().includes(q) ||
      o.customer.name.toLowerCase().includes(q) ||
      o.customer.phone.includes(q) ||
      o.customer.city.toLowerCase().includes(q) ||
      o.customer.state.toLowerCase().includes(q) ||
      o.customer.pincode.includes(q) ||
      (o.region && o.region.toLowerCase().includes(q)) ||
      (o.logistics?.carrier && o.logistics.carrier.toLowerCase().includes(q)) ||
      (o.logistics?.awbNumber && o.logistics.awbNumber.toLowerCase().includes(q)) ||
      o.items.some(it => it.title.toLowerCase().includes(q))
    );
  }

  // 14. Multi-Column Sorting
  const isAsc = (sortOrder || "").toLowerCase() === "asc";
  filtered.sort((a, b) => {
    let cmp = 0;
    if (sortBy === "amount") {
      cmp = a.totalAmount - b.totalAmount;
    } else if (sortBy === "customer") {
      cmp = a.customer.name.localeCompare(b.customer.name);
    } else if (sortBy === "city") {
      cmp = a.customer.city.localeCompare(b.customer.city);
    } else if (sortBy === "orderNumber") {
      cmp = a.orderNumber.localeCompare(b.orderNumber);
    } else if (sortBy === "sla") {
      const rank = (o: any) => o.logistics?.slaAdherence === "URGENT_PICKUP" ? 3 : o.logistics?.slaAdherence === "DELAYED" ? 2 : 1;
      cmp = rank(b) - rank(a);
    } else {
      // Default: date (newest first)
      cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }
    return isAsc ? cmp : -cmp;
  });

  const filteredGmv = filtered.reduce((sum, o) => sum + o.totalAmount, 0);

  res.json({
    success: true,
    total: allStoreOrders.length,
    filteredCount: filtered.length,
    filteredGmv,
    counts,
    regionCounts,
    orders: filtered
  });
});

// GET /api/seller/:storeId/orders/calendar (Calendar Aggregates & Heatmap Telemetry)
sellerRouter.get("/:storeId/orders/calendar", (req, res) => {
  const { storeId } = req.params;
  const { month, region, courier, status } = req.query as Record<string, string>;

  let allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  if (allStoreOrders.length < 10 && (db as any).seedOrdersFleet) {
    (db as any).seedOrdersFleet();
    allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  }

  const targetMonth = month || "2026-10";

  // Filter by month
  let monthlyOrders = allStoreOrders.filter(o => o.createdAt.startsWith(targetMonth));

  if (region && region !== "ALL") {
    monthlyOrders = monthlyOrders.filter(o => (o.region && o.region.toUpperCase() === region.toUpperCase()) || (o.customer?.region && o.customer.region.toUpperCase() === region.toUpperCase()));
  }
  if (courier && courier !== "ALL") {
    monthlyOrders = monthlyOrders.filter(o => o.logistics?.carrierCode?.toLowerCase() === courier.toLowerCase() || o.logistics?.carrier?.toLowerCase().includes(courier.toLowerCase()));
  }
  if (status && status !== "ALL") {
    monthlyOrders = monthlyOrders.filter(o => o.orderStatus === status);
  }

  const daysInMonth = 31;
  const dailySummary: Record<string, {
    date: string;
    dayNum: number;
    count: number;
    gmv: number;
    statuses: { processing: number; shipped: number; delivered: number; ndr: number; rto: number };
    ordersList: Array<{ id: string; orderNumber: string; customerName: string; city: string; amount: number; status: string; carrier: string }>;
    isFestivePeak: boolean;
  }> = {};

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStr = (d < 10 ? "0" : "") + d;
    const dateKey = \`\${targetMonth}-\${dayStr}\`;
    const dayOrders = monthlyOrders.filter(o => o.createdAt.startsWith(dateKey));
    const dayGmv = dayOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    dailySummary[dateKey] = {
      date: dateKey,
      dayNum: d,
      count: dayOrders.length,
      gmv: dayGmv,
      statuses: {
        processing: dayOrders.filter(o => o.orderStatus === "PROCESSING" || o.orderStatus === "PENDING").length,
        shipped: dayOrders.filter(o => o.orderStatus === "SHIPPED" || o.orderStatus === "OUT_FOR_DELIVERY").length,
        delivered: dayOrders.filter(o => o.orderStatus === "DELIVERED").length,
        ndr: dayOrders.filter(o => o.orderStatus === "NDR_PENDING").length,
        rto: dayOrders.filter(o => o.orderStatus === "RTO_INITIATED").length
      },
      ordersList: dayOrders.map(o => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customer.name,
        city: o.customer.city,
        amount: o.totalAmount,
        status: o.orderStatus,
        carrier: o.logistics?.carrier || "BlueDart Air"
      })),
      isFestivePeak: d === 31 || d === 30 || d === 20 || d === 15
    };
  }

  res.json({
    success: true,
    month: targetMonth,
    totalOrders: monthlyOrders.length,
    totalGmv: monthlyOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    dailySummary
  });
});

// GET /api/seller/:storeId/orders/regions (Regional Directory & City Breakdown)
sellerRouter.get("/:storeId/orders/regions", (req, res) => {
  const { storeId } = req.params;
  let allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  if (allStoreOrders.length < 10 && (db as any).seedOrdersFleet) {
    (db as any).seedOrdersFleet();
    allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  }

  const regionNames: Record<string, string> = {
    NORTH: "North India (Delhi/NCR, Haryana, Punjab, UP, Rajasthan)",
    SOUTH: "South India (Karnataka, TN, Telangana, Kerala)",
    WEST: "West India (Maharashtra, Gujarat)",
    EAST: "East India (West Bengal, Bihar)",
    CENTRAL: "Central India (Madhya Pradesh)",
    NORTH_EAST: "North-East India (Assam, Tripura)"
  };

  const regionMap: Record<string, { code: string; name: string; count: number; gmv: number; cities: Set<string> }> = {};

  ["NORTH", "SOUTH", "WEST", "EAST", "CENTRAL", "NORTH_EAST"].forEach(code => {
    regionMap[code] = {
      code,
      name: regionNames[code],
      count: 0,
      gmv: 0,
      cities: new Set()
    };
  });

  const allCitiesSet = new Set<string>();

  allStoreOrders.forEach(o => {
    const reg = (o.region || o.customer?.region || "NORTH").toUpperCase();
    if (regionMap[reg]) {
      regionMap[reg].count++;
      regionMap[reg].gmv += o.totalAmount;
      regionMap[reg].cities.add(o.customer.city);
    }
    allCitiesSet.add(o.customer.city);
  });

  const regions = Object.values(regionMap).map(r => ({
    code: r.code,
    name: r.name,
    count: r.count,
    gmv: r.gmv,
    cities: Array.from(r.cities)
  }));

  res.json({
    success: true,
    regions,
    cities: Array.from(allCitiesSet).sort()
  });
});

`;

code = code.substring(0, startIdx) + replacement + code.substring(endIdx);
fs.writeFileSync('src/routes/sellerRoutes.ts', code, 'utf8');
console.log('Successfully upgraded sellerRoutes.ts with advanced filtering, calendar, and regions endpoints!');

