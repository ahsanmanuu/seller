const fs = require('fs');

const defaultStoreId = 'store_artisan_01';

const ordersToSeed = [
  {
    id: 'ord_101',
    orderNumber: 'ODR-2024-8841',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'WEST',
    customer: {
      name: 'Aarav Deshmukh',
      phone: '+919822011223',
      email: 'aarav@gmail.com',
      address: 'Flat 402, Lotus Towers, Andheri West',
      city: 'Mumbai',
      state: 'Maharashtra',
      region: 'WEST',
      pincode: '400053'
    },
    items: [
      { productId: 'prod_brass_diya', title: 'Royal Peacock Brass Diya (12 Inch)', quantity: 1, unitPrice: 2499, gstAmount: 381.2, totalPrice: 2499 }
    ],
    subtotal: 2499, discount: 0, shippingFee: 0, taxAmount: 381.2, totalAmount: 2499,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'PROCESSING',
    fraudScore: { score: 12, reasons: ['Verified UPI payment', 'Legitimate phone number'], isApproved: true },
    logistics: {
      carrier: 'BlueDart Air', carrierCode: 'BLUEDART', awbNumber: 'BD992817462',
      trackingUrl: 'https://shiprocket.co/tracking/BD992817462', estimatedDelivery: '2 Days',
      status: 'Ready for Pickup', currentLocation: 'Jaipur Fulfillment Hub', weightKg: 0.85, zone: 'Metro', shippingRate: 68,
      slaAdherence: 'URGENT_PICKUP',
      trackingTimeline: [
        { status: 'CONFIRMED', title: 'Order Confirmed', location: 'Jaipur Hub', timestamp: '2026-10-31T07:30:00.000Z', note: 'Payment verified via Razorpay UPI' },
        { status: 'PACKED', title: 'Quality Audited & Packed', location: 'Jaipur Warehouse B-12', timestamp: '2026-10-31T08:30:00.000Z', note: 'Weight: 0.85kg volumetric verified' },
        { status: 'AWB_GENERATED', title: 'Air Waybill Generated', location: 'Shiprocket Dispatch Node', timestamp: '2026-10-31T09:15:00.000Z', note: 'BlueDart Air flight routing reserved' }
      ]
    },
    gstInvoice: { invoiceNumber: 'INV-2024-8841', irn: '98a123fbc09d8e411b0024921938fa', cgst: 190.6, sgst: 190.6, igst: 0, generatedAt: '2026-10-31T09:15:00.000Z' },
    createdAt: '2026-10-31T07:30:00.000Z'
  },
  {
    id: 'ord_102',
    orderNumber: 'ODR-2024-8842',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'WEST',
    customer: {
      name: 'Sneha Kulkarni',
      phone: '+919871122334',
      email: 'sneha.kulkarni@outlook.com',
      address: 'B-704, Rohan Mithila, Viman Nagar',
      city: 'Pune',
      state: 'Maharashtra',
      region: 'WEST',
      pincode: '411014'
    },
    items: [
      { productId: 'prod_kashi_saree', title: 'Kashi Pure Katan Silk Handloom Saree (Crimson Red)', quantity: 1, unitPrice: 24500, gstAmount: 1166.6, totalPrice: 24500 }
    ],
    subtotal: 24500, discount: 500, shippingFee: 0, taxAmount: 1166.6, totalAmount: 24000,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'SHIPPED',
    fraudScore: { score: 8, reasons: ['Repeat premium customer', 'UPI verified ID'], isApproved: true },
    logistics: {
      carrier: 'Delhivery Express', carrierCode: 'DELHIVERY', awbNumber: 'DEL339182741',
      trackingUrl: 'https://shiprocket.co/tracking/DEL339182741', estimatedDelivery: 'Tomorrow 2 PM',
      status: 'In Transit', currentLocation: 'Pune Central Sort Facility', weightKg: 0.95, zone: 'Zone A', shippingRate: 48,
      slaAdherence: 'ON_TIME',
      trackingTimeline: [
        { status: 'CONFIRMED', title: 'Order Verified', location: 'Jaipur Hub', timestamp: '2026-10-30T10:00:00.000Z' },
        { status: 'DISPATCHED', title: 'Departed Origin Hub', location: 'Jaipur Sort Center', timestamp: '2026-10-30T15:00:00.000Z' },
        { status: 'IN_TRANSIT', title: 'Arrived at Transit Hub', location: 'Pune Central Sort Facility', timestamp: '2026-10-31T04:00:00.000Z', note: 'Sorted for morning delivery run' }
      ]
    },
    gstInvoice: { invoiceNumber: 'INV-2024-8842', irn: '12b456fbc09d8e411b0024921938fa', cgst: 583.3, sgst: 583.3, igst: 0, generatedAt: '2026-10-30T10:30:00.000Z' },
    createdAt: '2026-10-30T10:00:00.000Z'
  },
  {
    id: 'ord_103',
    orderNumber: 'ODR-2024-8843',
    storeId: defaultStoreId,
    channel: 'ONDC',
    region: 'SOUTH',
    customer: {
      name: 'Rajesh Nair',
      phone: '+919845122910',
      email: 'rajesh.nair@corp.com',
      address: '42, 12th Main Road, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      region: 'SOUTH',
      pincode: '560038'
    },
    items: [
      { productId: 'prod_terracotta', title: 'Handcrafted Terracotta Dinner Set (16 Pcs)', quantity: 1, unitPrice: 4850, gstAmount: 582, totalPrice: 4850 }
    ],
    subtotal: 4850, discount: 0, shippingFee: 150, taxAmount: 582, totalAmount: 5000,
    paymentMethod: 'COD', paymentStatus: 'PENDING', orderStatus: 'OUT_FOR_DELIVERY',
    fraudScore: { score: 18, reasons: ['ONDC Network verified buyer', 'COD IVR confirmed'], isApproved: true },
    logistics: {
      carrier: 'Shadowfax Hyperlocal', carrierCode: 'SHADOWFAX', awbNumber: 'SFX881290334',
      trackingUrl: 'https://shiprocket.co/tracking/SFX881290334', estimatedDelivery: 'Today by 5:30 PM',
      status: 'Out for Delivery', currentLocation: 'Bengaluru Indiranagar Station', weightKg: 2.4, zone: 'Metro', shippingRate: 62,
      slaAdherence: 'ON_TIME', driverName: 'Santosh Gowda', driverPhone: '+91 98451 90812',
      trackingTimeline: [
        { status: 'CONFIRMED', title: 'ONDC Order Broadcast Received', location: 'Jaipur Hub', timestamp: '2026-10-31T08:00:00.000Z' },
        { status: 'DISPATCHED', title: 'Handed to Air Linehaul', location: 'Delhi Airport Hub', timestamp: '2026-10-31T10:30:00.000Z' },
        { status: 'OUT_FOR_DELIVERY', title: 'Out for Delivery with Courier Rider', location: 'Indiranagar Local Station', timestamp: '2026-10-31T12:58:00.000Z', note: 'Delivery Executive: Santosh Gowda (+91 98451 90812)' }
      ]
    },
    createdAt: '2026-10-31T08:00:00.000Z'
  },
  {
    id: 'ord_104',
    orderNumber: 'ODR-2024-8844',
    storeId: defaultStoreId,
    channel: 'WHATSAPP',
    region: 'EAST',
    customer: {
      name: 'Ananya Sen',
      phone: '+919830044556',
      email: 'ananya.sen@kolkata.org',
      address: '77 Ballygunge Circular Road, 3rd Floor',
      city: 'Kolkata',
      state: 'West Bengal',
      region: 'EAST',
      pincode: '700019'
    },
    items: [
      { productId: 'prod_sandalwood', title: 'Mysore Sandalwood Carved Elephant Figurine (6 Inch)', quantity: 1, unitPrice: 3200, gstAmount: 384, totalPrice: 3200 }
    ],
    subtotal: 3200, discount: 0, shippingFee: 0, taxAmount: 384, totalAmount: 3200,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'DELIVERED',
    fraudScore: { score: 6, reasons: ['WhatsApp chatbot authenticated', 'Instant UPI txn'], isApproved: true },
    logistics: {
      carrier: 'BlueDart Air', carrierCode: 'BLUEDART', awbNumber: 'BD448192039',
      trackingUrl: 'https://shiprocket.co/tracking/BD448192039', estimatedDelivery: 'Delivered in 1.4 Days',
      status: 'Delivered', currentLocation: 'Kolkata Ballygunge Delivery Unit', weightKg: 0.45, zone: 'Zone B', shippingRate: 64,
      slaAdherence: 'ON_TIME', deliveredAt: '2026-10-30T16:22:00.000Z',
      trackingTimeline: [
        { status: 'PICKED_UP', title: 'Picked up from Artisan Workshop', location: 'Jaipur Hub', timestamp: '2026-10-29T11:00:00.000Z' },
        { status: 'IN_TRANSIT', title: 'Airport Linehaul Transfer', location: 'Kolkata Airport Cargo Hub', timestamp: '2026-10-30T06:00:00.000Z' },
        { status: 'DELIVERED', title: 'Successfully Delivered to Customer', location: 'Kolkata Consignee Address', timestamp: '2026-10-30T16:22:00.000Z', note: 'Signed by: Ananya Sen (OTP: 8841)' }
      ]
    },
    createdAt: '2026-10-29T10:30:00.000Z'
  },
  {
    id: 'ord_105',
    orderNumber: 'ODR-2024-8845',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'NORTH',
    customer: {
      name: 'Mohit Aggarwal',
      phone: '+919818833445',
      email: 'mohit.agg@techfirm.in',
      address: 'Villa 14, DLF Phase 1, Sector 26',
      city: 'Gurugram',
      state: 'Haryana',
      region: 'NORTH',
      pincode: '122002'
    },
    items: [
      { productId: 'prod_zari_shawl', title: 'Banarasi Zari Silk Dupatta & Brocade Shawl', quantity: 1, unitPrice: 6700, gstAmount: 804, totalPrice: 6700 }
    ],
    subtotal: 6700, discount: 0, shippingFee: 0, taxAmount: 804, totalAmount: 6700,
    paymentMethod: 'COD', paymentStatus: 'PENDING', orderStatus: 'NDR_PENDING',
    fraudScore: { score: 32, reasons: ['COD order', 'First-time buyer'], isApproved: true },
    logistics: {
      carrier: 'Xpressbees', carrierCode: 'XPRESSBEES', awbNumber: 'XPB771920381',
      trackingUrl: 'https://shiprocket.co/tracking/XPB771920381', estimatedDelivery: 'Pending Re-attempt',
      status: 'NDR: Delivery Attempt Failed', currentLocation: 'Gurugram Sector 26 Hub', weightKg: 0.65, zone: 'Metro', shippingRate: 42,
      slaAdherence: 'DELAYED',
      trackingTimeline: [
        { status: 'OUT_FOR_DELIVERY', title: 'Out for Delivery', location: 'Gurugram Delivery Unit', timestamp: '2026-10-31T09:00:00.000Z' },
        { status: 'NDR_RAISED', title: 'Delivery Failed - Consignee Unavailable', location: 'Consignee Gate', timestamp: '2026-10-31T11:30:00.000Z', note: 'Door locked. Auto-WhatsApp verification triggered.' }
      ],
      ndrDetails: {
        reason: 'Consignee unavailable at address (Door locked)',
        reportedAt: '2026-10-31T11:30:00.000Z',
        attemptsCount: 1,
        actionStatus: 'PENDING_SELLER_ACTION',
        nextAttemptDate: '2026-11-01T10:00:00.000Z'
      }
    },
    createdAt: '2026-10-31T06:00:00.000Z'
  },
  {
    id: 'ord_106',
    orderNumber: 'ODR-2024-8846',
    storeId: defaultStoreId,
    channel: 'INSTAGRAM',
    region: 'NORTH',
    customer: {
      name: 'Vikramaditya Verma',
      phone: '+919415011992',
      email: 'vikram.verma@lawfirm.in',
      address: '4/18 Gomti Nagar, Near Manoj Pandey Chauraha',
      city: 'Lucknow',
      state: 'Uttar Pradesh',
      region: 'NORTH',
      pincode: '226010'
    },
    items: [
      { productId: 'prod_dhokra_art', title: 'Brass Dhokra Tribal Art Wall Frame', quantity: 1, unitPrice: 5400, gstAmount: 648, totalPrice: 5400 }
    ],
    subtotal: 5400, discount: 200, shippingFee: 0, taxAmount: 648, totalAmount: 5200,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'PROCESSING',
    fraudScore: { score: 10, reasons: ['Instagram D2C verified', 'UPI payment confirmed'], isApproved: true },
    logistics: {
      carrier: 'Delhivery Express', carrierCode: 'DELHIVERY', awbNumber: 'DEL901827462',
      trackingUrl: 'https://shiprocket.co/tracking/DEL901827462', estimatedDelivery: '2 Days',
      status: 'Ready for Pickup', currentLocation: 'Jaipur Fulfillment Hub', weightKg: 1.1, zone: 'Zone A', shippingRate: 46,
      slaAdherence: 'ON_TIME',
      trackingTimeline: [
        { status: 'PACKED', title: 'Packaged & Manifested', location: 'Jaipur Hub', timestamp: '2026-10-28T14:00:00.000Z', note: 'Manifest #MNF-9921 generated' }
      ]
    },
    createdAt: '2026-10-28T10:30:00.000Z'
  },
  {
    id: 'ord_107',
    orderNumber: 'ODR-2024-8847',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'SOUTH',
    customer: {
      name: 'Meera Nambiar',
      phone: '+919447012345',
      email: 'meera.nambiar@kerala.org',
      address: '18 Panampilly Nagar Main Road',
      city: 'Kochi',
      state: 'Kerala',
      region: 'SOUTH',
      pincode: '682036'
    },
    items: [
      { productId: 'prod_teak_coasters', title: 'Nilambur Teakwood Hand-carved Coaster Set (6 Pcs)', quantity: 1, unitPrice: 1850, gstAmount: 222, totalPrice: 1850 }
    ],
    subtotal: 1850, discount: 0, shippingFee: 100, taxAmount: 222, totalAmount: 1950,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'SHIPPED',
    fraudScore: { score: 14, reasons: ['Direct Storefront buyer', 'Verified UPI'], isApproved: true },
    logistics: {
      carrier: 'DTDC Express', carrierCode: 'DTDC', awbNumber: 'DTD882910293',
      trackingUrl: 'https://shiprocket.co/tracking/DTD882910293', estimatedDelivery: 'Tomorrow 4 PM',
      status: 'In Transit', currentLocation: 'Ernakulam Express Hub', weightKg: 0.5, zone: 'Zone B', shippingRate: 52,
      slaAdherence: 'ON_TIME'
    },
    createdAt: '2026-10-27T12:00:00.000Z'
  },
  {
    id: 'ord_108',
    orderNumber: 'ODR-2024-8848',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'NORTH',
    customer: {
      name: 'Harpreet Singh',
      phone: '+919814099881',
      email: 'harpreet.s@punjab.in',
      address: '72 Model Town Extension',
      city: 'Ludhiana',
      state: 'Punjab',
      region: 'NORTH',
      pincode: '141002'
    },
    items: [
      { productId: 'prod_phulkari_stole', title: 'Phulkari Hand-Embroidered Silk Stole', quantity: 1, unitPrice: 3950, gstAmount: 474, totalPrice: 3950 }
    ],
    subtotal: 3950, discount: 0, shippingFee: 0, taxAmount: 474, totalAmount: 3950,
    paymentMethod: 'COD', paymentStatus: 'PAID', orderStatus: 'DELIVERED',
    fraudScore: { score: 16, reasons: ['OTP Doorstep Verified'], isApproved: true },
    logistics: {
      carrier: 'BlueDart Air', carrierCode: 'BLUEDART', awbNumber: 'BD992844102',
      trackingUrl: 'https://shiprocket.co/tracking/BD992844102', estimatedDelivery: 'Delivered in 1.2 Days',
      status: 'Delivered', currentLocation: 'Ludhiana Model Town Unit', weightKg: 0.4, zone: 'Zone A', shippingRate: 66,
      slaAdherence: 'ON_TIME', deliveredAt: '2026-10-27T14:10:00.000Z'
    },
    createdAt: '2026-10-26T15:40:00.000Z'
  },
  {
    id: 'ord_109',
    orderNumber: 'ODR-2024-8849',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'NORTH',
    customer: {
      name: 'Rohini Chhabra',
      phone: '+919876044321',
      email: 'rohini.c@chandigarh.org',
      address: 'House 512, Sector 18-B',
      city: 'Chandigarh',
      state: 'Chandigarh',
      region: 'NORTH',
      pincode: '160018'
    },
    items: [
      { productId: 'prod_mirrorwork_art', title: 'Kutch Embroidered Mirrorwork Wall Hanging', quantity: 1, unitPrice: 4100, gstAmount: 492, totalPrice: 4100 }
    ],
    subtotal: 4100, discount: 0, shippingFee: 0, taxAmount: 492, totalAmount: 4100,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'SHIPPED',
    fraudScore: { score: 11, reasons: ['Fast UPI confirmation'], isApproved: true },
    logistics: {
      carrier: 'Delhivery Express', carrierCode: 'DELHIVERY', awbNumber: 'DEL449182374',
      trackingUrl: 'https://shiprocket.co/tracking/DEL449182374', estimatedDelivery: 'Tomorrow 11 AM',
      status: 'In Transit', currentLocation: 'Ambala Northern Linehaul Hub', weightKg: 0.8, zone: 'Zone A', shippingRate: 44,
      slaAdherence: 'ON_TIME'
    },
    createdAt: '2026-10-25T11:20:00.000Z'
  },
  {
    id: 'ord_110',
    orderNumber: 'ODR-2024-8850',
    storeId: defaultStoreId,
    channel: 'ONDC',
    region: 'NORTH_EAST',
    customer: {
      name: 'Deepanker Roy',
      phone: '+919864011223',
      email: 'deepanker.roy@assam.gov.in',
      address: 'B-12 Zoo Road, Tiniali, Near State Bank',
      city: 'Guwahati',
      state: 'Assam',
      region: 'NORTH_EAST',
      pincode: '781024'
    },
    items: [
      { productId: 'prod_muga_silk', title: 'Authentic Assam Muga Golden Silk Stole', quantity: 1, unitPrice: 7800, gstAmount: 936, totalPrice: 7800 }
    ],
    subtotal: 7800, discount: 0, shippingFee: 0, taxAmount: 936, totalAmount: 7800,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'NDR_PENDING',
    fraudScore: { score: 15, reasons: ['ONDC Network Order', 'UPI paid'], isApproved: true },
    logistics: {
      carrier: 'BlueDart Air', carrierCode: 'BLUEDART', awbNumber: 'BD551928374',
      trackingUrl: 'https://shiprocket.co/tracking/BD551928374', estimatedDelivery: 'Pending Address Clarification',
      status: 'NDR: Landmark Incomplete', currentLocation: 'Guwahati Hub', weightKg: 0.4, zone: 'Zone C', shippingRate: 85,
      slaAdherence: 'DELAYED',
      ndrDetails: {
        reason: 'Landmark missing / Road inaccessible for delivery van',
        reportedAt: '2026-10-25T11:00:00.000Z',
        attemptsCount: 1,
        actionStatus: 'PENDING_SELLER_ACTION',
        nextAttemptDate: '2026-10-26T10:00:00.000Z'
      }
    },
    createdAt: '2026-10-24T09:50:00.000Z'
  },
  {
    id: 'ord_111',
    orderNumber: 'ODR-2024-8851',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'SOUTH',
    customer: {
      name: 'Fatima Sheikh',
      phone: '+919849011928',
      email: 'fatima.sheikh@hyderabad.in',
      address: 'Plot 88, Road No. 36, Jubilee Hills',
      city: 'Hyderabad',
      state: 'Telangana',
      region: 'SOUTH',
      pincode: '500033'
    },
    items: [
      { productId: 'prod_bidriware_vase', title: 'Bidriware Silver Inlay Floral Vase (10 Inch)', quantity: 1, unitPrice: 8900, gstAmount: 1068, totalPrice: 8900 }
    ],
    subtotal: 8900, discount: 0, shippingFee: 0, taxAmount: 1068, totalAmount: 8900,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'PROCESSING',
    fraudScore: { score: 7, reasons: ['Prepaid UPI', 'High-trust customer profile'], isApproved: true },
    logistics: {
      carrier: 'BlueDart Air', carrierCode: 'BLUEDART', awbNumber: 'BD662918274',
      trackingUrl: 'https://shiprocket.co/tracking/BD662918274', estimatedDelivery: '2 Days',
      status: 'Ready for Pickup', currentLocation: 'Jaipur Fulfillment Hub', weightKg: 1.3, zone: 'Metro', shippingRate: 72,
      slaAdherence: 'ON_TIME'
    },
    createdAt: '2026-10-31T13:00:00.000Z'
  },
  {
    id: 'ord_112',
    orderNumber: 'ODR-2024-8852',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'WEST',
    customer: {
      name: 'Suresh Patel',
      phone: '+919825012345',
      email: 'suresh.patel@gujarat.com',
      address: '401 Shivam Arcade, Bodakdev',
      city: 'Ahmedabad',
      state: 'Gujarat',
      region: 'WEST',
      pincode: '380054'
    },
    items: [
      { productId: 'prod_patola_scarf', title: 'Patan Patola Double Ikat Silk Scarf', quantity: 1, unitPrice: 11500, gstAmount: 1380, totalPrice: 11500 }
    ],
    subtotal: 11500, discount: 500, shippingFee: 0, taxAmount: 1380, totalAmount: 11000,
    paymentMethod: 'NET_BANKING', paymentStatus: 'PAID', orderStatus: 'SHIPPED',
    fraudScore: { score: 9, reasons: ['Corporate Net Banking paid'], isApproved: true },
    logistics: {
      carrier: 'Delhivery Express', carrierCode: 'DELHIVERY', awbNumber: 'DEL772918364',
      trackingUrl: 'https://shiprocket.co/tracking/DEL772918364', estimatedDelivery: 'Tomorrow 1 PM',
      status: 'In Transit', currentLocation: 'Ahmedabad Ring Road Sort Center', weightKg: 0.5, zone: 'Zone A', shippingRate: 45,
      slaAdherence: 'ON_TIME'
    },
    createdAt: '2026-10-22T17:10:00.000Z'
  },
  {
    id: 'ord_113',
    orderNumber: 'ODR-2024-8853',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'SOUTH',
    customer: {
      name: 'Kavita Reddy',
      phone: '+919840019283',
      email: 'kavita.reddy@chennai.org',
      address: '14 TTK Road, Alwarpet',
      city: 'Chennai',
      state: 'Tamil Nadu',
      region: 'SOUTH',
      pincode: '600018'
    },
    items: [
      { productId: 'prod_tanjore_lakshmi', title: 'Tanjore 22K Gold Foil Painting (Goddess Lakshmi)', quantity: 1, unitPrice: 18000, gstAmount: 2160, totalPrice: 18000 }
    ],
    subtotal: 18000, discount: 0, shippingFee: 0, taxAmount: 2160, totalAmount: 18000,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'DELIVERED',
    fraudScore: { score: 5, reasons: ['Verified High-Value Transaction', 'Insured Cargo'], isApproved: true },
    logistics: {
      carrier: 'BlueDart Air', carrierCode: 'BLUEDART', awbNumber: 'BD882910394',
      trackingUrl: 'https://shiprocket.co/tracking/BD882910394', estimatedDelivery: 'Delivered in 1.3 Days',
      status: 'Delivered', currentLocation: 'Chennai Alwarpet Station', weightKg: 2.8, zone: 'Metro', shippingRate: 110,
      slaAdherence: 'ON_TIME', deliveredAt: '2026-10-22T18:05:00.000Z'
    },
    createdAt: '2026-10-20T16:00:00.000Z'
  },
  {
    id: 'ord_114',
    orderNumber: 'ODR-2024-8854',
    storeId: defaultStoreId,
    channel: 'WHATSAPP',
    region: 'EAST',
    customer: {
      name: 'Alok Mishra',
      phone: '+919431019283',
      email: 'alok.mishra@bihar.org',
      address: 'Flat 201, Kankarbagh Main Road',
      city: 'Patna',
      state: 'Bihar',
      region: 'EAST',
      pincode: '800020'
    },
    items: [
      { productId: 'prod_madhubani_saree', title: 'Madhubani Hand-Painted Tussar Silk Saree', quantity: 1, unitPrice: 9200, gstAmount: 1104, totalPrice: 9200 }
    ],
    subtotal: 9200, discount: 0, shippingFee: 0, taxAmount: 1104, totalAmount: 9200,
    paymentMethod: 'COD', paymentStatus: 'PENDING', orderStatus: 'RTO_INITIATED',
    fraudScore: { score: 74, reasons: ['Customer refused delivery at doorstep', 'COD payment declined'], isApproved: false },
    logistics: {
      carrier: 'Xpressbees', carrierCode: 'XPRESSBEES', awbNumber: 'XPB991827364',
      trackingUrl: 'https://shiprocket.co/tracking/XPB991827364', estimatedDelivery: 'RTO in Transit',
      status: 'RTO Initiated', currentLocation: 'Patna Central Hub', weightKg: 0.9, zone: 'Zone B', shippingRate: 46,
      slaAdherence: 'DELAYED'
    },
    createdAt: '2026-10-18T10:45:00.000Z'
  },
  {
    id: 'ord_115',
    orderNumber: 'ODR-2024-8855',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'NORTH',
    customer: {
      name: 'Pooja Shekhawat',
      phone: '+919414012389',
      email: 'pooja.s@jaipur.in',
      address: '12 C-Scheme, Ashok Nagar',
      city: 'Jaipur',
      state: 'Rajasthan',
      region: 'NORTH',
      pincode: '302001'
    },
    items: [
      { productId: 'prod_blue_pottery', title: 'Jaipur Blue Pottery Decorative Plate (10 Inch)', quantity: 2, unitPrice: 1450, gstAmount: 348, totalPrice: 2900 }
    ],
    subtotal: 2900, discount: 0, shippingFee: 0, taxAmount: 348, totalAmount: 2900,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'DELIVERED',
    fraudScore: { score: 4, reasons: ['Intra-city local verified order', 'Prepaid UPI'], isApproved: true },
    logistics: {
      carrier: 'Shadowfax Hyperlocal', carrierCode: 'SHADOWFAX', awbNumber: 'SFX119283746',
      trackingUrl: 'https://shiprocket.co/tracking/SFX119283746', estimatedDelivery: 'Delivered in 3 Hours',
      status: 'Delivered', currentLocation: 'Jaipur Ashok Nagar Local', weightKg: 1.2, zone: 'Intra-City', shippingRate: 40,
      slaAdherence: 'ON_TIME', deliveredAt: '2026-10-15T15:20:00.000Z'
    },
    createdAt: '2026-10-15T11:00:00.000Z'
  },
  {
    id: 'ord_116',
    orderNumber: 'ODR-2024-8856',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'CENTRAL',
    customer: {
      name: 'Nitin Malviya',
      phone: '+919826019283',
      email: 'nitin.malviya@indore.in',
      address: '88 Vijay Nagar Main Road',
      city: 'Indore',
      state: 'Madhya Pradesh',
      region: 'CENTRAL',
      pincode: '452010'
    },
    items: [
      { productId: 'prod_chanderi_saree', title: 'Chanderi Zari Border Pure Silk Saree', quantity: 1, unitPrice: 7400, gstAmount: 888, totalPrice: 7400 }
    ],
    subtotal: 7400, discount: 0, shippingFee: 0, taxAmount: 888, totalAmount: 7400,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'DELIVERED',
    fraudScore: { score: 9, reasons: ['Prepaid UPI verified', 'Active customer'], isApproved: true },
    logistics: {
      carrier: 'Delhivery Express', carrierCode: 'DELHIVERY', awbNumber: 'DEL559182736',
      trackingUrl: 'https://shiprocket.co/tracking/DEL559182736', estimatedDelivery: 'Delivered in 1.8 Days',
      status: 'Delivered', currentLocation: 'Indore Vijay Nagar Delivery Unit', weightKg: 0.6, zone: 'Zone A', shippingRate: 45,
      slaAdherence: 'ON_TIME', deliveredAt: '2026-10-14T12:30:00.000Z'
    },
    createdAt: '2026-10-12T14:30:00.000Z'
  },
  {
    id: 'ord_117',
    orderNumber: 'ODR-2024-8857',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'CENTRAL',
    customer: {
      name: 'Ritu Saxena',
      phone: '+919425019284',
      email: 'ritu.saxena@bhopal.gov.in',
      address: 'E-4 Arera Colony',
      city: 'Bhopal',
      state: 'Madhya Pradesh',
      region: 'CENTRAL',
      pincode: '462016'
    },
    items: [
      { productId: 'prod_bell_metal', title: 'Bastar Bell Metal Handcrafted Candle Stand', quantity: 1, unitPrice: 3100, gstAmount: 372, totalPrice: 3100 }
    ],
    subtotal: 3100, discount: 0, shippingFee: 0, taxAmount: 372, totalAmount: 3100,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'DELIVERED',
    fraudScore: { score: 6, reasons: ['Verified Government Employee ID / UPI'], isApproved: true },
    logistics: {
      carrier: 'BlueDart Air', carrierCode: 'BLUEDART', awbNumber: 'BD772819203',
      trackingUrl: 'https://shiprocket.co/tracking/BD772819203', estimatedDelivery: 'Delivered in 1.4 Days',
      status: 'Delivered', currentLocation: 'Bhopal Arera Colony Unit', weightKg: 0.7, zone: 'Zone A', shippingRate: 64,
      slaAdherence: 'ON_TIME', deliveredAt: '2026-10-09T17:15:00.000Z'
    },
    createdAt: '2026-10-08T09:15:00.000Z'
  },
  {
    id: 'ord_118',
    orderNumber: 'ODR-2024-8858',
    storeId: defaultStoreId,
    channel: 'STOREFRONT',
    region: 'NORTH_EAST',
    customer: {
      name: 'Biplab Debbarma',
      phone: '+919436012938',
      email: 'biplab.d@tripura.in',
      address: 'Colonel Chowmuhani, Palace Compound',
      city: 'Agartala',
      state: 'Tripura',
      region: 'NORTH_EAST',
      pincode: '799001'
    },
    items: [
      { productId: 'prod_bamboo_craft', title: 'Tripura Bamboo Cane Handwoven Basket & Fruit Bowl', quantity: 2, unitPrice: 1200, gstAmount: 288, totalPrice: 2400 }
    ],
    subtotal: 2400, discount: 0, shippingFee: 100, taxAmount: 288, totalAmount: 2500,
    paymentMethod: 'UPI', paymentStatus: 'PAID', orderStatus: 'DELIVERED',
    fraudScore: { score: 8, reasons: ['Verified Prepaid Transaction'], isApproved: true },
    logistics: {
      carrier: 'BlueDart Air', carrierCode: 'BLUEDART', awbNumber: 'BD339182746',
      trackingUrl: 'https://shiprocket.co/tracking/BD339182746', estimatedDelivery: 'Delivered in 2.1 Days',
      status: 'Delivered', currentLocation: 'Agartala Central Air Delivery Node', weightKg: 1.1, zone: 'Zone C', shippingRate: 88,
      slaAdherence: 'ON_TIME', deliveredAt: '2026-10-07T16:00:00.000Z'
    },
    createdAt: '2026-10-05T13:20:00.000Z'
  }
];

// Update data/db.json
const dbPath = 'data/db.json';
if (fs.existsSync(dbPath)) {
  const dbData = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  dbData.orders = (dbData.orders || []).filter(o => o.storeId !== defaultStoreId);
  dbData.orders.push(...ordersToSeed);
  fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf8');
  console.log('Successfully updated data/db.json with 18 orders across all 6 regions and October dates.');
}

// Update src/db/database.ts seedOrdersFleet
let dbCode = fs.readFileSync('src/db/database.ts', 'utf8');
const methodMarker = 'public seedOrdersFleet(): boolean {';
const methodEndMarker = 'return true;\n  }';

const newMethodBody = `public seedOrdersFleet(): boolean {
    const defaultStoreId = 'store_artisan_01';
    const existing = this.orders.filter(o => o.storeId === defaultStoreId);
    if (existing.length >= 18) return false;

    console.log('[Database] Seeding 18 high-velocity orders for ' + defaultStoreId + ' across 6 regions...');
    const ordersToSeed = ${JSON.stringify(ordersToSeed, null, 4)};

    this.orders = this.orders.filter(o => o.storeId !== defaultStoreId);
    this.orders.push(...(ordersToSeed as any));
    return true;
  }`;

if (dbCode.includes(methodMarker)) {
  const startIdx = dbCode.indexOf(methodMarker);
  const endIdx = dbCode.indexOf(methodEndMarker, startIdx);
  if (endIdx !== -1) {
    dbCode = dbCode.substring(0, startIdx) + newMethodBody + dbCode.substring(endIdx + methodEndMarker.length);
    fs.writeFileSync('src/db/database.ts', dbCode, 'utf8');
    console.log('Successfully updated src/db/database.ts seedOrdersFleet');
  }
}

