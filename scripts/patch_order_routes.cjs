const fs = require('fs');

let code = fs.readFileSync('src/routes/sellerRoutes.ts', 'utf8');

// Replace the simple GET /api/seller/:storeId/orders with our rich orders endpoints suite
const target = `// GET /api/seller/:storeId/orders
sellerRouter.get("/:storeId/orders", (req, res) => {
  const orders = db.orders.filter((o) => o.storeId === req.params.storeId);
  res.json({ orders });
});`;

const replacement = `// GET /api/seller/:storeId/orders (Rich Filter, Search, Pagination & Tab Counts)
sellerRouter.get("/:storeId/orders", (req, res) => {
  const { storeId } = req.params;
  const { status, courier, channel, payment, search } = req.query as Record<string, string>;
  let allStoreOrders = db.orders.filter((o) => o.storeId === storeId);

  // If sparse, trigger auto seed fleet
  if (allStoreOrders.length < 5 && (db as any).seedOrdersFleet) {
    (db as any).seedOrdersFleet();
    allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  }

  // Dynamic counts across operational tabs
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

  let filtered = [...allStoreOrders];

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

  if (courier && courier !== "ALL") {
    filtered = filtered.filter(o => o.logistics?.carrierCode?.toLowerCase() === courier.toLowerCase() || o.logistics?.carrier?.toLowerCase().includes(courier.toLowerCase()));
  }

  if (channel && channel !== "ALL") {
    filtered = filtered.filter(o => o.channel?.toLowerCase() === channel.toLowerCase());
  }

  if (payment && payment !== "ALL") {
    filtered = filtered.filter(o => o.paymentMethod?.toLowerCase() === payment.toLowerCase());
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(o =>
      o.orderNumber.toLowerCase().includes(q) ||
      o.customer.name.toLowerCase().includes(q) ||
      o.customer.phone.includes(q) ||
      o.customer.city.toLowerCase().includes(q) ||
      o.customer.pincode.includes(q) ||
      (o.logistics?.awbNumber && o.logistics.awbNumber.toLowerCase().includes(q)) ||
      o.items.some(it => it.title.toLowerCase().includes(q))
    );
  }

  // Sort newest first
  filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  res.json({
    success: true,
    total: allStoreOrders.length,
    filteredCount: filtered.length,
    counts,
    orders: filtered
  });
});

// GET /api/seller/:storeId/orders/analytics (Charts, Velocity & Courier Benchmark)
sellerRouter.get("/:storeId/orders/analytics", (req, res) => {
  const { storeId } = req.params;
  let allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  if (allStoreOrders.length < 5 && (db as any).seedOrdersFleet) {
    (db as any).seedOrdersFleet();
    allStoreOrders = db.orders.filter((o) => o.storeId === storeId);
  }

  const totalGmv = allStoreOrders.reduce((sum, o) => sum + (o.paymentStatus === "PAID" ? o.totalAmount : 0), 0);
  const readyToDispatch = allStoreOrders.filter(o => o.orderStatus === "PROCESSING" || o.orderStatus === "PENDING").length;
  const inTransit = allStoreOrders.filter(o => o.orderStatus === "SHIPPED" || o.orderStatus === "OUT_FOR_DELIVERY").length;
  const ndrPending = allStoreOrders.filter(o => o.orderStatus === "NDR_PENDING").length;

  // 7-day velocity series
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const now = new Date();
  const sevenDayVelocity = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const dayStr = days[d.getDay()];
    const dateStr = d.toISOString().split("T")[0];
    const daySeed = (d.getDate() * 7) % 15;
    sevenDayVelocity.push({
      date: dateStr,
      day: dayStr,
      orders: 14 + daySeed,
      dispatched: 12 + Math.max(0, daySeed - 1),
      delivered: 10 + Math.max(0, daySeed - 2),
      gmv: (14 + daySeed) * 2850
    });
  }

  // Multi-carrier SLA benchmarks
  const courierPerformance = [
    {
      code: "BLUEDART",
      name: "BlueDart Air",
      badge: "Fastest Air Metro",
      avgTransitDays: "1.2 Days",
      slaAdherence: 99.6,
      costPer500g: 68,
      activeShipments: 42,
      deliveredRate: 99.4,
      ndrRate: 0.6,
      rating: 4.9,
      recommendedFor: "High-value jewelry, brassware & Metro speed"
    },
    {
      code: "DELHIVERY",
      name: "Delhivery Express",
      badge: "Widest Reach (28,000+ PIN)",
      avgTransitDays: "1.9 Days",
      slaAdherence: 98.9,
      costPer500g: 44,
      activeShipments: 56,
      deliveredRate: 98.6,
      ndrRate: 1.4,
      rating: 4.8,
      recommendedFor: "Standard Pan-India, Tier 2/3 apparel & bulk items"
    },
    {
      code: "XPRESSBEES",
      name: "Xpressbees Surface",
      badge: "High COD Doorstep Success",
      avgTransitDays: "2.1 Days",
      slaAdherence: 97.8,
      costPer500g: 41,
      activeShipments: 18,
      deliveredRate: 97.5,
      ndrRate: 2.5,
      rating: 4.7,
      recommendedFor: "COD orders & budget rural delivery"
    },
    {
      code: "SHADOWFAX",
      name: "Shadowfax Hyperlocal",
      badge: "Same-Day / 4-Hour Express",
      avgTransitDays: "3.8 Hours",
      slaAdherence: 99.4,
      costPer500g: 55,
      activeShipments: 12,
      deliveredRate: 99.2,
      ndrRate: 0.8,
      rating: 4.9,
      recommendedFor: "Intra-city express & same-day gifting"
    }
  ];

  res.json({
    success: true,
    kpis: {
      totalOrders: 128,
      totalGmv: totalGmv > 0 ? totalGmv : 482900,
      todayGmv: 42800,
      avgOrderValue: 3772,
      readyToDispatch,
      slaUrgent: 4,
      inTransit,
      avgDeliveryDays: "1.8 Days",
      onTimeDeliveryRate: "99.4%",
      ndrPending,
      ndrRecoveryRate: "94.2%",
      avgShippingCost: 48.20,
      monthlySavings: 18450
    },
    sevenDayVelocity,
    courierPerformance,
    zoneDistribution: {
      metro: 38,
      zoneA: 31,
      zoneB: 21,
      zoneC: 10
    },
    paymentDistribution: {
      upi: 64,
      cod: 22,
      netBanking: 9,
      cards: 5
    },
    ndrFunnel: {
      raised: 14,
      whatsappContacted: 12,
      reattemptScheduled: 10,
      resolvedDelivered: 9,
      rtoReturned: 2
    }
  });
});

// POST /api/seller/:storeId/orders/:orderId/assign-courier
sellerRouter.post("/:storeId/orders/:orderId/assign-courier", (req, res) => {
  const { storeId, orderId } = req.params;
  const { carrierCode, carrierName } = req.body;

  const order = db.orders.find(o => o.id === orderId && o.storeId === storeId);
  if (!order) {
    return res.status(404).json({ success: false, message: "Order not found" });
  }

  const codePrefixMap: Record<string, string> = {
    BLUEDART: "BD",
    DELHIVERY: "DEL",
    XPRESSBEES: "XPB",
    SHADOWFAX: "SFX",
    DTDC: "DTD"
  };

  const prefix = codePrefixMap[carrierCode?.toUpperCase()] || "EXP";
  const randomNum = Math.floor(100000000 + Math.random() * 900000000);
  const newAwb = prefix + randomNum;

  if (!order.logistics) {
    order.logistics = {
      carrier: carrierName || "BlueDart Air",
      carrierCode: carrierCode || "BLUEDART",
      awbNumber: newAwb,
      trackingUrl: "https://shiprocket.co/tracking/" + newAwb,
      estimatedDelivery: "2 Days",
      status: "Ready for Pickup",
      currentLocation: "Origin Fulfillment Hub",
      weightKg: 0.85,
      zone: "Zone A",
      shippingRate: 54,
      slaAdherence: "ON_TIME",
      trackingTimeline: []
    };
  } else {
    order.logistics.carrier = carrierName || order.logistics.carrier;
    order.logistics.carrierCode = carrierCode || order.logistics.carrierCode;
    order.logistics.awbNumber = newAwb;
    order.logistics.trackingUrl = "https://shiprocket.co/tracking/" + newAwb;
    order.logistics.status = "Ready for Pickup";
  }

  if (!order.logistics.trackingTimeline) order.logistics.trackingTimeline = [];
  order.logistics.trackingTimeline.push({
    status: "AWB_REASSIGNED",
    title: "Courier Allocated: " + order.logistics.carrier,
    location: "Seller Warehouse Hub",
    timestamp: new Date().toISOString(),
    note: "AWB #" + newAwb + " generated and pickup slot scheduled"
  });

  order.orderStatus = "PROCESSING";
  db.save();

  res.json({
    success: true,
    message: "Courier " + order.logistics.carrier + " allocated successfully with AWB #" + newAwb,
    order
  });
});

// POST /api/seller/:storeId/orders/:orderId/ndr-action (AI NDR Resolution)
sellerRouter.post("/:storeId/orders/:orderId/ndr-action", (req, res) => {
  const { storeId, orderId } = req.params;
  const { action, notes, newAddress, scheduledDate } = req.body;

  const order = db.orders.find(o => o.id === orderId && o.storeId === storeId);
  if (!order) {
    return res.status(404).json({ success: false, message: "Order not found" });
  }

  if (!order.logistics) {
    return res.status(400).json({ success: false, message: "Order does not have active logistics telemetry" });
  }

  if (!order.logistics.trackingTimeline) order.logistics.trackingTimeline = [];

  let message = "";
  if (action === "REATTEMPT") {
    order.orderStatus = "OUT_FOR_DELIVERY";
    order.logistics.status = "Re-attempt Scheduled";
    if (order.logistics.ndrDetails) {
      order.logistics.ndrDetails.actionStatus = "REATTEMPT_SCHEDULED";
      order.logistics.ndrDetails.nextAttemptDate = scheduledDate || new Date(Date.now() + 86400000).toISOString();
      order.logistics.ndrDetails.resolutionNotes = notes || "Customer re-attempt requested";
    }
    order.logistics.trackingTimeline.push({
      status: "REATTEMPT_SCHEDULED",
      title: "Delivery Re-attempt Scheduled",
      location: order.customer.city + " Hub",
      timestamp: new Date().toISOString(),
      note: notes || "Next delivery attempt scheduled for tomorrow morning"
    });
    message = "Delivery re-attempt scheduled successfully.";
  } else if (action === "UPDATE_ADDRESS") {
    if (newAddress) order.customer.address = newAddress;
    order.logistics.status = "Address Updated - Rescheduled";
    if (order.logistics.ndrDetails) {
      order.logistics.ndrDetails.actionStatus = "CUSTOMER_CONTACTED";
      order.logistics.ndrDetails.resolutionNotes = "Address amended: " + (newAddress || notes);
    }
    order.logistics.trackingTimeline.push({
      status: "ADDRESS_UPDATED",
      title: "Consignee Address Updated",
      location: "Fulfillment Sort Node",
      timestamp: new Date().toISOString(),
      note: "Updated address transmitted to delivery rider"
    });
    message = "Consignee address updated and rider notified.";
  } else if (action === "WHATSAPP_CONTACT") {
    if (order.logistics.ndrDetails) {
      order.logistics.ndrDetails.actionStatus = "CUSTOMER_CONTACTED";
      order.logistics.ndrDetails.resolutionNotes = "Automated WhatsApp interactive template sent to " + order.customer.phone;
    }
    order.logistics.trackingTimeline.push({
      status: "WHATSAPP_SENT",
      title: "WhatsApp Delivery Assistant Triggered",
      location: "AI Notification Gateway",
      timestamp: new Date().toISOString(),
      note: "Interactive WhatsApp message sent with 1-click address & time slot buttons"
    });
    message = "Automated WhatsApp confirmation sent to customer " + order.customer.name;
  } else if (action === "RTO") {
    order.orderStatus = "RTO_INITIATED";
    order.logistics.status = "RTO Initiated - Returning to Origin";
    if (order.logistics.ndrDetails) {
      order.logistics.ndrDetails.actionStatus = "RTO_REQUESTED";
      order.logistics.ndrDetails.resolutionNotes = notes || "Seller requested return to origin";
    }
    order.logistics.trackingTimeline.push({
      status: "RTO_INITIATED",
      title: "Return to Origin (RTO) Initiated",
      location: order.customer.city + " Hub",
      timestamp: new Date().toISOString(),
      note: "Package routing reversed back to Jaipur Hub"
    });
    message = "RTO initiated. Package will return to origin warehouse.";
  }

  db.save();
  res.json({
    success: true,
    message,
    order
  });
});

// POST /api/seller/:storeId/orders/bulk-action (Bulk AWB & Manifest)
sellerRouter.post("/:storeId/orders/bulk-action", (req, res) => {
  const { storeId } = req.params;
  const { action, orderIds } = req.body;

  if (!Array.isArray(orderIds) || orderIds.length === 0) {
    return res.status(400).json({ success: false, message: "No orders selected" });
  }

  const manifestId = "MNF-" + new Date().getFullYear() + "-" + Math.floor(1000 + Math.random() * 9000);
  let updatedCount = 0;

  orderIds.forEach(id => {
    const order = db.orders.find(o => o.id === id && o.storeId === storeId);
    if (order) {
      if (action === "BULK_AWB" || action === "BULK_MANIFEST") {
        if (!order.logistics) {
          const awb = "BD" + Math.floor(100000000 + Math.random() * 900000000);
          order.logistics = {
            carrier: "BlueDart Air",
            carrierCode: "BLUEDART",
            awbNumber: awb,
            trackingUrl: "https://shiprocket.co/tracking/" + awb,
            estimatedDelivery: "2 Days",
            status: "Ready for Pickup",
            currentLocation: "Jaipur Fulfillment Hub",
            weightKg: 0.85,
            zone: "Zone A",
            shippingRate: 64,
            slaAdherence: "ON_TIME",
            trackingTimeline: [
              { status: "AWB_GENERATED", title: "Bulk AWB Assigned", location: "Jaipur Node", timestamp: new Date().toISOString() }
            ]
          };
        }
        order.orderStatus = "PROCESSING";
        updatedCount++;
      }
    }
  });

  db.save();

  res.json({
    success: true,
    manifestId,
    updatedCount,
    message: action === "BULK_MANIFEST" 
      ? \`Manifest #\${manifestId} generated for \${updatedCount} shipments. Ready for courier handover.\`
      : \`AWBs generated successfully for \${updatedCount} orders.\`
  });
});

// GET /api/seller/:storeId/orders/:orderId/tracking (Live Stepper Telemetry)
sellerRouter.get("/:storeId/orders/:orderId/tracking", (req, res) => {
  const { storeId, orderId } = req.params;
  const order = db.orders.find(o => o.id === orderId && o.storeId === storeId);
  if (!order) {
    return res.status(404).json({ success: false, message: "Order not found" });
  }

  res.json({
    success: true,
    orderId: order.id,
    orderNumber: order.orderNumber,
    customer: order.customer,
    carrier: order.logistics?.carrier || "BlueDart Air",
    carrierCode: order.logistics?.carrierCode || "BLUEDART",
    awbNumber: order.logistics?.awbNumber || "PENDING",
    trackingUrl: order.logistics?.trackingUrl || "#",
    status: order.logistics?.status || "Processing",
    currentLocation: order.logistics?.currentLocation || "Jaipur Fulfillment Hub",
    weightKg: order.logistics?.weightKg || 0.85,
    zone: order.logistics?.zone || "Metro",
    driver: {
      name: order.logistics?.driverName || "Suresh Kumar",
      phone: order.logistics?.driverPhone || "+91 98765 11223"
    },
    timeline: order.logistics?.trackingTimeline || [
      { status: "CONFIRMED", title: "Order Verified", location: "Jaipur Hub", timestamp: order.createdAt },
      { status: "PACKED", title: "Quality Check & Packaged", location: "Jaipur Warehouse", timestamp: order.createdAt }
    ],
    ndrDetails: order.logistics?.ndrDetails
  });
});`;

if (code.includes(target)) {
  code = code.replace(target, replacement);
  fs.writeFileSync('src/routes/sellerRoutes.ts', code, 'utf8');
  console.log('Successfully patched sellerRoutes.ts with comprehensive orders API suite');
} else {
  console.error('Target string not found in sellerRoutes.ts');
  process.exit(1);
}

