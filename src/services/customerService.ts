/**
 * Customer / User Management Service (Flow 11)
 *
 * Handles:
 *   - Customer creation via: storefront checkout, manual entry, external ingestion
 *   - Customer profiles: contact info, addresses, order counts, lifetime value (LTV / CLV), notes, marketing consent
 *   - Uniqueness: unique customer per (storeId, email)
 *   - Dynamic LTV recalculation on order placement and refunds
 *   - Seller operations: view orders, add note, issue refund, export data (GDPR), delete / GDPR erasure
 *   - Hooks: customer.created, customer.updated, customer.deleted
 */

import { db } from '../db/database.js';
import { Customer, CustomerAddress, CustomerAddressRecord, CustomerNote, PrivacyRequest } from '../db/schema.js';
import { emit, on } from '../hooks/registry.js';
import { isSupabaseConfigured, supabaseAdmin, SupabaseDB } from './supabaseService.js';
import { logger } from '../observability/logger.js';

export interface CreateCustomerParams {
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  city?: string;
  state?: string;
  pincode?: string;
  address?: string;
  tags?: string[];
  marketingConsent?: boolean;
  analyticsConsent?: boolean;
  notes?: string;
  initialOrderAmount?: number;
}

export interface UpdateCustomerParams {
  name?: string;
  email?: string;
  phone?: string;
  avatar?: string;
  status?: "ACTIVE" | "INACTIVE" | "BLOCKED" | "VERIFICATION_PENDING";
  segment?: "VIP_WHALE" | "REPEAT_CHAMPION" | "FIRST_TIME" | "AT_RISK" | "SUSPICIOUS";
  tags?: string[];
  marketingConsent?: boolean;
  analyticsConsent?: boolean;
  fraudRiskScore?: number;
  isSuspicious?: boolean;
  loyaltyTier?: "BRONZE" | "SILVER" | "GOLD" | "PLATINUM_ROYAL";
}

export interface CustomerFilterParams {
  search?: string;
  segment?: string;
  status?: string;
  loyaltyTier?: string;
  city?: string;
  minSpent?: number;
  maxSpent?: number;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'email' | 'totalSpent' | 'ordersCount' | 'createdAt' | 'lastOrderDate';
  sortOrder?: 'asc' | 'desc';
}

export interface CustomerExportBundle {
  exportDate: string;
  storeId: string;
  customer: Customer;
  addresses: CustomerAddressRecord[];
  orders: any[];
  notes: CustomerNote[];
  consents: any[];
}

export class CustomerService {
  private static initialized: boolean = false;

  /**
   * Initialize event listeners for commerce lifecycle integration.
   */
  public static init(): void {
    if (this.initialized) return;
    this.initialized = true;

    on('order.created', async (evt: any) => {
      const storeId = evt?.storeId;
      const order = db.orders.find((o: any) => o.id === evt?.orderId);
      const email = order?.customer?.email || order?.customerEmail;
      if (storeId && email) {
        try {
          await CustomerService.recalculateCustomerLTV(storeId, email);
        } catch (e: any) {
          logger.warn('[CustomerService] LTV recalculation on order.created notice', { error: e?.message });
        }
      }
    });

    on('order.refunded', async (evt: any) => {
      const storeId = evt?.storeId;
      const order = db.orders.find((o: any) => o.id === evt?.orderId);
      const email = order?.customer?.email || order?.customerEmail;
      if (storeId && email) {
        try {
          await CustomerService.recalculateCustomerLTV(storeId, email);
        } catch (e: any) {
          logger.warn('[CustomerService] LTV recalculation on order.refunded notice', { error: e?.message });
        }
      }
    });
  }

  /**
   * Helper to derive loyalty tier from total spent (CLV in INR).
   */
  public static deriveLoyaltyTier(totalSpent: number): "BRONZE" | "SILVER" | "GOLD" | "PLATINUM_ROYAL" {
    if (totalSpent >= 40000) return "PLATINUM_ROYAL";
    if (totalSpent >= 20000) return "GOLD";
    if (totalSpent >= 10000) return "SILVER";
    return "BRONZE";
  }

  /**
   * Helper to derive customer segment from order history & risk.
   */
  public static deriveSegment(totalSpent: number, totalOrders: number, isSuspicious: boolean): Customer["segment"] {
    if (isSuspicious) return "SUSPICIOUS";
    if (totalSpent >= 30000) return "VIP_WHALE";
    if (totalOrders >= 2) return "REPEAT_CHAMPION";
    return "FIRST_TIME";
  }

  /**
   * 1. Customer created via manual seller entry.
   * Enforces unique customer per (storeId, email).
   */
  public static async createCustomer(storeId: string, params: CreateCustomerParams): Promise<Customer> {
    const emailNorm = params.email.trim().toLowerCase();

    // Check unique customer per store and email
    const existing = db.customers.find(
      (c) => c.storeId === storeId && c.email.toLowerCase() === emailNorm
    );
    if (existing) {
      throw new Error(`Customer with email "${params.email}" already exists in this store.`);
    }

    const now = new Date().toISOString();
    const customerId = `cust_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const customerCode = `#CUST-${Math.floor(1000 + Math.random() * 9000)}`;

    const initialSpent = params.initialOrderAmount || 0;
    const initialOrders = initialSpent > 0 ? 1 : 0;

    const primaryAddress: CustomerAddress = {
      addressLine1: params.address || 'Address on file',
      city: params.city || 'Metropolitan City',
      state: params.state || 'State',
      pincode: params.pincode || '400001',
      region: 'WEST',
      isComplete: Boolean(params.address && params.city && params.pincode),
      addressQualityScore: params.address ? 90 : 50,
    };

    const initialNotes: CustomerNote[] = [];
    if (params.notes && params.notes.trim()) {
      initialNotes.push({
        id: `note_${Date.now()}`,
        authorId: 'seller',
        authorName: 'Seller Admin',
        content: params.notes.trim(),
        createdAt: now,
      });
    }

    const newCustomer: Customer = {
      id: customerId,
      customerCode,
      storeId,
      name: params.name.trim(),
      email: emailNorm,
      phone: params.phone.trim(),
      avatar: params.avatar,
      segment: this.deriveSegment(initialSpent, initialOrders, false),
      status: "ACTIVE",
      totalSpent: initialSpent,
      totalOrders: initialOrders,
      ordersCount: initialOrders,
      averageOrderValue: initialOrders > 0 ? initialSpent : 0,
      lastOrderDate: initialOrders > 0 ? now : '',
      firstOrderDate: initialOrders > 0 ? now : '',
      cartStatus: "EMPTY",
      cartItems: [],
      cartValue: 0,
      isLiveNow: false,
      lastActiveAt: now,
      totalClicks: 0,
      sessionDwellMinutes: 0,
      deviceType: "Desktop Chrome",
      ipCity: params.city || 'India',
      fraudRiskScore: 0,
      isSuspicious: false,
      primaryAddress,
      incompleteAddressFlag: !primaryAddress.isComplete,
      retentionCohortMonth: now.slice(0, 7),
      repeatPurchaseDays: 0,
      loyaltyTier: this.deriveLoyaltyTier(initialSpent),
      tags: params.tags || ["Manual Entry"],
      marketingConsent: Boolean(params.marketingConsent),
      analyticsConsent: Boolean(params.analyticsConsent),
      consentUpdatedAt: now,
      consentSource: "seller_admin",
      notes: initialNotes,
      createdAt: now,
      updatedAt: now,
    };

    db.customers.push(newCustomer);

    // Also persist initial primary address in customerAddresses table if valid
    if (params.address) {
      db.customerAddresses.push({
        id: `addr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        customerId: newCustomer.id,
        customerEmail: newCustomer.email,
        customerName: newCustomer.name,
        customerPhone: newCustomer.phone,
        storeId,
        label: "Primary",
        recipientName: newCustomer.name,
        phone: newCustomer.phone,
        addressLine1: primaryAddress.addressLine1,
        city: primaryAddress.city,
        state: primaryAddress.state,
        pincode: primaryAddress.pincode,
        country: "India",
        isDefault: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    db.save();

    // Supabase sync
    if (isSupabaseConfigured()) {
      try {
        await SupabaseDB.upsertCustomer({
          id: newCustomer.id,
          store_id: storeId,
          name: newCustomer.name,
          email: newCustomer.email,
          phone: newCustomer.phone,
          city: newCustomer.primaryAddress.city,
          total_spent: newCustomer.totalSpent,
          orders_count: newCustomer.totalOrders,
        });
      } catch (err: any) {
        logger.warn('Failed to upsert customer into Supabase', { error: err?.message });
      }
    }

    // Emit hook
    await emit('customer.created', {
      customerId: newCustomer.id,
      storeId,
      name: newCustomer.name,
      email: newCustomer.email,
      phone: newCustomer.phone,
      source: 'manual',
      createdAt: now,
    });

    return newCustomer;
  }

  /**
   * 2. Customer created or updated via Storefront Checkout.
   * If customer exists with (storeId, email), updates order count, LTV, and address.
   * If not, automatically registers new customer profile.
   */
  public static async getOrCreateCustomerOnCheckout(
    storeId: string,
    customerInfo: {
      name: string;
      email: string;
      phone: string;
      address?: string;
      city?: string;
      state?: string;
      pincode?: string;
      marketingConsent?: boolean;
    },
    orderAmount: number
  ): Promise<Customer> {
    const emailNorm = (customerInfo.email || '').trim().toLowerCase();
    const now = new Date().toISOString();

    let customer = db.customers.find(
      (c) => c.storeId === storeId && c.email.toLowerCase() === emailNorm
    );

    if (customer) {
      // Existing customer: update metrics
      customer.name = customerInfo.name || customer.name;
      customer.phone = customerInfo.phone || customer.phone;
      customer.totalOrders = (customer.totalOrders || 0) + 1;
      customer.ordersCount = customer.totalOrders;
      customer.totalSpent = Number(((customer.totalSpent || 0) + orderAmount).toFixed(2));
      customer.averageOrderValue = Number((customer.totalSpent / customer.totalOrders).toFixed(2));
      customer.lastOrderDate = now;
      customer.lastActiveAt = now;
      customer.loyaltyTier = this.deriveLoyaltyTier(customer.totalSpent);
      customer.segment = this.deriveSegment(customer.totalSpent, customer.totalOrders, customer.isSuspicious);
      customer.updatedAt = now;

      if (customerInfo.marketingConsent !== undefined) {
        customer.marketingConsent = customerInfo.marketingConsent;
        customer.consentUpdatedAt = now;
      }

      if (customerInfo.address) {
        customer.primaryAddress = {
          ...customer.primaryAddress,
          addressLine1: customerInfo.address,
          city: customerInfo.city || customer.primaryAddress?.city || 'Metropolis',
          state: customerInfo.state || customer.primaryAddress?.state || 'State',
          pincode: customerInfo.pincode || customer.primaryAddress?.pincode || '400001',
          isComplete: true,
        };
      }

      db.save();

      await emit('customer.updated', {
        customerId: customer.id,
        storeId,
        email: customer.email,
        totalOrders: customer.totalOrders,
        totalSpent: customer.totalSpent,
        source: 'checkout_repeat',
      });

      return customer;
    }

    // New customer on checkout
    const customerId = `cust_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const customerCode = `#CUST-${Math.floor(1000 + Math.random() * 9000)}`;

    const primaryAddress: CustomerAddress = {
      addressLine1: customerInfo.address || 'Address provided at checkout',
      city: customerInfo.city || 'India',
      state: customerInfo.state || 'State',
      pincode: customerInfo.pincode || '400001',
      region: 'WEST',
      isComplete: Boolean(customerInfo.address && customerInfo.city && customerInfo.pincode),
      addressQualityScore: 85,
    };

    customer = {
      id: customerId,
      customerCode,
      storeId,
      name: customerInfo.name || 'Storefront Customer',
      email: emailNorm,
      phone: customerInfo.phone || '',
      segment: this.deriveSegment(orderAmount, 1, false),
      status: "ACTIVE",
      totalSpent: orderAmount,
      totalOrders: 1,
      ordersCount: 1,
      averageOrderValue: orderAmount,
      lastOrderDate: now,
      firstOrderDate: now,
      cartStatus: "ORDER_PLACED",
      cartItems: [],
      cartValue: 0,
      isLiveNow: false,
      lastActiveAt: now,
      totalClicks: 1,
      sessionDwellMinutes: 5,
      deviceType: "Mobile 5G",
      ipCity: customerInfo.city || 'India',
      fraudRiskScore: 0,
      isSuspicious: false,
      primaryAddress,
      incompleteAddressFlag: !primaryAddress.isComplete,
      retentionCohortMonth: now.slice(0, 7),
      repeatPurchaseDays: 0,
      loyaltyTier: this.deriveLoyaltyTier(orderAmount),
      tags: ["Storefront Checkout"],
      marketingConsent: Boolean(customerInfo.marketingConsent),
      analyticsConsent: true,
      consentUpdatedAt: now,
      consentSource: "storefront_checkout",
      notes: [],
      createdAt: now,
      updatedAt: now,
    };

    db.customers.push(customer);

    if (customerInfo.address) {
      db.customerAddresses.push({
        id: `addr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        customerId: customer.id,
        customerEmail: customer.email,
        customerName: customer.name,
        customerPhone: customer.phone,
        storeId,
        label: "Checkout Address",
        recipientName: customer.name,
        phone: customer.phone,
        addressLine1: customerInfo.address,
        city: customerInfo.city || '',
        state: customerInfo.state || '',
        pincode: customerInfo.pincode || '',
        country: "India",
        isDefault: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    db.save();

    if (isSupabaseConfigured()) {
      try {
        await SupabaseDB.upsertCustomer({
          id: customer.id,
          store_id: storeId,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          city: customer.primaryAddress.city,
          total_spent: customer.totalSpent,
          orders_count: customer.totalOrders,
        });
      } catch (err: any) {
        logger.warn('Failed to upsert customer into Supabase', { error: err?.message });
      }
    }

    await emit('customer.created', {
      customerId: customer.id,
      storeId,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      source: 'storefront_checkout',
      createdAt: now,
    });

    return customer;
  }

  /**
   * 3. Customer created / upserted via External Ingestion.
   */
  public static async upsertIngestedCustomer(storeId: string, record: any): Promise<{ customer: Customer; isNew: boolean }> {
    const email = (record.email || record.customerEmail || '').trim().toLowerCase();
    if (!email) {
      throw new Error('Customer email is required for ingestion.');
    }

    const now = new Date().toISOString();
    let customer = db.customers.find(
      (c) => c.storeId === storeId && c.email.toLowerCase() === email
    );

    if (customer) {
      // Upsert existing
      if (record.name) customer.name = record.name;
      if (record.phone) customer.phone = record.phone;
      if (record.totalSpent !== undefined) customer.totalSpent = Number(record.totalSpent);
      if (record.totalOrders !== undefined) {
        customer.totalOrders = Number(record.totalOrders);
        customer.ordersCount = customer.totalOrders;
      }
      if (record.city && customer.primaryAddress) {
        customer.primaryAddress.city = record.city;
      }
      if (record.marketingConsent !== undefined) {
        customer.marketingConsent = Boolean(record.marketingConsent);
      }
      customer.loyaltyTier = this.deriveLoyaltyTier(customer.totalSpent);
      customer.updatedAt = now;
      db.save();

      await emit('customer.updated', {
        customerId: customer.id,
        storeId,
        email: customer.email,
        source: 'external_ingestion',
      });

      return { customer, isNew: false };
    }

    // Create new ingested customer
    const totalSpent = Number(record.totalSpent || record.total_spent || 0);
    const totalOrders = Number(record.totalOrders || record.ordersCount || record.orders_count || 0);

    const newCustomer = await this.createCustomer(storeId, {
      name: record.name || 'Ingested Customer',
      email,
      phone: record.phone || '',
      city: record.city || '',
      address: record.address || '',
      initialOrderAmount: totalSpent,
      tags: ['External Ingested', ...(record.tags || [])],
      marketingConsent: Boolean(record.marketingConsent),
    });

    if (totalOrders > 0) {
      newCustomer.totalOrders = totalOrders;
      newCustomer.ordersCount = totalOrders;
      newCustomer.averageOrderValue = totalOrders > 0 ? Number((totalSpent / totalOrders).toFixed(2)) : 0;
      db.save();
    }

    return { customer: newCustomer, isNew: true };
  }

  /**
   * 4. List customers with rich filters, search, and pagination.
   */
  public static listCustomers(storeId: string, params: CustomerFilterParams = {}) {
    let list = db.customers.filter((c) => c.storeId === storeId);

    // Search query
    if (params.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase();
      list = list.filter((c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.customerCode && c.customerCode.toLowerCase().includes(q)) ||
        (c.primaryAddress?.city && c.primaryAddress.city.toLowerCase().includes(q)) ||
        (c.tags && c.tags.some(t => t.toLowerCase().includes(q)))
      );
    }

    // Segment filter
    if (params.segment && params.segment !== 'ALL') {
      list = list.filter((c) => c.segment === params.segment);
    }

    // Status filter
    if (params.status && params.status !== 'ALL') {
      list = list.filter((c) => c.status === params.status);
    }

    // Loyalty Tier
    if (params.loyaltyTier && params.loyaltyTier !== 'ALL') {
      list = list.filter((c) => c.loyaltyTier === params.loyaltyTier);
    }

    // City filter
    if (params.city && params.city !== 'ALL') {
      const cityQ = params.city.trim().toLowerCase();
      list = list.filter((c) => c.primaryAddress?.city?.toLowerCase()?.includes(cityQ));
    }

    // Spend range
    if (params.minSpent !== undefined) {
      list = list.filter((c) => c.totalSpent >= params.minSpent!);
    }
    if (params.maxSpent !== undefined) {
      list = list.filter((c) => c.totalSpent <= params.maxSpent!);
    }

    // Sorting
    const sortBy = params.sortBy || 'createdAt';
    const sortOrder = params.sortOrder === 'asc' ? 1 : -1;
    list.sort((a: any, b: any) => {
      const valA = a[sortBy] ?? '';
      const valB = b[sortBy] ?? '';
      if (typeof valA === 'number' && typeof valB === 'number') {
        return (valA - valB) * sortOrder;
      }
      return String(valA).localeCompare(String(valB)) * sortOrder;
    });

    const total = list.length;
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;
    const paginated = list.slice(offset, offset + limit);

    return {
      items: paginated,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * 5. Get customer by ID or email.
   */
  public static getCustomer(storeId: string, customerIdOrEmail: string): Customer | null {
    const term = customerIdOrEmail.toLowerCase();
    const customer = db.customers.find(
      (c) => c.storeId === storeId && (c.id === customerIdOrEmail || c.email.toLowerCase() === term)
    );
    return customer || null;
  }

  /**
   * 6. Update customer profile.
   * If email is changed, enforces uniqueness.
   */
  public static async updateCustomer(storeId: string, customerId: string, updates: UpdateCustomerParams): Promise<Customer> {
    const customer = this.getCustomer(storeId, customerId);
    if (!customer) throw new Error(`Customer "${customerId}" not found.`);

    if (updates.email && updates.email.trim().toLowerCase() !== customer.email.toLowerCase()) {
      const newEmail = updates.email.trim().toLowerCase();
      const conflict = db.customers.find(
        (c) => c.storeId === storeId && c.email.toLowerCase() === newEmail && c.id !== customer.id
      );
      if (conflict) {
        throw new Error(`A customer with email "${updates.email}" already exists in this store.`);
      }
      customer.email = newEmail;
    }

    if (updates.name !== undefined) customer.name = updates.name.trim();
    if (updates.phone !== undefined) customer.phone = updates.phone.trim();
    if (updates.avatar !== undefined) customer.avatar = updates.avatar;
    if (updates.status !== undefined) customer.status = updates.status;
    if (updates.segment !== undefined) customer.segment = updates.segment;
    if (updates.tags !== undefined) customer.tags = updates.tags;
    if (updates.fraudRiskScore !== undefined) customer.fraudRiskScore = updates.fraudRiskScore;
    if (updates.isSuspicious !== undefined) customer.isSuspicious = updates.isSuspicious;
    if (updates.loyaltyTier !== undefined) customer.loyaltyTier = updates.loyaltyTier;

    if (updates.marketingConsent !== undefined) {
      customer.marketingConsent = updates.marketingConsent;
      customer.consentUpdatedAt = new Date().toISOString();
    }
    if (updates.analyticsConsent !== undefined) {
      customer.analyticsConsent = updates.analyticsConsent;
      customer.consentUpdatedAt = new Date().toISOString();
    }

    customer.updatedAt = new Date().toISOString();
    db.save();

    await emit('customer.updated', {
      customerId: customer.id,
      storeId,
      updates,
      updatedAt: customer.updatedAt,
    });

    return customer;
  }

  /**
   * 7. Recalculate lifetime value (LTV / CLV) & order counts dynamically
   * based on all valid orders & refunds in db.orders.
   */
  public static async recalculateCustomerLTV(storeId: string, customerIdOrEmail: string): Promise<Customer | null> {
    const customer = this.getCustomer(storeId, customerIdOrEmail);
    if (!customer) return null;

    const emailNorm = customer.email.toLowerCase();

    // Match all orders belonging to this customer
    const matchingOrders = db.orders.filter(
      (o: any) =>
        o.storeId === storeId &&
        (o.customerId === customer.id ||
          (o.customer?.email && o.customer.email.toLowerCase() === emailNorm) ||
          (o.customerEmail && o.customerEmail.toLowerCase() === emailNorm))
    );

    // Sum up totals from non-cancelled orders
    let totalSpent = 0;
    let validOrdersCount = 0;
    let latestOrderDate = customer.lastOrderDate || '';
    let earliestOrderDate = customer.firstOrderDate || '';

    for (const order of matchingOrders as any[]) {
      if (order.status === 'CANCELLED' || order.orderStatus === 'CANCELLED') continue;

      const orderTotal = Number(order.totalAmount || order.total || 0);
      totalSpent += orderTotal;
      validOrdersCount += 1;

      const orderDate = order.createdAt || '';
      if (orderDate) {
        if (!latestOrderDate || new Date(orderDate) > new Date(latestOrderDate)) {
          latestOrderDate = orderDate;
        }
        if (!earliestOrderDate || new Date(orderDate) < new Date(earliestOrderDate)) {
          earliestOrderDate = orderDate;
        }
      }

      // Subtract refunds associated with this order from db.refunds or order.refunds
      const orderRefunds = db.refunds ? db.refunds.filter((r: any) => r.orderId === order.id && r.status === 'completed') : [];
      for (const ref of orderRefunds) {
        totalSpent -= Number(ref.amount || 0);
      }
      if (Array.isArray(order.refunds)) {
        for (const ref of order.refunds) {
          totalSpent -= Number(ref.amount || 0);
        }
      }
    }

    // Clamp totalSpent to >= 0
    totalSpent = Math.max(0, Number(totalSpent.toFixed(2)));

    customer.totalSpent = totalSpent;
    customer.totalOrders = validOrdersCount;
    customer.ordersCount = validOrdersCount;
    customer.averageOrderValue = validOrdersCount > 0 ? Number((totalSpent / validOrdersCount).toFixed(2)) : 0;
    customer.lastOrderDate = latestOrderDate;
    customer.firstOrderDate = earliestOrderDate;
    customer.loyaltyTier = this.deriveLoyaltyTier(totalSpent);
    customer.segment = this.deriveSegment(totalSpent, validOrdersCount, customer.isSuspicious);
    customer.updatedAt = new Date().toISOString();

    db.save();

    await emit('customer.updated', {
      customerId: customer.id,
      storeId,
      totalSpent,
      totalOrders: validOrdersCount,
      recalculatedAt: customer.updatedAt,
    });

    return customer;
  }

  /**
   * 8. Add seller note to customer profile.
   */
  public static async addCustomerNote(
    storeId: string,
    customerId: string,
    content: string,
    author: { id?: string; name?: string } = {}
  ): Promise<CustomerNote> {
    const customer = this.getCustomer(storeId, customerId);
    if (!customer) throw new Error(`Customer "${customerId}" not found.`);

    if (!customer.notes) {
      customer.notes = [];
    }

    const newNote: CustomerNote = {
      id: `note_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      authorId: author.id || 'seller',
      authorName: author.name || 'Seller Staff',
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };

    customer.notes.unshift(newNote);
    customer.updatedAt = new Date().toISOString();
    db.save();

    await emit('customer.updated', {
      customerId: customer.id,
      storeId,
      action: 'note_added',
      noteId: newNote.id,
    });

    return newNote;
  }

  /**
   * 9. View all orders for a customer.
   */
  public static getCustomerOrders(storeId: string, customerId: string): any[] {
    const customer = this.getCustomer(storeId, customerId);
    if (!customer) throw new Error(`Customer "${customerId}" not found.`);

    const emailNorm = customer.email.toLowerCase();
    return db.orders.filter(
      (o: any) =>
        o.storeId === storeId &&
        (o.customerId === customer.id ||
          (o.customer?.email && o.customer.email.toLowerCase() === emailNorm) ||
          (o.customerEmail && o.customerEmail.toLowerCase() === emailNorm))
    ).sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }

  /**
   * 10. View all addresses for a customer.
   */
  public static getCustomerAddresses(storeId: string, customerId: string): CustomerAddressRecord[] {
    const customer = this.getCustomer(storeId, customerId);
    if (!customer) throw new Error(`Customer "${customerId}" not found.`);

    const emailNorm = customer.email.toLowerCase();
    const records = db.customerAddresses.filter(
      (a) => a.storeId === storeId && (a.customerId === customer.id || a.customerEmail.toLowerCase() === emailNorm)
    );

    // If primary address exists on profile and not yet in records, inject a synthetic default record
    if (records.length === 0 && customer.primaryAddress?.addressLine1) {
      return [{
        id: `addr_primary_${customer.id}`,
        customerId: customer.id,
        customerEmail: customer.email,
        customerName: customer.name,
        customerPhone: customer.phone,
        storeId,
        label: "Primary",
        recipientName: customer.name,
        phone: customer.phone,
        addressLine1: customer.primaryAddress.addressLine1,
        addressLine2: customer.primaryAddress.addressLine2,
        landmark: customer.primaryAddress.landmark,
        city: customer.primaryAddress.city,
        state: customer.primaryAddress.state,
        pincode: customer.primaryAddress.pincode,
        country: "India",
        isDefault: true,
        createdAt: customer.createdAt,
        updatedAt: customer.updatedAt,
      }];
    }

    return records;
  }

  /**
   * 11. Add a new address for a customer.
   */
  public static async addCustomerAddress(
    storeId: string,
    customerId: string,
    address: {
      label?: string;
      recipientName: string;
      phone: string;
      addressLine1: string;
      addressLine2?: string;
      landmark?: string;
      city: string;
      state: string;
      pincode: string;
      country?: string;
      isDefault?: boolean;
    }
  ): Promise<CustomerAddressRecord> {
    const customer = this.getCustomer(storeId, customerId);
    if (!customer) throw new Error(`Customer "${customerId}" not found.`);

    const now = new Date().toISOString();

    if (address.isDefault) {
      // Unset other defaults
      for (const a of db.customerAddresses) {
        if (a.storeId === storeId && a.customerId === customer.id) {
          a.isDefault = false;
        }
      }
      customer.primaryAddress = {
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        landmark: address.landmark,
        city: address.city,
        state: address.state,
        pincode: address.pincode,
        region: customer.primaryAddress?.region || "WEST",
        isComplete: true,
        addressQualityScore: 95,
      };
    }

    const record: CustomerAddressRecord = {
      id: `addr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      customerId: customer.id,
      customerEmail: customer.email,
      customerName: customer.name,
      customerPhone: customer.phone,
      storeId,
      label: address.label || "Home",
      recipientName: address.recipientName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      landmark: address.landmark,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      country: address.country || "India",
      isDefault: Boolean(address.isDefault),
      createdAt: now,
      updatedAt: now,
    };

    db.customerAddresses.push(record);
    customer.updatedAt = now;
    db.save();

    if (isSupabaseConfigured()) {
      try {
        await SupabaseDB.upsertCustomerAddress(record);
      } catch (err: any) {
        logger.warn('Failed to upsert customer address into Supabase', { error: err?.message });
      }
    }

    await emit('customer.updated', {
      customerId: customer.id,
      storeId,
      action: 'address_added',
      addressId: record.id,
    });

    return record;
  }

  /**
   * 12. Issue refund for an order belonging to this customer and automatically recalculate LTV.
   */
  public static async issueCustomerRefund(
    storeId: string,
    customerId: string,
    orderId: string,
    amount: number,
    reason?: string,
    restock: boolean = false
  ): Promise<{ success: boolean; order?: any; customer?: Customer; error?: string }> {
    const customer = this.getCustomer(storeId, customerId);
    if (!customer) return { success: false, error: `Customer "${customerId}" not found.` };

    const order = db.orders.find((o: any) => o.id === orderId && o.storeId === storeId);
    if (!order) return { success: false, error: `Order "${orderId}" not found for this store.` };

    // Execute refund through standard order lifecycle
    const { refundOrder } = await import('./orderLifecycle.js');
    const refundResult = await refundOrder({
      orderId,
      amount,
      reason: reason || `Merchant refund for customer ${customer.name}`,
      restock,
    });

    if (!refundResult.success) {
      return { success: false, error: refundResult.error };
    }

    // Automatically recalculate customer LTV after refund
    const updatedCustomer = await this.recalculateCustomerLTV(storeId, customer.id);

    return {
      success: true,
      order: refundResult.order,
      customer: updatedCustomer || customer,
    };
  }

  /**
   * 13. GDPR Export: Export all customer data into a portable JSON bundle.
   */
  public static exportCustomerData(storeId: string, customerId: string): CustomerExportBundle {
    const customer = this.getCustomer(storeId, customerId);
    if (!customer) throw new Error(`Customer "${customerId}" not found.`);

    const orders = this.getCustomerOrders(storeId, customerId);
    const addresses = this.getCustomerAddresses(storeId, customerId);
    const consents = db.consentRecords.filter(
      (c) => c.storeId === storeId && c.email.toLowerCase() === customer.email.toLowerCase()
    );

    return {
      exportDate: new Date().toISOString(),
      storeId,
      customer,
      addresses,
      orders,
      notes: customer.notes || [],
      consents,
    };
  }

  /**
   * 14. GDPR Delete / Erasure Request.
   * Can either anonymize the profile (retaining non-identifiable order aggregate numbers for tax/compliance)
   * or fully delete the customer record.
   */
  public static async deleteCustomerGDPR(
    storeId: string,
    customerId: string,
    options: { anonymizeOnly?: boolean; reason?: string } = {}
  ): Promise<{ success: boolean; anonymized: boolean }> {
    const customer = this.getCustomer(storeId, customerId);
    if (!customer) throw new Error(`Customer "${customerId}" not found.`);

    const now = new Date().toISOString();
    const anonymizeOnly = options.anonymizeOnly !== false;

    // Log Privacy Request audit record
    const privacyRecord: PrivacyRequest = {
      id: `priv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      storeId,
      email: customer.email,
      type: "delete",
      status: "completed",
      reason: options.reason || "GDPR Right to be Forgotten Request",
      tokenHash: "erasure_completed",
      requestedAt: now,
      expiresAt: now,
      completedAt: now,
    };
    db.privacyRequests.push(privacyRecord);

    if (anonymizeOnly) {
      // Redact PII but preserve financial totals for accounting
      customer.name = "Anonymized Customer";
      customer.email = `anonymized_${customer.id}@privacy.local`;
      customer.phone = "+91 00000 00000";
      customer.avatar = undefined;
      customer.notes = [];
      customer.tags = ["GDPR Anonymized"];
      customer.marketingConsent = false;
      customer.analyticsConsent = false;
      customer.anonymizedAt = now;
      customer.primaryAddress = {
        addressLine1: "[REDACTED FOR PRIVACY]",
        city: "[REDACTED]",
        state: "[REDACTED]",
        pincode: "000000",
        region: "WEST",
        isComplete: false,
        addressQualityScore: 0,
      };

      // Remove saved addresses
      db.customerAddresses = db.customerAddresses.filter(
        (a) => !(a.storeId === storeId && (a.customerId === customer.id || a.customerEmail === customer.email))
      );

      customer.updatedAt = now;
      db.save();

      await emit('customer.deleted', {
        customerId: customer.id,
        storeId,
        anonymized: true,
        erasedAt: now,
      });

      return { success: true, anonymized: true };
    }

    // Full deletion
    db.customers = db.customers.filter((c) => c.id !== customer.id);
    db.customerAddresses = db.customerAddresses.filter(
      (a) => !(a.storeId === storeId && (a.customerId === customer.id || a.customerEmail === customer.email))
    );
    db.save();

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('customers').delete().eq('id', customer.id).eq('store_id', storeId);
      } catch (err: any) {
        logger.warn('Failed to delete customer from Supabase', { error: err?.message });
      }
    }

    await emit('customer.deleted', {
      customerId: customer.id,
      storeId,
      anonymized: false,
      erasedAt: now,
    });

    return { success: true, anonymized: false };
  }
}
