import { describe, it, expect } from 'vitest';
import { buildAdminOverview, buildGmvDetails, buildAdminStoresOverview, buildAdminActivity, buildTrendingStores, buildLeadsOverview, buildAgentLoadOverview, buildStoreApiStatus, buildRegisteredStores, buildKycRegistry, buildBankingRegistry, buildComplaintsRegistry, buildPremiumMembership, buildLiveChatRegistry, buildWarrantyRegistry, buildUsersRegistry } from '../lib/data/admin-overview-service';

const now = new Date('2026-12-14T00:00:00.000Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
const kyc = (over: any = {}) => ({
  storeId: 's1', storeName: 'Store One', verificationStatus: 'VERIFIED', readinessScore: 90,
  owner: { fullName: 'Asha', email: 'a@x.in', phone: '', designation: '', dob: '', panNumber: '', aadhaarLast4: '', profilePhotoUrl: '' },
  bank: { accountHolderName: 'Asha', bankName: 'HDFC', branchName: '', accountNumber: '', accountNumberMasked: '••••1234', ifscCode: '', accountType: 'CURRENT', upiId: '', settlementCycle: 'DAILY_T1', autoSettlementEnabled: true, verified: true },
  documents: [], locations: [],
  membership: { planType: 'PRO_MERCHANT', planLabel: 'Pro D2C Growth Plan', billingCycle: 'ANNUAL', durationMonths: 12, startedAt: daysAgo(10), expiresAt: daysAgo(-20), daysRemaining: 20, autoRenew: true, commissionRate: 0, status: 'ACTIVE' },
  updatedAt: now.toISOString(), ...over,
});
const base = () => ({ kycs: [], tickets: [], warranties: [], orders: [], registeredStoreIds: [], now });

describe('admin overview aggregation', () => {
  it('counts stores (union), KYC done/pending, banking', () => {
    const o = buildAdminOverview({
      ...base(), registeredStoreIds: ['s1', 's2'],
      kycs: [kyc(), kyc({ storeId: 's3', verificationStatus: 'IN_REVIEW', bank: { ...kyc().bank, verified: false } } as any),
             kyc({ storeId: 's4', verificationStatus: 'ACTION_REQUIRED', bank: { ...kyc().bank, verified: false, accountNumberMasked: '' } } as any)],
    });
    expect(o.stores.total).toBe(4);
    expect(o.stores.newLast30d).toBe(3);
    expect(o.kyc).toMatchObject({ total: 3, done: 1, pending: 1, actionRequired: 1 });
    expect(o.banking).toMatchObject({ verified: 1, pending: 1, missing: 1 });
  });

  it('premium / expiring / expired membership + renewals due', () => {
    const soon = kyc(); // PRO (paid), 20d left
    const expired = kyc({ storeId: 'sx', membership: { ...kyc().membership, planType: 'SOVEREIGN_FREE_0_COMM', status: 'EXPIRED', expiresAt: daysAgo(5) } });
    const free = kyc({ storeId: 'sy', membership: { ...kyc().membership, planType: 'SOVEREIGN_FREE_0_COMM', expiresAt: daysAgo(-200) } });
    const o = buildAdminOverview({ ...base(), kycs: [soon, expired, free] });
    expect(o.membership.premiumActive).toBe(1);
    expect(o.membership.expiringSoon30d).toBe(1);
    expect(o.membership.expired).toBe(1);
    expect(o.membership.renewalsDue[0]).toMatchObject({ storeId: 's1', daysRemaining: 20 });
  });

  it('ticket raised/resolved/pending + live-chat split', () => {
    const t = (status: string, channel = 'LIVE_CHAT', priority = 'NORMAL') => ({ id: Math.random() + '', ticketNumber: 'T', storeId: 's1', customerName: 'B', customerEmail: 'b@x.in', subject: 'x', channel, category: 'ORDER_ISSUE', priority, status, assignedAgent: '', messages: [], createdAt: daysAgo(1), updatedAt: daysAgo(0) } as any);
    const o = buildAdminOverview({ ...base(), tickets: [t('OPEN'), t('IN_PROGRESS', 'WHATSAPP'), t('RESOLVED'), t('OPEN', 'LIVE_CHAT', 'URGENT')] });
    expect(o.tickets).toMatchObject({ totalRaised: 4, resolved: 1, pending: 3, urgent: 1, liveChatTotal: 3, liveChatOpen: 2, whatsapp: 1 });
  });

  it('growth: orders 30d vs prev 30d and GMV paise', () => {
    const ord = (d: number, total: number) => ({ id: 'ord_test_growth', total, createdAt: daysAgo(d), storeId: 's1' });
    const o = buildAdminOverview({ ...base(), orders: [ord(1, 10000), ord(5, 20000), ord(40, 10000), ord(90, 999)] });
    expect(o.growth.ordersLast30d).toBe(2);
    expect(o.growth.ordersGrowthPct).toBe(100);
    expect(o.growth.gmvPaiseLast30d).toBe(30000);
  });

  it('leads + states covered pass through', () => {
    const k = kyc({ locations: [{ id: 'l1', label: 'H', type: 'PRIMARY_STORE', addressLine1: '', city: 'Jaipur', state: 'Rajasthan', pincode: '302001', country: 'India', phone: '', isDefault: true, createdAt: now.toISOString() }] } as any);
    const o = buildAdminOverview({ ...base(), kycs: [k], leads: { total: 12, hot: 3, converted: 2, newCount: 5, pipelineValueInr: 90000, byChannel: { WHATSAPP: 12 } } });
    expect(o.stores.statesCovered).toBe(1);
    expect(o.leads).toMatchObject({ total: 12, hot: 3, byChannel: { WHATSAPP: 12 } });
  });

  it('gmv details: per-store earnings in range, alias-matched, sorted desc', () => {
    const rankings = [{ id: 'store_artisan_01', slug: 'artisancrafts', name: 'ArtisanCrafts by Priya', storefrontUrl: 'http://localhost:4100/artisancrafts/', owner: { name: 'Priya', phone: '+91 98290 14820', email: 'priya@x.in' }, kyc: { status: 'VERIFIED' }, isActive: true }];
    const orders = [
      { id: 'ord_test_gmv_1', storeId: 'artisancrafts', total: 100000, createdAt: daysAgo(2), fulfillmentStatus: 'delivered' },
      { id: 'ord_test_gmv_2', storeId: 'store_artisan_01', total: 50000, createdAt: daysAgo(5), status: 'cancelled' },
      { id: 'ord_test_gmv_3', storeId: 'artisancrafts', total: 99999, createdAt: daysAgo(40) },
      { id: 'ord_test_gmv_4', storeId: 'orphan-store', total: 7000, createdAt: daysAgo(1), status: 'rto' },
    ];
    const d = buildGmvDetails({ rankings, kycs: [kyc() as any], orders, from: new Date(daysAgo(30)), to: new Date(daysAgo(-1)) });
    const main = d.rows.find((r) => r.slug === 'artisancrafts')!;
    expect(main).toMatchObject({ name: 'ArtisanCrafts by Priya', earningsPaise: 150000, ordersCount: 2, ownerName: 'Priya', kycStatus: 'VERIFIED' });
    expect(d.totals.earningsPaise).toBe(150000 + 7000);
    expect(d.rows[0].storeId).toBe('store_artisan_01');
    expect(d.rows.some((r) => r.storeId === 'orphan-store')).toBe(true);
    expect(main).toMatchObject({ deliveredCount: 1, cancelledCount: 1, rtoCount: 0 });
    expect(main.daily).toHaveLength(31);
    expect(main.daily.reduce((a, b) => a + b, 0)).toBe(150000);
    expect(d.totals).toMatchObject({ delivered: 1, cancelled: 1, rto: 1 });
    expect(d.series).toHaveLength(31);
    expect(d.series.reduce((a, p) => a + p.earningsPaise, 0)).toBe(157000);
    expect(d.prevEarningsPaise).toBe(99999);
  });

  it('stores overview: users/transactions/trend aggregates + documents', () => {
    const k = kyc({ documents: [{ docType: 'PAN_CARD', label: 'PAN Card', url: '/uploads/pan.jpg', fileName: 'pan.jpg', mimeType: 'image/jpeg', originalSizeKb: 1, compressedSizeKb: 1, savedPercent: 0, lossless: true, status: 'VERIFIED', uploadedAt: daysAgo(1) }] } as any);
    const rankings = [{ id: 's1', slug: 's1', name: 'Store One', owner: { name: 'Asha', phone: '123', email: 'asha@x.in' }, metrics: { ordersCount: 40, purchasedCount: 55, monthlyOrders: [1, 2, 3], monthlySales: [100, 200, 300] } }];
    const d = buildAdminStoresOverview({ rankings, kycs: [k], overrides: new Map([['s1', false]]), now });
    expect(d.stats.users).toBe(1);
    expect(d.stats.transactions).toBe(40);
    expect(d.stats.purchases).toBe(55);
    expect(d.rows[0].accountStatus).toBe('SUSPENDED');
    expect(d.rows[0].documents).toHaveLength(1);
    expect(d.trend.orders.slice(-3)).toEqual([1, 2, 3]);
    expect(d.trend.labels).toHaveLength(12);
  });

  it('activity feed: order/delivery/cancel/payment/support/registration events + trending', () => {
    const orders = [
      { id: 'ord_test_o1', orderNumber: 'ODR-1', storeId: 's1', customerName: 'Buyer A', email: 'a@x.in', total: 10000, createdAt: daysAgo(1), updatedAt: daysAgo(0), status: 'delivered', fulfillmentStatus: 'delivered', paymentStatus: 'paid', items: [{ productId: 'p1', title: 'Lamp', price: 5000, quantity: 2 }] },
      { id: 'ord_test_o2', orderNumber: 'ODR-2', storeId: 's1', customerName: 'Buyer B', email: 'b@x.in', total: 3000, createdAt: daysAgo(2), updatedAt: daysAgo(1), status: 'cancelled', paymentStatus: 'failed', items: [{ productId: 'p1', title: 'Lamp', price: 3000, quantity: 1 }] },
    ];
    const d = buildAdminActivity({
      orders,
      tickets: [{ id: 't1', ticketNumber: 'TKT-1', storeId: 's1', customerName: 'Buyer A', customerEmail: 'a@x.in', subject: 'Refund please', channel: 'LIVE_CHAT', category: 'RETURN_REFUND', priority: 'URGENT', status: 'OPEN', assignedAgent: '', messages: [], createdAt: daysAgo(0), updatedAt: daysAgo(0) } as any],
      reviews: [{ id: 'r1', storeId: 's1', customerName: 'Buyer B', productTitle: 'Lamp', rating: 5, title: 'Great', createdAt: daysAgo(0) }],
      kycs: [kyc({ submittedAt: daysAgo(3) }) as any],
      buyers: [{ id: 'b1', email: 'new@x.in', name: 'New User', createdAt: new Date(now.getTime() - 3600000), storeId: 's1' }],
      storeNames: new Map([['s1', 'Store One']]),
      now,
    });
    const types = d.feed.map((e) => e.type);
    expect(types).toContain('order');
    expect(types).toContain('delivered');
    expect(types).toContain('cancelled');
    expect(types).toContain('payment_failed');
    expect(types).toContain('complaint');
    expect(types).toContain('feedback');
    expect(types).toContain('user_registered');
    expect(types).toContain('seller_registered');
    expect(d.trending[0]).toMatchObject({ productId: 'p1', units: 3, revenuePaise: 13000, orders: 2 });
    expect(d.users).toMatchObject({ total: 1, newToday: 1, new7d: 1 });
    expect(d.transactions.ordersTotal).toBe(2);
    expect(d.feed[0].at >= d.feed[d.feed.length - 1].at).toBe(true);
  });

  it('trending stores: top product + most recent order + buyer/seller mapping', () => {
    const rankings = [{ id: 'store_artisan_01', slug: 'artisancrafts', name: 'ArtisanCrafts by Priya', storefrontUrl: 'http://localhost:4100/artisancrafts/', logoUrl: 'https://x/logo.png', owner: { name: 'Priya', phone: '111', email: 'priya@x.in' } }];
    const orders = [
      { id: 'ord_test_o1', orderNumber: 'ODR-1', storeId: 'artisancrafts', customerName: 'Buyer A', email: 'a@x.in', phone: '999', total: 10000, createdAt: daysAgo(5), fulfillmentStatus: 'delivered', shippingAddress: { city: 'Jaipur', state: 'Rajasthan' }, items: [{ productId: 'p1', title: 'Lamp', price: 5000, quantity: 2 }] },
      { id: 'ord_test_o2', orderNumber: 'ODR-2', storeId: 'store_artisan_01', customerName: 'Buyer B', email: 'b@x.in', phone: '888', total: 3000, createdAt: daysAgo(1), fulfillmentStatus: 'processing', shippingAddress: { city: 'Delhi', state: 'Delhi' }, items: [{ productId: 'p2', title: 'Vase', price: 3000, quantity: 1 }, { productId: 'p1', title: 'Lamp', price: 0, quantity: 1 }] },
    ];
    const d = buildTrendingStores({ orders, rankings, kycs: [], from: new Date(daysAgo(30)), to: new Date(daysAgo(-1)) });
    expect(d.rows).toHaveLength(1);
    expect(d.rows[0]).toMatchObject({ rank: 1, slug: 'artisancrafts', revenuePaise: 13000, ordersCount: 2 });
    expect(d.rows[0].topProduct).toMatchObject({ title: 'Lamp', units: 3, revenuePaise: 10000 });
    expect(d.rows[0].seller).toMatchObject({ ownerName: 'Priya', phone: '111' });
    expect(d.rows[0].mostRecentOrder).toMatchObject({ number: 'ODR-2', amountPaise: 3000, tone: 'slate' });
    expect(d.rows[0].buyer).toMatchObject({ name: 'Buyer B', phone: '888', location: 'Delhi, Delhi' });
    expect(d.stats.stores).toBe(1);
  });

  it('leads overview: channel counts, checkout outcomes, abandoned cart', () => {
    const rankings = [{ id: 'store_artisan_01', slug: 'artisancrafts', name: 'ArtisanCrafts by Priya', storefrontUrl: 'http://localhost:4100/artisancrafts/', owner: { name: 'Priya', phone: '111', email: 'priya@x.in' } }];
    const orders = [
      { id: 'ord_test_o1', orderNumber: 'ODR-1', storeId: 'artisancrafts', customerName: 'Buyer A', email: 'a@x.in', phone: '999', total: 10000, createdAt: daysAgo(1), fulfillmentStatus: 'delivered', paymentStatus: 'paid', shippingAddress: { city: 'Jaipur', state: 'Rajasthan' }, items: [{ productId: 'p1', title: 'Lamp', price: 5000, quantity: 2 }] },
      { id: 'ord_test_o2', orderNumber: 'ODR-2', storeId: 'store_artisan_01', customerName: 'Buyer B', email: 'b@x.in', phone: '888', total: 3000, createdAt: daysAgo(2), status: 'pending', paymentStatus: 'pending', shippingAddress: { city: 'Delhi', state: 'Delhi' }, items: [{ productId: 'p2', title: 'Vase', price: 3000, quantity: 1 }] },
      { id: 'ord_test_o3', orderNumber: 'ODR-3', storeId: 'artisancrafts', customerName: 'Buyer C', email: 'c@x.in', total: 2000, createdAt: daysAgo(3), status: 'cancelled', paymentStatus: 'pending', items: [] },
    ];
    const leadsByStore = new Map([['artisancrafts', { channels: { WHATSAPP: 10, INSTAGRAM: 4, FACEBOOK: 2, GOOGLE_BUSINESS: 3, STOREFRONT_FORM: 5 }, total: 24 }]]);
    const d = buildLeadsOverview({ orders, rankings, kycs: [], leadsByStore, from: new Date(daysAgo(30)), to: new Date(daysAgo(-1)) });
    expect(d.rows).toHaveLength(1);
    const r = d.rows[0];
    expect(r.channels).toMatchObject({ whatsapp: 10, instagram: 4, facebook: 2, organic: 3, store: 5, youtube: 0 });
    expect(r.totalLeads).toBe(24);
    expect(r).toMatchObject({ ordersTotal: 3, delivered: 1, cancelled: 1, rto: 0 });
    expect(r.checkoutSuccessPct).toBe(66.7);
    expect(r.abandoned).toMatchObject({ count: 1, valuePaise: 3000 });
    expect(r.abandoned.buyer).toMatchObject({ name: 'Buyer B', location: 'Delhi, Delhi' });
    expect(r.mostRecentOrder).toMatchObject({ number: 'ODR-1', tone: 'emerald' });
    expect(r.buyer).toMatchObject({ name: 'Buyer A', location: 'Jaipur, Rajasthan' });
    expect(d.stats.byChannel.whatsapp).toBe(10);
    expect(d.stats.abandonedCarts).toBe(1);
  });

  it('leads overview: buyer contact falls back to latest lead, seller location from ranking address', () => {
    const rankings = [{ id: 'store_leadonly', slug: 'leadonly', name: 'Lead Only Store', storefrontUrl: '/store/leadonly', address: { city: 'Pune', state: 'Maharashtra' }, owner: { name: '', phone: '777', email: 'store@leadonly.in' } }];
    const leadsByStore = new Map([['leadonly', { channels: { YOUTUBE: 3, FACEBOOK: 2 }, total: 5, latestLead: { name: 'Lead Buyer', phone: '555-0100', email: 'lead@buyer.in', productInterest: 'Gift Hamper', at: daysAgo(1) } }]]);
    const d = buildLeadsOverview({ orders: [], rankings, kycs: [], leadsByStore, from: new Date(daysAgo(30)), to: new Date(daysAgo(-1)) });
    expect(d.rows).toHaveLength(1);
    const r = d.rows[0];
    expect(r.channels).toMatchObject({ youtube: 3, facebook: 2, whatsapp: 0, organic: 0, other: 0 });
    expect(r.buyer).toMatchObject({ name: 'Lead Buyer', phone: '555-0100', email: 'lead@buyer.in' });
    expect(r.seller).toMatchObject({ phone: '777', email: 'store@leadonly.in', location: 'Pune, Maharashtra' });
    expect(r.ordersTotal).toBe(0);
    expect(r.mostRecentOrder).toBeNull();
  });

  it('agent load: per-agent requests/responses/errors, category worst-status, load share, seller contacts', () => {
    const rankings = [{ id: 'store_agent_01', slug: 'agentstore', name: 'Agent Store', storefrontUrl: '/store/agentstore', address: '12 MG Road, Bengaluru, Karnataka', logoUrl: '', owner: { name: '', phone: '999', email: 'seller@agentstore.in' } }];
    const aiStates = [{
      storeId: 'agentstore',
      updatedAt: daysAgo(0),
      providers: [{ enabled: true, status: 'CONNECTED' }, { enabled: true, status: 'UNTESTED' }],
      approvalQueue: [{ status: 'PENDING_OWNER_APPROVAL' }, { status: 'APPROVED_EXECUTED' }],
      criticalIssues: [
        { id: 'c1', agentId: 'a2', resolved: false },
        { id: 'c2', agentId: 'a1', resolved: true },
      ],
      logs: [
        { agentId: 'a1', status: 'ERROR' },
        { agentId: 'a1', status: 'SUCCESS' },
        { agentId: 'a2', status: 'ERROR' },
        { agentId: 'a2', status: 'ERROR' },
      ],
      agents: [
        { id: 'a1', name: 'Customer Agent', category: 'customer', enabled: true, healthStatus: 'HEALTHY', healthScore: 99, actionsExecuted: 100, successRatePercent: 90, uptimePercent: 99.9, avgLatencyMs: 300, lastRunAt: daysAgo(1), dailySeries: [1, 2, 3, 4, 5, 6, 7] },
        { id: 'a2', name: 'Lead Agent', category: 'customer', enabled: true, healthStatus: 'DEGRADED', healthScore: 55, actionsExecuted: 50, successRatePercent: 80, uptimePercent: 95, avgLatencyMs: 800, lastRunAt: daysAgo(0), dailySeries: [10] },
        { id: 'a3', name: 'Finance Agent', category: 'finance', enabled: false, healthStatus: 'PAUSED', healthScore: 70, actionsExecuted: 10, successRatePercent: 100, uptimePercent: 90, avgLatencyMs: 200, lastRunAt: daysAgo(5) },
      ],
    }];
    const d = buildAgentLoadOverview({ aiStates, rankings, kycs: [] });
    expect(d.rows).toHaveLength(1);
    const r = d.rows[0];
    expect(r).toMatchObject({ totalAgents: 3, activeAgents: 2, requests: 160, responses: 140, errors: 3, criticalOpen: 1, pendingApprovals: 1, loadPercent: 100, providersConnected: 1 });
    expect(r.seller).toMatchObject({ phone: '999', email: 'seller@agentstore.in', location: '12 MG Road, Bengaluru, Karnataka' });
    const cust = r.categories.find((c) => c.category === 'customer');
    expect(cust).toMatchObject({ status: 'DEGRADED', agents: 2, requests: 150, responses: 130, errors: 4 });
    expect(cust!.title).toContain('Customer Agent');
    const fin = r.categories.find((c) => c.category === 'finance');
    expect(fin).toMatchObject({ status: 'OFF', agents: 1, requests: 10 });
    const seo = r.categories.find((c) => c.category === 'seo');
    expect(seo).toMatchObject({ status: 'NONE', agents: 0 });
    expect(r.agents.find((a) => a.id === 'a1')).toMatchObject({ requests: 100, responses: 90, errorLogs: 1, criticalOpen: 0 });
    expect(r.agents.find((a) => a.id === 'a2')).toMatchObject({ requests: 50, responses: 40, errorLogs: 2, criticalOpen: 1 });
    expect(d.stats).toMatchObject({ stores: 1, requests: 160, responses: 140, errors: 3, criticalOpen: 1 });
    expect(d.agentCatalog.map((a) => a.id)).toEqual(['a1', 'a2', 'a3']);
    expect(d.agentCatalog[0]).toMatchObject({ name: 'Customer Agent', category: 'customer' });
    expect(r).toMatchObject({ recentRequests: 38, todayRequests: 17 });
  });

  it('agent load: alias-collision states dedupe to the active canonical row', () => {
    const rankings = [{ id: 'store_artisan_01', slug: 'artisancrafts', name: 'ArtisanCrafts', storefrontUrl: '/store/artisancrafts', owner: { name: '', phone: '', email: '' } }];
    const mk = (storeId: string, extra: any) => ({
      storeId,
      updatedAt: daysAgo(0),
      providers: [],
      approvalQueue: [],
      criticalIssues: extra.criticalIssues || [],
      logs: [],
      agents: [{ id: 'agent_customer', name: 'Customer Agent', category: 'customer', enabled: true, healthStatus: 'HEALTHY', healthScore: extra.hp || 0, actionsExecuted: 371, successRatePercent: 100, dailySeries: [50], lastRunAt: extra.lastRunAt || '' }],
    });
    const d = buildAgentLoadOverview({
      aiStates: [
        mk('artisancrafts', {}),
        mk('store_artisan_01', { hp: 97, lastRunAt: daysAgo(0), criticalIssues: [{ id: 'c1', agentId: 'agent_customer', resolved: false }] }),
      ],
      rankings,
      kycs: [],
    });
    expect(d.rows).toHaveLength(1);
    expect(d.rows[0]).toMatchObject({ storeId: 'store_artisan_01', criticalOpen: 1, avgHealthScore: 97 });
    expect(d.stats.stores).toBe(1);
  });

  it('resolveAiStateStoreId maps slug aliases to canonical state keys without inventing stores', async () => {
    const { resolveAiStateStoreId } = await import('../lib/data/ai-agents-service');
    const states: any[] = [{ storeId: 'store_artisan_01' }, { storeId: 'delhi-store' }];
    expect(resolveAiStateStoreId('artisancrafts', states)).toBe('store_artisan_01');
    expect(resolveAiStateStoreId('store_artisan_01', states)).toBe('store_artisan_01');
    expect(resolveAiStateStoreId('delhi-store', states)).toBe('delhi-store');
    expect(resolveAiStateStoreId('store_delhi-store', states)).toBe('delhi-store');
    expect(resolveAiStateStoreId('no-such-store', states)).toBeNull();
    expect(resolveAiStateStoreId('', states)).toBeNull();
  });

  it('store api status: channel derivation, overall rollup, series bucketing', () => {
    const rankings = [{ id: 'store_api_01', slug: 'apistore', name: 'API Store', storefrontUrl: '/store/apistore', address: '1 Main St, Kochi, Kerala', owner: { name: '', phone: '123', email: 'seller@api.in' } }];
    const d = buildStoreApiStatus({
      notifStates: [{
        storeId: 'apistore', updatedAt: daysAgo(1),
        channels: { whatsapp: true, sms: true, email: true, inApp: true },
        apiMcp: { whatsappProviderId: 'wa_prov', dltSenderHeader: 'SLRHUB' },
        smtp: { enableSmtpOverride: false },
      }],
      socialStates: [{
        storeId: 'store_api_01', updatedAt: daysAgo(2),
        accounts: [
          { platform: 'facebook', connected: false, handleOrUrl: 'fb.com/api' },
          { platform: 'instagram', connected: true, handleOrUrl: '@apistore' },
        ],
      }],
      paymentStates: [{ storeId: 'apistore', updatedAt: daysAgo(3), gateways: [{ shortCode: 'UPI', enabled: true, mode: 'LIVE' }] }],
      aiStates: [{
        storeId: 'apistore', updatedAt: daysAgo(0),
        providers: [{ enabled: true, status: 'CONNECTED' }, { enabled: true, status: 'UNTESTED' }],
        logs: [
          { status: 'SUCCESS', timestamp: daysAgo(1) },
          { status: 'ERROR', timestamp: daysAgo(1) },
          { status: 'WARNING', timestamp: daysAgo(2) },
        ],
      }],
      rankings,
      kycs: [],
      from: new Date(daysAgo(30)),
      to: new Date(daysAgo(-1)),
    });
    expect(d.rows).toHaveLength(1);
    const r = d.rows[0];
    expect(r.storeId).toBe('store_api_01');
    expect(r.channels.whatsapp).toMatchObject({ status: 'CONNECTED', detail: 'wa_prov' });
    expect(r.channels.sms).toMatchObject({ status: 'CONNECTED', detail: 'SLRHUB' });
    expect(r.channels.email).toMatchObject({ status: 'PARTIAL' });
    expect(r.channels.facebook).toMatchObject({ status: 'ERROR' });
    expect(r.channels.instagram).toMatchObject({ status: 'CONNECTED' });
    expect(r.channels.payments).toMatchObject({ status: 'CONNECTED', detail: 'UPI' });
    expect(r.overall).toBe('DEGRADED');
    expect(r).toMatchObject({ connectedCount: 5, errorCount: 1, partialCount: 1 });
    expect(r.seller).toMatchObject({ phone: '123', email: 'seller@api.in', location: '1 Main St, Kochi, Kerala' });
    const day1 = d.series.find((x) => x.date === new Date(daysAgo(1)).toISOString().slice(0, 10));
    const day2 = d.series.find((x) => x.date === new Date(daysAgo(2)).toISOString().slice(0, 10));
    expect(day1).toMatchObject({ ok: 1, error: 1 });
    expect(day2).toMatchObject({ warn: 1 });
    expect(d.stats.perChannelConnected.facebook).toBe(0);
    expect(d.stats.perChannelConnected.whatsapp).toBe(1);
  });

  it('registered stores: retention, times taken, sales window, suggested action, dedupe-independent joins series', () => {
    const overviewRows = [
      { storeId: 'store_reg_01', slug: 'regstore', name: 'Reg Store', url: '/store/regstore', logoUrl: '', ownerName: 'Owner ₹', phone: '111', email: 'o@reg.in', locations: ['Kochi, Kerala'], kycStatus: 'VERIFIED', bankStatus: 'VERIFIED', accountStatus: 'ACTIVE', membershipType: 'sovereign_annual', membershipLabel: 'Sovereign Annual', membershipStart: daysAgo(400), membershipExpiry: daysAgo(-335), daysRemaining: 335, membershipStatus: 'ACTIVE' },
      { storeId: 'store_reg_02', slug: 'regstore2', name: 'Expiring Store', url: '/store/regstore2', logoUrl: '', ownerName: 'Owner Two', phone: '222', email: 'two@reg.in', locations: [], kycStatus: 'VERIFIED', bankStatus: 'VERIFIED', accountStatus: 'ACTIVE', membershipType: 'sovereign_annual', membershipLabel: 'Sovereign Annual', membershipStart: daysAgo(300), membershipExpiry: daysAgo(-15), daysRemaining: 15, membershipStatus: 'ACTIVE' },
    ];
    const kycs: any[] = [
      { storeId: 'store_reg_01', submittedAt: daysAgo(400), membership: { billingCycle: 'ANNUAL', durationMonths: 24 } },
      { storeId: 'store_reg_02', submittedAt: daysAgo(350), membership: { billingCycle: 'ANNUAL', durationMonths: 12 } },
    ];
    const orders = [
      { id: 'ord_test_reg_1', storeId: 'regstore', total: 10000, createdAt: daysAgo(2), items: [{ quantity: 2 }, { quantity: 1 }] },
      { id: 'ord_test_reg_2', storeId: 'regstore', total: 5000, createdAt: daysAgo(60), items: [{ quantity: 4 }] },
      { id: 'ord_test_reg_3', storeId: 'store_reg_02', total: 7000, createdAt: daysAgo(1), items: [{ quantity: 1 }] },
    ];
    const d = buildRegisteredStores({ overviewRows, kycs, orders, from: new Date(daysAgo(30)), to: new Date(daysAgo(-1)), now: new Date(daysAgo(0)) });
    expect(d.rows).toHaveLength(2);
    const first = d.rows[0];
    expect(first.storeId).toBe('store_reg_01');
    expect(first.productsSold).toBe(3);
    expect(first.earningsPaise).toBe(10000);
    expect(first.membershipTimesTaken).toBe(2);
    expect(first.retentionDays).toBeGreaterThanOrEqual(399);
    expect(first.suggestedAction).toBe('On track — grow sales');
    const second = d.rows.find((r) => r.storeId === 'store_reg_02')!;
    expect(second.suggestedAction).toContain('Renewal nudge');
    expect(second.suggestedTone).toBe('amber');
    expect(second.membershipTimesTaken).toBe(1);
    expect(d.stats.expired).toBe(0);
    expect(d.stats.expiring30d).toBe(1);
    expect(d.series).toHaveLength(12);
    expect(d.series.reduce((s, x) => s + x.joins, 0)).toBe(1);
  });

  it('kyc registry: document detection, missing required, readiness, status priority sort', () => {
    const overviewRows = [
      { storeId: 'store_kyc_01', slug: 'kycstore', name: 'KYC Store', url: '', logoUrl: '', ownerName: 'Owner ₹', phone: '111', email: 'o@kyc.in', locations: ['Jaipur, Rajasthan'], kycStatus: 'ACTION_REQUIRED', bankStatus: 'NOT_ADDED', bankName: '', bankMasked: '', accountStatus: 'ACTIVE', documentsCount: 2, documents: [
        { label: 'Aadhaar Card', url: 'https://x/aadhaar.pdf', mimeType: 'application/pdf', fileName: 'aadhaar.pdf' },
        { label: 'PAN Card', url: 'https://x/pan.jpg', mimeType: 'image/jpeg', fileName: 'pan.jpg' },
      ] },
      { storeId: 'store_kyc_02', slug: 'kycstore2', name: 'Verified Store', url: '', logoUrl: '', ownerName: 'Owner Two', phone: '222', email: 'two@kyc.in', locations: [], kycStatus: 'VERIFIED', bankStatus: 'VERIFIED', bankName: 'HDFC', bankMasked: '****1234', accountStatus: 'ACTIVE', documentsCount: 5, documents: [
        { label: 'Aadhaar', url: 'u1', mimeType: 'image/png', fileName: 'a.png' },
        { label: 'PAN', url: 'u2', mimeType: 'image/png', fileName: 'p.png' },
        { label: 'Cancelled Cheque', url: 'u3', mimeType: 'image/png', fileName: 'c.png' },
        { label: 'GST Certificate', url: 'u4', mimeType: 'application/pdf', fileName: 'g.pdf' },
        { label: 'Shop Licence', url: 'u5', mimeType: 'application/pdf', fileName: 's.pdf' },
      ] },
    ];
    const kycs: any[] = [
      { storeId: 'store_kyc_01', readinessScore: 45 },
      { storeId: 'store_kyc_02', readinessScore: 100 },
    ];
    const d = buildKycRegistry({ overviewRows, kycs });
    expect(d.rows).toHaveLength(2);
    const bad = d.rows[0];
    expect(bad.storeId).toBe('store_kyc_01');
    expect(bad.docs).toMatchObject({ aadhaar: true, pan: true, cheque: false, gst: false, licence: false });
    expect(bad.missingRequired).toEqual(['Cancelled Cheque']);
    expect(bad.missingOptional).toEqual(['GST', 'Shop Licence']);
    expect(bad.readinessScore).toBe(45);
    const good = d.rows[1];
    expect(good.missingRequired).toEqual([]);
    expect(good.docs).toMatchObject({ cheque: true, gst: true, licence: true });
    expect(d.stats).toMatchObject({ total: 2, verified: 1, actionRequired: 1, completeDocs: 1, missingCheque: 1, bankNotAdded: 1 });
  });

  it('banking registry: UPI derivation, bank priority sort, stats', () => {
    const overviewRows = [
      { storeId: 'store_bank_01', slug: 'bankstore', name: 'Bank Store', url: '', logoUrl: '', ownerName: 'Owner ₹', phone: '111', email: 'o@bank.in', locations: ['Surat, Gujarat'], kycStatus: 'VERIFIED', bankStatus: 'NOT_ADDED', bankName: '', bankMasked: '', accountStatus: 'ACTIVE', documentsCount: 1, documents: [{ label: 'Cancelled Cheque', url: 'u', mimeType: 'image/png', fileName: 'cheque.png' }] },
      { storeId: 'store_bank_02', slug: 'bankstore2', name: 'Verified Bank Store', url: '', logoUrl: '', ownerName: 'Owner Two', phone: '222', email: 'two@bank.in', locations: [], kycStatus: 'VERIFIED', bankStatus: 'VERIFIED', bankName: 'HDFC', bankMasked: '****9', accountStatus: 'ACTIVE', documentsCount: 3, documents: [] },
    ];
    const paymentStates: any[] = [
      { storeId: 'bankstore', gateways: [{ shortCode: 'UPI', enabled: true, mode: 'LIVE' }] },
      { storeId: 'store_bank_02', gateways: [{ shortCode: 'UPI', enabled: false, mode: 'TEST' }] },
    ];
    const d = buildBankingRegistry({ overviewRows, kycs: [], paymentStates });
    expect(d.rows).toHaveLength(2);
    const first = d.rows[0];
    expect(first.storeId).toBe('store_bank_01');
    expect(first.upi).toMatchObject({ status: 'CONNECTED' });
    expect(first.docs.cheque).toBe(true);
    const second = d.rows[1];
    expect(second.upi).toMatchObject({ status: 'OFF' });
    expect(d.stats).toMatchObject({ bankNotAdded: 1, bankVerified: 1, upiConnected: 1, upiOff: 1 });
  });

  it('complaints registry: per-store aggregation, latest ticket, pending/resolved, priority sort', () => {
    const rankings = [
      { id: 'store_cp_01', slug: 'cpstore', name: 'CP Store', storefrontUrl: '/store/cpstore', address: 'Jaipur, Rajasthan', owner: { name: '', phone: '111', email: 's@cp.in' } },
      { id: 'store_cp_02', slug: 'cpstore2', name: 'CP Store Two', storefrontUrl: '/store/cpstore2', owner: { name: '', phone: '222', email: 's2@cp.in' } },
    ];
    const tickets = [
      { storeId: 'cpstore', ticketNumber: 'TKT-1', subject: 'Order delayed', customerName: 'User One', customerEmail: 'u1@x.in', customerPhone: '999', category: 'ORDER_ISSUE', channel: 'WHATSAPP', priority: 'URGENT', status: 'OPEN', orderNumber: 'ORD-1', createdAt: daysAgo(2), updatedAt: daysAgo(1) },
      { storeId: 'store_cp_01', ticketNumber: 'TKT-2', subject: 'Refund request', customerName: 'User Two', customerEmail: 'u2@x.in', category: 'RETURN_REFUND', channel: 'EMAIL', priority: 'NORMAL', status: 'RESOLVED', createdAt: daysAgo(5), updatedAt: daysAgo(4) },
      { storeId: 'store_cp_02', ticketNumber: 'TKT-3', subject: 'App crashing', customerName: 'User Three', customerEmail: 'u3@x.in', category: 'TECHNICAL', channel: 'LIVE_CHAT', priority: 'HIGH', status: 'IN_PROGRESS', createdAt: daysAgo(1), updatedAt: daysAgo(0) },
    ];
    const d = buildComplaintsRegistry({ tickets, rankings, kycs: [] });
    expect(d.rows).toHaveLength(2);
    const first = d.rows[0];
    expect(first.storeId).toBe('store_cp_01');
    expect(first).toMatchObject({ totalTickets: 2, pendingTickets: 1, resolvedTickets: 1, urgentTickets: 1 });
    expect(first.user).toMatchObject({ name: 'User One', email: 'u1@x.in', phone: '999' });
    expect(first.complaintType).toBe('Order Issue');
    expect(first).toMatchObject({ ticketNumber: 'TKT-1', topic: 'Order delayed', latestStatus: 'OPEN' });
    expect(first.seller).toMatchObject({ phone: '111', email: 's@cp.in', location: 'Jaipur, Rajasthan' });
    expect(d.stats).toMatchObject({ stores: 2, totalTickets: 3, pendingTickets: 2, resolvedTickets: 1, urgentTickets: 1 });
    expect(d.stats.byStatus.OPEN).toBe(1);
  });

  it('premium membership: derived payment status, premium flag, stats', () => {
    const registeredRows = [
      { storeId: 'store_pm_01', slug: 'pmstore', name: 'PM Store', url: '', logoUrl: '', ownerName: 'Owner ₹', phone: '111', email: 'o@pm.in', locations: ['Indore, MP'], membershipType: 'PRO_MERCHANT', membershipLabel: 'Pro D2C Growth Plan', membershipStart: daysAgo(340), membershipExpiry: daysAgo(-25), daysRemaining: 25, membershipStatus: 'ACTIVE', membershipTimesTaken: 1, accountStatus: 'ACTIVE', kycStatus: 'VERIFIED' },
      { storeId: 'store_pm_02', slug: 'pmstore2', name: 'PM Store Two', url: '', logoUrl: '', ownerName: 'Owner Two', phone: '222', email: 'two@pm.in', locations: [], membershipType: 'SOVEREIGN_FREE_0_COMM', membershipLabel: 'Sovereign 0% Commission Plan', membershipStart: daysAgo(400), membershipExpiry: daysAgo(35), daysRemaining: -35, membershipStatus: 'EXPIRED', membershipTimesTaken: 2, accountStatus: 'ACTIVE', kycStatus: 'VERIFIED' },
      { storeId: 'store_pm_03', slug: 'pmstore3', name: 'PM Store Three', url: '', logoUrl: '', ownerName: 'Owner Three', phone: '333', email: 'three@pm.in', locations: [], membershipType: '', membershipLabel: '', membershipStart: null, membershipExpiry: null, daysRemaining: null, membershipStatus: '', membershipTimesTaken: 0, accountStatus: 'ACTIVE', kycStatus: 'IN_REVIEW' },
    ];
    const kycs: any[] = [
      { storeId: 'store_pm_01', membership: { autoRenew: true } },
      { storeId: 'store_pm_02', membership: { autoRenew: false } },
    ];
    const d = buildPremiumMembership({ registeredRows, kycs });
    expect(d.rows).toHaveLength(3);
    const byId = Object.fromEntries(d.rows.map((r) => [r.storeId, r]));
    expect(byId.store_pm_01.payment.status).toBe('PENDING');
    expect(byId.store_pm_01.isPremium).toBe(true);
    expect(byId.store_pm_01.autoRenew).toBe(true);
    expect(byId.store_pm_02.payment.status).toBe('FAIL');
    expect(byId.store_pm_02.isPremium).toBe(false);
    expect(byId.store_pm_03.payment.status).toBe('NONE');
    expect(d.rows[0].storeId).toBe('store_pm_02');
    expect(d.stats).toMatchObject({ stores: 3, pending: 1, fail: 1, none: 1, ok: 0, autoRenewOn: 1 });
    expect(d.stats.byPlan['Pro D2C Growth Plan']).toBe(1);
  });

  it('live chat registry: served vs denied vs AI sessions per store', () => {
    const rankings = [
      { id: 'store_lc_01', slug: 'lcstore', name: 'LC Store', storefrontUrl: '/store/lcstore', address: 'Pune, Maharashtra', owner: { name: '', phone: '111', email: 's@lc.in' } },
    ];
    const tickets = [
      { storeId: 'lcstore', ticketNumber: 'TKT-L1', subject: 'Where is my order?', customerName: 'Buyer One', customerEmail: 'b1@x.in', customerPhone: '999', channel: 'LIVE_CHAT', status: 'OPEN', createdAt: daysAgo(1), updatedAt: daysAgo(0), messages: [{ sender: 'CUSTOMER' }, { sender: 'SELLER' }] },
      { storeId: 'store_lc_01', ticketNumber: 'TKT-L2', subject: 'Price question', customerName: 'Buyer Two', customerEmail: 'b2@x.in', channel: 'LIVE_CHAT', status: 'OPEN', createdAt: daysAgo(2), updatedAt: daysAgo(2), messages: [{ sender: 'CUSTOMER' }, { sender: 'AI_BOT' }] },
      { storeId: 'lcstore', ticketNumber: 'TKT-L3', subject: 'Email ticket', customerName: 'Buyer Three', customerEmail: 'b3@x.in', channel: 'EMAIL', status: 'RESOLVED', createdAt: daysAgo(3), updatedAt: daysAgo(3), messages: [{ sender: 'CUSTOMER' }, { sender: 'SELLER' }] },
    ];
    const d = buildLiveChatRegistry({ tickets, rankings, kycs: [] });
    expect(d.rows).toHaveLength(1);
    const r = d.rows[0];
    expect(r.storeId).toBe('store_lc_01');
    expect(r).toMatchObject({ liveSessions: 2, servedBySeller: 1, deniedChats: 1, aiSessions: 1, aiMessages: 1, sellerMessages: 2, pendingLive: 2, totalTickets: 3 });
    expect(r.user).toMatchObject({ name: 'Buyer One', email: 'b1@x.in', phone: '999' });
    expect(r.latestTicket).toBe('TKT-L1');
    expect(r.seller).toMatchObject({ phone: '111', email: 's@lc.in', location: 'Pune, Maharashtra' });
    expect(d.stats).toMatchObject({ stores: 1, liveSessions: 2, servedBySeller: 1, deniedChats: 1, aiSessions: 1 });
  });

  it('warranty registry: per-store aggregation, order-enriched user contacts, claim counts', () => {
    const rankings = [{ id: 'store_wr_01', slug: 'wrstore', name: 'WR Store', storefrontUrl: '/store/wrstore', address: 'Agra, UP', owner: { name: '', phone: '111', email: 's@wr.in' } }];
    const orders = [{ id: 'ord_wr_1', orderNumber: 'ORD-WR-1', phone: '999', shippingAddress: { city: 'Lucknow', state: 'UP', phone: '999' } }];
    const warranties = [
      { id: 'w1', storeId: 'wrstore', orderId: 'ord_wr_1', orderNumber: 'ORD-WR-1', productTitle: 'Brass Lamp', serialNumber: 'SN-1', customerName: 'Buyer One', customerEmail: 'b1@x.in', warrantyText: '1-Year Warranty', warrantyMonths: 12, purchasedAt: daysAgo(300), expiresAt: daysAgo(-65), pricePaid: 5000, createdAt: daysAgo(300), updatedAt: daysAgo(1), claims: [
        { id: 'c1', status: 'RESOLVED', requestedAt: daysAgo(10) },
        { id: 'c2', status: 'REQUESTED', requestedAt: daysAgo(1) },
      ] },
      { id: 'w2', storeId: 'store_wr_01', orderId: 'ord_wr_1', orderNumber: 'ORD-WR-1', productTitle: 'Brass Lamp', serialNumber: 'SN-2', customerName: 'Buyer One', customerEmail: 'b1@x.in', warrantyText: '1-Year Warranty', warrantyMonths: 12, purchasedAt: daysAgo(5), expiresAt: daysAgo(-360), pricePaid: 5000, createdAt: daysAgo(5), updatedAt: daysAgo(0), claims: [] },
    ];
    const d = buildWarrantyRegistry({ warranties, orders, rankings, kycs: [], now: new Date(daysAgo(0)) });
    expect(d.rows).toHaveLength(1);
    const r = d.rows[0];
    expect(r.storeId).toBe('store_wr_01');
    expect(r).toMatchObject({ timesRegistered: 2, latestUserRegistrations: 2, serviceRequestsTotal: 2, serviceResolved: 1, servicePending: 1, productTitle: 'Brass Lamp', serialNumber: 'SN-2' });
    expect(r.user).toMatchObject({ name: 'Buyer One', email: 'b1@x.in', phone: '999', location: 'Lucknow, UP' });
    expect(r.seller).toMatchObject({ phone: '111', email: 's@wr.in', location: 'Agra, UP' });
    expect(d.stats).toMatchObject({ stores: 1, totalWarranties: 2, servicePending: 1, serviceResolved: 1 });
    expect(d.stats.byStatus.CLAIM_PENDING).toBe(1);
    expect(d.stats.byStatus.ACTIVE).toBe(1);
  });

  it('users registry: purchase metrics, score, abandoned, wishlist, blocked merge', () => {
    const buyers = [
      { id: 'u1', email: 'Buyer@X.in', name: 'Buyer One', phone: '', createdAt: daysAgo(100), storeId: 'store_a' },
      { id: 'u2', email: 'buyer@x.in', name: 'Duplicate Row', phone: '', createdAt: daysAgo(90), storeId: 'store_a' },
      { id: 'u3', email: 'new@x.in', name: 'New User', phone: '555', createdAt: daysAgo(2), storeId: 'store_b' },
    ];
    const orders = [
      { id: 'ord_test_u1', orderNumber: 'ORD-1', email: 'buyer@x.in', storeId: 'store_a', total: 10000, createdAt: daysAgo(1), status: 'delivered', fulfillmentStatus: 'delivered', paymentMethod: 'UPI', shippingAddress: { city: 'Indore', state: 'MP' }, items: [{ title: 'Lamp', quantity: 2 }] },
      { id: 'ord_test_u2', orderNumber: 'ORD-2', email: 'buyer@x.in', storeId: 'store_b', total: 5000, createdAt: daysAgo(3), status: 'cancelled', fulfillmentStatus: 'cancelled', paymentMethod: 'Card', items: [{ title: 'Vase', quantity: 1 }] },
      { id: 'ord_test_u3', orderNumber: 'ORD-3', email: 'buyer@x.in', storeId: 'store_a', total: 3000, createdAt: daysAgo(0), status: 'pending', paymentStatus: 'pending', fulfillmentStatus: 'unfulfilled', paymentMethod: 'UPI', items: [{ title: 'Diya', quantity: 3 }] },
    ];
    const wishlistItems = [{ userEmail: 'buyer@x.in' }, { userEmail: 'buyer@x.in' }];
    const storeNames = new Map([['store_a', 'Store A'], ['store_b', 'Store B']]);
    const blockedByKey = new Map([['u3', { blocked: true, updatedAt: daysAgo(1) }]]);
    const d = buildUsersRegistry({ buyers, orders, wishlistItems, storeNames, blockedByKey, now: new Date(daysAgo(0)) });
    expect(d.rows).toHaveLength(2);
    const r = d.rows.find((x) => x.userId === 'u1')!;
    expect(r).toMatchObject({ itemsPurchased: 5, cancelledItems: 1, cancelledOrders: 1, undeliveredItems: 3, totalOrders: 3, deliveredOrders: 1, totalSpentPaise: 13000, abandonedCarts: 1, abandonedValuePaise: 3000, wishlistCount: 2, storesVisited: 2, retentionDays: 100 });
    expect(r.paymentModes).toContain('UPI');
    expect(r.recentOrder?.number).toBe('ORD-3');
    expect(r.recentProduct).toMatchObject({ title: 'Diya', storeName: 'Store A' });
    expect(r.location).toBe('Indore, MP');
    expect(r.purchaseScore).toBeGreaterThan(0);
    const blocked = d.rows.find((x) => x.userId === 'u3')!;
    expect(blocked.blocked).toBe(true);
    expect(blocked.blockedAt).toBe(daysAgo(1));
    expect(d.stats).toMatchObject({ users: 2, blocked: 1, withAbandoned: 1, activeBuyers: 1 });
  });

  it('warranties mapped seller->buyer with claim pending', () => {
    const w: any = { id: 'w1', orderId: 'o1', orderNumber: 'OD1', productId: 'p1', productTitle: 'Lamp', storeId: 's1', customerEmail: 'b@x.in', customerName: 'Buyer One', serialNumber: 'SN-1', warrantyText: '1 Year Warranty', warrantyMonths: 12, purchasedAt: daysAgo(3), expiresAt: daysAgo(-300), createdAt: daysAgo(3), updatedAt: daysAgo(0), claims: [{ id: 'c1', serviceType: 'REPAIR', issue: 'flicker', status: 'REQUESTED', requestedAt: daysAgo(0) }] };
    const o = buildAdminOverview({ ...base(), kycs: [kyc()], warranties: [w] });
    expect(o.warranties.totalRegistered).toBe(1);
    expect(o.warranties.claimPending).toBe(1);
    expect(o.warranties.recentMapped[0]).toMatchObject({ sellerName: 'Store One', buyerName: 'Buyer One', buyerEmail: 'b@x.in', displayStatus: 'CLAIM_PENDING' });
  });
});
