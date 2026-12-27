'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useBuyerAuthStore } from '@/stores/buyer-auth-store';
import { usePreviewCommerceStore, PreviewAccountTab } from '@/stores/preview-commerce-store';
import { formatPrice } from '@/components/registry/helpers';
import { useBuilderStore } from '@/stores/builder-store';
import { usePreviewData } from '@/components/preview/DataContext';
import { resolveStoreAuthBrand } from '@/lib/branding/store-branding';

interface LiveUserAccountPortalProps {
  nodeId: string;
  storeId: string;
  storeName?: string;
  logoUrl?: string;
  showWallet?: boolean;
  showAddresses?: boolean;
  showOrders?: boolean;
  initialAuthMode?: 'signin' | 'register';
  initialTab?: PreviewAccountTab;
  onNavigate?: (target: string) => void;
}

export const LiveUserAccountPortal: React.FC<LiveUserAccountPortalProps> = ({
  nodeId,
  storeId,
  storeName: explicitStoreName,
  logoUrl: explicitLogoUrl,
  showWallet = true,
  showAddresses = true,
  showOrders = true,
  initialAuthMode,
  initialTab,
  onNavigate,
}) => {
  const blueprint = useBuilderStore((s) => s.blueprint);
  const currentPageId = useBuilderStore((s) => s.currentPageId);
  const previewData = usePreviewData();
  const resolvedBrand = resolveStoreAuthBrand({
    blueprint,
    currentPageId,
    previewData,
    explicitStoreId: storeId,
    explicitStoreName,
    explicitLogoUrl,
  });
  const effectiveStoreId = resolvedBrand.storeSlug || storeId;
  const effectiveStoreName = resolvedBrand.storeName;
  const effectiveLogoUrl = resolvedBrand.logoUrl;
  const monogramSvgUri = resolvedBrand.monogramSvgUri;
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [effectiveLogoUrl]);

  const renderStoreBrandEmblem = (compact = false) => {
    const hasRaster = Boolean(effectiveLogoUrl && !logoError);
    if (compact) {
      return hasRaster ? (
        <div
          data-testid="account-portal-store-logo"
          className="px-2.5 py-1 rounded-xl bg-white/95 shadow-sm ring-1 ring-white/20 inline-flex items-center justify-center max-w-[140px] min-h-[34px] shrink-0"
        >
          <img
            src={effectiveLogoUrl}
            alt={`${effectiveStoreName} Logo`}
            onError={() => setLogoError(true)}
            className="h-6 w-auto max-w-[120px] object-contain"
          />
        </div>
      ) : (
        <div
          data-testid="account-portal-store-logo"
          className="w-9 h-9 rounded-xl overflow-hidden shadow ring-1 ring-white/15 inline-flex items-center justify-center bg-slate-900 shrink-0"
        >
          <img
            src={monogramSvgUri}
            alt={`${effectiveStoreName} Logo`}
            className="w-full h-full object-contain"
          />
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center gap-2">
        {hasRaster ? (
          <div
            data-testid="account-portal-store-logo"
            className="px-4 py-2 rounded-2xl bg-white/95 shadow-lg shadow-black/25 ring-1 ring-white/20 inline-flex items-center justify-center max-w-[220px] min-h-[54px]"
          >
            <img
              src={effectiveLogoUrl}
              alt={`${effectiveStoreName} Logo`}
              onError={() => setLogoError(true)}
              className="h-10 sm:h-11 w-auto max-w-[185px] object-contain"
            />
          </div>
        ) : (
          <div
            data-testid="account-portal-store-logo"
            className="w-14 h-14 rounded-2xl overflow-hidden shadow-lg shadow-emerald-500/20 ring-1 ring-white/15 inline-flex items-center justify-center bg-slate-900"
          >
            <img
              src={monogramSvgUri}
              alt={`${effectiveStoreName} Logo`}
              className="w-full h-full object-contain"
            />
          </div>
        )}
        <span
          className="text-xs font-bold tracking-wide"
          style={{ color: 'var(--heading-color, var(--color-text, #F8FAFC))' }}
        >
          {effectiveStoreName}
        </span>
      </div>
    );
  };
  const { user, token, isAuthenticated, isLoading, error, login, register, logout, updateProfile, setError } =
    useBuyerAuthStore();
  const {
    wishlist,
    activeAccountTab,
    setActiveAccountTab,
    addToCart,
    toggleWishlist,
    showToast,
  } = usePreviewCommerceStore();

  const [authMode, setAuthMode] = useState<'signin' | 'register'>(() => initialAuthMode || 'signin');

  useEffect(() => {
    if (!initialAuthMode && typeof window !== 'undefined' && window.location.pathname.includes('register')) {
      setAuthMode('register');
    }
  }, [initialAuthMode]);

  useEffect(() => {
    if (initialTab) {
      setActiveAccountTab(initialTab);
    } else if (typeof window !== 'undefined' && window.location.pathname.includes('wishlist')) {
      setActiveAccountTab('wishlist');
    }
  }, [initialTab, setActiveAccountTab]);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');

  const [orders, setOrders] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [walletTx, setWalletTx] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [newAddr, setNewAddr] = useState({ label: 'Home', street: '', city: '', state: '', postalCode: '' });
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [topUpAmt, setTopUpAmt] = useState('1000');

  const fetchAccountData = useCallback(async () => {
    if (!isAuthenticated || !user?.email) return;
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const qs = `storeId=${encodeURIComponent(storeId)}&email=${encodeURIComponent(user.email)}`;

    try {
      const [ordRes, walRes, addrRes] = await Promise.all([
        fetch(`/api/orders?${qs}`, { headers }).then((r) => r.json()).catch(() => ({ data: [] })),
        fetch(`/api/buyer/wallet?${qs}`, { headers }).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/buyer/addresses?${qs}`, { headers }).then((r) => r.json()).catch(() => ({ data: [] })),
      ]);
      if (Array.isArray(ordRes?.data)) setOrders(ordRes.data);
      if (walRes?.wallet) setWallet(walRes.wallet);
      if (Array.isArray(walRes?.transactions)) setWalletTx(walRes.transactions);
      if (Array.isArray(addrRes?.data)) setAddresses(addrRes.data);
      else if (Array.isArray(addrRes?.addresses)) setAddresses(addrRes.addresses);
    } catch {}
  }, [isAuthenticated, user?.email, token, storeId]);

  useEffect(() => {
    if (user) {
      setProfileName(user.name || '');
      setProfilePhone(user.phone || '');
    }
    fetchAccountData();
  }, [user, fetchAccountData]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    const ch = new BroadcastChannel('sovereign_builder_sync');
    ch.onmessage = (ev) => {
      if (ev?.data?.type === 'ORDERS_UPDATED' || ev?.data?.type === 'WISHLIST_UPDATED') {
        fetchAccountData();
      }
    };
    return () => ch.close();
  }, [fetchAccountData]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === 'signin') {
      const res = await login({ email: emailInput, password: passwordInput, storeId: effectiveStoreId });
      if (res.success) showToast('Signed in successfully');
    } else {
      const res = await register({
        name: nameInput,
        email: emailInput,
        password: passwordInput,
        phone: phoneInput,
        storeId: effectiveStoreId,
      });
      if (res.success) showToast('Account created & signed in');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !newAddr.street || !newAddr.postalCode) return;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch('/api/buyer/addresses', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        storeId,
        customerEmail: user.email,
        recipientName: user.name,
        phone: user.phone || '',
        label: newAddr.label || 'Home',
        addressLine1: newAddr.street,
        city: newAddr.city,
        state: newAddr.state,
        postalCode: newAddr.postalCode,
      }),
    });
    if (res.ok) {
      setNewAddr({ label: 'Home', street: '', city: '', state: '', postalCode: '' });
      showToast('Delivery address saved');
      fetchAccountData();
    }
  };

  const handleWalletTopUp = async () => {
    if (!user?.email) return;
    const amt = Number(topUpAmt);
    if (!amt || amt <= 0) return;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch('/api/buyer/wallet', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        storeId,
        email: user.email,
        amount: amt,
        type: 'TOPUP',
        description: 'Storefront Preview Wallet Top-Up',
      }),
    });
    if (res.ok) {
      showToast(`Added ₹${amt} to store wallet`);
      fetchAccountData();
    }
  };

  if (!isAuthenticated || !user) {
    if (initialTab === 'wishlist' || activeAccountTab === 'wishlist') {
      return (
        <section
          data-component-id={nodeId}
          data-component-type="user-account"
          id="sovereign-account-portal"
          className="py-10 px-4 max-w-5xl mx-auto min-h-[70vh] space-y-6"
        >
          <div
            className="rounded-3xl border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg"
            style={{
              backgroundColor: 'var(--color-surface, #0F172A)',
              borderColor: 'var(--color-border, #1E293B)',
              color: 'var(--color-text, #F8FAFC)',
              borderRadius: 'var(--radius-card, 20px)',
            }}
          >
            <div className="flex items-center gap-3.5">
              {renderStoreBrandEmblem(true)}
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--color-primary, #10B981)' }}>
                  {effectiveStoreName} • Saved Favorites ({wishlist.length})
                </span>
                <h2 className="text-xl font-heading font-bold mt-0.5" style={{ color: 'var(--heading-color, var(--color-text, #FFFFFF))' }}>
                  Your Saved Wishlist
                </h2>
                <p className="text-xs mt-1" style={{ color: 'var(--color-muted, #94A3B8)' }}>
                  Sign in anytime to sync your wishlist across devices and unlock 1-click checkout.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => useBuyerAuthStore.getState().openAuthModal('signin')}
              className="px-4 py-2 rounded-xl font-bold text-xs cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--color-primary, #10B981)',
                color: '#FFFFFF',
                borderRadius: 'var(--radius-button, 12px)',
              }}
            >
              Sign In / Register
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {wishlist.length === 0 ? (
              <div
                className="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl border text-center space-y-2"
                style={{
                  backgroundColor: 'var(--color-surface, #0F172A)',
                  borderColor: 'var(--color-border, #1E293B)',
                }}
              >
                <p className="text-sm font-semibold" style={{ color: 'var(--heading-color, var(--color-text, #F8FAFC))' }}>
                  Your wishlist is empty
                </p>
                <p className="text-xs" style={{ color: 'var(--color-muted, #94A3B8)' }}>
                  Tap the heart icon on any product card to save items here.
                </p>
              </div>
            ) : (
              wishlist.map((w) => (
                <div
                  key={w.productId}
                  className="p-4 rounded-2xl border flex flex-col gap-3"
                  style={{
                    backgroundColor: 'var(--color-surface, #0F172A)',
                    borderColor: 'var(--color-border, #1E293B)',
                    borderRadius: 'var(--radius-card, 16px)',
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 flex items-center justify-center bg-slate-800/30">
                      {w.image ? <img src={w.image} alt={w.title} className="w-full h-full object-cover" /> : <span>🏺</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate" style={{ color: 'var(--heading-color, var(--color-text, #FFFFFF))' }}>
                        {w.title}
                      </div>
                      <div className="text-xs font-mono font-bold mt-0.5" style={{ color: 'var(--color-primary, #10B981)' }}>
                        {formatPrice(w.price || w.basePrice * 100)}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        addToCart({
                          id: w.productId,
                          productId: w.productId,
                          name: w.title,
                          price: w.price || w.basePrice * 100,
                          image: w.image,
                          category: w.category,
                        })
                      }
                      className="flex-1 py-1.5 rounded-lg font-bold text-xs cursor-pointer"
                      style={{
                        backgroundColor: 'var(--color-primary, #10B981)',
                        color: '#FFFFFF',
                        borderRadius: 'var(--radius-button, 8px)',
                      }}
                    >
                      Move to Bag
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(w)}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 text-xs font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      );
    }

    return (
      <section
        data-component-id={nodeId}
        data-component-type="user-account"
        id="sovereign-account-portal"
        className="py-10 px-4 max-w-md mx-auto min-h-[70vh] flex flex-col justify-center"
      >
        <div
          className="relative overflow-hidden rounded-3xl border p-6 sm:p-8 shadow-2xl space-y-5"
          style={{
            backgroundColor: 'var(--color-surface, #0F172A)',
            borderColor: 'var(--color-border, #1E293B)',
            color: 'var(--color-text, #F8FAFC)',
            borderRadius: 'var(--radius-card, 24px)',
          }}
        >
          <div className="text-center space-y-2.5">
            {renderStoreBrandEmblem(false)}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--color-primary, #10B981)' }}>
                Customer Portal
              </span>
              <h2 className="text-xl font-heading font-bold" style={{ color: 'var(--heading-color, var(--color-text, #FFFFFF))' }}>
                {authMode === 'signin' ? 'Sign In to Your Account' : 'Create Customer Account'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--color-muted, #94A3B8)' }}>
                Track orders, manage saved addresses, wishlist &amp; store wallet.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => { setAuthMode('signin'); setError(null); }}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition ${
                authMode === 'signin' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('register'); setError(null); }}
              className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition ${
                authMode === 'register' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authMode === 'register' && (
              <>
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-emerald-500 outline-none"
                />
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Phone Number (Optional)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-emerald-500 outline-none"
                />
              </>
            )}
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="Email Address"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-emerald-500 outline-none"
            />
            <input
              type="password"
              required
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-emerald-500 outline-none"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {isLoading && <span className="sh-spinner" style={{ width: 16, height: 16 }} aria-hidden="true" />}
              <span>{isLoading ? 'Please wait…' : authMode === 'signin' ? 'Sign In' : 'Create Account'}</span>
            </button>
          </form>

          {isLoading && (
            <div className="sh-loader-overlay" role="status" aria-live="polite">
              <div className="sh-loader-card">
                <div className="sh-spinner" aria-hidden="true" />
                <div className="sh-loader-label">{authMode === 'signin' ? 'Signing you in…' : 'Creating your account…'}</div>
                <div className="sh-load-bar"><i /></div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={async () => {
              const res = await login({
                email: 'user.demo@artisancrafts.in',
                password: 'SovereignUser2026!',
                storeId: effectiveStoreId,
              });
              if (res.success) showToast('Signed in with Demo Customer Account');
            }}
            className="w-full py-2 rounded-xl border border-slate-700 hover:border-emerald-500/50 text-xs text-slate-300 hover:text-emerald-300 cursor-pointer transition"
          >
            Quick Demo Sign In
          </button>

          {wishlist.length > 0 && (
            <div className="pt-3 border-t border-slate-800 text-center">
              <p className="text-[11px] text-slate-400">
                You have <span className="text-rose-400 font-bold">{wishlist.length}</span> saved wishlist items on this device.
              </p>
            </div>
          )}
        </div>
      </section>
    );
  }

  const tabs: Array<{ id: PreviewAccountTab; label: string; show: boolean }> = [
    { id: 'orders', label: `📦 Orders (${orders.length})`, show: showOrders },
    { id: 'wishlist', label: `❤️ Wishlist (${wishlist.length})`, show: true },
    { id: 'wallet', label: '💰 Wallet', show: showWallet },
    { id: 'addresses', label: `📍 Addresses (${addresses.length})`, show: showAddresses },
    { id: 'profile', label: '⚙️ Profile', show: true },
  ];

  return (
    <section
      data-component-id={nodeId}
      data-component-type="user-account"
      id="sovereign-account-portal"
      className="py-8 sm:py-10 px-3 sm:px-6 max-w-5xl mx-auto min-h-[75vh] space-y-6"
    >
      <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-teal-700 border border-indigo-400/30 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl text-white">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-lg font-bold text-emerald-300">
            {user.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-heading font-bold text-white">{user.name}</h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-700 text-[10px] font-bold text-emerald-400 uppercase">
                Verified
              </span>
            </div>
            <p className="text-xs text-slate-400">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {renderStoreBrandEmblem(true)}
          {showWallet && (
            <span className="text-xs font-mono px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold">
              Wallet: ₹{(wallet?.balance ?? 0).toLocaleString('en-IN')}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              logout();
              showToast('Signed out');
            }}
            className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/60 border border-rose-500/30 text-xs font-semibold text-rose-300 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800 text-xs font-semibold">
        {tabs.filter((t) => t.show).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveAccountTab(tab.id)}
            className={`px-3.5 py-2 rounded-xl whitespace-nowrap cursor-pointer transition ${
              activeAccountTab === tab.id
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeAccountTab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/50 border border-slate-800 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-200">No orders placed yet</p>
              <button
                type="button"
                onClick={() => onNavigate?.('shop.html')}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Explore Store Catalog
              </button>
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-mono font-bold text-white">{o.orderNumber || o.id}</div>
                  <div className="text-slate-400 mt-0.5">
                    {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : 'Recent'} • {o.paymentStatus} • {o.fulfillmentStatus}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold uppercase text-[10px]">
                    {o.status}
                  </span>
                  <span className="font-mono font-bold text-emerald-400 text-sm">
                    {formatPrice(o.total || 0)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeAccountTab === 'wishlist' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {wishlist.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-slate-900/50 border border-slate-800 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-200">Your wishlist is empty</p>
              <p className="text-xs text-slate-400">Tap the heart icon on any product card to save items here.</p>
            </div>
          ) : (
            wishlist.map((w) => (
              <div key={w.productId} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                    {w.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={w.image} alt={w.title} className="w-full h-full object-cover" />
                    ) : (
                      <span>🏺</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-white truncate">{w.title}</div>
                    <div className="text-xs font-mono font-bold text-emerald-400 mt-0.5">
                      {formatPrice(w.price || w.basePrice * 100)}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      addToCart({
                        id: w.productId,
                        productId: w.productId,
                        name: w.title,
                        price: w.price || w.basePrice * 100,
                        image: w.image,
                        category: w.category,
                      })
                    }
                    className="flex-1 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Move to Bag
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleWishlist(w, { email: user.email, token: token || undefined })
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-rose-300 text-xs cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeAccountTab === 'wallet' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-400">Available Store Credits</div>
              <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                ₹{(wallet?.balance ?? 0).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={topUpAmt}
                onChange={(e) => setTopUpAmt(e.target.value)}
                className="w-28 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleWalletTopUp}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                + Top Up
              </button>
            </div>
          </div>
          {walletTx.map((tx) => (
            <div key={tx.id} className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold text-white">{tx.description}</div>
                <div className="text-[11px] text-slate-400">{tx.utrRef}</div>
              </div>
              <span className="font-mono font-bold text-emerald-400">+₹{tx.amount}</span>
            </div>
          ))}
        </div>
      )}

      {activeAccountTab === 'addresses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <form onSubmit={handleAddAddress} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Add New Delivery Address</h4>
            <input
              type="text"
              placeholder="Street / House No. *"
              required
              value={newAddr.street}
              onChange={(e) => setNewAddr({ ...newAddr, street: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="City *"
                required
                value={newAddr.city}
                onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                type="text"
                placeholder="State *"
                required
                value={newAddr.state}
                onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
            <input
              type="text"
              placeholder="6-Digit PIN Code *"
              required
              maxLength={6}
              value={newAddr.postalCode}
              onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer">
              Save Address
            </button>
          </form>
          <div className="space-y-2.5">
            {addresses.map((a: any) => (
              <div key={a.id} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 text-xs">
                <div className="font-bold text-emerald-400">{a.label || 'Saved Address'}</div>
                <div className="text-slate-200 mt-1">{a.addressLine1 || a.street}</div>
                <div className="text-slate-400">{a.city}, {a.state} - {a.postalCode}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeAccountTab === 'profile' && (
        <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 max-w-md space-y-3">
          <h4 className="text-xs font-bold text-white uppercase">Profile Details</h4>
          <input
            type="text"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            placeholder="Full Name"
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />
          <input
            type="tel"
            value={profilePhone}
            onChange={(e) => setProfilePhone(e.target.value)}
            placeholder="Phone"
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />
          <button
            type="button"
            onClick={async () => {
              const res = await updateProfile({ name: profileName, phone: profilePhone });
              if (res.success) showToast('Profile updated');
            }}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
          >
            Save Profile
          </button>
        </div>
      )}
    </section>
  );
};
