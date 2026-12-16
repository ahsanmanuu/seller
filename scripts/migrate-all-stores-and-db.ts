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
import {
  syncStoreDomainSettingToSupabase,
  syncAppStateRecordSilently,
  syncKycAndMembershipToSupabase,
  syncSupportTicketsToSupabaseSilently,
  syncWarrantiesToSupabaseSilently,
} from '../lib/storage/supabase-settings-sync';
import { getStoreKyc } from '../lib/data/kyc-service';
import { isSupabaseConfigured, supabaseAdmin, syncPublishedBundleToCloud } from '../lib/storage/supabase-storage';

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
  const isTestKey = (k: string) =>
    /^(kyc_iso_|kyc_guard_|support_iso_|sup_a_|sup_b_|sup_exp_|ld_|polstore|polver|antigravity_e2e_|test[-_]|audit[-_]|smoke[-_]|crm_test_|ord_test_|int_test_)/i.test(
      k
    );
  let domainCount = 0;
  for (const [fileName, domainKey] of domainFiles) {
    const data = readJsonSafe(path.join(DATA_DIR, fileName));
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const entries = Object.entries(data).filter(([storeId]) => !isTestKey(storeId));
      for (let i = 0; i < entries.length; i += 10) {
        await Promise.all(
          entries.slice(i, i + 10).map(async ([storeId, state]: [string, any]) => {
            if (domainKey === 'leads' && state && typeof state === 'object') {
              const leadsArr = Array.isArray(state.leads) ? state.leads : [];
              await syncStoreDomainSettingToSupabase(storeId, 'leads', {
                storeId,
                updatedAt: state.updatedAt || new Date().toISOString(),
                config: state.config || {},
                summary: {
                  totalLeads: leadsArr.length,
                  hotLeadsCount: leadsArr.filter((l: any) => (l.potentialScore || 0) >= (state.config?.highPotentialThreshold || 75)).length,
                  convertedCount: leadsArr.filter((l: any) => l.status === 'CONVERTED').length,
                  newCount: leadsArr.filter((l: any) => l.status === 'NEW').length,
                  pipelineValueInr: leadsArr.filter((l: any) => l.status !== 'LOST').reduce((n: number, l: any) => n + (l.estimatedValueInr || 0), 0),
                },
                leads: leadsArr.slice(0, 200),
                competitors: state.competitors || [],
              });
            } else {
              await syncStoreDomainSettingToSupabase(storeId, domainKey, state);
            }
            domainCount++;
          })
        );
      }
    }
  }

  // Support tickets & live chat conversations -> Supabase store_settings + customer_tickets
  const supportAll = readJsonSafe(path.join(DATA_DIR, 'seller-support.json'));
  if (supportAll && typeof supportAll === 'object' && !Array.isArray(supportAll)) {
    for (const [storeId, st] of Object.entries<any>(supportAll)) {
      if (isTestKey(storeId) || !st?.conversations) continue;
      await syncSupportTicketsToSupabaseSilently(storeId, st.conversations);
    }
  }

  // Warranties -> Supabase store_settings + customer_warranties
  const warrantiesAll = readJsonSafe(path.join(DATA_DIR, 'warranties.json'));
  if (Array.isArray(warrantiesAll) && warrantiesAll.length > 0) {
    await syncWarrantiesToSupabaseSilently(warrantiesAll);
  }

  // KYC profiles & Premium Membership Registry -> Prisma + Supabase (`store_settings`, `stores`, `premium_memberships`)
  const kycAll = readJsonSafe(path.join(DATA_DIR, 'seller-kyc.json'));
  const syncedKycIds = new Set<string>();
  if (kycAll && typeof kycAll === 'object') {
    for (const [storeId, rec] of Object.entries<any>(kycAll)) {
      if (!rec) continue;
      syncedKycIds.add(storeId.toLowerCase());
      await syncKycAndMembershipToSupabase({
        storeId,
        storeName: String(rec.storeName || storeId),
        verificationStatus: String(rec.verificationStatus || 'ACTION_REQUIRED'),
        readinessScore: Number(rec.readinessScore || 0),
        owner: rec.owner || {},
        bank: rec.bank || {},
        documents: Array.isArray(rec.documents) ? rec.documents : [],
        locations: Array.isArray(rec.locations) ? rec.locations : [],
        membership: rec.membership || {},
        adminReview: rec.adminReview,
        submittedAt: rec.submittedAt,
        updatedAt: rec.updatedAt,
      });
    }
  }

  // Ensure every registered Supabase store also has a baseline KYC + Premium Membership entry synced
  if (isSupabaseConfigured() && supabaseAdmin) {
    try {
      const { data: cloudStores } = await supabaseAdmin.from('stores').select('id,slug,name,owner_email,phone');
      if (Array.isArray(cloudStores)) {
        for (const st of cloudStores) {
          const slugOrId = String(st.slug || st.id || '').trim();
          if (!slugOrId) continue;
          const rec = await getStoreKyc(slugOrId);
          if (!rec.owner.email && st.owner_email) rec.owner.email = st.owner_email;
          if (!rec.owner.phone && st.phone) rec.owner.phone = st.phone;
          if (st.name && (!rec.storeName || rec.storeName.toLowerCase() === slugOrId.toLowerCase())) {
            rec.storeName = st.name;
          }
          await syncKycAndMembershipToSupabase(rec);
        }
      }
    } catch {}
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
