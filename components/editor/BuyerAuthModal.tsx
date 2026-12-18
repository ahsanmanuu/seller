'use client';

import React, { useState, useEffect } from 'react';
import { useBuyerAuth } from '@/hooks/useBuyerAuth';
import { useBuilderStore } from '@/stores/builder-store';
import { usePreviewData } from '@/components/preview/DataContext';
import { resolveStoreAuthBrand } from '@/lib/branding/store-branding';

export const BuyerAuthModal: React.FC = () => {
  const {
    user,
    orders,
    isAuthenticated,
    isLoading,
    error,
    isAuthModalOpen,
    activeTab,
    closeAuthModal,
    setActiveTab,
    setError,
    login,
    register,
    logout,
  } = useBuyerAuth();

  // Retrieve current store details & logo from builder blueprint + live preview data context
  const blueprint = useBuilderStore((s) => s.blueprint);
  const currentPageId = useBuilderStore((s) => s.currentPageId);
  const previewData = usePreviewData();
  const resolvedBrand = resolveStoreAuthBrand({
    blueprint,
    currentPageId,
    previewData,
  });
  const activeStoreId = resolvedBrand.storeSlug;
  const storeName = resolvedBrand.storeName;
  const logoUrl = resolvedBrand.logoUrl;
  const monogramSvgUri = resolvedBrand.monogramSvgUri;
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  // Form states
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showSignInPassword, setShowSignInPassword] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isAuthModalOpen) {
        closeAuthModal();
      }
    };
    if (isAuthModalOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAuthModalOpen, closeAuthModal]);

  if (!isAuthModalOpen) return null;

  // Password Strength Evaluator
  const getPasswordStrength = (pwd: string) => {
    if (!pwd) return { score: 0, label: 'None', color: 'text-slate-500', barBg: 'bg-slate-800' };
    let score = 0;
    if (pwd.length >= 6) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score <= 1) return { score: 1, label: 'Weak', color: 'text-rose-400', barBg: 'bg-rose-500' };
    if (score === 2) return { score: 2, label: 'Fair', color: 'text-amber-400', barBg: 'bg-amber-500' };
    if (score === 3) return { score: 3, label: 'Good', color: 'text-sky-400', barBg: 'bg-sky-500' };
    return { score: 4, label: 'Strong', color: 'text-emerald-400', barBg: 'bg-emerald-500' };
  };

  const pwdStrength = getPasswordStrength(regPassword);

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signInEmail || !signInPassword) {
      setError('Please provide both email and password.');
      return;
    }
    const res = await login({ email: signInEmail, password: signInPassword, storeId: activeStoreId });
    if (res.success) {
      setSignInEmail('');
      setSignInPassword('');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName || !regEmail || !regPassword) {
      setError('Please provide your name, email, and password.');
      return;
    }
    const res = await register({
      name: regName,
      email: regEmail,
      phone: regPhone,
      password: regPassword,
      storeId: activeStoreId,
    });
    if (res.success) {
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
    }
  };

  const handleDemoLogin = async () => {
    setSignInEmail('user.demo@artisancrafts.in');
    setSignInPassword('SovereignUser2026!');
    setActiveTab('signin');
    await login({ email: 'user.demo@artisancrafts.in', password: 'SovereignUser2026!', storeId: activeStoreId });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="buyer-auth-title"
      className="fixed inset-0 z-[10001] flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain bg-slate-950/80 backdrop-blur-md animate-fade-in"
    >
      {/* Backdrop click to close */}
      <div
        className="absolute inset-0 cursor-pointer"
        onClick={closeAuthModal}
        aria-hidden="true"
      />

      {/* Modal Dialog Card */}
      <div className="sovereign-modal-card relative w-full max-w-md my-auto bg-slate-950/95 backdrop-blur-2xl border border-slate-800 rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden z-10 flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] text-slate-100 font-sans">
        {/* Subtle Top Accent Line */}
        <div className="h-1 w-full bg-gradient-to-r from-emerald-400 via-teal-400 to-indigo-500 shrink-0" />

        {/* Production-Grade Centered Brand Header */}
        <div className="relative px-6 pt-6 pb-4 border-b border-slate-800/80 bg-gradient-to-b from-slate-900/90 to-slate-950/80 text-center shrink-0">
          <button
            type="button"
            onClick={closeAuthModal}
            className="absolute top-4 right-4 text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer"
            aria-label="Close authentication modal"
          >
            <span className="material-symbols-outlined text-lg leading-none">close</span>
          </button>

          <div className="flex flex-col items-center gap-2.5">
            {logoUrl && !logoError ? (
              <div
                data-testid="buyer-auth-store-logo"
                className="px-4 py-2 rounded-2xl bg-white/95 shadow-lg shadow-black/30 ring-1 ring-white/20 inline-flex items-center justify-center max-w-[220px] min-h-[56px]"
              >
                <img
                  src={logoUrl}
                  alt={`${storeName} Logo`}
                  onError={() => setLogoError(true)}
                  className="h-10 sm:h-12 w-auto max-w-[190px] object-contain"
                />
              </div>
            ) : (
              <div
                data-testid="buyer-auth-store-logo"
                className="w-14 h-14 rounded-2xl overflow-hidden shadow-lg shadow-emerald-500/25 ring-1 ring-white/15 inline-flex items-center justify-center bg-slate-900"
              >
                <img
                  src={monogramSvgUri}
                  alt={`${storeName} Logo`}
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <div className="space-y-0.5 max-w-full px-4">
              <div className="flex items-center justify-center gap-2">
                <h2 id="buyer-auth-title" className="text-base sm:text-lg font-bold text-white tracking-tight truncate">
                  {isAuthenticated ? 'User Account Portal' : storeName}
                </h2>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 uppercase tracking-wider shrink-0">
                  Member
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isAuthenticated
                  ? 'Manage your orders, wallet and account benefits'
                  : 'Sign in or create your customer account'}
              </p>
            </div>
          </div>
        </div>

        {/* Segmented Pill Navigation Tabs */}
        {!isAuthenticated ? (
          <div className="px-5 pt-4 pb-1 shrink-0">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('signin')}
                className={`py-2 rounded-lg text-center transition-all cursor-pointer ${
                  activeTab === 'signin'
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('register')}
                className={`py-2 rounded-lg text-center transition-all cursor-pointer ${
                  activeTab === 'register'
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          </div>
        ) : (
          <div className="flex border-b border-slate-800 bg-slate-950/40 text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`flex-1 py-2.5 sm:py-3 text-center border-b-2 transition-all cursor-pointer ${
                activeTab === 'profile'
                  ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              User Profile
            </button>
          </div>
        )}

        {/* Modal Body / Scrollable Content */}
        <div className="sovereign-modal-body p-4 sm:p-5 overflow-y-auto space-y-3 sm:space-y-3.5 flex-1 min-h-0">
          {/* Error Alert */}
          {error && (
            <div className="p-3 text-xs rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sm text-rose-400">warning</span>
                <span>{error}</span>
              </span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-rose-400 hover:text-rose-200 text-sm ml-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          )}

          {/* 1-Click Demo Login Quick Button (When not authenticated) */}
          {!isAuthenticated && (
            <>
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={isLoading}
                className="w-full py-2.5 px-3 rounded-xl border border-indigo-500/30 bg-indigo-950/30 hover:bg-indigo-900/40 text-indigo-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm hover:border-indigo-400"
              >
                <span className="material-symbols-outlined text-sm text-indigo-300">auto_awesome</span>
                <span>Quick 1-Click Demo User Login</span>
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-800"></div>
                <span className="flex-shrink mx-3 text-[10px] text-slate-500 uppercase tracking-wider font-mono">
                  Or Use Credentials
                </span>
                <div className="flex-grow border-t border-slate-800"></div>
              </div>
            </>
          )}

          {/* TAB 1: SIGN IN */}
          {!isAuthenticated && activeTab === 'signin' && (
            <form onSubmit={handleSignInSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  User Email
                </label>
                <input
                  type="email"
                  required
                  value={signInEmail}
                  onChange={(e) => setSignInEmail(e.target.value)}
                  placeholder="user@artisancrafts.in"
                  className="w-full px-3.5 py-2.5 bg-slate-950/60 border border-slate-700 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowSignInPassword((v) => !v)}
                    className="text-[11px] text-emerald-400 hover:underline cursor-pointer"
                  >
                    {showSignInPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  type={showSignInPassword ? 'text' : 'password'}
                  required
                  value={signInPassword}
                  onChange={(e) => setSignInPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 bg-slate-950/60 border border-slate-700 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-50 text-slate-950 text-xs font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <span>Sign In as User →</span>
                )}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('register')}
                  className="text-xs text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  New user? <span className="underline font-semibold">Create account</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: REGISTER */}
          {!isAuthenticated && activeTab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-2.5 sm:space-y-3">
              <div>
                <label className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. Radhika Sharma"
                  className="w-full px-3 py-2 bg-slate-950/60 border border-slate-700 rounded-xl text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1">
                  User Email
                </label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="radhika@example.com"
                  className="w-full px-3 py-2 bg-slate-950/60 border border-slate-700 rounded-xl text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1">
                  Phone (Optional for Order Updates)
                </label>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 bg-slate-950/60 border border-slate-700 rounded-xl text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] sm:text-xs font-medium text-slate-300">
                    Create Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((v) => !v)}
                    className="text-[11px] text-emerald-400 hover:underline cursor-pointer"
                  >
                    {showRegPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  minLength={6}
                  className="w-full px-3 py-2 bg-slate-950/60 border border-slate-700 rounded-xl text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
                />

                {/* Password Strength Indicator */}
                {regPassword.length > 0 && (
                  <div className="space-y-1 pt-1 animate-fade-in">
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Password Security</span>
                      <span className={`font-bold ${pwdStrength.color}`}>{pwdStrength.label}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 h-1 rounded overflow-hidden bg-slate-800">
                      <div className={`h-1 rounded transition-colors duration-300 ${pwdStrength.score >= 1 ? pwdStrength.barBg : 'bg-slate-800'}`} />
                      <div className={`h-1 rounded transition-colors duration-300 ${pwdStrength.score >= 2 ? pwdStrength.barBg : 'bg-slate-800'}`} />
                      <div className={`h-1 rounded transition-colors duration-300 ${pwdStrength.score >= 3 ? pwdStrength.barBg : 'bg-slate-800'}`} />
                      <div className={`h-1 rounded transition-colors duration-300 ${pwdStrength.score >= 4 ? pwdStrength.barBg : 'bg-slate-800'}`} />
                    </div>
                  </div>
                )}
              </div>

              <div className="text-[10px] sm:text-[11px] text-slate-400 leading-relaxed bg-slate-950/40 p-2 sm:p-2.5 rounded-xl border border-slate-800 flex items-start gap-1.5">
                <span className="material-symbols-outlined text-sm text-emerald-400 shrink-0 mt-0.5">verified_user</span>
                <span>By joining, you receive verified certificate numbers for authentic GI artisanal items, priority craft reservation, and transit insurance protection.</span>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 sm:py-3 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-50 text-slate-950 text-xs font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
                    <span>Registering User...</span>
                  </>
                ) : (
                  <span>Register & Join Atelier →</span>
                )}
              </button>

              <div className="text-center pt-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('signin')}
                  className="text-xs text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Already have an account? <span className="underline font-semibold">Sign In</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: USER PROFILE (AUTHENTICATED) */}
          {isAuthenticated && user && (
            <div className="space-y-4">
              {/* Profile Card */}
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
                <div className="w-12 h-12 rounded-full aspect-square bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 font-bold text-lg flex items-center justify-center shrink-0 overflow-hidden">
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover rounded-full aspect-square" />
                  ) : (
                    user.name ? user.name.charAt(0).toUpperCase() : 'U'
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white truncate">{user.name}</h3>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-semibold border border-emerald-500/30">
                      Verified User
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 truncate">{user.email}</p>
                  {user.phone && <p className="text-xs text-slate-400">{user.phone}</p>}
                </div>
              </div>

              {/* User Benefits & Certificate */}
              <div className="p-3 bg-emerald-950/30 border border-emerald-800/40 rounded-xl space-y-1">
                <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm">account_balance</span>
                  <span>SellerHub User Registry: Active</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  User ID: <code className="bg-slate-900 px-1 py-0.5 rounded text-emerald-300">{user.id}</code>
                </p>
              </div>

              {/* Order History Snippet */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center justify-between">
                  <span>Recent Orders</span>
                  <span className="text-[11px] text-slate-400">({orders.length})</span>
                </h4>
                {orders.length === 0 ? (
                  <div className="text-center py-6 px-4 bg-slate-950/40 rounded-xl border border-slate-800/60 text-slate-400 text-xs">
                    <p className="mb-2">No orders placed yet.</p>
                    <p className="text-[11px] text-slate-400">Explore authentic GI crafts in the Shop collection.</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-2.5 bg-slate-950/50 rounded-xl border border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold text-white">Order #{ord.id.slice(-6)}</div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(ord.createdAt).toLocaleDateString()} • {ord.status || 'Confirmed'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-emerald-400">
                            ₹{(ord.total || 0).toLocaleString('en-IN')}
                          </div>
                          <span className="text-[10px] text-emerald-400/80 font-medium">
                            {ord.fulfillmentStatus || 'Paid'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={logout}
                  className="flex-1 py-2 px-3 bg-rose-100 hover:bg-rose-200 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 border border-rose-300 dark:border-rose-800/60 text-rose-800 dark:text-rose-300 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
                <button
                  type="button"
                  onClick={closeAuthModal}
                  className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
