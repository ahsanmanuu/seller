import { getOrderDelivery } from './order-delivery-service';

// Shared invoice builder used by buyer, seller, and admin surfaces.
// Invoice numbers are persisted at order creation going forward
// (delivery-meta store); historical orders get a deterministic number
// derived from the order number so generation is always automatic.

export interface InvoiceData {
  invoiceNumber: string;
  invoiceGeneratedAt: string | null;
  orderId: string;
  orderNumber: string;
  placedAt: string | null;
  storeId: string;
  storeName: string;
  buyer: { name: string; email: string; phone: string };
  address: {
    recipientName: string;
    phone: string;
    lines: string[];
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  items: Array<{ title: string; quantity: number; price: number; amount: number }>;
  subtotal: number;
  discount: number;
  promoCode: string;
  paymentMethod: string;
  paymentStatus: string;
  total: number;
  currency: string;
  awb: string;
  status: string;
  fulfillmentStatus: string;
}

export function deriveInvoiceNumber(order: any, persisted?: string | null): string {
  if (persisted) return persisted;
  const digits = String(order?.orderNumber || order?.id || '').replace(/\D/g, '');
  return `INV-2026-${(digits || '000000').padStart(6, '0').slice(-6)}`;
}

export function buildInvoice(order: any, storeName?: string): InvoiceData {
  const delivery = order?.id ? getOrderDelivery(order.id) : null;
  const items = (Array.isArray(order?.items) ? order.items : []).map((it: any) => {
    const price = Number(it.price || it.product?.price || 0);
    const quantity = Number(it.quantity || 1);
    return {
      title: it.product?.name || it.name || it.productId || 'Product',
      quantity,
      price,
      amount: price * quantity,
    };
  });
  const derivedSubtotal = items.reduce((s: number, it: any) => s + it.amount, 0);
  const total = Number(order?.total || 0);
  const discount = delivery?.discount !== undefined ? Number(delivery.discount) : Math.max(0, derivedSubtotal - total);
  const addr = order?.shippingAddress || {};
  return {
    invoiceNumber: deriveInvoiceNumber(order, delivery?.invoiceNumber),
    invoiceGeneratedAt: delivery?.invoiceGeneratedAt || (order?.createdAt ? String(order.createdAt) : null),
    orderId: order?.id || '',
    orderNumber: order?.orderNumber || order?.id || '',
    placedAt: order?.createdAt ? String(order.createdAt) : null,
    storeId: order?.storeId || '',
    storeName: storeName || String(order?.storeId || 'SellerHub Store'),
    buyer: {
      name: order?.customerName || addr.recipientName || '',
      email: order?.email || '',
      phone: order?.phone || addr.phone || '',
    },
    address: {
      recipientName: addr.recipientName || order?.customerName || '',
      phone: addr.phone || order?.phone || '',
      lines: [addr.addressLine1 || addr.street || '', addr.addressLine2 || ''].filter(Boolean),
      city: addr.city || '',
      state: addr.state || '',
      postalCode: addr.postalCode || addr.pincode || '',
      country: addr.country || 'India',
    },
    items,
    subtotal: delivery?.subtotal !== undefined ? Number(delivery.subtotal) : derivedSubtotal,
    discount,
    promoCode: delivery?.promoCode || (discount > 0 && derivedSubtotal >= 999 ? 'DIWALI30' : ''),
    paymentMethod:
      delivery?.paymentMethod ||
      (String(order?.paymentStatus || '').toLowerCase() === 'pending' ? 'Cash on Delivery' : 'Online payment (UPI/Card)'),
    paymentStatus: order?.paymentStatus || 'pending',
    total,
    currency: order?.currency || 'INR',
    awb: delivery?.awb || order?.awb || '',
    status: order?.status || '',
    fulfillmentStatus: order?.fulfillmentStatus || '',
  };
}

export async function resolveStoreNameMap(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const { prisma } = await import('../prisma');
    const stores = await prisma.store.findMany({ select: { id: true, slug: true, name: true } });
    for (const s of stores as any[]) {
      if (s.id) map.set(String(s.id), s.name);
      if (s.slug) map.set(String(s.slug), s.name);
    }
  } catch {}
  return map;
}

export function storeNameFor(map: Map<string, string>, order: any): string {
  return (
    map.get(String(order?.storeId || '')) ||
    map.get(String(order?.storeId || '').replace(/^store_/, '')) ||
    String(order?.storeId || 'SellerHub Store')
  );
}

/**
 * Resolves an invoiceable target (an e-commerce order OR a seller plan subscription transaction)
 * for SuperAdmin invoice preview and email dispatch.
 */
export async function resolveAdminInvoiceTarget(ref: string): Promise<any | null> {
  const cleanRef = String(ref || '').trim();
  if (!cleanRef) return null;

  const { ordersService } = await import('./orders');
  const orders = (await ordersService.list().catch(() => [] as any[])) as any[];
  const orderMatch = orders.find((o) => o.id === cleanRef || o.orderNumber === cleanRef);
  if (orderMatch) return orderMatch;

  const { listMergedWalletAdjustmentsForAdmin, isPlanSubscriptionWalletTxn } = await import('./wallet-service');
  const adjustments = await listMergedWalletAdjustmentsForAdmin().catch(() => []);
  const sub = adjustments.find(
    (t) =>
      isPlanSubscriptionWalletTxn(t) &&
      (t.id === cleanRef || t.referenceId === cleanRef || t.utr === cleanRef)
  );
  if (!sub) return null;

  const { getStoreKyc } = await import('./kyc-service');
  const kyc = await getStoreKyc(sub.storeId).catch(() => null);
  const amountPaise = Math.round(Math.max(0, Number(sub.grossInr || 0)) * 100);

  return {
    id: sub.id,
    orderNumber: sub.referenceId || sub.id,
    storeId: sub.storeId,
    customerName: kyc?.owner?.fullName || kyc?.storeName || sub.storeId,
    email: kyc?.owner?.email || '',
    phone: kyc?.owner?.phone || '',
    status: 'confirmed',
    paymentStatus: 'paid',
    fulfillmentStatus: 'active',
    total: amountPaise,
    currency: 'INR',
    shippingAddress: {
      recipientName: kyc?.owner?.fullName || kyc?.storeName || sub.storeId,
      phone: kyc?.owner?.phone || '',
      addressLine1: sub.subtitle || 'SellerHub Subscription Plan',
      city: kyc?.locations?.[0]?.city || '',
      state: kyc?.locations?.[0]?.state || '',
      postalCode: kyc?.locations?.[0]?.pincode || '',
      country: kyc?.locations?.[0]?.country || 'India',
    },
    items: [
      {
        productId: sub.referenceId,
        name: `${sub.title || 'Plan Subscription'} — ${sub.subtitle || ''}`.trim(),
        quantity: 1,
        price: amountPaise,
      },
    ],
    createdAt: sub.createdAt,
    updatedAt: sub.createdAt,
  };
}
