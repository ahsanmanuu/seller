'use client';

import React, { useEffect, useState } from 'react';
import { usePreviewCommerceStore } from '@/stores/preview-commerce-store';
import { useBuyerAuthStore } from '@/stores/buyer-auth-store';
import { formatPrice } from '@/components/registry/helpers';

export const LiveCartSummary: React.FC<{
  nodeId: string;
  title?: string;
  emptyCartMessage?: string;
  checkoutButtonText?: string;
  customStyle?: React.CSSProperties;
  onNavigate?: (target: string) => void;
}> = ({
  nodeId,
  title = 'Your Selected Artifacts',
  emptyCartMessage = 'Your shopping bag is currently empty',
  checkoutButtonText = 'Proceed to Secure Checkout →',
  customStyle,
  onNavigate,
}) => {
  const { cart, updateCartQuantity, removeFromCart } = usePreviewCommerceStore();
  const subtotalPaise = cart.reduce((sum, i) => sum + (Number(i.price) || 0) * (i.quantity || 1), 0);

  return (
    <div
      data-component-id={nodeId}
      data-component-type="cart-summary"
      data-sovereign-id={nodeId}
      data-sovereign-type="cart-summary"
      style={customStyle}
      className="cart-page-container w-full max-w-6xl mx-auto p-3 sm:p-6 overflow-x-hidden mb-12"
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-slate-800 gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">COMMERCE PIPELINE</span>
          <h1 className="font-heading text-xl sm:text-3xl font-bold text-white">{title}</h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate?.('shop.html')}
          className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
        >
          ← Continue Browsing Artifacts
        </button>
      </div>

      {cart.length === 0 ? (
        <div className="mt-8 p-10 rounded-3xl border border-slate-800 bg-slate-900/60 text-center space-y-3">
          <div className="text-3xl">🛍️</div>
          <h3 className="text-base font-bold text-white">{emptyCartMessage}</h3>
          <button
            type="button"
            onClick={() => onNavigate?.('shop.html')}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Browse Catalog
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 divide-y divide-slate-800/70">
            {cart.map((item) => (
              <div key={item.productId} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-16 h-16 rounded-xl bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <span>🏺</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-sm text-white truncate">{item.name}</h4>
                    <p className="text-xs text-slate-400">{item.category || 'Handcrafted'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-950">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                      className="px-2.5 py-1 text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      −
                    </button>
                    <span className="px-2.5 text-xs font-mono text-white">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                      className="px-2.5 py-1 text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <span className="font-mono font-bold text-emerald-400 text-sm">
                    {formatPrice((Number(item.price) || 0) * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId)}
                    className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Order Summary</h3>
            <div className="flex justify-between text-xs text-slate-300">
              <span>Subtotal</span>
              <span className="font-mono font-bold text-white">{formatPrice(subtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-300">
              <span>Shipping</span>
              <span className="text-emerald-400 font-semibold">FREE</span>
            </div>
            <div className="border-t border-slate-800 pt-3 flex justify-between text-sm font-bold text-white">
              <span>Total</span>
              <span className="font-mono text-emerald-400">{formatPrice(subtotalPaise)}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('checkout.html')}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              {checkoutButtonText}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const LiveCheckoutSummary: React.FC<{
  nodeId: string;
  storeId: string;
  title?: string;
  taxLabel?: string;
  shippingGuarantee?: string;
  allowMapPicker?: boolean;
  showBillingToggle?: boolean;
  showUpsells?: boolean;
  upsellsTitle?: string;
  customStyle?: React.CSSProperties;
  onNavigate?: (target: string) => void;
  requireAuth?: boolean;
}> = ({
  nodeId,
  storeId,
  title = 'Review & Place Order',
  taxLabel = 'Taxes Included',
  shippingGuarantee = 'Insured Courier Delivery Guarantee',
  allowMapPicker = true,
  showBillingToggle = true,
  showUpsells = true,
  upsellsTitle = 'Recommended for You',
  customStyle,
  onNavigate,
  requireAuth = true,
}) => {
  const { cart, clearCart, showToast, lastConfirmedOrder, setLastConfirmedOrder } = usePreviewCommerceStore();
  const { user, token, isAuthenticated, openAuthModal } = useBuyerAuthStore();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'cod' | 'wallet'>('upi');
  const [sellerGateways, setSellerGateways] = useState<any[]>([]);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string>('direct_upi');
  const [supportedMethods, setSupportedMethods] = useState<string[]>(['upi', 'cards', 'cod', 'wallets']);
  const [checkoutUpiVpa, setCheckoutUpiVpa] = useState<string>('');
  const [pinNote, setPinNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const confirmedOrder = lastConfirmedOrder;
  const [gettingLocation, setGettingLocation] = useState(false);
  const [locationSupported, setLocationSupported] = useState(false);

  useEffect(() => {
    if (!storeId) return;
    fetch(`/api/buyer/payment-gateways?storeId=${encodeURIComponent(storeId)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.success && Array.isArray(d.enabledGateways)) {
          setSellerGateways(d.enabledGateways);
          if (Array.isArray(d.supportedMethods) && d.supportedMethods.length > 0) {
            setSupportedMethods(d.supportedMethods);
          }
          if (d.checkoutUpiVpa) setCheckoutUpiVpa(String(d.checkoutUpiVpa));
          const prepaid = d.enabledGateways.filter((g: any) => g.id !== 'cod');
          if (prepaid[0]?.id) setSelectedGatewayId(prepaid[0].id);
        }
      })
      .catch(() => {});
  }, [storeId]);

  useEffect(() => {
    if (user) {
      if (!name) setName(user.name || '');
      if (!email) setEmail(user.email || '');
      if (!phone) setPhone(user.phone || '');
    }
  }, [user, name, email, phone]);

  // Live 6-digit PIN lookup
  useEffect(() => {
    const clean = postalCode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setPinNote('');
      return;
    }
    fetch(`/api/pincode?pin=${clean}`)
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json?.data) {
          if (json.data.city) setCity(json.data.city);
          if (json.data.state) setStateVal(json.data.state);
          setPinNote(`Deliverable (${json.data.etaDays || '2-4 Days'})`);
        }
      })
      .catch(() => {});
  }, [postalCode]);

  const subtotalPaise = cart.reduce((sum, i) => sum + (Number(i.price) || 0) * (i.quantity || 1), 0);

  // GPS Location Handler
  const handleGetCurrentLocation = async () => {
    if (!navigator.geolocation) {
      setLocationSupported(false);
      setFormError('GPS not supported in this browser');
      return;
    }
    setLocationSupported(true);
    setGettingLocation(true);
    setFormError(null);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      });
      const { latitude, longitude } = position.coords;
      // Reverse geocode using a free API
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`);
      const data = await response.json();
      if (data.address) {
        const addr = data.address;
        if (addr.road || addr.street || addr.pedestrian) {
          setStreet(`${addr.house_number || ''} ${addr.road || addr.street || addr.pedestrian || ''}`.trim());
        }
        if (addr.suburb || addr.neighbourhood || addr.village) {
          // Could add to landmark if needed
        }
        if (addr.city || addr.town || addr.village) {
          setCity(addr.city || addr.town || addr.village || '');
        }
        if (addr.state) {
          setStateVal(addr.state);
        }
        if (addr.postcode) {
          setPostalCode(addr.postcode.replace(/\s+/g, ''));
        }
        if (addr.country_code) {
          // Country is India by default
        }
      }
      setFormError(null);
      showToast('Location filled from GPS');
    } catch (err: any) {
      setFormError('Could not get location. Please fill address manually.');
    } finally {
      setGettingLocation(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    
    // Check authentication requirement
    if (requireAuth && !isAuthenticated) {
      setFormError('Please sign in to place an order');
      openAuthModal('signin');
      return;
    }
    
    if (cart.length === 0) {
      setFormError('Your shopping bag is empty. Add a product before placing an order.');
      return;
    }
    if (!name.trim() || !email.trim() || street.trim().length < 3 || city.trim().length < 2 || stateVal.trim().length < 2 || !/^\d{6}$/.test(postalCode.trim())) {
      setFormError('Please fill your name, email, full street address, city, state, and a valid 6-digit PIN code.');
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          storeId,
          customerName: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          total: subtotalPaise,
          currency: 'INR',
          status: 'confirmed',
          paymentStatus: paymentMethod === 'cod' ? 'pending' : 'paid',
          paymentMethod: paymentMethod.toUpperCase(),
          paymentGatewayId: paymentMethod === 'cod' ? 'cod' : selectedGatewayId,
          paymentPipeline: 'SELLER_TO_BUYER',
          fulfillmentStatus: 'processing',
          shippingAddress: {
            recipientName: name.trim(),
            phone: phone.trim(),
            addressLine1: street.trim(),
            street: street.trim(),
            city: city.trim(),
            state: stateVal.trim(),
            postalCode: postalCode.trim(),
            pincode: postalCode.trim(),
            country: 'India',
          },
          items: cart.map((c) => ({
            productId: c.productId,
            name: c.name,
            category: c.category || 'Handcrafted',
            quantity: c.quantity,
            price: c.price,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        // Properly handle error response - extract message string
        const errorMsg = typeof json.error === 'string' ? json.error : (json.error?.message || 'Could not place order');
        setFormError(errorMsg);
        return;
      }
      setLastConfirmedOrder(json.data);
      clearCart();
      showToast('Order placed successfully!');
      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const ch = new BroadcastChannel('sovereign_builder_sync');
          ch.postMessage({ type: 'ORDERS_UPDATED', storeId });
          ch.close();
        }
      } catch {}
    } catch (err: any) {
      setFormError(err.message || 'Network error while placing order');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border border-emerald-500/40 bg-slate-900/90 text-center space-y-4 shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-3xl">
          ✓
        </div>
        <h2 className="text-2xl font-heading font-bold text-white">Order Confirmed!</h2>
        <p className="text-xs text-slate-300">
          Order Reference: <span className="font-mono font-bold text-emerald-400">{confirmedOrder.orderNumber || confirmedOrder.id}</span>
        </p>
        <p className="text-xs text-slate-400">
          Total Settled: <span className="font-mono font-bold text-white">{formatPrice(confirmedOrder.total || subtotalPaise)}</span>
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate?.('account.html#orders')}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
          >
            View My Orders
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('shop.html')}
            className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-component-id={nodeId}
      data-component-type="checkout-summary"
      data-sovereign-id={nodeId}
      data-sovereign-type="checkout-summary"
      style={customStyle}
      className="checkout-page-container w-full max-w-6xl mx-auto p-3 sm:p-6 mb-14"
    >
      <div className="mb-6 pb-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">ENCRYPTED SELLERHUB CHECKOUT</span>
          <h1 className="font-heading text-xl sm:text-3xl font-bold text-white">{title}</h1>
        </div>
        {!isAuthenticated && (
          <button
            type="button"
            onClick={() => openAuthModal('signin')}
            className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-semibold cursor-pointer"
          >
            Sign In for Saved Addresses
          </button>
        )}
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">1. Shipping &amp; Delivery Destination</h3>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              id="checkout-name"
              placeholder="Full Recipient Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <input
              type="email"
              id="checkout-email"
              placeholder="Email Address *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <input
              type="tel"
              id="checkout-phone"
              placeholder="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <div className="sm:col-span-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  id="checkout-street"
                  placeholder="Street / House / Landmark *"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                {allowMapPicker && (
                  <button
                    type="button"
                    onClick={handleGetCurrentLocation}
                    disabled={gettingLocation || !locationSupported}
                    className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer hover:bg-emerald-500/25 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 whitespace-nowrap"
                    title={locationSupported ? (gettingLocation ? 'Getting location...' : 'Use GPS to fill address') : 'GPS not supported in this browser'}
                  >
                    <span className="material-symbols-outlined text-sm">{gettingLocation ? 'gps_fixed' : 'my_location'}</span>
                    <span className="hidden sm:inline">{gettingLocation ? 'Locating...' : 'Use GPS'}</span>
                  </button>
                )}
              </div>
            </div>
            <input
              type="text"
              id="checkout-pin"
              maxLength={6}
              placeholder="6-Digit PIN Code *"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <input
              type="text"
              id="checkout-city"
              placeholder="City *"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <input
              type="text"
              id="checkout-state"
              placeholder="State *"
              value={stateVal}
              onChange={(e) => setStateVal(e.target.value)}
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
          </div>
          {pinNote && <p className="text-[11px] text-emerald-400 font-medium">✓ {pinNote}</p>}

          <h3 className="text-sm font-bold text-white uppercase tracking-wider pt-2">2. Payment Method</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[
              { id: 'upi', label: 'UPI Instant', allowed: supportedMethods.includes('upi') },
              { id: 'card', label: 'Card', allowed: supportedMethods.includes('cards') },
              { id: 'cod', label: 'Cash on Delivery', allowed: supportedMethods.includes('cod') },
              { id: 'wallet', label: 'Store Wallet', allowed: supportedMethods.includes('wallets') || supportedMethods.length === 0 },
            ]
              .filter((pm) => pm.allowed)
              .map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id as any)}
                  className={`py-2.5 px-3 rounded-xl border font-semibold cursor-pointer ${
                    paymentMethod === pm.id
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
          </div>
          {sellerGateways.filter((g) => g.id !== 'cod').length > 0 && paymentMethod !== 'cod' && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
              <span className="text-slate-400 font-mono">Store Gateway:</span>
              {sellerGateways
                .filter((g) => g.id !== 'cod')
                .map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGatewayId(g.id)}
                    className={`px-2.5 py-1 rounded-lg border font-mono cursor-pointer ${
                      selectedGatewayId === g.id
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              {checkoutUpiVpa && (
                <span className="text-emerald-400 font-mono ml-auto">UPI VPA: {checkoutUpiVpa}</span>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Order Summary ({cart.length} items)</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {cart.length === 0 ? (
              <p className="text-xs text-slate-400">Your bag is empty.</p>
            ) : (
              cart.map((c) => (
                <div key={c.productId} className="flex justify-between text-xs text-slate-300">
                  <span className="truncate pr-2">{c.name} × {c.quantity}</span>
                  <span className="font-mono text-white shrink-0">{formatPrice(c.price * c.quantity)}</span>
                </div>
              ))
            )}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{taxLabel}</span>
            <span className="text-emerald-400 font-semibold">Included</span>
          </div>
          {shippingGuarantee && (
            <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-[11px] text-emerald-300 flex items-center gap-2">
              <span>🛡️</span>
              <span>{shippingGuarantee}</span>
            </div>
          )}
          <div className="border-t border-slate-800 pt-3 flex justify-between text-sm font-bold text-white">
            <span>Grand Total</span>
            <span className="font-mono text-emerald-400">{formatPrice(subtotalPaise)}</span>
          </div>
          {showUpsells && upsellsTitle && (
            <div className="text-[11px] text-slate-400 border-t border-slate-800/70 pt-2">
              <span className="font-semibold text-emerald-400">{upsellsTitle}</span> — Explore add-ons from our catalog before completing checkout.
            </div>
          )}
          <button
            type="submit"
            id="btn-place-order"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Placing Order...' : 'Place Order Now →'}
          </button>
          <div className="flex items-center justify-between text-[10px] text-slate-500">
            <span>{allowMapPicker ? '📍 Map Delivery Enabled' : ''}</span>
            <span>{showBillingToggle ? '🧾 Separate Billing Supported' : ''}</span>
          </div>
        </div>
      </form>
    </div>
  );
};
