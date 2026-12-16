import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { prisma } from '../lib/prisma';
import {
  DATA_DIR,
  LEGACY_DOT_DATA_DIR,
  LEGACY_FALLBACK_DIR,
  LEGACY_UPLOADS_DIR,
  PUBLISHED_DIR,
  UPLOADS_DIR,
  migrateLegacyDirToDataSubdir,
  resolveRuntimeDataFile,
} from '../lib/data/runtime-paths';
import { syncStoreDomainSettingToSupabase, syncAppStateRecordSilently } from '../lib/storage/supabase-settings-sync';
import { syncPublishedBundleToCloud } from '../lib/storage/supabase-storage';

function readJsonSafe(filePath: string): any {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

async function main() {
  if (!process.argv.includes('--skip-push')) {
    console.log('[migrate-all] 1/5 Pushing Prisma SQLite schema...');
    const prismaBin = path.resolve(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');
    execFileSync(process.execPath, [prismaBin, 'db', 'push', '--skip-generate'], { stdio: 'inherit' });
  } else {
    console.log('[migrate-all] 1/5 Prisma schema push handled externally (--skip-push).');
  }

  console.log('[migrate-all] 2/5 Migrating legacy .data/ & fallback JSONs into persistent data/ ...');
  const migratedPairs: Array<[string, string[]]> = [
    ['saved-blueprint.json', [path.join(LEGACY_FALLBACK_DIR, 'saved-blueprint.json')]],
    ['buyers.json', [path.join(LEGACY_FALLBACK_DIR, 'buyers.json')]],
    ['addresses.json', [path.join(LEGACY_FALLBACK_DIR, 'addresses.json')]],
    ['orders.json', [path.join(LEGACY_FALLBACK_DIR, 'orders.json')]],
    ['wallets.json', [path.join(LEGACY_FALLBACK_DIR, 'wallets.json')]],
    ['promotions.json', [path.join(LEGACY_FALLBACK_DIR, 'promotions.json')]],
    ['subscribers.json', [path.join(LEGACY_FALLBACK_DIR, 'subscribers.json')]],
    ['inquiries.json', [path.join(LEGACY_FALLBACK_DIR, 'inquiries.json')]],
    ['ai-chat-config.json', [path.join(LEGACY_FALLBACK_DIR, 'ai-chat-config.json')]],
    ['wishlist.json', [path.join(LEGACY_DOT_DATA_DIR, 'wishlist.json')]],
    ['custom_html_components.json', [path.join(LEGACY_DOT_DATA_DIR, 'custom_html_components.json')]],
  ];
  for (const [name, legacy] of migratedPairs) {
    resolveRuntimeDataFile(name, legacy);
  }
  const bpMigrated = migrateLegacyDirToDataSubdir(path.join(LEGACY_FALLBACK_DIR, 'blueprints'), 'blueprints');
  console.log(`[migrate-all]    Blueprints copied into data/blueprints: ${bpMigrated}`);

  console.log('[migrate-all] 3/5 Consolidating legacy uploads/ -> public/uploads/ ...');
  if (fs.existsSync(LEGACY_UPLOADS_DIR)) {
    const copyUploads = (srcDir: string, dstDir: string) => {
      if (!fs.existsSync(dstDir)) fs.mkdirSync(dstDir, { recursive: true });
      for (const entry of fs.readdirSync(srcDir)) {
        const s = path.join(srcDir, entry);
        const d = path.join(dstDir, entry);
        if (fs.statSync(s).isDirectory()) copyUploads(s, d);
        else if (fs.statSync(s).isFile() && !fs.existsSync(d)) fs.copyFileSync(s, d);
      }
    };
    copyUploads(LEGACY_UPLOADS_DIR, UPLOADS_DIR);
  }

  console.log('[migrate-all] 4/5 Syncing Seller, Buyer & SuperAdmin JSON states to Prisma + Supabase ...');
  const domainFiles: Array<[string, string]> = [
    ['seller-ai-agents.json', 'aiAgents'],
    ['seller-finance-settings.json', 'finance'],
    ['seller-inventory-settings.json', 'inventory'],
    ['seller-invoice-settings.json', 'invoice'],
    ['seller-leads.json', 'leads'],
    ['seller-logistics-aggregators.json', 'logistics'],
    ['seller-notifications.json', 'notifications'],
    ['seller-offer-settings.json', 'offers'],
    ['seller-security-settings.json', 'security'],
    ['seller-social-media.json', 'socialMedia'],
    ['seller-support-settings.json', 'support'],
    ['seller-payment-gateways.json', 'paymentGateways'],
    ['seller-domains.json', 'domains'],
  ];
  let domainCount = 0;
  for (const [fileName, domainKey] of domainFiles) {
    const data = readJsonSafe(path.join(DATA_DIR, fileName));
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      for (const [storeId, state] of Object.entries(data)) {
        await syncStoreDomainSettingToSupabase(storeId, domainKey, state);
        domainCount++;
      }
    }
  }

  // KYC profiles
  const kycAll = readJsonSafe(path.join(DATA_DIR, 'seller-kyc.json'));
  if (kycAll && typeof kycAll === 'object') {
    for (const [storeId, rec] of Object.entries<any>(kycAll)) {
      if (!rec) continue;
      await (prisma as any).sellerKycProfile?.upsert?.({
        where: { storeId },
        create: {
          storeId,
          ownerName: String(rec.ownerName || ''),
          pan: String(rec.panNumber || rec.pan || ''),
          gstin: String(rec.gstNumber || rec.gstin || ''),
          verificationStatus: String(rec.verificationStatus || 'PENDING'),
          bankJson: JSON.stringify(rec.bank || {}),
          documentsJson: JSON.stringify(rec.documents || {}),
          locationsJson: JSON.stringify(rec.locations || []),
          membershipJson: JSON.stringify(rec.membership || {}),
        },
        update: {
          ownerName: String(rec.ownerName || ''),
          pan: String(rec.panNumber || rec.pan || ''),
          gstin: String(rec.gstNumber || rec.gstin || ''),
          verificationStatus: String(rec.verificationStatus || 'PENDING'),
          bankJson: JSON.stringify(rec.bank || {}),
          documentsJson: JSON.stringify(rec.documents || {}),
          locationsJson: JSON.stringify(rec.locations || []),
          membershipJson: JSON.stringify(rec.membership || {}),
        },
      });
    }
  }

  // Buyer wallets
  const wallets = readJsonSafe(path.join(DATA_DIR, 'wallets.json'));
  if (wallets && Array.isArray(wallets.customerWallets)) {
    for (const w of wallets.customerWallets) {
      if (!w?.id || !w?.customerEmail) continue;
      await (prisma as any).buyerWallet?.upsert?.({
        where: { customerEmail_storeId: { customerEmail: String(w.customerEmail).toLowerCase(), storeId: String(w.storeId || 'artisancrafts') } },
        create: {
          id: String(w.id),
          customerEmail: String(w.customerEmail).toLowerCase(),
          storeId: String(w.storeId || 'artisancrafts'),
          balance: Math.round(Number(w.balance) || 0),
          cashbackEarned: Math.round(Number(w.cashbackEarned) || 0),
          loyaltyTier: String(w.loyaltyTier || 'Bronze'),
        },
        update: {
          balance: Math.round(Number(w.balance) || 0),
          cashbackEarned: Math.round(Number(w.cashbackEarned) || 0),
          loyaltyTier: String(w.loyaltyTier || 'Bronze'),
        },
      });
    }
  }

  // SuperAdmin state files
  const adminFiles = [
    'admin-escrow-config.json',
    'privacy-settings.json',
    'policy-versions.json',
    'policy-acceptances.json',
    'runtime-kv.json',
  ];
  for (const f of adminFiles) {
    const payload = readJsonSafe(path.join(DATA_DIR, f));
    if (payload !== null) {
      await syncAppStateRecordSilently('superadmin', f.replace('.json', ''), payload);
    }
  }

  console.log('[migrate-all] 5/5 Indexing & syncing published stores -> Prisma PublishedArtifact + Supabase Storage...');
  let storeCount = 0;
  let artifactCount = 0;
  if (fs.existsSync(PUBLISHED_DIR)) {
    for (const slug of fs.readdirSync(PUBLISHED_DIR)) {
      const storeDir = path.join(PUBLISHED_DIR, slug);
      if (fs.statSync(storeDir).isDirectory()) {
        const res = await syncPublishedBundleToCloud(slug, storeDir);
        storeCount++;
        artifactCount += res.indexed;
      }
    }
  }

  console.log(
    `[migrate-all] DONE: sellerDomainRecords=${domainCount}, publishedStores=${storeCount}, publishedArtifacts=${artifactCount}`
  );
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error('[migrate-all] ERROR:', err);
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
