import { describe, it, expect } from 'vitest';
import vm from 'vm';
import { generateStoreJs } from '@/lib/generator/js';

describe('Checkout Page Runtime Rendering (non-empty cart)', () => {
  it('renders products and exact INR amounts in checkout without TDZ ReferenceError', () => {
    const js = generateStoreJs({ storeId: 'lko', storeName: 'LKO Store' });
    const store: Record<string, string> = {
      sovereign_cart_items_lko: JSON.stringify([
        { id: 'prod_1', name: 'Heritage Brass Lamp', price: 185000, basePrice: 1850, quantity: 2, image: 'https://example.com/lamp.jpg' },
      ]),
      sovereign_cart_user_modified_lko: '1',
    };
    const mkEl = (id = '') => ({
      id,
      innerHTML: '',
      textContent: '',
      value: '',
      className: '',
      dataset: {},
      style: {},
      children: [],
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      setAttribute() {},
      getAttribute() { return null; },
      addEventListener() {},
      removeEventListener() {},
      appendChild() {},
      insertAdjacentElement() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      closest() { return null; },
      parentElement: null,
    });
    const els: Record<string, ReturnType<typeof mkEl>> = {
      'checkout-items-list': mkEl('checkout-items-list'),
      'checkout-subtotal': mkEl('checkout-subtotal'),
      'checkout-shipping': mkEl('checkout-shipping'),
      'checkout-total': mkEl('checkout-total'),
      'checkout-discount': mkEl('checkout-discount'),
      'checkout-discount-row': mkEl('checkout-discount-row'),
      'btn-place-order': mkEl('btn-place-order'),
    };
    const consoleErrors: any[] = [];
    const doc = {
      readyState: 'complete',
      title: 'Checkout - LKO Store',
      cookie: '',
      head: mkEl('head'),
      body: mkEl('body'),
      getElementById: (id: string) => els[id] || null,
      querySelector: (sel: string) => (sel.includes('store-slug') ? { getAttribute: () => 'lko' } : null),
      querySelectorAll: () => [],
      createElement: (tag: string) => mkEl(tag),
      addEventListener() {},
      removeEventListener() {},
    };
    const win: any = {
      location: { pathname: '/published/lko/checkout.html', href: 'https://example.com/published/lko/checkout.html', search: '' },
      document: doc,
      localStorage: {
        getItem: (k: string) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
        setItem: (k: string, v: string) => { store[k] = String(v); },
        removeItem: (k: string) => { delete store[k]; },
      },
      sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      fetch: () => Promise.resolve({ ok: false, json: () => Promise.resolve({}) }),
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {},
      CustomEvent: class { constructor(public type: string, public detail?: any) {} },
      Headers: class { set() {} has() { return false; } },
      navigator: { clipboard: { writeText: () => Promise.resolve() } },
      setTimeout: () => 0,
      clearTimeout() {},
      setInterval: () => 0,
      clearInterval() {},
      console: { log() {}, warn() {}, error: (...a: any[]) => consoleErrors.push(a) },
      AbortController: class { abort() {} signal = {}; },
    };
    win.window = win;
    const ctx = vm.createContext({ ...win, document: doc, window: win, localStorage: win.localStorage, sessionStorage: win.sessionStorage, fetch: win.fetch, console: win.console, CustomEvent: win.CustomEvent, Headers: win.Headers, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout, setInterval: win.setInterval, clearInterval: win.clearInterval, AbortController: win.AbortController, URL, URLSearchParams, Date, Math, JSON, RegExp, Object, Array, String, Number, Boolean, Set, Map, Promise, Error, encodeURIComponent, decodeURIComponent, parseFloat, parseInt, isNaN, isFinite });
    vm.runInContext(js, ctx);

    const checkoutErrors = consoleErrors.filter((args) => String(args[0] || '').includes('Checkout page init error'));
    expect(checkoutErrors).toEqual([]);
    expect(els['checkout-items-list'].innerHTML).toContain('Heritage Brass Lamp');
    expect(els['checkout-items-list'].innerHTML).toContain('https://example.com/lamp.jpg');
    expect(els['checkout-subtotal'].textContent).toContain('3,700.00');
    expect(els['checkout-total'].textContent).toContain('3,700.00');
  });
});
