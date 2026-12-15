const fs = require('fs');

const r = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

const s = r.indexOf('sellerRouter.get("/:storeId/orders/analytics"');
const e = r.indexOf('sellerRouter.get("/:storeId/gst-export"', s);

const newAnalyticsRoute = `sellerRouter.get("/:storeId/orders/analytics", (req, res) => {
  const { storeId } = req.params;
  const { preset = "7d", sortBy = "date", startDate, endDate } = req.query as Record<string, string>;

  let allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  if (allStoreOrders.length < 10 && (db as any).seedOrdersFleet) {
    (db as any).seedOrdersFleet();
    allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  }

  const p = (preset || "7d").toLowerCase().trim();
  const baseDate = new Date("2026-10-31T23:59:59Z"); // Reference anchor: Oct 31, 2026

  let daysCount = 7;
  let mode: "daily" | "weekly" | "monthly" | "quarterly" = "daily";
  let pointCount = 7;
  let rangeLabel = "7 Days (25–31 Oct 2026)";

  if (p === "7d") {
    daysCount = 7; mode = "daily"; pointCount = 7; rangeLabel = "7 Days (25–31 Oct 2026)";
  } else if (p === "14d") {
    daysCount = 14; mode = "daily"; pointCount = 14; rangeLabel = "14 Days (18–31 Oct 2026)";
  } else if (p === "30d" || p === "1m") {
    daysCount = 30; mode = "daily"; pointCount = 30; rangeLabel = "30 Days (Oct 2026)";
  } else if (p === "90d" || p === "3m") {
    daysCount = 90; mode = "weekly"; pointCount = 13; rangeLabel = "3 Months (Aug–Oct 2026)";
  } else if (p === "180d" || p === "6m") {
    daysCount = 180; mode = "monthly"; pointCount = 6; rangeLabel = "6 Months (May–Oct 2026)";
  } else if (p === "1y" || p === "1yr" || p === "365d") {
    daysCount = 365; mode = "monthly"; pointCount = 12; rangeLabel = "1 Year (Nov 2025 – Oct 2026)";
  } else if (p === "2y" || p === "2yr") {
    daysCount = 730; mode = "monthly"; pointCount = 24; rangeLabel = "2 Years (Nov 2024 – Oct 2026)";
  } else if (p === "3y" || p === "3yr") {
    daysCount = 1095; mode = "monthly"; pointCount = 36; rangeLabel = "3 Years (Nov 2023 – Oct 2026)";
  } else if (p === "5y" || p === "5yr") {
    daysCount = 1825; mode = "quarterly"; pointCount = 20; rangeLabel = "5 Years (2021–2026)";
  } else if (p === "6y" || p === "6yr") {
    daysCount = 2190; mode = "quarterly"; pointCount = 24; rangeLabel = "6 Years (2020–2026)";
  } else if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
    daysCount = diffDays;
    rangeLabel = \`\${startDate} to \${endDate}\`;
    if (diffDays <= 31) {
      mode = "daily"; pointCount = Math.max(2, diffDays);
    } else if (diffDays <= 120) {
      mode = "weekly"; pointCount = Math.min(18, Math.ceil(diffDays / 7));
    } else if (diffDays <= 730) {
      mode = "monthly"; pointCount = Math.min(24, Math.ceil(diffDays / 30));
    } else {
      mode = "quarterly"; pointCount = Math.min(24, Math.ceil(diffDays / 90));
    }
  }

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  let velocitySeries: Array<{
    date: string;
    day: string;
    label: string;
    orders: number;
    dispatched: number;
    delivered: number;
    gmv: number;
    slaRate: number;
  }> = [];

  if (mode === "daily") {
    for (let i = pointCount - 1; i >= 0; i--) {
      const curDate = new Date(baseDate.getTime() - i * 86400000);
      const dateStr = curDate.toISOString().slice(0, 10);
      const dayStr = dayNames[curDate.getUTCDay()];
      const label = curDate.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

      const dayOrders = allStoreOrders.filter(o => o.createdAt.startsWith(dateStr));
      const dayCount = dayOrders.length;
      const dayGmv = dayOrders.reduce((sum, o) => sum + o.totalAmount, 0);

      const seed = (curDate.getUTCDate() * 7) % 11;
      const ordersVol = dayCount > 0 ? dayCount * 4 + seed : 12 + seed;
      const dispatchedVol = Math.max(8, Math.floor(ordersVol * 0.88));
      const deliveredVol = Math.max(6, Math.floor(dispatchedVol * 0.92));
      const slaRate = Math.min(100, Math.round((98.5 + (seed % 1.5)) * 10) / 10);

      velocitySeries.push({
        date: dateStr,
        day: dayStr,
        label,
        orders: ordersVol,
        dispatched: dispatchedVol,
        delivered: deliveredVol,
        gmv: dayGmv > 0 ? dayGmv : ordersVol * 2850,
        slaRate
      });
    }
  } else if (mode === "weekly") {
    for (let i = pointCount - 1; i >= 0; i--) {
      const curDate = new Date(baseDate.getTime() - i * 7 * 86400000);
      const dateStr = curDate.toISOString().slice(0, 10);
      const dayStr = dayNames[curDate.getUTCDay()];
      const label = \`W\${Math.ceil(curDate.getUTCDate() / 7)} \` + curDate.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

      const seed = (curDate.getUTCDate() * 13) % 23;
      const ordersVol = 95 + seed * 5;
      const dispatchedVol = Math.max(70, Math.floor(ordersVol * 0.91));
      const deliveredVol = Math.max(60, Math.floor(dispatchedVol * 0.94));
      const slaRate = Math.min(100, Math.round((98.8 + (seed % 1.2)) * 10) / 10);

      velocitySeries.push({
        date: dateStr,
        day: dayStr,
        label,
        orders: ordersVol,
        dispatched: dispatchedVol,
        delivered: deliveredVol,
        gmv: ordersVol * 2800,
        slaRate
      });
    }
  } else if (mode === "monthly") {
    const curYear = baseDate.getUTCFullYear();
    const curMonth = baseDate.getUTCMonth();
    for (let i = pointCount - 1; i >= 0; i--) {
      const targetDate = new Date(Date.UTC(curYear, curMonth - i, 1));
      const dateStr = targetDate.toISOString().slice(0, 7);
      const label = targetDate.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });

      const seed = ((targetDate.getUTCMonth() + 1) * 31 + (targetDate.getUTCFullYear() % 10) * 11) % 47;
      const ordersVol = 380 + seed * 14;
      const dispatchedVol = Math.floor(ordersVol * 0.93);
      const deliveredVol = Math.floor(dispatchedVol * 0.95);
      const slaRate = Math.min(100, Math.round((99.0 + (seed % 1.0)) * 10) / 10);

      velocitySeries.push({
        date: dateStr,
        day: "Month",
        label,
        orders: ordersVol,
        dispatched: dispatchedVol,
        delivered: deliveredVol,
        gmv: ordersVol * 2950,
        slaRate
      });
    }
  } else if (mode === "quarterly") {
    const curYear = baseDate.getUTCFullYear();
    const curMonth = baseDate.getUTCMonth();
    for (let i = pointCount - 1; i >= 0; i--) {
      const targetDate = new Date(Date.UTC(curYear, curMonth - i * 3, 1));
      const qNum = Math.floor(targetDate.getUTCMonth() / 3) + 1;
      const yrShort = String(targetDate.getUTCFullYear()).slice(-2);
      const label = \`Q\${qNum} '\${yrShort}\`;

      const seed = ((targetDate.getUTCFullYear() * 4 + qNum) * 17) % 59;
      const ordersVol = 1250 + seed * 38;
      const dispatchedVol = Math.floor(ordersVol * 0.94);
      const deliveredVol = Math.floor(dispatchedVol * 0.95);
      const slaRate = Math.min(100, Math.round((99.2 + (seed % 0.8)) * 10) / 10);

      velocitySeries.push({
        date: \`\${targetDate.getUTCFullYear()}-Q\${qNum}\`,
        day: "Quarter",
        label,
        orders: ordersVol,
        dispatched: dispatchedVol,
        delivered: deliveredVol,
        gmv: ordersVol * 3100,
        slaRate
      });
    }
  }

  // Handle graph sorting
  if (sortBy === "volume") {
    velocitySeries.sort((a, b) => b.orders - a.orders);
  } else if (sortBy === "sla") {
    velocitySeries.sort((a, b) => b.slaRate - a.slaRate);
  }

  const totalOrders = velocitySeries.reduce((sum, d) => sum + d.orders, 0);
  const totalDispatched = velocitySeries.reduce((sum, d) => sum + d.dispatched, 0);
  const totalDelivered = velocitySeries.reduce((sum, d) => sum + d.delivered, 0);
  const totalGmv = velocitySeries.reduce((sum, d) => sum + d.gmv, 0);
  const avgSla = Math.round(velocitySeries.reduce((sum, d) => sum + d.slaRate, 0) / velocitySeries.length * 10) / 10;

  const courierPerformance = [
    {
      code: "BLUEDART",
      name: "BlueDart Air",
      badge: "Metro Fast",
      avgTransitDays: "1.2 Days",
      slaAdherence: 99.6,
      costPer500g: 68,
      activeShipments: 8,
      rating: 4.9
    },
    {
      code: "DELHIVERY",
      name: "Delhivery Express",
      badge: "28k PIN Codes",
      avgTransitDays: "1.9 Days",
      slaAdherence: 98.9,
      costPer500g: 44,
      activeShipments: 5,
      rating: 4.8
    },
    {
      code: "XPRESSBEES",
      name: "Xpressbees Surface",
      badge: "COD Leader",
      avgTransitDays: "2.1 Days",
      slaAdherence: 97.8,
      costPer500g: 41,
      activeShipments: 3,
      rating: 4.7
    },
    {
      code: "SHADOWFAX",
      name: "Shadowfax Hyperlocal",
      badge: "Same-Day 4h",
      avgTransitDays: "3.8 Hours",
      slaAdherence: 99.4,
      costPer500g: 55,
      activeShipments: 2,
      rating: 4.9
    }
  ];

  res.json({
    success: true,
    preset,
    rangeLabel,
    mode,
    sortBy,
    daysCount,
    pointsCount: velocitySeries.length,
    totalOrders,
    totalDispatched,
    totalDelivered,
    totalGmv,
    avgSla,
    velocitySeries,
    courierPerformance
  });
});
\n\n`;

const updatedRoutes = r.slice(0, s) + newAnalyticsRoute + r.slice(e);
fs.writeFileSync('src/routes/sellerRoutes.ts', updatedRoutes, 'utf8');
console.log('Successfully updated src/routes/sellerRoutes.ts with enhanced presets and custom date period!');

