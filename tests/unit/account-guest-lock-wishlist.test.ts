import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { generateStoreJs } from '../../lib/generator/js';
import { GET as getWallet } from '../../app/api/buyer/wallet/route';
import { NextRequest } from 'next/server';

describe('Guest Account Protection, Wallet Isolation & Wishlist Navigation', () => {
  it('should zero out wallet balance and lock private tabs for guest visitors in client JS', () => {
    const js = generateStoreJs();

    // 1. Wallet chip hidden and zeroed for guests
    expect(js).toContain("accountWalletChip.classList.add('hidden')");
    expect(js).toContain("headerBal.textContent = '₹0.00'");
    expect(js).toContain("walletBadge.textContent = '₹0'");

    // 2. Wallet & Profile locked with guest notices
    expect(js).toContain("walletAuthContainer.classList.add('hidden')");
    expect(js).toContain("walletGuestNotice.classList.remove('hidden')");
    expect(js).toContain("profileGrid.classList.add('hidden')");
    expect(js).toContain("profileGuestNotice.classList.remove('hidden')");
    expect(js).toContain("btnAddAddress.classList.add('hidden')");

    // 3. getStoredWallet strictly returns 0 balance for guest users
    expect(js).toContain('function getStoredWallet()');
    expect(js).toContain('const user = Auth.getUser();');
    expect(js).toContain('if (!user) {');
    expect(js).toContain('balance: 0');

    // 4. syncWalletWithApi never syncs or seeds fake funds for unauthenticated sessions
    expect(js).toContain('function syncWalletWithApi()');
    expect(js).toContain('if (!user || !token) {');
    expect(js).toContain('renderWallet();');

    // 5. Hash change router defaults guest to wishlist
    expect(js).toContain('const isSignedIn = Boolean(Auth.getUser());');
    expect(js).toContain("const defaultTab = isSignedIn ? 'orders' : 'wishlist';");

    // 6. Logout purges session caches and reloads cleanly
    expect(js).toContain("localStorage.removeItem(getStoreKey('sovereign_wallet'))");
    expect(js).toContain("localStorage.removeItem(getStoreKey('sovereign_addresses'))");
  });

  it('should include guest notices and auth containers in generated account.html', () => {
    const accountHtmlPath = path.resolve(process.cwd(), 'published/varanasi-weavers/account.html');
    expect(fs.existsSync(accountHtmlPath)).toBe(true);

    const html = fs.readFileSync(accountHtmlPath, 'utf-8');

    // Header wallet chip
    expect(html).toContain('id="account-wallet-chip"');
    expect(html).toContain('id="account-header-wallet-balance"');

    // Wallet guest lock notice & auth container
    expect(html).toContain('id="wallet-guest-notice"');
    expect(html).toContain('id="wallet-auth-container"');
    expect(html).toContain('Sign In to Access Wallet');

    // Profile guest lock notice & forms grid
    expect(html).toContain('id="profile-guest-notice"');
    expect(html).toContain('id="account-profile-grid"');
    expect(html).toContain('Sign In to Access Profile');

    // Wishlist navigation and container
    expect(html).toContain('id="account-pane-wishlist"');
    expect(html).toContain('id="account-wishlist-grid"');
    expect(html).toContain('Saved Wishlist');
  });

  it('should return strictly 0 balance and GUEST tier for unauthenticated wallet API requests', async () => {
    const req = new NextRequest('http://localhost:3000/api/buyer/wallet', {
      method: 'GET',
    });

    const res = await getWallet(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.wallet).toBeDefined();
    expect(data.wallet.balance).toBe(0);
    expect(data.wallet.cashbackEarned).toBe(0);
    expect(data.wallet.loyaltyTier).toBe('GUEST');
    expect(data.wallet.spendingHistory).toEqual([]);
    expect(data.transactions).toEqual([]);
  });
});

