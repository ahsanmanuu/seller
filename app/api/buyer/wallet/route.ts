import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { extractStoreIdFromRequest, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';

const FALLBACK_WALLETS_FILE = path.join(process.cwd(), 'lib', 'data', 'fallback', 'wallets.json');

// Wallet grouping must also unify hyphenated legacy slugs
// (e.g. store-artisan-crafts-01) with the canonical artisancrafts wallet.
function isArtisanGroup(id: string) {
  const n = String(id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return n.includes('artisancrafts') || n === 'storeartisan01' || n === 'artisancrafts';
}
function walletStoreMatch(a: string, b: string) {
  return isTenantMatch(a, b) || (isArtisanGroup(a) && isArtisanGroup(b));
}

interface CustomerWallet {
  id: string;
  customerEmail: string;
  storeId: string;
  balance: number;
  cashbackEarned: number;
  loyaltyTier: string;
  spendingHistory: Array<{ month: string; spent: number; cashback: number }>;
  createdAt: string;
  updatedAt: string;
}

interface WalletTransaction {
  id: string;
  walletId: string;
  customerEmail: string;
  storeId: string;
  type: string;
  amount: number;
  description: string;
  orderId?: string;
  utrRef?: string;
  createdAt: string;
  status?: string;
}

interface WalletDataStore {
  customerWallets: CustomerWallet[];
  walletTransactions: WalletTransaction[];
}

function loadWalletStore(): WalletDataStore {
  try {
    if (!fs.existsSync(FALLBACK_WALLETS_FILE)) {
      const dir = path.dirname(FALLBACK_WALLETS_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const initial: WalletDataStore = { customerWallets: [], walletTransactions: [] };
      fs.writeFileSync(FALLBACK_WALLETS_FILE, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(FALLBACK_WALLETS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      customerWallets: Array.isArray(parsed?.customerWallets) ? parsed.customerWallets : [],
      walletTransactions: Array.isArray(parsed?.walletTransactions) ? parsed.walletTransactions : [],
    };
  } catch {
    return { customerWallets: [], walletTransactions: [] };
  }
}

function saveWalletStore(store: WalletDataStore) {
  try {
    const dir = path.dirname(FALLBACK_WALLETS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(FALLBACK_WALLETS_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch (e) {
    console.warn('[WalletStore] Save error:', e);
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const emailParam = searchParams.get('email');
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');

    let userEmail = emailParam;
    let verifiedUserStoreId: string | undefined;
    if (token) {
      const user = verifyBuyerToken(token);
      if (user) {
        userEmail = user.email;
        verifiedUserStoreId = user.storeId;
      }
    }
    const rawTargetStoreId = normalizeTenantStoreId(
      extractStoreIdFromRequest(request, undefined, verifiedUserStoreId || 'artisancrafts')
    );
    // Canonicalize legacy store aliases so one buyer has ONE wallet per store group
    const targetStoreId = walletStoreMatch('artisancrafts', rawTargetStoreId) ? 'artisancrafts' : rawTargetStoreId;

    if (!userEmail) {
      return NextResponse.json({
        success: true,
        wallet: {
          balance: 0,
          cashbackEarned: 0,
          loyaltyTier: 'GUEST',
          spendingHistory: [],
        },
        transactions: [],
      });
    }

    const normalizedEmail = userEmail.toLowerCase();
    const isDemo =
      walletStoreMatch('artisancrafts', targetStoreId) &&
      (normalizedEmail === 'user.demo@artisancrafts.in' || normalizedEmail === 'patron.demo@artisancrafts.in');
    const store = loadWalletStore();

    let wallet = store.customerWallets.find(
      (w) =>
        walletStoreMatch(w.storeId, targetStoreId) &&
        (w.customerEmail.toLowerCase() === normalizedEmail ||
          (isDemo && (w.customerEmail === 'patron.demo@artisancrafts.in' || w.customerEmail === 'user.demo@artisancrafts.in')))
    );

    // Consolidate legacy alias wallets (e.g. store-artisan-crafts-01 + artisancrafts)
    // into the canonical wallet so the buyer sees one unified balance/ledger.
    if (wallet) {
      const aliases = store.customerWallets.filter(
        (w) => walletStoreMatch(w.storeId, targetStoreId) && w.customerEmail.toLowerCase() === normalizedEmail
      );
      if (aliases.length > 1) {
        const canonical = aliases.find((w) => w.storeId === targetStoreId) || aliases[0];
        canonical.storeId = targetStoreId;
        for (const other of aliases) {
          if (other.id === canonical.id) continue;
          canonical.balance = Number(canonical.balance || 0) + Number(other.balance || 0);
          canonical.cashbackEarned = Number(canonical.cashbackEarned || 0) + Number(other.cashbackEarned || 0);
          for (const t of store.walletTransactions) {
            if (t.walletId === other.id) { t.walletId = canonical.id; t.storeId = targetStoreId; }
          }
          store.customerWallets = store.customerWallets.filter((w) => w.id !== other.id);
        }
        canonical.updatedAt = new Date().toISOString();
        wallet = canonical;
        saveWalletStore(store);
      }
    }

    if (!wallet) {
      wallet = {
        id: `wal_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        customerEmail: normalizedEmail,
        storeId: targetStoreId,
        balance: isDemo ? 2450 : 0,
        cashbackEarned: isDemo ? 250 : 0,
        loyaltyTier: isDemo ? 'GOLD_USER' : 'BRONZE_USER',
        spendingHistory: isDemo ? [
          { month: 'Sep 26', spent: 3400, cashback: 340 },
          { month: 'Oct 26', spent: 5800, cashback: 580 },
          { month: 'Nov 26', spent: 2100, cashback: 210 },
        ] : [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      store.customerWallets.push(wallet);
      saveWalletStore(store);
    }

    let transactions = store.walletTransactions.filter(
      (t) =>
        walletStoreMatch(t.storeId, targetStoreId) &&
        (t.customerEmail.toLowerCase() === normalizedEmail ||
          (isDemo && (t.customerEmail === 'patron.demo@artisancrafts.in' || t.customerEmail === 'user.demo@artisancrafts.in')))
    );

    if (transactions.length === 0 && isDemo) {
      transactions = [
        {
          id: `tx_init_01_${Date.now()}`,
          walletId: wallet.id,
          customerEmail: normalizedEmail,
          storeId: targetStoreId,
          type: 'CREDIT',
          amount: 2000,
          description: 'Direct Wallet Top-up (Instant Settlement)',
          status: 'Completed',
          utrRef: 'UTR-CB-88129',
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        },
        {
          id: `tx_init_02_${Date.now()}`,
          walletId: wallet.id,
          customerEmail: normalizedEmail,
          storeId: targetStoreId,
          type: 'CREDIT',
          amount: 450,
          description: '5% Instant Cashback (Catalog Order #ORD-7712)',
          status: 'Completed',
          utrRef: 'UTR-TOPUP-99301',
          createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ];
      store.walletTransactions.push(...transactions);
      saveWalletStore(store);
    }

    transactions.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    // Filters: ?from=ISO&to=ISO&type=ALL|CREDIT|DEBIT|REFUND|PAYOUT|CASHBACK&sort=newest|oldest|amount_desc|amount_asc
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');
    const typeParam = String(searchParams.get('type') || 'ALL').toUpperCase();
    const sortParam = String(searchParams.get('sort') || 'newest').toLowerCase();
    const TYPE_GROUPS: Record<string, string[]> = {
      CREDIT: ['TOPUP', 'CREDIT', 'CASHBACK'],
      DEBIT: ['DEBIT', 'CASHBACK_REVERSAL'],
      REFUND: ['REFUND', 'REFUND_RESTORED'],
      PAYOUT: ['PAYOUT_REQUEST', 'PAYOUT'],
      CASHBACK: ['CASHBACK', 'CASHBACK_REVERSAL'],
    };
    let filtered = transactions;
    if (fromParam) filtered = filtered.filter((t) => new Date(t.createdAt).getTime() >= new Date(fromParam).getTime());
    if (toParam) filtered = filtered.filter((t) => new Date(t.createdAt).getTime() <= new Date(toParam).getTime());
    if (TYPE_GROUPS[typeParam]) {
      filtered = filtered.filter((t) => TYPE_GROUPS[typeParam].includes(String(t.type || '').toUpperCase()));
    }
    if (sortParam === 'oldest') filtered = [...filtered].reverse();
    else if (sortParam === 'amount_desc') filtered = [...filtered].sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0));
    else if (sortParam === 'amount_asc') filtered = [...filtered].sort((a, b) => Number(a.amount || 0) - Number(b.amount || 0));

    const totals = filtered.reduce(
      (acc, t) => {
        const ty = String(t.type || '').toUpperCase();
        if (ty === 'DEBIT' || ty === 'CASHBACK_REVERSAL' || ty === 'PAYOUT_REQUEST' || ty === 'PAYOUT') acc.debitTotal += Math.abs(Number(t.amount || 0));
        else acc.creditTotal += Math.abs(Number(t.amount || 0));
        return acc;
      },
      { creditTotal: 0, debitTotal: 0 }
    );

    const storeNames = new Map<string, string>();
    try {
      const { prisma } = await import('@/lib/prisma');
      const stores = await prisma.store.findMany({ select: { id: true, slug: true, name: true } });
      for (const s of stores as any[]) {
        if (s.id) storeNames.set(String(s.id), s.name);
        if (s.slug) storeNames.set(String(s.slug), s.name);
      }
    } catch {}

    return NextResponse.json({
      success: true,
      wallet,
      transactions: filtered.map((t) => ({
        ...t,
        amount: Math.abs(Number(t.amount || 0)),
        storeName: storeNames.get(String(t.storeId || '')) || t.storeId,
      })),
      totals: { ...totals, count: filtered.length },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, amount, type = 'TOPUP', description, orderId } = body;

    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');

    let userEmail = email;
    let verifiedUserStoreId: string | undefined;
    if (token) {
      const user = verifyBuyerToken(token);
      if (user) {
        userEmail = user.email;
        verifiedUserStoreId = user.storeId;
      }
    }
    const rawTargetStoreId = normalizeTenantStoreId(
      extractStoreIdFromRequest(request, body, verifiedUserStoreId || 'artisancrafts')
    );
    const targetStoreId = walletStoreMatch('artisancrafts', rawTargetStoreId) ? 'artisancrafts' : rawTargetStoreId;

    if (!userEmail) {
      return NextResponse.json(
        { success: false, error: 'User email is required' },
        { status: 400 }
      );
    }

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Valid positive amount required' },
        { status: 400 }
      );
    }

    const normalizedEmail = userEmail.toLowerCase();

    // Payout request: hold (deduct) the amount now; seller/admin approve or
    // reject from their payout desks (rejection restores the balance).
    if (String(body.action || '') === 'payout_request') {
      const { createBuyerWalletTransaction, loadBuyerWalletStore } = await import('@/lib/data/buyer-wallet-store');
      const existingStore = loadBuyerWalletStore();
      const existingWallet = existingStore.customerWallets.find(
        (w) => w.customerEmail.toLowerCase() === normalizedEmail && walletStoreMatch(w.storeId, targetStoreId)
      );
      const available = Number(existingWallet?.balance || 0);
      if (available < numAmount) {
        return NextResponse.json({ success: false, error: 'Insufficient wallet balance for this payout request' }, { status: 400 });
      }
      const method = String(body.method || 'UPI').toUpperCase() === 'BANK' ? 'BANK' : 'UPI';
      const destination = String(body.destination || '').trim();
      const txn = createBuyerWalletTransaction({
        email: normalizedEmail,
        storeId: targetStoreId,
        type: 'PAYOUT_REQUEST',
        amount: -numAmount,
        description: `Payout request (${method})${destination ? ' to ' + destination : ''}`,
        status: 'Requested',
        adjustBalance: true,
      });
      const refreshed = loadBuyerWalletStore();
      const refreshedWallet =
        refreshed.customerWallets.find(
          (w) => w.customerEmail.toLowerCase() === normalizedEmail && walletStoreMatch(w.storeId, targetStoreId)
        ) || existingWallet;
      return NextResponse.json(
        { success: true, wallet: refreshedWallet, transaction: txn },
        { status: 201 }
      );
    }

    const store = loadWalletStore();

    let wallet = store.customerWallets.find(
      (w) => w.customerEmail.toLowerCase() === normalizedEmail && walletStoreMatch(w.storeId, targetStoreId)
    );

    if (!wallet) {
      wallet = {
        id: `wal_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        customerEmail: normalizedEmail,
        storeId: targetStoreId,
        balance: 0,
        cashbackEarned: 0,
        loyaltyTier: 'GOLD_USER',
        spendingHistory: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      store.customerWallets.push(wallet);
    }

    if (type === 'DEBIT') {
      if (wallet.balance < numAmount) {
        return NextResponse.json(
          { success: false, error: 'Insufficient wallet balance' },
          { status: 400 }
        );
      }
      wallet.balance -= numAmount;
    } else {
      wallet.balance += numAmount;
      if (type === 'CASHBACK') {
        wallet.cashbackEarned = (wallet.cashbackEarned || 0) + numAmount;
      }
    }
    wallet.updatedAt = new Date().toISOString();

    const newTx: WalletTransaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      walletId: wallet.id,
      customerEmail: normalizedEmail,
      storeId: targetStoreId,
      type: type.toUpperCase(),
      amount: numAmount,
      description: description || (type === 'TOPUP' ? 'Wallet Top-up' : 'Transaction'),
      orderId: orderId || undefined,
      utrRef: `UTR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      status: 'Completed',
      createdAt: new Date().toISOString(),
    };

    store.walletTransactions.push(newTx);
    saveWalletStore(store);

    const userTransactions = store.walletTransactions
      .filter((t) => t.customerEmail.toLowerCase() === normalizedEmail && walletStoreMatch(t.storeId, targetStoreId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return NextResponse.json({
      success: true,
      wallet,
      transaction: newTx,
      transactions: userTransactions,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
