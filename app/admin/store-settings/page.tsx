'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

interface StoreSettingsState {
  id?: string;
  storeName: string;
  logoUrl: string;
  faviconUrl: string;
  currency: string;
  locale: string;
  email: string;
  phone: string;
  address: string;
  instagram: string;
  twitter: string;
  whatsapp: string;
  facebook: string;
  paymentMethods: string[];
  shippingPolicy: string;
  returnPolicy: string;
  privacyPolicy: string;
  termsPolicy: string;
}

const DEFAULT_SETTINGS: StoreSettingsState = {
  storeName: 'ArtisanCrafts by Priya',
  logoUrl: '',
  faviconUrl: '',
  currency: 'INR',
  locale: 'en-IN',
  email: 'concierge@artisancrafts.in',
  phone: '+91 98765 43210',
  address: 'No. 42, Heritage Weavers Colony, Varanasi, UP, 221001',
  instagram: 'https://instagram.com/artisancrafts',
  twitter: 'https://x.com/artisancrafts',
  whatsapp: 'https://wa.me/919876543210',
  facebook: 'https://facebook.com/artisancrafts',
  paymentMethods: ['upi', 'cards', 'netbanking', 'cod'],
  shippingPolicy: 'Insured transit across India via BlueDart & Delhivery within 2-4 business days.',
  returnPolicy: '7-day hassle-free doorstep reverse exchange on all unused artifacts.',
  privacyPolicy: 'We respect your sovereign data privacy. No third-party ad tracking.',
  termsPolicy: 'All handcrafted artisan products comply with fair-trade artisan guild standards.',
};

const LOGO_PRESETS = [
  { label: 'None (Text Only)', value: '' },
  { label: 'Artisan Crest Gold', value: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=120&h=120&q=80' },
  { label: 'Modern Minimalist', value: 'https://images.unsplash.com/photo-1599305445671-ac291c95aaa9?auto=format&fit=crop&w=120&h=120&q=80' },
];

export default function AdminStoreSettingsPage() {
  const [form, setForm] = useState<StoreSettingsState>(DEFAULT_SETTINGS);
  const [storeId, setStoreId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'contact' | 'payments' | 'policies'>('general');

  const resolveStoreIdClient = () => {
    if (typeof window === 'undefined') return '';
    try {
      const q = new URLSearchParams(window.location.search);
      const p = q.get('store') || q.get('storeId');
      if (p && p.trim()) return p.trim();
      const raw = localStorage.getItem('sellerhub_current_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.slug || parsed?.id) return String(parsed.slug || parsed.id);
      }
    } catch { }
    return '';
  };

  const fetchSettings = async () => {
    try {
      const resolvedId = resolveStoreIdClient();
      if (resolvedId) setStoreId(resolvedId);
      const res = await fetch(
        resolvedId ? `/api/data/settings?storeId=${encodeURIComponent(resolvedId)}` : '/api/data/settings',
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (data.success && data.data) {
        const s = data.data;
        let social: Record<string, string> = {};
        try {
          social = typeof s.socialLinks === 'string' ? JSON.parse(s.socialLinks) : s.socialLinks || {};
        } catch { }

        let payments: string[] = ['upi', 'cards'];
        try {
          payments = typeof s.paymentMethods === 'string' ? JSON.parse(s.paymentMethods) : s.paymentMethods || [];
        } catch { }

        let policies: Record<string, string> = {};
        try {
          policies = typeof s.policies === 'string' ? JSON.parse(s.policies) : s.policies || {};
        } catch { }

        setForm({
          id: s.id,
          storeName: s.storeName || DEFAULT_SETTINGS.storeName,
          logoUrl: s.logoUrl || '',
          faviconUrl: s.faviconUrl || '',
          currency: s.currency || 'INR',
          locale: s.locale || 'en-IN',
          email: s.email || DEFAULT_SETTINGS.email,
          phone: s.phone || DEFAULT_SETTINGS.phone,
          address: s.address || DEFAULT_SETTINGS.address,
          instagram: social.instagram || DEFAULT_SETTINGS.instagram,
          twitter: social.twitter || DEFAULT_SETTINGS.twitter,
          whatsapp: social.whatsapp || DEFAULT_SETTINGS.whatsapp,
          facebook: social.facebook || DEFAULT_SETTINGS.facebook,
          paymentMethods: Array.isArray(payments) ? payments : DEFAULT_SETTINGS.paymentMethods,
          shippingPolicy: policies.shipping || DEFAULT_SETTINGS.shippingPolicy,
          returnPolicy: policies.returns || DEFAULT_SETTINGS.returnPolicy,
          privacyPolicy: policies.privacy || DEFAULT_SETTINGS.privacyPolicy,
          termsPolicy: policies.terms || DEFAULT_SETTINGS.termsPolicy,
        });
      }
    } catch (err) {
      console.warn('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    const onRt = () => { if (!document.hidden) fetchSettings(); };
    window.addEventListener('sellerhub:realtime', onRt);
    return () => window.removeEventListener('sellerhub:realtime', onRt);
  }, []);

  const handleTogglePayment = (method: string) => {
    setForm((prev) => {
      const exists = prev.paymentMethods.includes(method);
      return {
        ...prev,
        paymentMethods: exists
          ? prev.paymentMethods.filter((m) => m !== method)
          : [...prev.paymentMethods, method],
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);

    try {
      const resolvedId = storeId || resolveStoreIdClient();
      const payload = {
        ...(resolvedId ? { storeId: resolvedId } : {}),
        storeName: form.storeName,
        logoUrl: form.logoUrl,
        faviconUrl: form.faviconUrl,
        currency: form.currency,
        locale: form.locale,
        email: form.email,
        phone: form.phone,
        address: form.address,
        socialLinks: JSON.stringify({
          instagram: form.instagram,
          twitter: form.twitter,
          whatsapp: form.whatsapp,
          facebook: form.facebook,
        }),
        paymentMethods: JSON.stringify(form.paymentMethods),
        policies: JSON.stringify({
          shipping: form.shippingPolicy,
          returns: form.returnPolicy,
          privacy: form.privacyPolicy,
          terms: form.termsPolicy,
        }),
      };

      const res = await fetch(
        resolvedId ? `/api/data/settings?storeId=${encodeURIComponent(resolvedId)}` : '/api/data/settings',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      const json = await res.json();
      if (json.success) {
        try {
          if ('BroadcastChannel' in window) {
            const ch = new BroadcastChannel('sovereign_builder_sync');
            ch.postMessage({
              type: 'STORE_BRANDING_UPDATED',
              storeId: resolvedId || undefined,
              storeName: form.storeName,
              logoUrl: form.logoUrl,
              faviconUrl: form.faviconUrl,
            });
            ch.close();
          }
        } catch { }
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 4000);
      }
    } catch (err) {
      console.error('Failed to save settings:', err);
      alert('Error saving store settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (confirm('Reset store settings to system defaults? Unsaved edits will be replaced.')) {
      setForm(DEFAULT_SETTINGS);
    }
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 p-4 md:p-8">
      <style jsx>{`
        /* Admin Store Settings Page - Grid/Flex Child Overflow Protection */
        .min-h-screen {
          min-width: 0 !important;
        }
        .max-w-5xl {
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
        section, div, p, span, h1, h2, h3, label, input, button, td, th, textarea {
          overflow-wrap: break-word;
          word-break: normal;
        }
        .space-y-4 > *, .space-y-6 > * {
          min-width: 0 !important;
        }
        @media (max-width: 1023px) {
          .flex.flex-wrap, .grid {
            gap: 1rem !important;
          }
        }
        @media (max-width: 767px) {
          .flex.flex-wrap, .grid {
            gap: 0.75rem !important;
          }
          .p-4, .p-6 {
            padding: 1rem !important;
          }
        }
      `}</style>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Navigation & Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <Link href="/" className="hover:text-white transition">Home</Link>
              <span>/</span>
              <span className="text-emerald-400 font-medium">Admin Studio</span>
              <span>/</span>
              <span className="text-white">Store Settings</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-white tracking-tight">Store Settings & Identity</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Connected to Studio Preview
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              Configure brand identity, currencies, contact details, payment rails, and policies. Updates populate preview in real-time.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/admin/inventory"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
            >
              Inventory
            </Link>
            <Link
              href="/admin/orders"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
            >
              Orders
            </Link>
            <Link
              href="/admin/logistics"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
            >
              Logistics
            </Link>
            <Link
              href="/builder/editor"
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-emerald-500/20"
            >
              ← Back to Visual Editor
            </Link>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('general')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition ${activeTab === 'general'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
          >
            🏢 Brand & Currency
          </button>
          <button
            onClick={() => setActiveTab('contact')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition ${activeTab === 'contact'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
          >
            📞 Contact & Social
          </button>
          <button
            onClick={() => setActiveTab('payments')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition ${activeTab === 'payments'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
          >
            💳 Payment Rails
          </button>
          <button
            onClick={() => setActiveTab('policies')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition ${activeTab === 'policies'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
          >
            📜 Store Policies
          </button>
        </div>

        {/* Settings Form */}
        <form onSubmit={handleSave} className="space-y-6">
          {activeTab === 'general' && (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>General Store Identity & Locale</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Store Brand Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.storeName}
                    onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                    placeholder="e.g. Heritage Artisans"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500 transition"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Used in Header brand text, Footer copyright, and browser page title.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Store Currency *
                  </label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500 transition"
                  >
                    <option value="INR">INR (₹) - Indian Rupee</option>
                    <option value="USD">USD ($) - US Dollar</option>
                    <option value="EUR">EUR (€) - Euro</option>
                    <option value="GBP">GBP (£) - British Pound</option>
                    <option value="AED">AED (د.إ) - UAE Dirham</option>
                    <option value="CAD">CAD (CA$) - Canadian Dollar</option>
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Changes product grid pricing tags, cart calculations, and checkout currency.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Locale Format
                  </label>
                  <select
                    value={form.locale}
                    onChange={(e) => setForm({ ...form, locale: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500 transition"
                  >
                    <option value="en-IN">English (India) - en-IN</option>
                    <option value="en-US">English (US) - en-US</option>
                    <option value="en-GB">English (UK) - en-GB</option>
                    <option value="hi-IN">Hindi (India) - hi-IN</option>
                    <option value="ar-AE">Arabic (UAE) - ar-AE</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Favicon URL
                  </label>
                  <input
                    type="url"
                    value={form.faviconUrl}
                    onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })}
                    placeholder="https://example.com/favicon.ico"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Brand Logo Image URL
                </label>
                <input
                  type="text"
                  value={form.logoUrl}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  placeholder="Paste direct HTTPS image link"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500 transition mb-3"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-400">Presets:</span>
                  {LOGO_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setForm({ ...form, logoUrl: preset.value })}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {form.logoUrl && (
                  <div className="mt-4 p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={form.logoUrl}
                      alt="Logo preview"
                      className="w-12 h-12 object-contain rounded-lg border border-slate-700 bg-white/5 p-1"
                    />
                    <div className="text-xs text-slate-300">
                      <p className="font-medium text-emerald-400">Active Logo Image</p>
                      <p className="text-slate-500">Will replace text brand name in Header.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'contact' && (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
              <h2 className="text-base font-bold text-white">Contact Info & Social Handles</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Official Support Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="support@yourstore.in"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500 transition"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Shown in Footer customer support and contact form inquiries.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Helpline / Phone Number
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Physical Store / Studio Address
                </label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Full physical postal address"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500 transition"
                />
              </div>

              <div className="border-t border-slate-800 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                  Social Media Channels
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Instagram URL</label>
                    <input
                      type="url"
                      value={form.instagram}
                      onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                      placeholder="https://instagram.com/yourstore"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Twitter / X URL</label>
                    <input
                      type="url"
                      value={form.twitter}
                      onChange={(e) => setForm({ ...form, twitter: e.target.value })}
                      placeholder="https://x.com/yourstore"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">WhatsApp Chat Link</label>
                    <input
                      type="text"
                      value={form.whatsapp}
                      onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                      placeholder="https://wa.me/919876543210"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Facebook Page</label>
                    <input
                      type="url"
                      value={form.facebook}
                      onChange={(e) => setForm({ ...form, facebook: e.target.value })}
                      placeholder="https://facebook.com/yourstore"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
              <h2 className="text-base font-bold text-white">Accepted Checkout Payment Methods</h2>
              <p className="text-xs text-slate-400">
                Select which payment gateways are presented to shoppers at checkout.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { id: 'upi', title: 'UPI / QR Instant Pay', desc: 'Google Pay, PhonePe, Paytm, BHIM' },
                  { id: 'cards', title: 'Credit & Debit Cards', desc: 'Visa, MasterCard, RuPay, Amex' },
                  { id: 'netbanking', title: 'Net Banking', desc: '50+ Indian commercial & public banks' },
                  { id: 'cod', title: 'Cash on Delivery (COD)', desc: 'Doorstep physical settlement' },
                  { id: 'wallets', title: 'Digital Wallets', desc: 'Amazon Pay, Mobikwik, Airtel Money' },
                  { id: 'crypto', title: 'SellerHub Web3 / Crypto', desc: 'USDC, ETH, Bitcoin settlement' },
                ].map((item) => {
                  const active = form.paymentMethods.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleTogglePayment(item.id)}
                      className={`p-4 rounded-xl border cursor-pointer transition flex items-start gap-3 ${active
                        ? 'bg-emerald-950/20 border-emerald-500/40 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => { }}
                        className="mt-1 accent-emerald-500 rounded cursor-pointer"
                      />
                      <div>
                        <p className={`text-sm font-semibold ${active ? 'text-emerald-400' : 'text-slate-200'}`}>
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'policies' && (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
              <h2 className="text-base font-bold text-white">Store Policies & Customer Commitments</h2>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Shipping & Delivery Policy
                  </label>
                  <textarea
                    rows={3}
                    value={form.shippingPolicy}
                    onChange={(e) => setForm({ ...form, shippingPolicy: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Returns & Exchanges Policy
                  </label>
                  <textarea
                    rows={3}
                    value={form.returnPolicy}
                    onChange={(e) => setForm({ ...form, returnPolicy: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Privacy Policy Summary
                  </label>
                  <textarea
                    rows={2}
                    value={form.privacyPolicy}
                    onChange={(e) => setForm({ ...form, privacyPolicy: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Terms of Service Summary
                  </label>
                  <textarea
                    rows={2}
                    value={form.termsPolicy}
                    onChange={(e) => setForm({ ...form, termsPolicy: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Form Actions Footer */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
            >
              Reset to Defaults
            </button>

            <div className="flex flex-wrap items-center gap-3">
              {saveSuccess && (
                <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5 animate-pulse">
                  <span>✓</span> Settings saved & applied to live storefront!
                </span>
              )}

              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
