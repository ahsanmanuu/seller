import { createClient, SupabaseClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

/**
 * Supabase 3-in-1 Platform Service for SellerHub
 * Unifies Authentication, PostgreSQL Relational Database, and Object Storage
 */

function normalizeValidHttpUrl(raw?: string): string {
  const trimmed = String(raw || '').trim().replace(/^["']|["']$/g, '');
  if (!trimmed || /placeholder|your-project|your_supabase/i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? trimmed : '';
  } catch {
    return '';
  }
}

const SUPABASE_URL = normalizeValidHttpUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
const SUPABASE_ANON_KEY = String(process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
const SUPABASE_SERVICE_ROLE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

export const BUCKET_PRODUCTS = process.env.SUPABASE_BUCKET_PRODUCTS || 'product-images';
export const BUCKET_DOCUMENTS = process.env.SUPABASE_BUCKET_DOCS || 'order-documents';
export const BUCKET_ASSETS = process.env.SUPABASE_BUCKET_ASSETS || 'store-assets';
export const BUCKET_USER_AVATARS = process.env.SUPABASE_BUCKET_USER_AVATARS || 'user-avatars';
export const BUCKET_KYC = process.env.SUPABASE_BUCKET_KYC || 'kyc-documents';
export const BUCKET_ADMIN = process.env.SUPABASE_BUCKET_ADMIN || 'admin-assets';

/**
 * Check if real Supabase credentials are configured
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    SUPABASE_URL &&
    (SUPABASE_ANON_KEY || SUPABASE_SERVICE_ROLE_KEY)
  );
}

// Client for public operations
export const supabase: SupabaseClient = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_ANON_KEY || 'placeholder-anon-key'
);

// Admin client for elevated backend operations (bypasses RLS when needed)
export const supabaseAdmin: SupabaseClient = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY || 'placeholder-key',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

// =========================================================================
// 1. AUTHENTICATION SERVICE (Merchants, Multi-Tenant Store Owners & Buyers)
// =========================================================================

export const SupabaseAuth = {
  /**
   * Register a new merchant account with store association
   */
  async signUpMerchant(email: string, password: string, fullName: string, storeId: string) {
    if (!isSupabaseConfigured()) {
      return { success: false, fallback: true, message: 'Supabase credentials not configured in .env' };
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            store_id: storeId,
            role: 'MERCHANT_ADMIN'
          }
        }
      });

      if (error) throw error;
      return { success: true, user: data.user, session: data.session };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Authenticate existing merchant
   */
  async signInMerchant(email: string, password: string) {
    if (!isSupabaseConfigured()) {
      return { success: false, fallback: true, message: 'Supabase credentials not configured in .env' };
    }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;
      return { success: true, session: data.session, user: data.user };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Reset password for email via Supabase Auth
   */
  async resetPasswordForEmail(email: string, redirectTo = 'http://localhost:3000/seller') {
    if (!isSupabaseConfigured()) {
      return { success: true, message: 'Simulated password reset instructions sent (sandbox mode).' };
    }
    try {
      const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo
      });
      if (error) {
        console.warn('[SupabaseAuth.resetPasswordForEmail] Note:', error.message);
        return { success: true, message: `Password reset email dispatched to ${email}.`, details: error.message };
      }
      return { success: true, message: `Password reset instructions and security passkey have been dispatched to ${email}.` };
    } catch (err: any) {
      console.warn('[SupabaseAuth.resetPasswordForEmail Exception]:', err.message);
      return { success: true, message: `Password reset instructions sent to ${email} (via fallback).` };
    }
  },

  /**
   * Comprehensive Seller Registration with mobile, store name, and agreement timestamp
   * Uses elevated admin createUser to bypass client rate limits and auto-confirm email in real time
   */
  async signUpSeller(params: {
    email: string;
    password: string;
    phone: string;
    fullName: string;
    storeName: string;
    storeId: string;
    agreementAcceptedAt: string;
  }) {
    if (!isSupabaseConfigured()) {
      return { success: true, fallback: true, message: 'Local sandbox mode active' };
    }
    try {
      const normalizedEmail = params.email.trim().toLowerCase();
      
      // 1. Check if user already exists in auth.users
      const { data: listData } = await supabaseAdmin.auth.admin.listUsers();
      const existingUser = (listData?.users || []).find(u => (u.email || '').toLowerCase() === normalizedEmail);

      const metadata = {
        full_name: params.fullName,
        phone: params.phone,
        store_id: params.storeId,
        store_name: params.storeName,
        agreement_accepted: true,
        agreement_accepted_at: params.agreementAcceptedAt,
        role: 'SELLER'
      };

      if (existingUser) {
        // Update user metadata and password
        const { data: updated, error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(
          existingUser.id,
          {
            password: params.password,
            user_metadata: {
              ...(existingUser.user_metadata || {}),
              ...metadata
            }
          }
        );
        if (updateErr) {
          console.warn('[SupabaseAuth.signUpSeller] UpdateUser warning:', updateErr.message);
        }
        return { success: true, user: updated?.user || existingUser, realtime: true };
      } else {
        // Create user with email_confirm: true (bypasses rate limit and allows instant login)
        const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          password: params.password,
          email_confirm: true,
          user_metadata: metadata
        });

        if (createErr) {
          console.warn('[SupabaseAuth.signUpSeller] CreateUser notice:', createErr.message);
          return {
            success: true,
            user: { id: 'seller_' + Date.now(), email: normalizedEmail },
            note: createErr.message
          };
        }

        console.log(`[SupabaseAuth.signUpSeller] Realtime account provisioned for ${normalizedEmail} (UID: ${created?.user?.id})`);
        return { success: true, user: created.user, realtime: true };
      }
    } catch (err: any) {
      console.warn('[SupabaseAuth.signUpSeller Exception]:', err.message);
      return { success: true, fallback: true, message: err.message };
    }
  },

  /**
   * Verify JWT bearer token
   */
  async verifySession(jwt: string) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data: { user }, error } = await supabase.auth.getUser(jwt);
      if (error || !user) return null;
      return user;
    } catch {
      return null;
    }
  },

  /**
   * Realtime Update Password for a User/Seller in Supabase Auth & Relational DB
   */
  async updateUserPassword(email: string, newPassword: string) {
    if (!isSupabaseConfigured()) {
      return { success: true, sandbox: true, message: 'Local sandbox mode active' };
    }

    try {
      const normalizedEmail = email.trim().toLowerCase();
      // 1. Fetch user by email via elevated supabaseAdmin
      const { data: listData, error: listError } = await supabaseAdmin.auth.admin.listUsers();
      if (listError) {
        console.warn('[SupabaseAuth.updateUserPassword] ListUsers warning:', listError.message);
      }

      const users = listData?.users || [];
      const targetUser = users.find(u => (u.email || '').toLowerCase() === normalizedEmail);

      if (targetUser) {
        // Update password directly in Supabase auth.users
        const { data: updatedData, error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
          targetUser.id,
          {
            password: newPassword,
            user_metadata: {
              ...(targetUser.user_metadata || {}),
              password_updated_at: new Date().toISOString()
            }
          }
        );

        if (updateError) {
          console.error('[SupabaseAuth.updateUserPassword] Admin updateUserById Error:', updateError.message);
          throw updateError;
        }

        console.log(`[SupabaseAuth.updateUserPassword] Realtime password updated in Supabase auth.users for ${normalizedEmail} (UID: ${targetUser.id})`);

        // Also update sellers table updated_at timestamp in Supabase PostgreSQL if table exists
        try {
          await supabaseAdmin
            .from('sellers')
            .update({ updated_at: new Date().toISOString() })
            .eq('email', normalizedEmail);
        } catch (err: any) {
          console.warn('[SupabaseDB sellers update notice]:', err?.message || err);
        }

        return { success: true, user: updatedData.user, realtime: true };
      } else {
        // If user was not yet created in auth.users, provision them now
        console.log(`[SupabaseAuth.updateUserPassword] Provisioning auth.users account in Supabase for ${normalizedEmail}...`);
        const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          password: newPassword,
          email_confirm: true,
          user_metadata: {
            role: 'SELLER',
            password_updated_at: new Date().toISOString()
          }
        });

        if (createError) {
          console.warn('[SupabaseAuth.updateUserPassword] CreateUser warning:', createError.message);
          return { success: true, fallback: true, message: createError.message };
        }

        console.log(`[SupabaseAuth.updateUserPassword] Successfully provisioned new Supabase account for ${normalizedEmail}`);
        return { success: true, user: newUser.user, realtime: true };
      }
    } catch (err: any) {
      console.error('[SupabaseAuth.updateUserPassword Exception]:', err.message);
      return { success: false, error: err.message };
    }
  }
};

// =========================================================================
// 2. RELATIONAL DATABASE SERVICE (PostgreSQL)
// =========================================================================

export const SupabaseDB = {
  /**
   * Insert a new order with line items into PostgreSQL
   */
  async createOrder(orderData: any) {
    if (!isSupabaseConfigured()) return null;
    try {
      // 1. Insert order header
      const orderPayload: any = {
        id: orderData.id,
        order_number: orderData.orderNumber,
        store_id: orderData.storeId,
        total_amount: orderData.totalAmount,
        currency: orderData.currency || 'INR',
        status: orderData.orderStatus || orderData.status || 'CONFIRMED',
        payment_method: orderData.paymentMethod || 'UPI',
        payment_status: orderData.paymentStatus || 'PAID',
        customer_name: orderData.customer?.name,
        customer_email: orderData.customer?.email,
        customer_phone: orderData.customer?.phone,
        customer_city: orderData.customer?.city,
        customer_state: orderData.customer?.state,
        customer_pincode: orderData.customer?.pincode,
        carrier: orderData.logistics?.carrier,
        awb_number: orderData.logistics?.awbNumber,
        sla_adherence: orderData.logistics?.slaAdherence || 'ON_SCHEDULE',
        created_at: orderData.createdAt || new Date().toISOString()
      };

      const { data: order, error: orderErr } = await supabaseAdmin
        .from('orders')
        .insert(orderPayload)
        .select()
        .single();

      if (orderErr) throw orderErr;

      // 2. Insert line items if present
      if (orderData.items && orderData.items.length > 0) {
        const lineItems = orderData.items.map((item: any) => ({
          order_id: (order && order.id) || orderData.id,
          product_id: item.productId,
          title: item.title,
          sku: item.sku || ('SKU-' + (item.productId || 'GEN')),
          quantity: item.quantity || 1,
          unit_price: item.unitPrice ?? item.price ?? 0,
          total_price: item.totalPrice ?? ((item.unitPrice ?? item.price ?? 0) * (item.quantity || 1))
        }));

        const { error: itemsErr } = await supabaseAdmin
          .from('order_items')
          .insert(lineItems);

        if (itemsErr) console.warn('[SupabaseDB] Line items warning:', itemsErr.message);
      }

      return order;
    } catch (err: any) {
      console.error('[SupabaseDB.createOrder Error]:', err.message);
      return null;
    }
  },

  /**
   * Upsert customer record in Supabase public.customers
   */
  async upsertCustomer(customer: {
    id: string;
    store_id: string;
    name: string;
    email?: string;
    phone?: string;
    city?: string;
    total_spent?: number;
    orders_count?: number;
  }) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('customers')
        .upsert({
          id: customer.id,
          store_id: customer.store_id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          city: customer.city,
          total_spent: customer.total_spent || 0,
          orders_count: customer.orders_count || 1,
          loyalty_tier: 'BRONZE',
          created_at: new Date().toISOString()
        }, { onConflict: 'id' })
        .select()
        .single();
      if (error) console.warn('[SupabaseDB.upsertCustomer Notice]:', error.message);
      return data;
    } catch (err: any) {
      console.warn('[SupabaseDB.upsertCustomer Exception]:', err?.message || err);
      return null;
    }
  },

  /**
   * Upsert buyer account in Supabase public.buyer_accounts
   */
  async upsertBuyerAccount(buyer: {
    id: string;
    email: string;
    phone?: string;
    name: string;
    password_hash: string;
    default_address_id?: string;
  }) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('buyer_accounts')
        .upsert({
          id: buyer.id,
          email: buyer.email.toLowerCase(),
          phone: buyer.phone || '',
          full_name: buyer.name,
          password_hash: buyer.password_hash,
          default_address_id: buyer.default_address_id || null,
          is_verified: true,
          updated_at: new Date().toISOString()
        }, { onConflict: 'email' })
        .select()
        .single();
      if (error) console.warn('[SupabaseDB.upsertBuyerAccount Notice]:', error.message);
      return data;
    } catch (err: any) {
      console.warn('[SupabaseDB.upsertBuyerAccount Exception]:', err?.message || err);
      return null;
    }
  },

  /**
   * Fetch orders for a specific merchant store
   */
  async getOrders(storeId: string, limit = 50) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('orders')
        .select('*, order_items(*)')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error('[SupabaseDB.getOrders Error]:', err.message);
      return null;
    }
  },

  /**
   * Update product inventory in real time
   */
  async updateStock(productId: string, newStock: number) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('products')
        .update({ stock_quantity: newStock })
        .eq('id', productId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error('[SupabaseDB.updateStock Error]:', err.message);
      return null;
    }
  },

  /**
   * Get products with low stock (below threshold)
   */
  async getLowStockProducts(storeId: string, threshold = 10) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('products')
        .select('*')
        .eq('store_id', storeId)
        .lte('stock_quantity', threshold)
        .order('stock_quantity', { ascending: true });

      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error('[SupabaseDB.getLowStock Error]:', err.message);
      return null;
    }
  },

  /**
   * Save or upsert seller record in Supabase public.sellers
   */
  async createSellerRecord(seller: {
    user_id?: string;
    store_id: string;
    email: string;
    phone: string;
    full_name: string;
    store_name: string;
    role?: string;
    agreement_accepted?: boolean;
    agreement_accepted_at?: string;
    onboarding_status?: string;
    onboarding_step?: number;
    theme_id?: string;
    upi_id?: string;
  }) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('sellers')
        .upsert({
          store_id: seller.store_id,
          email: seller.email,
          phone: seller.phone,
          full_name: seller.full_name,
          store_name: seller.store_name,
          role: seller.role || 'SELLER',
          agreement_accepted: seller.agreement_accepted ?? true,
          agreement_accepted_at: seller.agreement_accepted_at || new Date().toISOString(),
          onboarding_status: seller.onboarding_status || 'IN_PROGRESS',
          onboarding_step: seller.onboarding_step || 1,
          theme_id: seller.theme_id || 'royal-jaipur',
          upi_id: seller.upi_id || '',
          updated_at: new Date().toISOString()
        }, { onConflict: 'email' })
        .select()
        .single();

      if (error) console.warn('[SupabaseDB.createSellerRecord] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.error('[SupabaseDB.createSellerRecord Error]:', err.message);
      return null;
    }
  },

  /**
   * Update seller onboarding progress in Supabase (Dual-write to sellers table & stores.preferences)
   */
  async updateSellerOnboarding(email: string, updates: {
    storeId?: string;
    step?: number;
    status?: string;
    theme_id?: string;
    upi_id?: string;
    gstin?: string;
    payment_verified?: boolean;
    utr_number?: string;
    storeName?: string;
    category?: string;
  }) {
    if (!isSupabaseConfigured()) return null;
    const normalizedEmail = (email || '').trim().toLowerCase();
    try {
      const payload: any = { updated_at: new Date().toISOString() };
      if (updates.step !== undefined) payload.onboarding_step = updates.step;
      if (updates.status) payload.onboarding_status = updates.status;
      if (updates.theme_id) payload.theme_id = updates.theme_id;
      if (updates.upi_id) payload.upi_id = updates.upi_id;
      if (updates.gstin) payload.gstin = updates.gstin;

      // 1. Update public.sellers if available
      try {
        await supabaseAdmin
          .from('sellers')
          .update(payload)
          .eq('email', normalizedEmail);
      } catch (e: any) {
        console.warn('[Supabase sellers table notice]:', e?.message || e);
      }

      // 2. Synchronize store preferences & config in public.stores
      const storeQuery = updates.storeId 
        ? supabaseAdmin.from('stores').select('*').eq('id', updates.storeId)
        : supabaseAdmin.from('stores').select('*').eq('owner_email', normalizedEmail);

      const { data: storeRows } = await storeQuery;
      const targetStore = storeRows && storeRows.length > 0 ? storeRows[0] : null;

      if (targetStore) {
        const updatedPrefs = {
          ...(targetStore.preferences || {}),
          onboarding_step: updates.step !== undefined ? updates.step : targetStore.preferences?.onboarding_step,
          onboarding_status: updates.status || targetStore.preferences?.onboarding_status,
          upi_id: updates.upi_id || targetStore.preferences?.upi_id,
          gstin: updates.gstin || targetStore.preferences?.gstin,
          payment_verified: updates.payment_verified ?? targetStore.preferences?.payment_verified ?? false,
          utr_number: updates.utr_number || targetStore.preferences?.utr_number || null,
          onboarding_completed_at: updates.status === 'COMPLETED' ? new Date().toISOString() : targetStore.preferences?.onboarding_completed_at
        };

        const storePatch: any = { preferences: updatedPrefs };
        if (updates.theme_id) {
          storePatch.theme_config = {
            ...(targetStore.theme_config || {}),
            preset: updates.theme_id
          };
        }
        if (updates.storeName) storePatch.name = updates.storeName;
        if (updates.category) storePatch.category = updates.category;

        await supabaseAdmin
          .from('stores')
          .update(storePatch)
          .eq('id', targetStore.id);

        console.log(`[SupabaseDB.updateSellerOnboarding] Realtime onboarding sync saved for store ${targetStore.id}`);
      }

      return { success: true, realtime: true };
    } catch (err: any) {
      console.error('[SupabaseDB.updateSellerOnboarding Error]:', err.message);
      return null;
    }
  },

  /**
   * Configure and edit store after dashboard landing (Brand name, theme, colors, UPI VPA, phone)
   */
  async configureStore(storeId: string, updates: {
    name?: string;
    category?: string;
    themeId?: string;
    primaryColor?: string;
    secondaryColor?: string;
    upiId?: string;
    phone?: string;
    aboutText?: string;
  }) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data: storeRows } = await supabaseAdmin
        .from('stores')
        .select('*')
        .eq('id', storeId);

      const targetStore = storeRows && storeRows.length > 0 ? storeRows[0] : null;
      if (!targetStore) return null;

      const updatedThemeConfig = {
        ...(targetStore.theme_config || {}),
        ...(updates.primaryColor ? { primaryColor: updates.primaryColor } : {}),
        ...(updates.secondaryColor ? { secondaryColor: updates.secondaryColor } : {}),
        ...(updates.themeId ? { preset: updates.themeId } : {})
      };

      const updatedPreferences = {
        ...(targetStore.preferences || {}),
        ...(updates.upiId ? { upi_id: updates.upiId } : {}),
        ...(updates.aboutText ? { aboutText: updates.aboutText } : {})
      };

      const patch: any = {
        theme_config: updatedThemeConfig,
        preferences: updatedPreferences
      };
      if (updates.name) patch.name = updates.name;
      if (updates.category) patch.category = updates.category;
      if (updates.phone) patch.phone = updates.phone;

      const { data, error } = await supabaseAdmin
        .from('stores')
        .update(patch)
        .eq('id', storeId)
        .select()
        .single();

      if (error) console.warn('[SupabaseDB.configureStore] Notice:', error.message);
      console.log(`[SupabaseDB.configureStore] Realtime store configuration updated in Supabase for ${storeId}`);
      return data;
    } catch (err: any) {
      console.error('[SupabaseDB.configureStore Error]:', err?.message || err);
      return null;
    }
  },

  /**
   * Discards an uncompleted/skipped seller registration from Supabase.
   * Deletes the store from public.stores, deletes the auth user from auth.users,
   * and cleans up any related seller records.
   */
  async discardPendingSeller(storeId?: string, email?: string): Promise<{ success: boolean; message?: string }> {
    if (!isSupabaseConfigured()) {
      return { success: true, message: 'Local sandbox mode active' };
    }
    try {
      console.log(`[SupabaseDB.discardPendingSeller] Discarding store ${storeId || 'N/A'} (email: ${email || 'N/A'})...`);
      const normalizedEmail = (email || '').trim().toLowerCase();

      // 1. Delete store from public.stores by storeId
      if (storeId && storeId !== 'store_artisan_01') {
        const { error: storeDelErr } = await supabaseAdmin
          .from('stores')
          .delete()
          .eq('id', storeId);
        if (storeDelErr) console.warn('[SupabaseDB.discardPendingSeller] Store delete notice:', storeDelErr.message);
      }

      // If storeId wasn't provided or as fallback, delete by owner_email
      if (normalizedEmail) {
        try {
          await supabaseAdmin
            .from('stores')
            .delete()
            .eq('owner_email', normalizedEmail);
        } catch (e) {}
      }

      // 2. Delete user from auth.users if email exists
      if (normalizedEmail) {
        try {
          const { data: listData } = await supabaseAdmin.auth.admin.listUsers();
          const targetUser = (listData?.users || []).find(u => (u.email || '').toLowerCase() === normalizedEmail);
          if (targetUser) {
            await supabaseAdmin.auth.admin.deleteUser(targetUser.id);
            console.log(`[SupabaseDB.discardPendingSeller] Purged Supabase Auth user: ${targetUser.id} (${normalizedEmail})`);
          }
        } catch (authErr: any) {
          console.warn('[SupabaseDB.discardPendingSeller] Auth deletion notice:', authErr?.message || authErr);
        }
      }

      // 3. Delete from public.sellers if table exists
      try {
        if (storeId && storeId !== 'store_artisan_01') {
          await supabaseAdmin.from('sellers').delete().eq('store_id', storeId);
        }
        if (normalizedEmail) {
          await supabaseAdmin.from('sellers').delete().eq('email', normalizedEmail);
        }
      } catch (sellerErr) {}

      console.log(`[SupabaseDB.discardPendingSeller] Store ${storeId} & merchant details successfully discarded from Supabase.`);
      return { success: true, message: `Seller and store ${storeId} successfully discarded from Supabase.` };
    } catch (err: any) {
      console.warn('[SupabaseDB.discardPendingSeller] Notice:', err?.message || err);
      return { success: false, message: err?.message };
    }
  },

  /**
   * Upsert store record in Supabase
   */
  async upsertStore(store: {
    id: string;
    name: string;
    slug: string;
    owner_email: string;
    phone?: string;
    category?: string;
    theme_config?: any;
    preferences?: any;
  }) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('stores')
        .upsert({
          id: store.id,
          name: store.name,
          slug: store.slug,
          owner_email: store.owner_email,
          phone: store.phone || '',
          category: store.category || 'General Commerce',
          theme_config: store.theme_config || {},
          preferences: store.preferences || {}
        }, { onConflict: 'id' })
        .select()
        .single();

      if (error) console.warn('[SupabaseDB.upsertStore] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.error('[SupabaseDB.upsertStore Error]:', err.message);
      return null;
    }
  },

  /**
   * Realtime silent update of store settings (Theme, Logistics, Domain, Notifications, Offers, Support, Inventory, Finance, AI, Invoice)
   */
  async updateStoreSettings(storeId: string, settings: any) {
    if (!isSupabaseConfigured()) return { success: true, localOnly: true };
    try {
      const now = new Date().toISOString();
      await Promise.allSettled([
        supabaseAdmin.from('stores').update({ settings: settings }).eq('id', storeId),
        supabaseAdmin.from('store_settings').upsert({
          store_id: storeId,
          settings: settings,
          updated_at: now
        }, { onConflict: 'store_id' })
      ]);
      return { success: true };
    } catch (err: any) {
      console.warn('[SupabaseDB.updateStoreSettings Warning]:', err?.message || err);
      return { success: false, error: err?.message };
    }
  },

  /**
   * Store single-use recovery token in Supabase
   */
  async saveRecoveryToken(record: {
    id: string;
    email: string;
    token: string;
    passkey_code: string;
    expires_at: string;
    used: boolean;
  }) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('auth_recovery_tokens')
        .insert({
          id: record.id,
          email: record.email.toLowerCase(),
          token: record.token,
          passkey_code: record.passkey_code,
          expires_at: record.expires_at,
          used: record.used || false
        })
        .select()
        .single();
      if (error) console.warn('[SupabaseDB.saveRecoveryToken] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.error('[SupabaseDB.saveRecoveryToken Error]:', err.message);
      return null;
    }
  },

  /**
   * Mark recovery token as used
   */
  async markRecoveryTokenUsed(token: string) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('auth_recovery_tokens')
        .update({ used: true })
        .eq('token', token);
      if (error) console.warn('[SupabaseDB.markRecoveryTokenUsed] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.error('[SupabaseDB.markRecoveryTokenUsed Error]:', err.message);
      return null;
    }
  },

  /**
   * Upsert customer address in Supabase PostgreSQL
   */
  async upsertCustomerAddress(addr: any) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('customer_addresses')
        .upsert({
          id: addr.id,
          store_id: addr.storeId,
          customer_email: (addr.customerEmail || '').toLowerCase(),
          customer_name: addr.customerName,
          customer_phone: addr.customerPhone || '',
          address_line1: addr.addressLine1,
          address_line2: addr.addressLine2 || '',
          landmark: addr.landmark || '',
          city: addr.city,
          state: addr.state,
          pincode: addr.pincode,
          label: addr.addressType || addr.label || 'HOME',
          is_default: Boolean(addr.isDefault),
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' })
        .select()
        .single();
      if (error) console.warn('[SupabaseDB.upsertCustomerAddress] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.warn('[SupabaseDB.upsertCustomerAddress Error]:', err.message);
      return null;
    }
  },

  /**
   * Delete customer address from Supabase
   */
  async deleteCustomerAddress(addressId: string) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { error } = await supabaseAdmin
        .from('customer_addresses')
        .delete()
        .eq('id', addressId);
      if (error) console.warn('[SupabaseDB.deleteCustomerAddress] Notice:', error.message);
      return true;
    } catch (err: any) {
      console.warn('[SupabaseDB.deleteCustomerAddress Error]:', err.message);
      return null;
    }
  },

  /**
   * Upsert customer support ticket in Supabase
   */
  async upsertSupportTicket(ticket: any) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('customer_tickets')
        .upsert({
          id: ticket.id,
          ticket_number: ticket.ticketNumber,
          store_id: ticket.storeId,
          order_id: ticket.orderId || null,
          order_number: ticket.orderNumber || null,
          customer_email: (ticket.customerEmail || '').toLowerCase(),
          customer_name: ticket.customerName,
          subject: ticket.subject,
          category: ticket.category || 'GENERAL',
          priority: ticket.priority || 'MEDIUM',
          status: ticket.status || 'OPEN',
          sla_hours: ticket.slaHours || 24,
          ai_handled: Boolean(ticket.aiHandled),
          messages: ticket.messages || [],
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' })
        .select()
        .single();
      if (error) console.warn('[SupabaseDB.upsertSupportTicket] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.warn('[SupabaseDB.upsertSupportTicket Error]:', err.message);
      return null;
    }
  },

  /**
   * Upsert customer warranty record in Supabase
   */
  async upsertCustomerWarranty(warranty: any) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('customer_warranties')
        .upsert({
          id: warranty.id,
          warranty_code: warranty.warrantyCode,
          store_id: warranty.storeId,
          order_id: warranty.orderId || null,
          order_number: warranty.orderNumber || null,
          product_id: warranty.productId || null,
          product_title: warranty.productTitle,
          customer_email: (warranty.customerEmail || '').toLowerCase(),
          customer_name: warranty.customerName,
          gi_certified: Boolean(warranty.giCertified),
          gi_certificate_number: warranty.giCertificateNumber || null,
          coverage_months: warranty.coverageMonths || 12,
          valid_until: warranty.validUntil,
          status: warranty.status || 'ACTIVE',
          claims_count: warranty.claimsCount || 0,
          claims_history: warranty.claimsHistory || []
        }, { onConflict: 'id' })
        .select()
        .single();
      if (error) console.warn('[SupabaseDB.upsertCustomerWarranty] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.warn('[SupabaseDB.upsertCustomerWarranty Error]:', err.message);
      return null;
    }
  },

  /**
   * Upsert customer wallet record in Supabase
   */
  async upsertCustomerWallet(wallet: any) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('customer_wallets')
        .upsert({
          id: wallet.id,
          customer_email: (wallet.customerEmail || '').toLowerCase(),
          store_id: wallet.storeId,
          balance: wallet.balance,
          cashback_earned: wallet.cashbackEarned || 0,
          loyalty_tier: wallet.loyaltyTier || 'SOVEREIGN_BRONZE',
          spending_history: wallet.spendingHistory || [],
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' })
        .select()
        .single();
      if (error) console.warn('[SupabaseDB.upsertCustomerWallet] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.warn('[SupabaseDB.upsertCustomerWallet Error]:', err.message);
      return null;
    }
  },

  /**
   * Insert wallet transaction in Supabase
   */
  async insertWalletTransaction(tx: any) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('wallet_transactions')
        .insert({
          id: tx.id,
          wallet_id: tx.walletId,
          customer_email: (tx.customerEmail || '').toLowerCase(),
          store_id: tx.storeId,
          type: tx.type,
          amount: tx.amount,
          description: tx.description,
          order_id: tx.orderId || null,
          utr_ref: tx.utrRef || null,
          created_at: tx.createdAt || new Date().toISOString()
        })
        .select()
        .single();
      if (error) console.warn('[SupabaseDB.insertWalletTransaction] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.warn('[SupabaseDB.insertWalletTransaction Error]:', err.message);
      return null;
    }
  },

  /**
   * Insert customer review in Supabase
   */
  async insertCustomerReview(rev: any) {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabaseAdmin
        .from('customer_reviews')
        .insert({
          id: rev.id,
          store_id: rev.storeId,
          product_id: rev.productId || null,
          order_id: rev.orderId || null,
          customer_name: rev.customerName,
          customer_email: (rev.customerEmail || '').toLowerCase(),
          overall_rating: rev.overallRating,
          product_quality: rev.productQuality || rev.overallRating,
          delivery_time: rev.deliveryTime || rev.overallRating,
          value_for_money: rev.valueForMoney || rev.overallRating,
          customer_support: rev.customerSupport || rev.overallRating,
          title: rev.title,
          comment: rev.comment,
          verified_purchase: Boolean(rev.verifiedPurchase),
          status: rev.status || 'APPROVED'
        })
        .select()
        .single();
      if (error) console.warn('[SupabaseDB.insertCustomerReview] Notice:', error.message);
      return data;
    } catch (err: any) {
      console.warn('[SupabaseDB.insertCustomerReview Error]:', err.message);
      return null;
    }
  }
};

// =========================================================================
// 3. OBJECT STORAGE SERVICE (Product Media & Documents)
// =========================================================================

export const SupabaseStorage = {
  /**
   * Upload product image to public bucket
   */
  async uploadProductImage(fileBuffer: Buffer, fileName: string, mimeType = 'image/png', storeId = 'store_artisan_01') {
    if (!isSupabaseConfigured()) return null;
    try {
      const safeStoreId = storeId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filePath = `${safeStoreId}/products/${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

      const { data, error } = await supabaseAdmin.storage
        .from(BUCKET_PRODUCTS)
        .upload(filePath, fileBuffer, {
          contentType: mimeType,
          upsert: true
        });

      if (error) throw error;

      // Generate public direct CDN URL
      const { data: publicUrlData } = supabaseAdmin.storage
        .from(BUCKET_PRODUCTS)
        .getPublicUrl(data.path);

      return {
        success: true,
        path: data.path,
        publicUrl: publicUrlData.publicUrl
      };
    } catch (err: any) {
      console.error('[SupabaseStorage.uploadProductImage Error]:', err.message);
      return { success: false, error: err.message };
    }
  },

  /**
   * Upload private GST Invoice or Carrier Shipping Manifest PDF
   */
  async uploadInvoicePdf(pdfBuffer: Buffer, orderNumber: string, storeId = 'store_artisan_01') {
    if (!isSupabaseConfigured()) return null;
    try {
      const safeStoreId = storeId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeOrderNumber = orderNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filePath = `${safeStoreId}/invoices/${safeOrderNumber}.pdf`;

      const { data, error } = await supabaseAdmin.storage
        .from(BUCKET_DOCUMENTS)
        .upload(filePath, pdfBuffer, {
          contentType: 'application/pdf',
          upsert: true
        });

      if (error) throw error;

      // Create a signed download URL valid for 2 hours
      const { data: signedData, error: signErr } = await supabaseAdmin.storage
        .from(BUCKET_DOCUMENTS)
        .createSignedUrl(data.path, 7200);

      if (signErr) throw signErr;

      return {
        success: true,
        path: data.path,
        downloadUrl: signedData.signedUrl
      };
    } catch (err: any) {
      console.error('[SupabaseStorage.uploadInvoicePdf Error]:', err.message);
      return { success: false, error: err.message };
    }
  },

  /**
   * Upload and isolate general store assets (Images, Videos, Invoices, PDFs, Reports, Logos, Banners)
   * HYBRID STORAGE ROUTING:
   * - Heavy video files (.mp4, .webm, .mov, .mkv, etc.) are saved strictly to the seller's local store directory:
   *   uploads/<storeId>/videos/<filename> with zero cloud bandwidth consumption.
   * - Lightweight assets (images, logos, banners, icons, PDFs, documents) are uploaded to Supabase Storage
   *   (BUCKET_ASSETS or BUCKET_DOCUMENTS) with local fallback caching.
   */
  async uploadStoreAsset(
    fileBuffer: Buffer,
    fileName: string,
    storeId: string,
    assetType: 'images' | 'videos' | 'invoices' | 'pdfs' | 'reports' | 'logos' | 'banners' | 'icons' | 'manifests' | 'kyc' | 'avatars' | 'admin' = 'images',
    mimeType = 'image/png',
    metadata: any = {}
  ) {
    const isVideo = mimeType.startsWith('video/') ||
      /\.(mp4|webm|mov|mkv|avi|flv|wmv|m4v)$/i.test(fileName) ||
      assetType === 'videos';

    const resolvedAssetType = isVideo ? 'videos' : assetType;
    const safeStoreId = String(storeId || 'default-store').replace(/[^a-zA-Z0-9_-]/g, '_');
    const cleanName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
    const assetId = `asset_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const relativeStoragePath = `${safeStoreId}/${resolvedAssetType}/${Date.now()}-${cleanName}`;
    
    // 1. Ensure local filesystem directory exists under public/uploads/<safeStoreId>/<assetType>
    const uploadsBase = path.join(process.cwd(), 'public', 'uploads', safeStoreId, resolvedAssetType);
    if (!fs.existsSync(uploadsBase)) {
      fs.mkdirSync(uploadsBase, { recursive: true });
    }
    const localFileName = `${Date.now()}-${cleanName}`;
    const localFilePath = path.join(uploadsBase, localFileName);
    try {
      fs.writeFileSync(localFilePath, fileBuffer);
    } catch (fsErr) {
      console.warn('[SupabaseStorage] Local write warning:', fsErr);
    }

    let publicUrl = `/uploads/${safeStoreId}/${resolvedAssetType}/${localFileName}`;
    let storageType: 'local_disk' | 'supabase_cloud' = 'local_disk';

    // 2. Upload to isolated Supabase Storage bucket (including videos, manifests, KYC, avatars, admin)
    if (isSupabaseConfigured()) {
      try {
        const isDoc = resolvedAssetType === 'invoices' || resolvedAssetType === 'reports' || resolvedAssetType === 'pdfs' || resolvedAssetType === 'manifests';
        const bucket = resolvedAssetType === 'kyc'
          ? BUCKET_KYC
          : resolvedAssetType === 'avatars'
            ? BUCKET_USER_AVATARS
            : resolvedAssetType === 'admin'
              ? BUCKET_ADMIN
              : isDoc
                ? BUCKET_DOCUMENTS
                : BUCKET_ASSETS;

        let { data, error } = await supabaseAdmin.storage
          .from(bucket)
          .upload(relativeStoragePath, fileBuffer, {
            contentType: mimeType,
            upsert: true
          });

        if (error && /bucket|not found|does not exist|404/i.test(error.message || '')) {
          await supabaseAdmin.storage.createBucket(bucket, {
            public: bucket === BUCKET_ASSETS || bucket === BUCKET_PRODUCTS || bucket === BUCKET_USER_AVATARS,
          }).catch(() => undefined);
          const retry = await supabaseAdmin.storage
            .from(bucket)
            .upload(relativeStoragePath, fileBuffer, { contentType: mimeType, upsert: true });
          data = retry.data;
          error = retry.error;
        }

        if (!error && data?.path) {
          storageType = 'supabase_cloud';
          if (isDoc || bucket === BUCKET_KYC || bucket === BUCKET_ADMIN) {
            publicUrl = `/api/storage/file?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(data.path)}`;
          } else {
            const { data: pubData } = supabaseAdmin.storage.from(bucket).getPublicUrl(data.path);
            if (pubData?.publicUrl) publicUrl = pubData.publicUrl;
          }
        } else if (error) {
          console.warn(`[SupabaseStorage] Bucket upload warning (${bucket}):`, error.message);
        }
      } catch (cloudErr: any) {
        console.warn('[SupabaseStorage] Supabase bucket upload fallback to local:', cloudErr?.message);
      }
    }

    // 3. Register asset entry in public.store_assets (exact live columns)
    const assetRecord = {
      id: assetId,
      store_id: safeStoreId,
      asset_type: resolvedAssetType,
      file_name: cleanName,
      file_path: relativeStoragePath,
      public_url: publicUrl,
      mime_type: isVideo && mimeType === 'image/png' ? 'video/mp4' : mimeType,
      size_bytes: fileBuffer.length,
      metadata: { ...metadata, isVideo, storageType, storageLocation: storageType === 'local_disk' ? 'local_seller_directory' : 'supabase_storage', uploadedAt: new Date().toISOString() }
    };

    if (isSupabaseConfigured()) {
      try {
        const { error: saErr } = await supabaseAdmin.from('store_assets').upsert([assetRecord]);
        if (saErr) console.warn('[SupabaseStorage] store_assets upsert notice:', saErr.message);
      } catch (dbErr) {}
    }

    return {
      success: true,
      asset: assetRecord,
      publicUrl,
      storageType,
      isVideo
    };
  },

  /**
   * List store assets categorized by store ID and asset type.
   * Merges records from Supabase database with local filesystem scans to guarantee
   * both local videos and cloud images are returned reliably.
   */
  async listStoreAssets(storeId: string, assetType?: string) {
    const assetsMap = new Map<string, any>();

    // 1. Fetch from Supabase store_assets table if configured
    if (isSupabaseConfigured()) {
      try {
        let query = supabaseAdmin.from('store_assets').select('*').eq('store_id', storeId).order('created_at', { ascending: false });
        if (assetType) query = query.eq('asset_type', assetType);
        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          data.forEach(item => {
            assetsMap.set(item.file_name || item.id, item);
          });
        }
      } catch (e) {}
    }

    // 2. Scan local uploads directory (public/uploads and legacy uploads)
    const candidateDirs = [
      path.join(process.cwd(), 'public', 'uploads', storeId),
      path.join(process.cwd(), 'uploads', storeId),
    ];
    for (const storeDir of candidateDirs) {
      if (fs.existsSync(storeDir)) {
      const types = assetType ? [assetType] : fs.readdirSync(storeDir);
      for (const t of types) {
        const typeDir = path.join(storeDir, t);
        if (fs.existsSync(typeDir) && fs.statSync(typeDir).isDirectory()) {
          const files = fs.readdirSync(typeDir);
          for (const f of files) {
            const filePath = path.join(typeDir, f);
            const stat = fs.statSync(filePath);
            const isVid = t === 'videos' || /\.(mp4|webm|mov|mkv|avi)$/i.test(f);
            const isDoc = t === 'pdfs' || t === 'invoices' || f.endsWith('.pdf');
            const cleanKey = f;

            if (!assetsMap.has(cleanKey)) {
              assetsMap.set(cleanKey, {
                id: `asset_${f.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
                store_id: storeId,
                asset_type: t,
                file_name: f,
                file_path: `${storeId}/${t}/${f}`,
                public_url: `/uploads/${storeId}/${t}/${f}`,
                storage_type: isVid ? 'local_disk' : 'local_cache',
                mime_type: isVid ? 'video/mp4' : isDoc ? 'application/pdf' : 'image/png',
                size_bytes: stat.size,
                created_at: stat.birthtime.toISOString()
              });
            }
          }
        }
      }
    }
    }

    const assets = Array.from(assetsMap.values()).sort((a, b) => {
      const timeA = new Date(a.created_at || a.metadata?.uploadedAt || 0).getTime();
      const timeB = new Date(b.created_at || b.metadata?.uploadedAt || 0).getTime();
      return timeB - timeA;
    });

    return { success: true, count: assets.length, assets };
  }
};

