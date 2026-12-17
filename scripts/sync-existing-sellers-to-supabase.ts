import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

async function main() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const sb = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

  const [{ data: stores }, { data: authData }] = await Promise.all([
    sb.from('stores').select('*'),
    sb.auth.admin.listUsers(),
  ]);

  const usersByEmail = new Map<string, any>();
  for (const u of authData?.users || []) {
    if (u.email) usersByEmail.set(u.email.toLowerCase(), u);
  }

  let synced = 0;
  for (const st of stores || []) {
    const email = String(st.owner_email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) continue;
    const authUser = usersByEmail.get(email);
    const prefs = (st.preferences && typeof st.preferences === 'object' ? st.preferences : {}) as Record<string, any>;

    const { error } = await sb.from('sellers').upsert(
      {
        ...(authUser?.id ? { user_id: authUser.id } : {}),
        store_id: st.id,
        email,
        phone: String(st.phone || authUser?.user_metadata?.phone || ''),
        full_name: String(authUser?.user_metadata?.full_name || st.name || st.slug),
        store_name: String(st.name || st.slug),
        role: authUser?.user_metadata?.role === 'SUPERADMIN' ? 'SUPERADMIN' : 'SELLER',
        agreement_accepted: true,
        agreement_accepted_at: st.created_at || new Date().toISOString(),
        onboarding_status: String(prefs.onboarding_status || 'COMPLETED'),
        onboarding_step: Number(prefs.onboarding_step || 4),
        theme_id: String(st.theme_config?.preset || 'heritage-gold'),
        upi_id: String(prefs.upi_id || ''),
        gstin: st.gst_number || prefs.gstin || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'email' }
    );
    if (error) {
      console.warn(`Failed seller sync for ${email} (${st.id}):`, error.message);
    } else {
      synced++;
      if (authUser?.id) {
        await sb
          .from('store_members')
          .upsert(
            {
              store_id: st.id,
              user_id: authUser.id,
              role: 'owner',
              is_active: true,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'store_id,user_id' }
          )
          .then(() => undefined, () => undefined);
      }
    }
  }

  const { count } = await sb.from('sellers').select('*', { count: 'exact', head: true });
  console.log(`Backfilled ${synced} seller(s) from existing stores. Live public.sellers count = ${count}`);
}

main();
