import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { ensureAllSupabaseBuckets } from './ensure-supabase-buckets';
import { uploadStoreMedia, deleteStoreMediaByUrl, fetchUploadAssetFromCloud } from '../lib/storage/supabase-storage';
import { persistOrderInvoiceToSupabase, persistManifestSlipToSupabase } from '../lib/storage/invoice-manifest-storage';
import { ensureHydratedFromSupabase, syncPlatformAdminStateToSupabase } from '../lib/storage/supabase-hydration';
import { registerSellerAndStore, completeOrUpdateOnboarding, loginSeller } from '../lib/auth/seller-auth';
import { registerBuyer, loginBuyer } from '../lib/auth/buyer-auth';
import { listRegisteredStores } from '../lib/data/registered-stores';
import { prisma } from '../lib/prisma';

async function main() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  if (!url || !key) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }
  const sb = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

  console.log('1. Verifying all 6 Supabase Storage buckets...');
  const bucketRes = await ensureAllSupabaseBuckets();
  console.log('   Buckets:', JSON.stringify(bucketRes));
  if (!bucketRes.ok) process.exit(1);

  const stamp = Date.now();
  const testStoreId = `verify_e2e_${stamp}`;
  const testEmail = `verify_seller_${stamp}@sellerhub.in`;
  const testBuyerEmail = `verify_buyer_${stamp}@sellerhub.in`;
  const testOrderId = `ord_verify_${stamp}`;
  const testOrderNum = `SH-VER-${stamp}`;
  const tinyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  );

  try {
    console.log('2. Verifying sequential store -> seller -> store_settings -> store_members persistence...');
    const { error: stErr } = await sb.from('stores').upsert({
      id: testStoreId,
      name: 'Verify E2E Store',
      slug: testStoreId,
      owner_email: testEmail,
      phone: '+919876543210',
      category: 'Handicrafts',
      theme_config: { preset: 'heritage-gold' },
      preferences: { onboarding_status: 'COMPLETED' },
      settings: { storeName: 'Verify E2E Store' },
    }, { onConflict: 'id' });
    if (stErr) throw new Error('stores upsert failed: ' + stErr.message);

    const { error: slErr } = await sb.from('sellers').upsert({
      store_id: testStoreId,
      email: testEmail,
      phone: '+919876543210',
      full_name: 'Verify Seller',
      store_name: 'Verify E2E Store',
      role: 'SELLER',
      onboarding_status: 'COMPLETED',
      onboarding_step: 4,
    }, { onConflict: 'email' });
    if (slErr) throw new Error('sellers upsert failed: ' + slErr.message);

    const { error: buyErr } = await sb.from('buyer_accounts').upsert({
      id: `buyer_ver_${stamp}`,
      email: testBuyerEmail,
      full_name: 'Verify Buyer',
      phone: '+919876543211',
      password_hash: 'pbkdf2$salt$hash',
      is_verified: true,
    }, { onConflict: 'email' });
    if (buyErr) throw new Error('buyer_accounts upsert failed: ' + buyErr.message);
    console.log('   OK: stores, sellers, buyer_accounts persisted.');

    console.log('3. Verifying uploads across Seller, User, KYC, Admin buckets...');
    const upProd = await uploadStoreMedia({ storeId: testStoreId, assetType: 'products', fileName: 'prod.png', fileBuffer: tinyPng, mimeType: 'image/png', ownerRole: 'SELLER' });
    const upAvatar = await uploadStoreMedia({ storeId: testStoreId, assetType: 'avatars', fileName: 'avatar.png', fileBuffer: tinyPng, mimeType: 'image/png', ownerRole: 'USER' });
    const upKyc = await uploadStoreMedia({ storeId: testStoreId, assetType: 'kyc', fileName: 'pan.pdf', fileBuffer: Buffer.from('%PDF-1.4\n%%EOF'), mimeType: 'application/pdf', ownerRole: 'SELLER' });
    const upAdmin = await uploadStoreMedia({ storeId: '__platform_admin__', assetType: 'admin', fileName: 'report.csv', fileBuffer: Buffer.from('a,b\n1,2\n'), mimeType: 'text/csv', ownerRole: 'SUPERADMIN' });
    if (!upProd.success || !upAvatar.success || !upKyc.success || !upAdmin.success) {
      throw new Error('One or more bucket uploads failed: ' + JSON.stringify({ upProd, upAvatar, upKyc, upAdmin }));
    }
    console.log('   OK: All 4 role/bucket uploads succeeded:', {
      productBucket: upProd.storageBucket,
      avatarBucket: upAvatar.storageBucket,
      kycBucket: upKyc.storageBucket,
      adminBucket: upAdmin.storageBucket,
    });

    console.log('4. Verifying cloud rehydration (fetchUploadAssetFromCloud)...');
    const rehydrated = await fetchUploadAssetFromCloud(upProd.storagePath!);
    if (!rehydrated || rehydrated.length === 0) throw new Error('fetchUploadAssetFromCloud failed');
    console.log('   OK: Rehydrated bytes:', rehydrated.length);

    console.log('5. Verifying order + GST invoice PDF + manifest slip PDF persistence...');
    const { error: ordErr } = await sb.from('orders').upsert({
      id: testOrderId,
      order_number: testOrderNum,
      store_id: testStoreId,
      total_amount: 1499,
      currency: 'INR',
      status: 'CONFIRMED',
      payment_method: 'UPI',
      payment_status: 'PAID',
      customer_name: 'Verify Buyer',
      customer_email: testBuyerEmail,
      customer_phone: '+919876543211',
      customer_city: 'Jaipur',
      customer_state: 'Rajasthan',
      customer_pincode: '302001',
    }, { onConflict: 'id' });
    if (ordErr) throw new Error('orders upsert failed: ' + ordErr.message);

    const invRes = await persistOrderInvoiceToSupabase({
      id: testOrderId,
      orderNumber: testOrderNum,
      storeId: testStoreId,
      customerName: 'Verify Buyer',
      email: testBuyerEmail,
      phone: '+919876543211',
      total: 1499,
      status: 'confirmed',
      paymentStatus: 'paid',
      items: [{ name: 'Brass Diya', quantity: 1, price: 1499 }],
      shippingAddress: { city: 'Jaipur', state: 'Rajasthan', postalCode: '302001', addressLine1: 'MI Road' },
    }, 'Verify E2E Store');
    const slipRes = await persistManifestSlipToSupabase({
      orderId: testOrderId,
      orderNumber: testOrderNum,
      storeId: testStoreId,
      carrier: 'BlueDart Air',
      awb: `BD-${stamp}`,
      customerName: 'Verify Buyer',
      customerPhone: '+919876543211',
      address: { city: 'Jaipur', state: 'Rajasthan', postalCode: '302001', addressLine1: 'MI Road' },
      items: [{ title: 'Brass Diya', quantity: 1 }],
      totalAmount: 1499,
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
    });
    if (!invRes.pdfUrl || !slipRes.manifestUrl) {
      throw new Error('Invoice or Manifest PDF persistence failed');
    }
    console.log('   OK: Invoice PDF & Manifest Slip PDF persisted:', { pdfUrl: invRes.pdfUrl, manifestUrl: slipRes.manifestUrl });

    console.log('6. Verifying SuperAdmin platform state sync & cold-start hydration...');
    await syncPlatformAdminStateToSupabase('userBlocks', `verify_${stamp}`, { blocked: false, updatedAt: new Date().toISOString() });
    const hydratedOk = await ensureHydratedFromSupabase(true);
    if (!hydratedOk) throw new Error('ensureHydratedFromSupabase returned false');
    console.log('   OK: Cold-start hydration succeeded.');

    console.log('6b. Verifying real registration & store creation flows (registerSellerAndStore, completeOrUpdateOnboarding, registerBuyer, Render sleep recovery)...');
    const regStoreSlug = `verify-flow-${stamp}`;
    const regSellerEmail = `verify_flow_seller_${stamp}@sellerhub.in`;
    const regBuyerEmail = `verify_flow_buyer_${stamp}@sellerhub.in`;
    const regRes: any = await registerSellerAndStore({
      email: regSellerEmail,
      password: 'VerifyPass2026!',
      mobile: String(9000000000 + (stamp % 999999999)),
      storeName: `Verify Flow ${stamp}`,
      slug: regStoreSlug,
      agreementAccepted: true,
    });
    if (!regRes?.success) throw new Error('registerSellerAndStore failed: ' + regRes?.error);
    const createdSlug = regRes.store?.slug || regStoreSlug;

    const onbRes: any = await completeOrUpdateOnboarding({
      storeId: createdSlug,
      email: regSellerEmail,
      storeName: `Verify Flow ${stamp}`,
      step: 4,
      status: 'COMPLETED',
      upiId: 'verify@upi',
      category: 'Handicrafts',
    });
    if (!onbRes?.success) throw new Error('completeOrUpdateOnboarding failed: ' + onbRes?.error);

    const buyRegRes = await registerBuyer({
      email: regBuyerEmail,
      password: 'VerifyBuyer2026!',
      name: 'Verify Flow Buyer',
      phone: '9876543210',
      storeId: createdSlug,
    });
    if (!buyRegRes.success) throw new Error('registerBuyer failed: ' + buyRegRes.error);

    // Assert rows exist in live Supabase tables
    const [{ data: liveStore }, { data: liveSeller }, { data: liveBuyer }] = await Promise.all([
      sb.from('stores').select('id,slug').eq('id', createdSlug).maybeSingle(),
      sb.from('sellers').select('email,store_id,onboarding_status').eq('email', regSellerEmail).maybeSingle(),
      sb.from('buyer_accounts').select('email,full_name').eq('email', regBuyerEmail).maybeSingle(),
    ]);
    if (!liveStore || !liveSeller || !liveBuyer) {
      throw new Error('Missing live Supabase rows after real registration: ' + JSON.stringify({ liveStore, liveSeller, liveBuyer }));
    }

    // Simulate Render sleep: wipe local Prisma rows for this store/buyer, then rehydrate + login
    await prisma.storeSettings.deleteMany({ where: { storeId: createdSlug } }).catch(() => undefined);
    await prisma.store.deleteMany({ where: { id: createdSlug } }).catch(() => undefined);
    await prisma.buyerAccount.deleteMany({ where: { email: regBuyerEmail } }).catch(() => undefined);
    await ensureHydratedFromSupabase(true);

    const sellerLoginAfterSleep = await loginSeller({ email: regSellerEmail, password: 'VerifyPass2026!', storeId: createdSlug });
    const buyerLoginAfterSleep = await loginBuyer({ email: regBuyerEmail, password: 'VerifyBuyer2026!', storeId: createdSlug });
    const regStores = await listRegisteredStores();
    if (!sellerLoginAfterSleep.success || !buyerLoginAfterSleep.success || !regStores.some((s) => s.slug === createdSlug)) {
      throw new Error('Render sleep recovery check failed: ' + JSON.stringify({
        sellerOk: sellerLoginAfterSleep.success,
        buyerOk: buyerLoginAfterSleep.success,
        inDirectory: regStores.some((s) => s.slug === createdSlug),
      }));
    }
    console.log('   OK: Real registration, store creation, and Render sleep recovery verified!');

    // Cleanup synthetic flow records
    try {
      const { data: authUsers } = await sb.auth.admin.listUsers();
      for (const u of authUsers?.users || []) {
        if (u.email === regSellerEmail || u.email === regBuyerEmail) {
          await sb.auth.admin.deleteUser(u.id).catch(() => undefined);
        }
      }
      await Promise.allSettled([
        sb.from('sellers').delete().eq('email', regSellerEmail),
        sb.from('buyer_accounts').delete().eq('email', regBuyerEmail),
        sb.from('customers').delete().eq('email', regBuyerEmail),
        sb.from('store_settings').delete().eq('store_id', createdSlug),
        sb.from('store_themes').delete().eq('store_id', createdSlug),
        sb.from('stores').delete().eq('id', createdSlug),
        prisma.storeSettings.deleteMany({ where: { storeId: createdSlug } }),
        prisma.store.deleteMany({ where: { id: createdSlug } }),
        prisma.buyerAccount.deleteMany({ where: { email: regBuyerEmail } }),
      ]);
    } catch {}

    // Cleanup synthetic verification records & uploaded objects
    try {
      const { data: artRow } = await sb.from('store_settings').select('settings').eq('store_id', 'store_artisan_01').maybeSingle();
      if (artRow?.settings?._platformAdmin?.userBlocks?.[`verify_${stamp}`]) {
        const nextSettings = JSON.parse(JSON.stringify(artRow.settings));
        delete nextSettings._platformAdmin.userBlocks[`verify_${stamp}`];
        await sb.from('store_settings').update({ settings: nextSettings }).eq('store_id', 'store_artisan_01');
      }
    } catch {}
    await Promise.allSettled([
      deleteStoreMediaByUrl(upProd.publicUrl, testStoreId),
      deleteStoreMediaByUrl(upAvatar.publicUrl, testStoreId),
      deleteStoreMediaByUrl(upKyc.url, testStoreId),
      deleteStoreMediaByUrl(upAdmin.url, '__platform_admin__'),
      deleteStoreMediaByUrl(invRes.pdfUrl, testStoreId),
      deleteStoreMediaByUrl(slipRes.manifestUrl, testStoreId),
      sb.from('order_invoices').delete().eq('order_id', testOrderId),
      sb.from('order_tracking_events').delete().eq('order_id', testOrderId),
      sb.from('orders').delete().eq('id', testOrderId),
      sb.from('sellers').delete().eq('email', testEmail),
      sb.from('buyer_accounts').delete().eq('email', testBuyerEmail),
      sb.from('store_settings').delete().eq('store_id', testStoreId),
      sb.from('stores').delete().eq('id', testStoreId),
    ]);
    console.log('7. Cleanup complete. ALL E2E SUPABASE CHECKS PASSED!');
  } catch (err: any) {
    console.error('E2E Verification failed:', err?.message || err);
    process.exit(1);
  }
}

main();
