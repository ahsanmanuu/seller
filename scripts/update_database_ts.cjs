const fs = require('fs');
let code = fs.readFileSync('src/db/database.ts', 'utf8');

// 1. Ensure import of CancelOrderPayload, RestockProductPayload
if (!code.includes('CancelOrderPayload')) {
  code = code.replace(
    'import { Store, Product, Order, SocialLead, AgentConfig, Review, Coupon, StoreCategory, Customer } from "./schema.js";',
    'import { Store, Product, Order, SocialLead, AgentConfig, Review, Coupon, StoreCategory, Customer, CancelOrderPayload, RestockProductPayload } from "./schema.js";'
  );
}

// 2. Add ord_119 and ord_120 into ordersToSeed if not already present
if (!code.includes('ODR-2024-8859')) {
  const ord118End = `"orderNumber": "ODR-2024-8858"`;
  // find the closing of ord_118
  const idx118 = code.indexOf(ord118End);
  if (idx118 !== -1) {
    const after118 = code.indexOf('}\n];', idx118);
    if (after118 !== -1) {
      const extraOrders = `,
    {
        "id": "ord_119",
        "orderNumber": "ODR-2024-8859",
        "storeId": "store_artisan_01",
        "channel": "STOREFRONT",
        "region": "NORTH",
        "customer": {
            "name": "Vikramaditya Singhania",
            "phone": "+919811223344",
            "email": "vikram.singhania@heritagecorp.in",
            "address": "42, Hazratganj Civil Lines",
            "city": "Lucknow",
            "state": "Uttar Pradesh",
            "region": "NORTH",
            "pincode": "226001"
        },
        "items": [
            {
                "productId": "prod_diya_01",
                "title": "Royal Peacock Brass Diya - 12 Inch Handcrafted Aarti Vilakku",
                "quantity": 1,
                "unitPrice": 2499,
                "gstAmount": 450,
                "totalPrice": 2499
            }
        ],
        "subtotal": 2499,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 450,
        "totalAmount": 2499,
        "paymentMethod": "UPI",
        "paymentStatus": "REFUNDED",
        "orderStatus": "CANCELLED",
        "fraudScore": {
            "score": 12,
            "reasons": ["Prepaid UPI Authenticated"],
            "isApproved": true
        },
        "logistics": {
            "carrier": "BlueDart Air",
            "carrierCode": "BLUEDART",
            "awbNumber": "BD884910283",
            "trackingUrl": "https://shiprocket.co/tracking/BD884910283",
            "estimatedDelivery": "Cancelled Before Dispatch",
            "status": "Cancelled",
            "currentLocation": "Jaipur Origin Fulfillment Hub",
            "weightKg": 1.85,
            "zone": "Zone A",
            "shippingRate": 0,
            "slaAdherence": "ON_TIME"
        },
        "cancellationDetails": {
            "cancelledAt": "2026-10-31T09:15:00.000Z",
            "cancelledBy": "CUSTOMER",
            "reason": "CUSTOMER_REQUEST",
            "customReason": "Customer placed duplicate order by mistake during Diwali flash sale",
            "refundStatus": "COMPLETED",
            "refundAmount": 2499,
            "refundMode": "UPI_INSTANT",
            "refundReference": "UPI-REF-992819",
            "restocked": true,
            "restockedAt": "2026-10-31T09:16:00.000Z",
            "customerNotified": true
        },
        "createdAt": "2026-10-30T18:40:00.000Z"
    },
    {
        "id": "ord_120",
        "orderNumber": "ODR-2024-8860",
        "storeId": "store_artisan_01",
        "channel": "AMAZON_IN",
        "region": "WEST",
        "customer": {
            "name": "Shalini Deshmukh",
            "phone": "+919822998877",
            "email": "shalini.deshmukh@techpune.com",
            "address": "B-404, Kalyani Nagar",
            "city": "Pune",
            "state": "Maharashtra",
            "region": "WEST",
            "pincode": "411006"
        },
        "items": [
            {
                "productId": "prod_tanjore_01",
                "title": "Tanjore 22K Gold Foil Painting - Lord Ganesha",
                "quantity": 1,
                "unitPrice": 18500,
                "gstAmount": 2220,
                "totalPrice": 18500
            }
        ],
        "subtotal": 18500,
        "discount": 0,
        "shippingFee": 0,
        "taxAmount": 2220,
        "totalAmount": 18500,
        "paymentMethod": "CREDIT_CARD",
        "paymentStatus": "REFUNDED",
        "orderStatus": "CANCELLED",
        "fraudScore": {
            "score": 15,
            "reasons": ["Card 3D Secure Verified"],
            "isApproved": true
        },
        "logistics": {
            "carrier": "Delhivery Express",
            "carrierCode": "DELHIVERY",
            "awbNumber": "DEL992837461",
            "trackingUrl": "https://shiprocket.co/tracking/DEL992837461",
            "estimatedDelivery": "Cancelled Before Courier Pickup",
            "status": "Cancelled",
            "currentLocation": "Jaipur Origin Fulfillment Hub",
            "weightKg": 3.2,
            "zone": "Zone B",
            "shippingRate": 0,
            "slaAdherence": "ON_TIME"
        },
        "cancellationDetails": {
            "cancelledAt": "2026-10-30T17:40:00.000Z",
            "cancelledBy": "SELLER",
            "reason": "OUT_OF_STOCK",
            "customReason": "Master artisan framing teakwood shortage delayed production SLA",
            "refundStatus": "COMPLETED",
            "refundAmount": 18500,
            "refundMode": "ORIGINAL_SOURCE",
            "refundReference": "PG-REF-847291",
            "restocked": false,
            "customerNotified": true
        },
        "createdAt": "2026-10-29T14:15:00.000Z"
    }`;
      code = code.substring(0, after118 + 1) + extraOrders + code.substring(after118 + 1);
    }
  }
}

// 3. Add cancelOrder, restockProduct, getLowStockProducts, getCancelledOrders methods to Database class
if (!code.includes('cancelOrder(')) {
  const methodInsertPoint = code.lastIndexOf('toggleProductBlock(id: string): Product | null {');
  if (methodInsertPoint !== -1) {
    const methodEnd = code.indexOf('}\n}', methodInsertPoint);
    if (methodEnd !== -1) {
      const newMethods = `

  public cancelOrder(orderId: string, payload: CancelOrderPayload): Order | null {
    const order = this.orders.find(o => o.id === orderId || o.orderNumber === orderId);
    if (!order) return null;

    order.orderStatus = "CANCELLED";
    order.paymentStatus = "REFUNDED";
    order.updatedAt = new Date().toISOString();

    const refundAmount = payload.refundAmount !== undefined ? payload.refundAmount : order.totalAmount;
    const refundMode = payload.refundMode || (order.paymentMethod === "COD" ? "WALLET_STORE_CREDIT" : "UPI_INSTANT");

    order.cancellationDetails = {
      cancelledAt: new Date().toISOString(),
      cancelledBy: payload.cancelledBy || "SELLER",
      reason: payload.reason || "CUSTOMER_REQUEST",
      customReason: payload.customReason || "Cancelled via Seller Order Management Cockpit",
      refundStatus: refundMode === "WALLET_STORE_CREDIT" ? "CREDITED_TO_WALLET" : "INITIATED",
      refundAmount: refundAmount,
      refundMode: refundMode,
      refundReference: "REF-" + Math.floor(100000 + Math.random() * 900000),
      restocked: Boolean(payload.autoRestock !== false),
      restockedAt: payload.autoRestock !== false ? new Date().toISOString() : undefined,
      customerNotified: Boolean(payload.notifyCustomer !== false)
    };

    // Auto-restock product inventory if enabled
    if (payload.autoRestock !== false && Array.isArray(order.items)) {
      for (const item of order.items) {
        if (!item.productId) continue;
        const prod = this.products.find(p => p.id === item.productId || p.sku === item.productId);
        if (prod) {
          prod.stockQuantity = (prod.stockQuantity || 0) + (item.quantity || 1);
          if (prod.status === "OUT_OF_STOCK" && prod.stockQuantity > prod.lowStockThreshold) {
            prod.status = "ACTIVE";
          }
          if (prod.burnRatePerDay && prod.burnRatePerDay > 0) {
            prod.daysOfStockRemaining = Math.max(1, Math.round(prod.stockQuantity / prod.burnRatePerDay));
          }
          prod.updatedAt = new Date().toISOString();
        }
      }
    }

    this.save();
    return order;
  }

  public restockProduct(productId: string, quantityToAdd: number, note?: string): Product | null {
    const prod = this.products.find(p => p.id === productId || p.sku === productId);
    if (!prod) return null;

    prod.stockQuantity = (prod.stockQuantity || 0) + quantityToAdd;
    if (prod.status === "OUT_OF_STOCK" && prod.stockQuantity > prod.lowStockThreshold) {
      prod.status = "ACTIVE";
    }
    const burnRate = prod.burnRatePerDay || 1.4;
    prod.burnRatePerDay = burnRate;
    prod.daysOfStockRemaining = Math.max(1, Math.round(prod.stockQuantity / burnRate));
    prod.updatedAt = new Date().toISOString();

    this.save();
    return prod;
  }

  public getLowStockProducts(storeId: string = "store_artisan_01"): Product[] {
    return this.products.filter(p => p.storeId === storeId && (p.stockQuantity <= (p.lowStockThreshold || 5) || p.status === "OUT_OF_STOCK"));
  }

  public getCancelledOrders(storeId: string = "store_artisan_01"): Order[] {
    return this.orders.filter(o => o.storeId === storeId && o.orderStatus === "CANCELLED");
  }
`;
      code = code.substring(0, methodEnd + 2) + newMethods + code.substring(methodEnd + 2);
    }
  }
}

// 4. Ensure loadOrSeed checks if cancelled orders exist
if (!code.includes('this.orders.some(o => o.orderStatus === "CANCELLED")')) {
  code = code.replace(
    'if (!this.customers || this.customers.length === 0) {',
    'if (!this.orders || this.orders.length < 18 || !this.orders.some(o => o.orderStatus === "CANCELLED")) {\n          console.log("[Database] Reseeding orders fleet to include complete telemetry and cancelled orders...");\n          this.seedOrdersFleet();\n        }\n\n        if (!this.customers || this.customers.length === 0) {'
  );
}

fs.writeFileSync('src/db/database.ts', code, 'utf8');
console.log('Successfully updated src/db/database.ts!');

