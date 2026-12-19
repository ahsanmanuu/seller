'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatPrice } from '@/components/registry/helpers';

interface OrderItemDetail {
  id: string;
  productId: string;
  quantity: number;
  price: number;
  product?: {
    id: string;
    name: string;
    category: string;
    images?: string;
  } | null;
}

interface ShippingAddressDetail {
  recipientName?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  street?: string;
  landmark?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  pincode?: string;
  country?: string;
}

interface OrderRecord {
  id: string;
  orderNumber?: string;
  awb?: string;
  customerName: string;
  email: string;
  phone?: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  total: number;
  currency: string;
  shippingAddress?: ShippingAddressDetail | null;
  createdAt: string;
  items?: OrderItemDetail[];
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');

  // Detail Modal / Drawer State
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [updating, setUpdating] = useState(false);

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/data/orders');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setOrders(data.data);
      }
    } catch (err) {
      console.warn('Failed to fetch orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    // Silent realtime refresh: seller/buyer status changes appear without reload
    const timer = setInterval(() => {
      if (!document.hidden) fetchOrders();
    }, 30000);
    const onRt = () => { if (!document.hidden) fetchOrders(); };
    window.addEventListener('sellerhub:realtime', onRt);
    return () => {
      clearInterval(timer);
      window.removeEventListener('sellerhub:realtime', onRt);
    };
  }, []);

  const handleUpdateStatus = async (
    orderId: string,
    updates: { status?: string; paymentStatus?: string; fulfillmentStatus?: string }
  ) => {
    setUpdating(true);
    try {
      const res = await fetch('/api/data/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, ...updates }),
      });
      const data = await res.json();
      if (data.success) {
        setOrders((prev) =>
          prev.map((ord) => (ord.id === orderId ? { ...ord, ...updates } : ord))
        );
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder((prev) => (prev ? { ...prev, ...updates } : null));
        }
      } else {
        alert(data.error || 'Failed to update order status');
      }
    } catch (err: any) {
      alert(`Error updating order: ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      !searchQuery ||
      o.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.email.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === 'All' || o.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesPayment =
      paymentFilter === 'All' || o.paymentStatus.toLowerCase() === paymentFilter.toLowerCase();

    return matchesSearch && matchesStatus && matchesPayment;
  });

  const totalRevenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
  const pendingFulfillment = orders.filter((o) => o.fulfillmentStatus === 'unfulfilled').length;

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 p-6 md:p-8">
      <style jsx>{`
        /* Admin Orders Page - Grid/Flex Child Overflow Protection */
        .min-h-screen {
          min-width: 0 !important;
        }
        .max-w-7xl {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .space-y-6 > * {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .flex, .grid {
          min-width: 0 !important;
        }
        .flex > *, .grid > * {
          min-width: 0;
        }
        section, div, p, span, h1, h2, h3, label, input, button, td, th {
          overflow-wrap: break-word;
          word-break: normal;
        }
        .space-y-4 > *, .space-y-6 > * {
          min-width: 0 !important;
        }
        .grid.grid-cols-2, .grid.grid-cols-4 {
          min-width: 0 !important;
        }
        @media (max-width: 1023px) {
          .flex.flex-wrap, .grid {
            gap: 1rem !important;
          }
          .grid.grid-cols-2, .grid.grid-cols-4 {
            gap: 1rem !important;
          }
        }
        @media (max-width: 767px) {
          .flex.flex-wrap, .grid {
            gap: 0.75rem !important;
          }
          .grid.grid-cols-2, .grid.grid-cols-4 {
            gap: 0.75rem !important;
          }
          .p-4, .p-6 {
            padding: 1rem !important;
          }
        }
      `}</style>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <Link href="/" className="hover:text-white">Home</Link>
              <span>/</span>
              <span className="text-emerald-400">Admin</span>
              <span>/</span>
              <span>Orders & Fulfillment</span>
            </div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <span>📋</span> Customer Orders & Receipts
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Transaction fulfillment and dispatch tracking. Connected to cart, checkout, and customer notification layers.
            </p>
          </div>
          <Link
            href="/builder"
            className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-semibold transition"
          >
            ← Back to Studio Builder
          </Link>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[11px] text-slate-400 uppercase font-semibold">Total Orders</div>
            <div className="text-2xl font-bold text-white mt-1">{orders.length}</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[11px] text-slate-400 uppercase font-semibold">Total Revenue</div>
            <div className="text-2xl font-bold text-emerald-400 mt-1 font-mono">
              {formatPrice(totalRevenue, 'INR')}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[11px] text-slate-400 uppercase font-semibold">Pending Dispatch</div>
            <div className="text-2xl font-bold text-amber-400 mt-1">{pendingFulfillment}</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[11px] text-slate-400 uppercase font-semibold">Delivered Success</div>
            <div className="text-2xl font-bold text-purple-400 mt-1">
              {orders.filter((o) => o.status === 'delivered').length}
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex-1 w-full md:w-auto relative">
            <span className="absolute left-3 top-2.5 text-slate-500 text-xs">🔍</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order ID, customer name, or email..."
              className="w-full pl-8 pr-4 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-emerald-500 transition"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="All">All Order Statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="All">All Payments</option>
              <option value="paid">Paid</option>
              <option value="pending">Payment Pending</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
        </div>

        {/* Orders Table */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 overflow-x-auto shadow-xl">
          {loading ? (
            <div className="p-12 text-center text-slate-400">Loading orders...</div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-16 text-center text-slate-400">
              <span className="text-3xl block mb-2">📋</span>
              <p className="font-semibold text-slate-300">No orders found</p>
              <p className="text-xs text-slate-500 mt-1">Orders placed via storefront checkout will appear here.</p>
            </div>
          ) : (
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="bg-slate-900/80 text-[10px] text-slate-400 uppercase font-semibold border-b border-slate-800">
                <tr>
                  <th className="p-3.5">Order ID</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Amount</th>
                  <th className="p-3.5">Payment</th>
                  <th className="p-3.5">Fulfillment</th>
                  <th className="p-3.5">Order Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-3.5 font-mono text-emerald-400 font-bold">
                      {o.id}
                    </td>
                    <td className="p-3.5">
                      <span className="font-semibold text-slate-100 block">{o.customerName}</span>
                      <span className="text-slate-400 text-[11px]">{o.email}</span>
                    </td>
                    <td className="p-3.5 font-mono font-bold text-white">
                      {formatPrice(o.total, o.currency)}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${o.paymentStatus === 'paid'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : o.paymentStatus === 'refunded'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}
                      >
                        {o.paymentStatus}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${o.fulfillmentStatus === 'fulfilled'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}
                      >
                        {o.fulfillmentStatus}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-medium capitalize">
                        {o.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => setSelectedOrder(o)}
                        className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[11px] transition"
                      >
                        View Details →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Order Detail Modal / Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-2xl bg-[#0F172A] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Order Receipt:</span>
                  <span className="font-mono text-emerald-400">{selectedOrder.id}</span>
                </h2>
                <span className="text-[10px] text-slate-400">
                  Customer: {selectedOrder.customerName} ({selectedOrder.email}
                  {(selectedOrder.phone || selectedOrder.shippingAddress?.phone)
                    ? ` • ${selectedOrder.phone || selectedOrder.shippingAddress?.phone}`
                    : ''}
                  )
                </span>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-slate-400 hover:text-white text-lg leading-none"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Status Update Controls */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold text-[10px] uppercase">
                    Order Status
                  </label>
                  <select
                    disabled={updating}
                    value={selectedOrder.status}
                    onChange={(e) =>
                      handleUpdateStatus(selectedOrder.id, { status: e.target.value })
                    }
                    className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold text-[10px] uppercase">
                    Payment Status
                  </label>
                  <select
                    disabled={updating}
                    value={selectedOrder.paymentStatus}
                    onChange={(e) =>
                      handleUpdateStatus(selectedOrder.id, { paymentStatus: e.target.value })
                    }
                    className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold text-[10px] uppercase">
                    Fulfillment
                  </label>
                  <select
                    disabled={updating}
                    value={selectedOrder.fulfillmentStatus}
                    onChange={(e) =>
                      handleUpdateStatus(selectedOrder.id, { fulfillmentStatus: e.target.value })
                    }
                    className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-white outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="unfulfilled">Unfulfilled</option>
                    <option value="processing">Processing (Quality Pass)</option>
                    <option value="fulfilled">Fulfilled</option>
                    <option value="shipped">Shipped / Dispatched</option>
                    <option value="out_for_delivery">Out for Delivery</option>
                    <option value="delivered">Delivered</option>
                  </select>
                </div>
              </div>

              {/* Verified Shipping Destination */}
              {selectedOrder.shippingAddress && (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[11px] uppercase tracking-wider text-slate-400">
                      Delivery Destination
                    </span>
                    {selectedOrder.awb && (
                      <span className="font-mono text-[10px] text-emerald-400 font-semibold">
                        AWB: {selectedOrder.awb}
                      </span>
                    )}
                  </div>
                  <div className="text-slate-200 font-semibold">
                    {selectedOrder.shippingAddress.recipientName || selectedOrder.customerName}
                  </div>
                  <div className="text-slate-400">
                    {selectedOrder.shippingAddress.addressLine1 || selectedOrder.shippingAddress.street || ''}
                    {selectedOrder.shippingAddress.landmark ? `, ${selectedOrder.shippingAddress.landmark}` : ''}
                  </div>
                  <div className="text-slate-400">
                    {[
                      selectedOrder.shippingAddress.city,
                      selectedOrder.shippingAddress.state,
                    ]
                      .filter(Boolean)
                      .join(', ')}{' '}
                    {(selectedOrder.shippingAddress.postalCode || selectedOrder.shippingAddress.pincode) && (
                      <span className="font-mono text-slate-200 font-semibold">
                        - {selectedOrder.shippingAddress.postalCode || selectedOrder.shippingAddress.pincode}
                      </span>
                    )}
                  </div>
                  {(selectedOrder.phone || selectedOrder.shippingAddress.phone) && (
                    <div className="text-[11px] text-slate-400">
                      Phone: {selectedOrder.phone || selectedOrder.shippingAddress.phone}
                    </div>
                  )}
                </div>
              )}

              {/* Order Items List */}
              <div className="space-y-2">
                <span className="font-bold text-[11px] uppercase tracking-wider text-slate-400 block">
                  Purchased Items ({(selectedOrder.items || []).length})
                </span>
                <div className="border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800 bg-slate-950">
                  {(selectedOrder.items || []).length === 0 ? (
                    <div className="p-4 text-center text-slate-500">
                      Standard Heritage Masterpiece item attached to receipt.
                    </div>
                  ) : (
                    (selectedOrder.items || []).map((item, idx) => (
                      <div key={idx} className="p-3 flex items-center justify-between">
                        <div>
                          <span className="font-semibold text-slate-200 block">
                            {item.product?.name || `Product ID: ${item.productId}`}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            Quantity: {item.quantity} unit(s)
                          </span>
                        </div>
                        <span className="font-mono font-bold text-emerald-400">
                          {formatPrice(item.price * item.quantity, selectedOrder.currency)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Total Summary */}
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex justify-between items-center font-mono">
                <span className="font-semibold text-slate-300">Total Settled Value:</span>
                <span className="text-base font-bold text-emerald-400">
                  {formatPrice(selectedOrder.total, selectedOrder.currency)}
                </span>
              </div>
            </div>

            <div className="px-6 py-3 border-t border-slate-800 bg-slate-900/60 flex justify-end">
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs"
              >
                Close Drawer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
