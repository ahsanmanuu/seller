const fs = require('fs');

let code = fs.readFileSync('src/db/database.ts', 'utf8');

const fleetMethod = `  public seedOrdersFleet(): boolean {
    const defaultStoreId = 'store_artisan_01';
    const existing = this.orders.filter(o => o.storeId === defaultStoreId);
    if (existing.length >= 10) return false;

    console.log('[Database] Seeding high-velocity order & logistics fleet for ' + defaultStoreId + '...');
    const now = new Date();

    const ordersToSeed = [
      {
        id: 'ord_101',
        orderNumber: 'ODR-2024-8841',
        storeId: defaultStoreId,
        channel: 'STOREFRONT',
        customer: {
          name: 'Aarav Deshmukh',
          phone: '+919822011223',
          email: 'aarav@gmail.com',
          address: 'Flat 402, Lotus Towers, Andheri West',
          city: 'Mumbai',
          state: 'Maharashtra',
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
            { status: 'CONFIRMED', title: 'Order Confirmed', location: 'Jaipur Hub', timestamp: new Date(Date.now() - 3600000*2).toISOString(), note: 'Payment verified via Razorpay UPI' },
            { status: 'PACKED', title: 'Quality Audited & Packed', location: 'Jaipur Warehouse B-12', timestamp: new Date(Date.now() - 3600000).toISOString(), note: 'Weight: 0.85kg volumetric verified' },
            { status: 'AWB_GENERATED', title: 'Air Waybill Generated', location: 'Shiprocket Dispatch Node', timestamp: new Date().toISOString(), note: 'BlueDart Air flight routing reserved' }
          ]
        },
        gstInvoice: { invoiceNumber: 'INV-2024-8841', irn: '98a123fbc09d8e411b0024921938fa', cgst: 190.6, sgst: 190.6, igst: 0, generatedAt: now.toISOString() },
        createdAt: new Date(Date.now() - 3600000 * 3).toISOString()
      },
      {
        id: 'ord_102',
        orderNumber: 'ODR-2024-8842',
        storeId: defaultStoreId,
        channel: 'STOREFRONT',
        customer: {
          name: 'Sneha Kulkarni',
          phone: '+919871122334',
          email: 'sneha.kulkarni@outlook.com',
          address: 'B-704, Rohan Mithila, Viman Nagar',
          city: 'Pune',
          state: 'Maharashtra',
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
            { status: 'CONFIRMED', title: 'Order Verified', location: 'Jaipur Hub', timestamp: new Date(Date.now() - 86400000).toISOString() },
            { status: 'DISPATCHED', title: 'Departed Origin Hub', location: 'Jaipur Sort Center', timestamp: new Date(Date.now() - 64800000).toISOString() },
            { status: 'IN_TRANSIT', title: 'Arrived at Transit Hub', location: 'Pune Central Sort Facility', timestamp: new Date(Date.now() - 14400000).toISOString(), note: 'Sorted for morning delivery run' }
          ]
        },
        gstInvoice: { invoiceNumber: 'INV-2024-8842', irn: '12b456fbc09d8e411b0024921938fa', cgst: 583.3, sgst: 583.3, igst: 0, generatedAt: new Date(Date.now() - 86400000).toISOString() },
        createdAt: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: 'ord_103',
        orderNumber: 'ODR-2024-8843',
        storeId: defaultStoreId,
        channel: 'ONDC',
        customer: {
          name: 'Rajesh Nair',
          phone: '+919845122910',
          email: 'rajesh.nair@corp.com',
          address: '42, 12th Main Road, Indiranagar',
          city: 'Bengaluru',
          state: 'Karnataka',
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
            { status: 'CONFIRMED', title: 'ONDC Order Broadcast Received', location: 'Jaipur Hub', timestamp: new Date(Date.now() - 172800000).toISOString() },
            { status: 'DISPATCHED', title: 'Handed to Air Linehaul', location: 'Delhi Airport Hub', timestamp: new Date(Date.now() - 86400000).toISOString() },
            { status: 'OUT_FOR_DELIVERY', title: 'Out for Delivery with Courier Rider', location: 'Indiranagar Local Station', timestamp: new Date(Date.now() - 7200000).toISOString(), note: 'Delivery Executive: Santosh Gowda (+91 98451 90812)' }
          ]
        },
        createdAt: new Date(Date.now() - 172800000).toISOString()
      },
      {
        id: 'ord_104',
        orderNumber: 'ODR-2024-8844',
        storeId: defaultStoreId,
        channel: 'WHATSAPP',
        customer: {
          name: 'Ananya Sen',
          phone: '+919830044556',
          email: 'ananya.sen@kolkata.org',
          address: '77 Ballygunge Circular Road, 3rd Floor',
          city: 'Kolkata',
          state: 'West Bengal',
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
          slaAdherence: 'ON_TIME', deliveredAt: new Date(Date.now() - 28800000).toISOString(),
          trackingTimeline: [
            { status: 'PICKED_UP', title: 'Picked up from Artisan Workshop', location: 'Jaipur Hub', timestamp: new Date(Date.now() - 172800000).toISOString() },
            { status: 'IN_TRANSIT', title: 'Airport Linehaul Transfer', location: 'Kolkata Airport Cargo Hub', timestamp: new Date(Date.now() - 86400000).toISOString() },
            { status: 'DELIVERED', title: 'Successfully Delivered to Customer', location: 'Kolkata Consignee Address', timestamp: new Date(Date.now() - 28800000).toISOString(), note: 'Signed by: Ananya Sen (OTP: 8841)' }
          ]
        },
        createdAt: new Date(Date.now() - 172800000).toISOString()
      },
      {
        id: 'ord_105',
        orderNumber: 'ODR-2024-8845',
        storeId: defaultStoreId,
        channel: 'STOREFRONT',
        customer: {
          name: 'Mohit Aggarwal',
          phone: '+919818833445',
          email: 'mohit.agg@techfirm.in',
          address: 'Villa 14, DLF Phase 1, Sector 26',
          city: 'Gurugram',
          state: 'Haryana',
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
            { status: 'OUT_FOR_DELIVERY', title: 'Out for Delivery', location: 'Gurugram Delivery Unit', timestamp: new Date(Date.now() - 14400000).toISOString() },
            { status: 'NDR_RAISED', title: 'Delivery Failed - Consignee Unavailable', location: 'Consignee Gate', timestamp: new Date(Date.now() - 7200000).toISOString(), note: 'Door locked. Auto-WhatsApp verification triggered.' }
          ],
          ndrDetails: {
            reason: 'Consignee unavailable at address (Door locked)',
            reportedAt: new Date(Date.now() - 7200000).toISOString(),
            attemptsCount: 1,
            actionStatus: 'PENDING_SELLER_ACTION',
            nextAttemptDate: new Date(Date.now() + 86400000).toISOString()
          }
        },
        createdAt: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: 'ord_106',
        orderNumber: 'ODR-2024-8846',
        storeId: defaultStoreId,
        channel: 'INSTAGRAM',
        customer: {
          name: 'Vikramaditya Verma',
          phone: '+919415011992',
          email: 'vikram.verma@lawfirm.in',
          address: '4/18 Gomti Nagar, Near Manoj Pandey Chauraha',
          city: 'Lucknow',
          state: 'Uttar Pradesh',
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
            { status: 'PACKED', title: 'Packaged & Manifested', location: 'Jaipur Hub', timestamp: new Date(Date.now() - 7200000).toISOString(), note: 'Manifest #MNF-9921 generated' }
          ]
        },
        createdAt: new Date(Date.now() - 14400000).toISOString()
      },
      {
        id: 'ord_107',
        orderNumber: 'ODR-2024-8847',
        storeId: defaultStoreId,
        channel: 'STOREFRONT',
        customer: {
          name: 'Meera Nambiar',
          phone: '+919447012345',
          email: 'meera.nambiar@kerala.org',
          address: '18 Panampilly Nagar Main Road',
          city: 'Kochi',
          state: 'Kerala',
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
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
      },
      {
        id: 'ord_108',
        orderNumber: 'ODR-2024-8848',
        storeId: defaultStoreId,
        channel: 'STOREFRONT',
        customer: {
          name: 'Harpreet Singh',
          phone: '+919814099881',
          email: 'harpreet.s@punjab.in',
          address: '72 Model Town Extension',
          city: 'Ludhiana',
          state: 'Punjab',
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
          slaAdherence: 'ON_TIME', deliveredAt: new Date(Date.now() - 86400000).toISOString()
        },
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString()
      },
      {
        id: 'ord_109',
        orderNumber: 'ODR-2024-8849',
        storeId: defaultStoreId,
        channel: 'STOREFRONT',
        customer: {
          name: 'Rohini Chhabra',
          phone: '+919876044321',
          email: 'rohini.c@chandigarh.org',
          address: 'House 512, Sector 18-B',
          city: 'Chandigarh',
          state: 'Chandigarh',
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
        createdAt: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: 'ord_110',
        orderNumber: 'ODR-2024-8850',
        storeId: defaultStoreId,
        channel: 'ONDC',
        customer: {
          name: 'Deepanker Roy',
          phone: '+919864011223',
          email: 'deepanker.roy@assam.gov.in',
          address: 'B-12 Zoo Road, Tiniali, Near State Bank',
          city: 'Guwahati',
          state: 'Assam',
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
            reportedAt: new Date(Date.now() - 18000000).toISOString(),
            attemptsCount: 1,
            actionStatus: 'PENDING_SELLER_ACTION',
            nextAttemptDate: new Date(Date.now() + 86400000).toISOString()
          }
        },
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
      },
      {
        id: 'ord_111',
        orderNumber: 'ODR-2024-8851',
        storeId: defaultStoreId,
        channel: 'STOREFRONT',
        customer: {
          name: 'Fatima Sheikh',
          phone: '+919849011928',
          email: 'fatima.sheikh@hyderabad.in',
          address: 'Plot 88, Road No. 36, Jubilee Hills',
          city: 'Hyderabad',
          state: 'Telangana',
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
        createdAt: new Date(Date.now() - 7200000).toISOString()
      },
      {
        id: 'ord_112',
        orderNumber: 'ODR-2024-8852',
        storeId: defaultStoreId,
        channel: 'STOREFRONT',
        customer: {
          name: 'Suresh Patel',
          phone: '+919825012345',
          email: 'suresh.patel@gujarat.com',
          address: '401 Shivam Arcade, Bodakdev',
          city: 'Ahmedabad',
          state: 'Gujarat',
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
        createdAt: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: 'ord_113',
        orderNumber: 'ODR-2024-8853',
        storeId: defaultStoreId,
        channel: 'STOREFRONT',
        customer: {
          name: 'Kavita Reddy',
          phone: '+919840019283',
          email: 'kavita.reddy@chennai.org',
          address: '14 TTK Road, Alwarpet',
          city: 'Chennai',
          state: 'Tamil Nadu',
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
          slaAdherence: 'ON_TIME', deliveredAt: new Date(Date.now() - 86400000 * 2).toISOString()
        },
        createdAt: new Date(Date.now() - 86400000 * 4).toISOString()
      },
      {
        id: 'ord_114',
        orderNumber: 'ODR-2024-8854',
        storeId: defaultStoreId,
        channel: 'WHATSAPP',
        customer: {
          name: 'Alok Mishra',
          phone: '+919431019283',
          email: 'alok.mishra@bihar.org',
          address: 'Flat 201, Kankarbagh Main Road',
          city: 'Patna',
          state: 'Bihar',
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
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString()
      }
    ];

    // Remove old single order if present to replace with comprehensive fleet
    this.orders = this.orders.filter(o => o.storeId !== defaultStoreId);
    this.orders.push(...(ordersToSeed as any));
    return true;
  }
`;

// Find where to insert method: before the last closing brace of class Database
const lastClassEnd = code.lastIndexOf('}');
code = code.substring(0, lastClassEnd) + '\n' + fleetMethod + '\n}\n\nexport const db = new Database();\n';

// In loadOrSeed, ensure seedOrdersFleet is executed
code = code.replace('this.syncCategoriesFromStores();', 'this.seedOrdersFleet();\n        this.syncCategoriesFromStores();');

fs.writeFileSync('src/db/database.ts', code, 'utf8');
console.log('Successfully injected seedOrdersFleet into src/db/database.ts');

