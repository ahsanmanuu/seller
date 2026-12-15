'use client';

import React from 'react';
import { usePreviewCommerceStore } from '@/stores/preview-commerce-store';
import { formatPrice } from '@/components/registry/helpers';

interface PreviewCartDrawerProps {
  isOpen?: boolean;
  onCheckout: () => void;
  onViewCartPage: () => void;
}

export const PreviewCartDrawer: React.FC<PreviewCartDrawerProps> = ({
  isOpen,
  onCheckout,
  onViewCartPage,
}) => {
  const {
    cart,
    isCartDrawerOpen,
    closeCartDrawer,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = usePreviewCommerceStore();

  const visible = isOpen !== undefined ? isOpen : isCartDrawerOpen;
  if (!visible) return null;

  const totalCount = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const subtotalPaise = cart.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (item.quantity || 1),
    0
  );

  return (
    <div className="fixed inset-0 z-[10002] flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div
        className="flex-1"
        onClick={closeCartDrawer}
        aria-hidden="true"
      />
      <aside
        aria-label="Shopping Bag Drawer"
        className="w-full max-w-md bg-slate-950 border-l border-slate-800 shadow-2xl flex flex-col h-full text-slate-100"
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </span>
            <div>
              <h2 className="text-sm font-bold text-white">Shopping Bag</h2>
              <p className="text-[11px] text-slate-400">{totalCount} {totalCount === 1 ? 'item' : 'items'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCartDrawer}
            aria-label="Close shopping bag"
            className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-2xl">
                🛍️
              </div>
              <p className="text-sm font-semibold text-slate-200">Your shopping bag is empty</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Click &ldquo;Add to Cart&rdquo; on any product in your store preview to test cart &amp; checkout flows.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.productId}
                className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800/90 flex gap-3 items-center"
              >
                <div className="w-16 h-16 rounded-xl bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xl">🏺</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-semibold text-white truncate">{item.name}</h4>
                  <p className="text-[11px] text-emerald-400 font-mono font-bold mt-0.5">
                    {formatPrice(item.price)}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-950">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                        className="px-2 py-0.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        −
                      </button>
                      <span className="px-2 text-xs font-mono text-white">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                        className="px-2 py-0.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId)}
                      className="text-[11px] text-rose-400 hover:text-rose-300 ml-auto cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-4 border-t border-slate-800 bg-slate-950 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Subtotal</span>
              <span className="text-base font-bold font-mono text-emerald-400">
                {formatPrice(subtotalPaise)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  closeCartDrawer();
                  onViewCartPage();
                }}
                className="py-2.5 px-3 rounded-xl border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
              >
                View Cart Page
              </button>
              <button
                type="button"
                onClick={() => {
                  closeCartDrawer();
                  onCheckout();
                }}
                className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Checkout →
              </button>
            </div>
            <button
              type="button"
              onClick={clearCart}
              className="w-full text-[11px] text-slate-500 hover:text-slate-300 cursor-pointer"
            >
              Clear Bag
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
