import fs from 'fs';
import path from 'path';
import { isTenantMatch, normalizeTenantStoreId } from '../security/tenant';

// Shared access to the buyer wallet fallback store (same file the existing
// /api/buyer/wallet route uses) for payout resolution + refund restoration.

export interface BuyerWalletTxn {
  id: string;
  walletId: string;
  customerEmail: string;
  storeId: string;
  type: string;
  amount: number;
  description: string;
  orderId?: string;
  utrRef?: string;
  status?: string;
  createdAt: string;
}

export interface BuyerWalletRecord {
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

const FILE = path.join(process.cwd(), 'lib', 'data', 'fallback', 'wallets.json');

export function loadBuyerWalletStore(): { customerWallets: BuyerWalletRecord[]; walletTransactions: BuyerWalletTxn[] } {
  try {
    if (!fs.existsSync(FILE)) return { customerWallets: [], walletTransactions: [] };
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    return {
      customerWallets: Array.isArray(parsed?.customerWallets) ? parsed.customerWallets : [],
      walletTransactions: Array.isArray(parsed?.walletTransactions) ? parsed.walletTransactions : [],
    };
  } catch {
    return { customerWallets: [], walletTransactions: [] };
  }
}

export function saveBuyerWalletStore(store: { customerWallets: BuyerWalletRecord[]; walletTransactions: BuyerWalletTxn[] }) {
  try {
    const dir = path.dirname(FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch (e) {
    console.warn('[BuyerWalletStore] Save error:', e);
  }
}

function findWallet(store: any, email: string, storeId: string): BuyerWalletRecord | null {
  const normalized = String(email || '').toLowerCase();
  return (
    store.customerWallets.find(
      (w: any) => String(w.customerEmail || '').toLowerCase() === normalized && isTenantMatch(w.storeId, storeId)
    ) || null
  );
}

export function createBuyerWalletTransaction(input: {
  email: string;
  storeId: string;
  type: string;
  amount: number;
  description: string;
  orderId?: string;
  status?: string;
  adjustBalance?: boolean;
  adjustCashback?: number;
}): BuyerWalletTxn {
  const store = loadBuyerWalletStore();
  const normalizedEmail = String(input.email || '').toLowerCase();
  const storeId = normalizeTenantStoreId(input.storeId, 'artisancrafts');
  let wallet = findWallet(store, normalizedEmail, storeId);
  if (!wallet && input.adjustBalance) {
    wallet = {
      id: `wal_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      customerEmail: normalizedEmail,
      storeId,
      balance: 0,
      cashbackEarned: 0,
      loyaltyTier: 'BRONZE_USER',
      spendingHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.customerWallets.push(wallet);
  }
  const txn: BuyerWalletTxn = {
    id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    walletId: wallet?.id || '',
    customerEmail: normalizedEmail,
    storeId,
    type: input.type.toUpperCase(),
    amount: Number(input.amount || 0),
    description: input.description,
    orderId: input.orderId || undefined,
    utrRef: `UTR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
    status: input.status || 'Completed',
    createdAt: new Date().toISOString(),
  };
  store.walletTransactions.push(txn);
  if (wallet && input.adjustBalance) {
    wallet.balance = Number(wallet.balance || 0) + Number(input.amount || 0);
    if (input.adjustCashback) {
      wallet.cashbackEarned = Math.max(0, Number(wallet.cashbackEarned || 0) + Number(input.adjustCashback));
    }
    wallet.updatedAt = new Date().toISOString();
  }
  saveBuyerWalletStore(store);
  return txn;
}

export function listPayoutRequests(storeId?: string): BuyerWalletTxn[] {
  const store = loadBuyerWalletStore();
  return store.walletTransactions
    .filter(
      (t) =>
        String(t.type || '').toUpperCase() === 'PAYOUT_REQUEST' &&
        (!storeId || isTenantMatch(t.storeId, storeId))
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function resolvePayoutRequest(txnId: string, decision: 'approve' | 'reject', resolvedBy: string) {
  const store = loadBuyerWalletStore();
  const txn = store.walletTransactions.find((t) => t.id === txnId && String(t.type || '').toUpperCase() === 'PAYOUT_REQUEST');
  if (!txn) throw new Error('Payout request not found.');
  if (txn.status !== 'Requested' && txn.status !== 'PENDING') {
    throw new Error('This payout request is already resolved.');
  }
  const wallet = findWallet(store, txn.customerEmail, txn.storeId);
  if (decision === 'approve') {
    txn.status = 'Completed';
    txn.description = `${txn.description} • Approved by ${resolvedBy}`;
  } else {
    txn.status = 'Rejected';
    txn.description = `${txn.description} • Rejected by ${resolvedBy} (amount restored)`;
    if (wallet) {
      wallet.balance = Number(wallet.balance || 0) + Math.abs(Number(txn.amount || 0));
      wallet.updatedAt = new Date().toISOString();
      store.walletTransactions.push({
        id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        walletId: wallet.id,
        customerEmail: txn.customerEmail,
        storeId: txn.storeId,
        type: 'REFUND',
        amount: Math.abs(Number(txn.amount || 0)),
        description: `Payout request rejected — amount restored (${txn.utrRef || txn.id})`,
        orderId: txn.orderId,
        utrRef: `UTR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        status: 'Completed',
        createdAt: new Date().toISOString(),
      });
    }
  }
  saveBuyerWalletStore(store);
  return txn;
}

// On cancellation/refund: reverse order cashback and restore any wallet
// funds actually spent on the order. Idempotent per order.
export function restoreOrderWalletFunds(order: { id: string; orderNumber?: string; email: string; storeId?: string }): {
  cashbackReversed: number;
  walletRestored: number;
} {
  const email = String(order.email || '').trim().toLowerCase();
  const storeId = normalizeTenantStoreId(String(order.storeId || ''), 'artisancrafts');
  if (!email || !order.id) return { cashbackReversed: 0, walletRestored: 0 };
  const store = loadBuyerWalletStore();
  const mine = store.walletTransactions.filter(
    (t) => String(t.customerEmail || '').toLowerCase() === email && (t.orderId === order.id || t.orderId === order.orderNumber)
  );
  const already = (type: string) => mine.some((t) => String(t.type || '').toUpperCase() === type);

  let cashbackReversed = 0;
  const cashbackTotal = mine
    .filter((t) => String(t.type || '').toUpperCase() === 'CASHBACK')
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  if (cashbackTotal > 0 && !already('CASHBACK_REVERSAL')) {
    createBuyerWalletTransaction({
      email,
      storeId,
      type: 'CASHBACK_REVERSAL',
      amount: -cashbackTotal,
      description: `Cashback reversed — order ${order.orderNumber || order.id} cancelled/refunded`,
      orderId: order.id,
      adjustBalance: true,
      adjustCashback: -cashbackTotal,
    });
    cashbackReversed = cashbackTotal;
  }

  let walletRestored = 0;
  const spentTotal = mine
    .filter((t) => String(t.type || '').toUpperCase() === 'DEBIT')
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  if (spentTotal > 0 && !already('REFUND')) {
    createBuyerWalletTransaction({
      email,
      storeId,
      type: 'REFUND',
      amount: spentTotal,
      description: `Refund restored to wallet — order ${order.orderNumber || order.id} cancelled/refunded`,
      orderId: order.id,
      adjustBalance: true,
    });
    walletRestored = spentTotal;
  }
  return { cashbackReversed, walletRestored };
}
