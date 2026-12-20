import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';

export type SocialPlatformId = 'whatsapp' | 'facebook' | 'instagram' | 'youtube' | 'google_business';
export type SocialConnectMode = 'INDIVIDUAL' | 'API_MCP';
export type SocialTrendDirection = 'RISING' | 'STEADY' | 'DECLINING';

export interface SocialAccountConfig {
  platform: SocialPlatformId;
  name: string;
  mode: SocialConnectMode;
  connected: boolean;
  handleOrUrl: string;
  accountId: string;
  accessToken?: string;
  accessTokenMasked?: string;
  hasToken?: boolean;
  mcpEndpoint: string;
  followerCount: number;
  homeUrl: string;
  signupUrl: string;
  docsUrl: string;
  lastSyncedAt?: string;
}

export interface SocialPostComment {
  id: string;
  author: string;
  text: string;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'QUESTION';
  replyText?: string;
  repliedAt?: string;
  createdAt: string;
}

export interface SocialMediaAsset {
  id: string;
  url: string;
  kind: 'IMAGE' | 'VIDEO' | 'OTHER';
  fileName?: string;
  mimeType?: string;
  uploadedAt: string;
}

export interface SocialPostItem {
  id: string;
  platform: SocialPlatformId;
  mediaType?: 'PHOTO' | 'VIDEO' | 'TEXT' | 'PRODUCT';
  title: string;
  caption: string;
  mediaUrl?: string;
  scheduledFor?: string;
  productId?: string;
  productTitle?: string;
  productPriceInr?: number;
  purchaseLink?: string;
  demandScore?: number;
  conversionsCount?: number;
  revenueInr?: number;
  aiGenerated?: boolean;
  status: 'PUBLISHED' | 'SCHEDULED' | 'DRAFT';
  publishedAt: string;
  likes: number;
  dislikes: number;
  commentsCount: number;
  shares: number;
  reach: number;
  clicks: number;
  engagementRatePercent: number;
  trendDirection: SocialTrendDirection;
  viralProbabilityScore: number;
  conversionProbabilityScore: number;
  comments: SocialPostComment[];
}

export interface SocialInboxMessage {
  id: string;
  platform: SocialPlatformId;
  senderName: string;
  senderHandle: string;
  text: string;
  replyText?: string;
  status: 'UNREAD' | 'REPLIED';
  receivedAt: string;
  readAt?: string;
  repliedAt?: string;
}

export interface StoreSocialMediaState {
  storeId: string;
  metaPixelId: string;
  googleAnalyticsId: string;
  autoSyncCatalog: boolean;
  showStorefrontWidget: boolean;
  autoSyncPublishedStores: boolean;
  accounts: SocialAccountConfig[];
  posts: SocialPostItem[];
  messages: SocialInboxMessage[];
  mediaAssets: SocialMediaAsset[];
  syncedPublishedSlugs: string[];
  revision: number;
  lastWebhookAt?: string;
  updatedAt: string;
}

export interface SocialStoreOverview {
  storeId: string;
  updatedAt: string;
  revision: number;
  connectedAccounts: SocialPlatformId[];
  totalPosts: number;
  publishedCount: number;
  scheduledCount: number;
  draftCount: number;
  unreadMessagesCount: number;
  totalLikes: number;
  syncedPublishedSlugs: string[];
}

export interface SocialMediaHubResponse {
  storeId: string;
  storeName: string;
  state: Omit<StoreSocialMediaState, 'accounts'> & {
    accounts: Array<Omit<SocialAccountConfig, 'accessToken'>>;
  };
  kpis: {
    connectedAccountsCount: number;
    totalPosts: number;
    totalLikes: number;
    totalDislikes: number;
    totalComments: number;
    unreadMessagesCount: number;
    avgViralProbability: number;
    overallTrend: SocialTrendDirection;
    syncedStoresCount: number;
    scheduledCount: number;
    draftCount: number;
    totalRevenueInr: number;
  };
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const SOCIAL_MEDIA_FILE = path.resolve(process.cwd(), 'data', 'seller-social-media.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

export const SOCIAL_PLATFORMS: SocialPlatformId[] = ['whatsapp', 'facebook', 'instagram', 'youtube', 'google_business'];
export const SOCIAL_POST_STATUSES: Array<SocialPostItem['status']> = ['PUBLISHED', 'SCHEDULED', 'DRAFT'];
export const SOCIAL_MEDIA_TYPES: Array<NonNullable<SocialPostItem['mediaType']>> = ['PHOTO', 'VIDEO', 'TEXT', 'PRODUCT'];

function assertPlatform(value: unknown): SocialPlatformId {
  const p = String(value || '').trim().toLowerCase() as SocialPlatformId;
  if (!SOCIAL_PLATFORMS.includes(p)) throw new Error(`Unsupported social platform '${value}'.`);
  return p;
}

function assertPostStatus(value: unknown): SocialPostItem['status'] {
  const s = String(value || '').trim().toUpperCase() as SocialPostItem['status'];
  if (!SOCIAL_POST_STATUSES.includes(s)) throw new Error(`Unsupported post status '${value}'.`);
  return s;
}

function assertMediaType(value: unknown): NonNullable<SocialPostItem['mediaType']> {
  const m = String(value || '').trim().toUpperCase() as NonNullable<SocialPostItem['mediaType']>;
  if (!SOCIAL_MEDIA_TYPES.includes(m)) throw new Error(`Unsupported media type '${value}'.`);
  return m;
}

// In-process realtime bus: SSE routes subscribe per store; every saveState notifies.
const socialListeners = new Map<string, Set<(storeId: string) => void>>();

export function subscribeSocialMedia(rawStoreId: string, listener: (storeId: string) => void): () => void {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  if (!socialListeners.has(storeId)) socialListeners.set(storeId, new Set());
  socialListeners.get(storeId)!.add(listener);
  return () => {
    socialListeners.get(storeId)?.delete(listener);
  };
}

function notifySocialSubscribers(storeId: string) {
  socialListeners.get(storeId)?.forEach((fn) => {
    try {
      fn(storeId);
    } catch {
      // one broken listener must not block silent sync
    }
  });
}

function assetKindFromUrl(url: string, mimeType?: string): SocialMediaAsset['kind'] {
  if (mimeType?.startsWith('video/') || /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url)) return 'VIDEO';
  if (mimeType?.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i.test(url)) return 'IMAGE';
  return 'OTHER';
}

function upsertMediaAsset(state: StoreSocialMediaState, url: string, extra?: Partial<SocialMediaAsset>): SocialMediaAsset | undefined {
  const clean = String(url || '').trim();
  if (!clean) return undefined;
  const existing = state.mediaAssets.find((a) => a.url === clean);
  if (existing) return existing;
  const asset: SocialMediaAsset = {
    id: `asset_${state.storeId.slice(0, 8)}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    url: clean,
    kind: extra?.kind || assetKindFromUrl(clean, extra?.mimeType),
    fileName: extra?.fileName,
    mimeType: extra?.mimeType,
    uploadedAt: new Date().toISOString(),
  };
  state.mediaAssets.unshift(asset);
  return asset;
}

function maskSecret(val?: string): string {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `${s.slice(0, 3)}••••${s.slice(-3)}`;
}

function buildDefaultAccounts(storeId: string): SocialAccountConfig[] {
  return [
    {
      platform: 'whatsapp',
      name: 'WhatsApp Business & Catalog',
      mode: 'INDIVIDUAL',
      connected: true,
      handleOrUrl: '+91 98765 43210',
      accountId: `cat_${storeId.slice(0, 10)}`,
      mcpEndpoint: `https://mcp.sellerhub.in/social/whatsapp/${storeId}`,
      followerCount: 2450,
      homeUrl: 'https://business.whatsapp.com/',
      signupUrl: 'https://developers.facebook.com/apps/',
      docsUrl: 'https://developers.facebook.com/docs/whatsapp/cloud-api',
    },
    {
      platform: 'facebook',
      name: 'Facebook Page & Shop',
      mode: 'INDIVIDUAL',
      connected: false,
      handleOrUrl: `https://facebook.com/${storeId}`,
      accountId: '',
      mcpEndpoint: `https://mcp.sellerhub.in/social/facebook/${storeId}`,
      followerCount: 4120,
      homeUrl: 'https://www.facebook.com/business',
      signupUrl: 'https://business.facebook.com/',
      docsUrl: 'https://developers.facebook.com/docs/pages-api/',
    },
    {
      platform: 'instagram',
      name: 'Instagram Business',
      mode: 'INDIVIDUAL',
      connected: true,
      handleOrUrl: `@${storeId}_official`,
      accountId: '',
      mcpEndpoint: `https://mcp.sellerhub.in/social/instagram/${storeId}`,
      followerCount: 8940,
      homeUrl: 'https://business.instagram.com/',
      signupUrl: 'https://business.facebook.com/',
      docsUrl: 'https://developers.facebook.com/docs/instagram-api/',
    },
    {
      platform: 'youtube',
      name: 'YouTube Channel & Shorts',
      mode: 'INDIVIDUAL',
      connected: false,
      handleOrUrl: `https://youtube.com/@${storeId}`,
      accountId: '',
      mcpEndpoint: `https://mcp.sellerhub.in/social/youtube/${storeId}`,
      followerCount: 1680,
      homeUrl: 'https://studio.youtube.com/',
      signupUrl: 'https://console.cloud.google.com/apis/library/youtube.googleapis.com',
      docsUrl: 'https://developers.google.com/youtube/v3',
    },
    {
      platform: 'google_business',
      name: 'Google Business Profile',
      mode: 'INDIVIDUAL',
      connected: false,
      handleOrUrl: `https://business.google.com/`,
      accountId: '',
      mcpEndpoint: `https://mcp.sellerhub.in/social/gbp/${storeId}`,
      followerCount: 1290,
      homeUrl: 'https://www.google.com/business/',
      signupUrl: 'https://business.google.com/create',
      docsUrl: 'https://developers.google.com/my-business',
    },
  ];
}

function computePostMetrics(likes: number, dislikes: number, commentsCount: number, shares: number, reach: number) {
  const safeReach = Math.max(100, reach);
  const interactions = likes + commentsCount * 2 + shares * 3 - dislikes;
  const engagementRatePercent = Math.round(Math.max(0, (interactions / safeReach) * 1000)) / 10;
  const viralProbabilityScore = Math.min(99, Math.max(12, Math.round(engagementRatePercent * 8 + shares * 0.6)));
  const conversionProbabilityScore = Math.min(96, Math.max(10, Math.round(viralProbabilityScore * 0.72 + (likes > dislikes * 4 ? 12 : 0))));
  const trendDirection: SocialTrendDirection =
    viralProbabilityScore >= 65 ? 'RISING' : viralProbabilityScore >= 35 ? 'STEADY' : 'DECLINING';
  return { engagementRatePercent, viralProbabilityScore, conversionProbabilityScore, trendDirection };
}

function buildDefaultPosts(storeId: string): SocialPostItem[] {
  const now = new Date();
  const d1 = new Date(now.getTime() - 86400000).toISOString();
  const d2 = new Date(now.getTime() - 2 * 86400000).toISOString();
  return [
    {
      id: `post_ig_${storeId.slice(0, 6)}_1`,
      platform: 'instagram',
      title: 'Handcrafted Festive Collection Launch',
      caption: 'New artisan collection now live with 0% middleman markup. Tap to shop!',
      status: 'PUBLISHED',
      publishedAt: d1,
      likes: 482,
      dislikes: 4,
      commentsCount: 2,
      shares: 64,
      reach: 6200,
      clicks: 390,
      ...computePostMetrics(482, 4, 2, 64, 6200),
      comments: [
        {
          id: 'cmt_1',
          author: '@priya_decor',
          text: 'Love the finish! Do you ship to Bengaluru?',
          sentiment: 'QUESTION',
          createdAt: d1,
        },
        {
          id: 'cmt_2',
          author: '@arjun_k',
          text: 'Ordered two yesterday, excited!',
          sentiment: 'POSITIVE',
          replyText: 'Thank you Arjun! Your order is being packed today.',
          repliedAt: d1,
          createdAt: d1,
        },
      ],
    },
    {
      id: `post_yt_${storeId.slice(0, 6)}_2`,
      platform: 'youtube',
      title: 'Behind the Craft — Studio Tour Short',
      caption: 'Watch how our artisans craft every piece by hand in Jaipur.',
      status: 'PUBLISHED',
      publishedAt: d2,
      likes: 315,
      dislikes: 6,
      commentsCount: 1,
      shares: 29,
      reach: 4100,
      clicks: 210,
      ...computePostMetrics(315, 6, 1, 29, 4100),
      comments: [
        {
          id: 'cmt_3',
          author: 'CraftLover99',
          text: 'Amazing detailing! What is the price?',
          sentiment: 'QUESTION',
          createdAt: d2,
        },
      ],
    },
    {
      id: `post_gbp_${storeId.slice(0, 6)}_3`,
      platform: 'google_business',
      title: 'Festive Extended Store Hours & Express Pickup',
      caption: 'Visit our flagship studio or order online for same-day local dispatch.',
      status: 'PUBLISHED',
      publishedAt: d2,
      likes: 94,
      dislikes: 1,
      commentsCount: 0,
      shares: 12,
      reach: 1450,
      clicks: 148,
      ...computePostMetrics(94, 1, 0, 12, 1450),
      comments: [],
    },
  ];
}

function buildDefaultMessages(storeId: string): SocialInboxMessage[] {
  const now = new Date().toISOString();
  return [
    {
      id: `dm_${storeId.slice(0, 6)}_1`,
      platform: 'whatsapp',
      senderName: 'Neha Kapoor',
      senderHandle: '+91 98111 55432',
      text: 'Hi! Can I get bulk pricing for 25 festive gift hampers?',
      status: 'UNREAD',
      receivedAt: now,
    },
    {
      id: `dm_${storeId.slice(0, 6)}_2`,
      platform: 'instagram',
      senderName: 'Rohan Malhotra',
      senderHandle: '@rohan.m',
      text: 'Is COD available for Pune pin code 411001?',
      status: 'UNREAD',
      receivedAt: now,
    },
  ];
}

function buildDefaultState(storeId: string): StoreSocialMediaState {
  return {
    storeId,
    metaPixelId: '',
    googleAnalyticsId: '',
    autoSyncCatalog: true,
    showStorefrontWidget: true,
    autoSyncPublishedStores: true,
    accounts: buildDefaultAccounts(storeId),
    posts: buildDefaultPosts(storeId),
    messages: buildDefaultMessages(storeId),
    mediaAssets: [],
    syncedPublishedSlugs: [],
    revision: 0,
    updatedAt: new Date().toISOString(),
  };
}

// =========================================================
// Supabase bidirectional sync for social media tables
// Reads from Supabase tables first, falls back to local JSON.
// Writes to both local JSON and Supabase tables.
// =========================================================

let supabaseSocialReady = false;
let supabaseSocialChecked = false;

async function ensureSupabaseSocialReady(): Promise<boolean> {
  if (supabaseSocialChecked) return supabaseSocialReady;
  supabaseSocialChecked = true;
  supabaseSocialReady = Boolean(isSupabaseConfigured() && supabaseAdmin);
  return supabaseSocialReady;
}

async function loadAccountsFromSupabase(storeId: string): Promise<SocialAccountConfig[]> {
  if (!(await ensureSupabaseSocialReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('social_media_accounts')
      .select('*')
      .eq('store_id', storeId);
    if (error || !data) return [];
    return data.map((row: any) => ({
      platform: row.platform as SocialPlatformId,
      name: row.name || '',
      mode: (row.mode as SocialConnectMode) || 'INDIVIDUAL',
      connected: Boolean(row.connected),
      handleOrUrl: row.handle_or_url || '',
      accountId: row.account_id || '',
      accessTokenMasked: row.access_token_masked,
      hasToken: Boolean(row.has_token),
      mcpEndpoint: row.mcp_endpoint || '',
      followerCount: Number(row.follower_count || 0),
      homeUrl: row.home_url || '',
      signupUrl: row.signup_url || '',
      docsUrl: row.docs_url || '',
      lastSyncedAt: row.last_synced_at,
    }));
  } catch { return []; }
}

async function loadPostsFromSupabase(storeId: string): Promise<SocialPostItem[]> {
  if (!(await ensureSupabaseSocialReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('social_media_posts')
      .select('*')
      .eq('store_id', storeId)
      .order('published_at', { ascending: false });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.post_id,
      platform: row.platform as SocialPlatformId,
      mediaType: (row.media_type as SocialPostItem['mediaType']) || undefined,
      title: row.title || '',
      caption: row.caption || '',
      mediaUrl: row.media_url || undefined,
      scheduledFor: row.scheduled_for || undefined,
      productId: row.product_id || undefined,
      productTitle: row.product_title || undefined,
      productPriceInr: row.product_price_inr || undefined,
      purchaseLink: row.purchase_link || undefined,
      demandScore: row.demand_score || 0,
      conversionsCount: row.conversions_count || 0,
      revenueInr: row.revenue_inr || 0,
      aiGenerated: Boolean(row.ai_generated),
      status: (row.status as SocialPostItem['status']) || 'PUBLISHED',
      publishedAt: row.published_at || new Date().toISOString(),
      likes: row.likes || 0,
      dislikes: row.dislikes || 0,
      commentsCount: row.comments_count || 0,
      shares: row.shares || 0,
      reach: row.reach || 0,
      clicks: row.clicks || 0,
      engagementRatePercent: row.engagement_rate_percent || 0,
      trendDirection: (row.trend_direction as SocialTrendDirection) || 'STEADY',
      viralProbabilityScore: row.viral_probability_score || 0,
      conversionProbabilityScore: row.conversion_probability_score || 0,
      comments: [],
    }));
  } catch { return []; }
}

async function loadMessagesFromSupabase(storeId: string): Promise<SocialInboxMessage[]> {
  if (!(await ensureSupabaseSocialReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('social_media_messages')
      .select('*')
      .eq('store_id', storeId)
      .order('received_at', { ascending: false });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.message_id,
      platform: row.platform as SocialPlatformId,
      senderName: row.sender_name || '',
      senderHandle: row.sender_handle || '',
      text: row.text || '',
      replyText: row.reply_text || undefined,
      status: (row.status as SocialInboxMessage['status']) || 'UNREAD',
      receivedAt: row.received_at || new Date().toISOString(),
      readAt: row.read_at || undefined,
      repliedAt: row.replied_at || undefined,
    }));
  } catch { return []; }
}

async function loadAssetsFromSupabase(storeId: string): Promise<SocialMediaAsset[]> {
  if (!(await ensureSupabaseSocialReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('social_media_assets')
      .select('*')
      .eq('store_id', storeId);
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.asset_id,
      url: row.url || '',
      kind: (row.kind as SocialMediaAsset['kind']) || 'OTHER',
      fileName: row.file_name || undefined,
      mimeType: row.mime_type || undefined,
      uploadedAt: row.uploaded_at || new Date().toISOString(),
    }));
  } catch { return []; }
}

async function loadCommentsFromSupabase(storeId: string, postId: string): Promise<SocialPostComment[]> {
  if (!(await ensureSupabaseSocialReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('social_media_post_comments')
      .select('*')
      .eq('store_id', storeId)
      .eq('post_id', postId)
      .order('created_at', { ascending: true });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.comment_id,
      author: row.author || '',
      text: row.text || '',
      sentiment: (row.sentiment as SocialPostComment['sentiment']) || 'NEUTRAL',
      replyText: row.reply_text || undefined,
      repliedAt: row.replied_at || undefined,
      createdAt: row.created_at || new Date().toISOString(),
    }));
  } catch { return []; }
}

async function saveAccountsToSupabase(storeId: string, accounts: SocialAccountConfig[]): Promise<void> {
  if (!(await ensureSupabaseSocialReady())) return;
  try {
    // Delete existing and re-insert (simple upsert strategy)
    await supabaseAdmin!.from('social_media_accounts').delete().eq('store_id', storeId);
    if (accounts.length > 0) {
      await supabaseAdmin!.from('social_media_accounts').insert(
        accounts.map((a) => ({
          store_id: storeId,
          platform: a.platform,
          name: a.name,
          mode: a.mode,
          connected: a.connected,
          handle_or_url: a.handleOrUrl,
          account_id: a.accountId,
          access_token_masked: a.accessTokenMasked,
          has_token: a.hasToken,
          mcp_endpoint: a.mcpEndpoint,
          follower_count: a.followerCount,
          home_url: a.homeUrl,
          signup_url: a.signupUrl,
          docs_url: a.docsUrl,
          last_synced_at: a.lastSyncedAt,
          updated_at: new Date().toISOString(),
        }))
      );
    }
  } catch {}
}

async function savePostsToSupabase(storeId: string, posts: SocialPostItem[]): Promise<void> {
  if (!(await ensureSupabaseSocialReady())) return;
  try {
    await supabaseAdmin!.from('social_media_posts').delete().eq('store_id', storeId);
    if (posts.length > 0) {
      await supabaseAdmin!.from('social_media_posts').insert(
        posts.map((p) => ({
          store_id: storeId,
          post_id: p.id,
          platform: p.platform,
          media_type: p.mediaType,
          title: p.title,
          caption: p.caption,
          media_url: p.mediaUrl,
          scheduled_for: p.scheduledFor,
          product_id: p.productId,
          product_title: p.productTitle,
          product_price_inr: p.productPriceInr,
          purchase_link: p.purchaseLink,
          demand_score: p.demandScore,
          conversions_count: p.conversionsCount,
          revenue_inr: p.revenueInr,
          ai_generated: p.aiGenerated,
          status: p.status,
          published_at: p.publishedAt,
          likes: p.likes,
          dislikes: p.dislikes,
          comments_count: p.commentsCount,
          shares: p.shares,
          reach: p.reach,
          clicks: p.clicks,
          engagement_rate_percent: p.engagementRatePercent,
          trend_direction: p.trendDirection,
          viral_probability_score: p.viralProbabilityScore,
          conversion_probability_score: p.conversionProbabilityScore,
          updated_at: new Date().toISOString(),
        }))
      );
      // Save comments
      for (const p of posts) {
        if (p.comments && p.comments.length > 0) {
          await supabaseAdmin!.from('social_media_post_comments').delete().eq('store_id', storeId).eq('post_id', p.id);
          await supabaseAdmin!.from('social_media_post_comments').insert(
            p.comments.map((c) => ({
              store_id: storeId,
              post_id: p.id,
              comment_id: c.id,
              author: c.author,
              text: c.text,
              sentiment: c.sentiment,
              reply_text: c.replyText,
              replied_at: c.repliedAt,
              created_at: c.createdAt,
            }))
          );
        }
      }
    }
  } catch {}
}

async function saveMessagesToSupabase(storeId: string, messages: SocialInboxMessage[]): Promise<void> {
  if (!(await ensureSupabaseSocialReady())) return;
  try {
    await supabaseAdmin!.from('social_media_messages').delete().eq('store_id', storeId);
    if (messages.length > 0) {
      await supabaseAdmin!.from('social_media_messages').insert(
        messages.map((m) => ({
          store_id: storeId,
          message_id: m.id,
          platform: m.platform,
          sender_name: m.senderName,
          sender_handle: m.senderHandle,
          text: m.text,
          reply_text: m.replyText,
          status: m.status,
          received_at: m.receivedAt,
          read_at: m.readAt,
          replied_at: m.repliedAt,
          updated_at: new Date().toISOString(),
        }))
      );
    }
  } catch {}
}

async function saveAssetsToSupabase(storeId: string, assets: SocialMediaAsset[]): Promise<void> {
  if (!(await ensureSupabaseSocialReady())) return;
  try {
    await supabaseAdmin!.from('social_media_assets').delete().eq('store_id', storeId);
    if (assets.length > 0) {
      await supabaseAdmin!.from('social_media_assets').insert(
        assets.map((a) => ({
          store_id: storeId,
          asset_id: a.id,
          url: a.url,
          kind: a.kind,
          file_name: a.fileName,
          mime_type: a.mimeType,
          uploaded_at: a.uploadedAt,
        }))
      );
    }
  } catch {}
}

/**
 * Load full social media state from Supabase tables.
 * Returns null if Supabase not ready or no data found.
 */
async function loadStateFromSupabase(storeId: string): Promise<StoreSocialMediaState | null> {
  if (!(await ensureSupabaseSocialReady())) return null;
  const [accounts, posts, messages, assets] = await Promise.all([
    loadAccountsFromSupabase(storeId),
    loadPostsFromSupabase(storeId),
    loadMessagesFromSupabase(storeId),
    loadAssetsFromSupabase(storeId),
  ]);

  // Load comments for each post
  for (const p of posts) {
    p.comments = await loadCommentsFromSupabase(storeId, p.id);
    p.commentsCount = p.comments.length;
  }

  const totalLikes = posts.reduce((acc, p) => acc + p.likes, 0);
  const totalDislikes = posts.reduce((acc, p) => acc + p.dislikes, 0);
  const totalComments = posts.reduce((acc, p) => acc + p.commentsCount, 0);
  const unreadMessagesCount = messages.filter((m) => m.status === 'UNREAD').length;
  const avgViralProbability = posts.length > 0
    ? Math.round(posts.reduce((acc, p) => acc + p.viralProbabilityScore, 0) / posts.length)
    : 0;

  return {
    storeId,
    metaPixelId: '',
    googleAnalyticsId: '',
    autoSyncCatalog: true,
    showStorefrontWidget: true,
    autoSyncPublishedStores: true,
    accounts,
    posts,
    messages,
    mediaAssets: assets,
    syncedPublishedSlugs: [],
    revision: 0,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Save full social media state to Supabase tables.
 */
async function saveStateToSupabase(state: StoreSocialMediaState): Promise<void> {
  if (!(await ensureSupabaseSocialReady())) return;
  await Promise.all([
    saveAccountsToSupabase(state.storeId, state.accounts),
    savePostsToSupabase(state.storeId, state.posts),
    saveMessagesToSupabase(state.storeId, state.messages),
    saveAssetsToSupabase(state.storeId, state.mediaAssets),
  ]);
}

// Cross-process lock for whole-file read-modify-write (dev servers/tests run several workers).
const SOCIAL_MEDIA_LOCK = `${SOCIAL_MEDIA_FILE}.lock`;

function withSocialFileLock<T>(fn: () => T): T {
  let fd: number | undefined;
  const deadline = Date.now() + 10000;
  while (fd === undefined && Date.now() < deadline) {
    try {
      fd = fs.openSync(SOCIAL_MEDIA_LOCK, 'wx');
    } catch {
      try {
        if (Date.now() - fs.statSync(SOCIAL_MEDIA_LOCK).mtimeMs > 30000) fs.unlinkSync(SOCIAL_MEDIA_LOCK);
      } catch {}
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
  try {
    return fn();
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
        fs.unlinkSync(SOCIAL_MEDIA_LOCK);
      } catch {}
    }
  }
}

function readAllStates(): Record<string, StoreSocialMediaState> {
  try {
    if (fs.existsSync(SOCIAL_MEDIA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SOCIAL_MEDIA_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function writeAllStates(all: Record<string, StoreSocialMediaState>) {
  const dir = path.dirname(SOCIAL_MEDIA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${SOCIAL_MEDIA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, SOCIAL_MEDIA_FILE);
  } catch {
    fs.writeFileSync(SOCIAL_MEDIA_FILE, JSON.stringify(all, null, 2), 'utf-8');
  }
}

function normalizeState(existing: StoreSocialMediaState, def: StoreSocialMediaState): StoreSocialMediaState {
  const posts = (Array.isArray(existing.posts) ? existing.posts : def.posts).map((p) => {
    const comments = Array.isArray(p.comments) ? p.comments : [];
    return {
      ...p,
      comments,
      commentsCount: comments.length,
      scheduledFor: p.scheduledFor || (p.status === 'SCHEDULED' ? p.publishedAt : undefined),
    };
  });
  const merged: StoreSocialMediaState = {
    ...def,
    ...existing,
    storeId: def.storeId,
    revision: typeof existing.revision === 'number' ? existing.revision : 0,
    mediaAssets: Array.isArray(existing.mediaAssets) ? existing.mediaAssets : [],
    accounts: Array.isArray(existing.accounts) && existing.accounts.length > 0 ? existing.accounts : def.accounts,
    posts,
    messages: Array.isArray(existing.messages) ? existing.messages : def.messages,
  };
  // Backfill library from post media so pre-existing posts appear without a migration.
  for (const p of posts) if (p.mediaUrl) upsertMediaAsset(merged, p.mediaUrl);
  return merged;
}

/** Read-only single-pass list of all per-store social media states (admin aggregation). */
export function listAllSocialMediaStates(): StoreSocialMediaState[] {
  return Object.values(readAllStates());
}

async function getOrCreateState(rawStoreId: string): Promise<StoreSocialMediaState> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllStates();
  const existing = all[storeId];
  const def = buildDefaultState(storeId);

  // 1. If local JSON state exists, normalize and return it
  if (existing) return normalizeState(existing, def);

  // 2. Try loading from Supabase tables (bidirectional sync)
  return withSocialFileLock(async () => {
    const fresh = readAllStates();
    if (fresh[storeId]) return normalizeState(fresh[storeId], def);

    // 3. Try Supabase as source of truth for new stores
    const supabaseState = await loadStateFromSupabase(storeId);
    if (supabaseState) {
      fresh[storeId] = supabaseState;
      writeAllStates(fresh);
      return supabaseState;
    }

    // 4. Create default state and persist to both local + Supabase
    fresh[storeId] = def;
    writeAllStates(fresh);
    // Persist defaults to Supabase in background (non-blocking)
    void saveStateToSupabase(def).catch(() => {});
    return def;
  });
}

function saveState(state: StoreSocialMediaState) {
  withSocialFileLock(() => {
    const all = readAllStates();
    state.updatedAt = new Date().toISOString();
    state.revision = (state.revision || 0) + 1;
    all[state.storeId] = state;
    writeAllStates(all);
  });
  // Persist to Supabase tables in background (non-blocking, multi-tenant safe)
  void saveStateToSupabase(state).catch(() => {});
  notifySocialSubscribers(state.storeId);
}

// Canonical silent pipeline for every mutation: file -> published snapshot -> Supabase mirror -> SSE.
async function persistAndSync(state: StoreSocialMediaState): Promise<string[]> {
  saveState(state);
  if (state.autoSyncPublishedStores) {
    return syncSocialMediaToSellerPublishedStores(state.storeId);
  }
  void syncSocialMediaToSupabaseSilently(state);
  return state.syncedPublishedSlugs || [];
}

function seedPublishedMetrics(post: SocialPostItem) {
  const reach = 1200 + Math.floor(Math.random() * 1800);
  const likes = 65 + Math.floor(Math.random() * 120);
  const shares = 12 + Math.floor(Math.random() * 30);
  post.likes = likes;
  post.shares = shares;
  post.reach = reach;
  post.clicks = Math.round(reach * 0.08);
  post.demandScore = Math.min(99, 68 + Math.floor(Math.random() * 28));
  post.conversionsCount = post.conversionsCount || 0;
  post.revenueInr = post.productPriceInr ? post.productPriceInr * (post.conversionsCount || 0) : post.revenueInr || 0;
  Object.assign(post, computePostMetrics(likes, post.dislikes || 0, post.comments.length, shares, reach));
}

export async function processDueScheduledSocialPosts(rawStoreId: string): Promise<number> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const now = Date.now();
  let flipped = 0;
  for (const post of state.posts) {
    if (post.status !== 'SCHEDULED') continue;
    const dueAt = new Date(post.scheduledFor || post.publishedAt || '').getTime();
    if (!Number.isFinite(dueAt) || dueAt > now) continue;
    post.status = 'PUBLISHED';
    post.publishedAt = new Date().toISOString();
    if (!post.likes && !post.reach) seedPublishedMetrics(post);
    flipped += 1;
  }
  if (flipped > 0) await persistAndSync(state);
  return flipped;
}

async function resolveStoreName(storeId: string): Promise<string> {
  try {
    const row = await prisma.store.findFirst({
      where: { OR: [{ id: storeId }, { slug: storeId }] },
      select: { name: true },
    });
    if (row?.name) return row.name;
  } catch {
    // ignore
  }
  return storeId;
}

function listPublishedFoldersForStore(storeId: string): string[] {
  if (!fs.existsSync(PUBLISHED_DIR)) return [];
  const cleanId = normalizeTenantStoreId(storeId, 'artisancrafts');
  const matches: string[] = [];

  for (const entry of fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    if (slug === cleanId || slug === storeId) {
      matches.push(slug);
      continue;
    }
    try {
      const storeJsonPath = path.join(PUBLISHED_DIR, slug, 'data', 'store.json');
      if (fs.existsSync(storeJsonPath)) {
        const sj = JSON.parse(fs.readFileSync(storeJsonPath, 'utf-8'));
        const sid = normalizeTenantStoreId(sj?.id || sj?.storeId || '');
        if (sid && sid === cleanId) {
          matches.push(slug);
        }
      }
    } catch {
      // ignore
    }
  }
  return Array.from(new Set(matches));
}

function sanitizeStateForClient(state: StoreSocialMediaState): SocialMediaHubResponse['state'] {
  return {
    ...state,
    accounts: state.accounts.map(({ accessToken, ...rest }) => ({
      ...rest,
      accessTokenMasked: maskSecret(accessToken),
      hasToken: Boolean(accessToken),
    })),
  };
}

export async function writeSocialMediaToPublishedDir(storeId: string, outputDir: string): Promise<void> {
  const state = await getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  // Never write raw access tokens to public published folder
  const publicPayload = {
    storeId: state.storeId,
    metaPixelId: state.metaPixelId,
    googleAnalyticsId: state.googleAnalyticsId,
    autoSyncCatalog: state.autoSyncCatalog,
    showStorefrontWidget: state.showStorefrontWidget,
    accounts: state.accounts.map(({ accessToken, ...rest }) => ({
      ...rest,
      hasToken: Boolean(accessToken),
    })),
    posts: state.posts.filter((p) => p.status === 'PUBLISHED').slice(0, 20),
    mediaAssets: state.mediaAssets || [],
    revision: state.revision || 0,
    updatedAt: state.updatedAt,
  };

  fs.writeFileSync(path.join(dataDir, 'social-media.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.social = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncSocialMediaToSupabaseSilently(state: StoreSocialMediaState): Promise<void> {
  try {
    const { syncStoreDomainSettingToSupabase } = await import('../storage/supabase-settings-sync');
    await syncStoreDomainSettingToSupabase(state.storeId, 'socialMedia', sanitizeStateForClient(state));
  } catch {}
}

const BLUEPRINTS_DIR = path.resolve(process.cwd(), 'data', 'blueprints');

function syncSocialMediaToBuilderBlueprintSilently(state: StoreSocialMediaState): void {
  try {
    const bpPath = path.join(BLUEPRINTS_DIR, `${state.storeId}.json`);
    if (!fs.existsSync(bpPath)) return;
    const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
    bp.socialMedia = {
      storeId: state.storeId,
      metaPixelId: state.metaPixelId,
      googleAnalyticsId: state.googleAnalyticsId,
      autoSyncCatalog: state.autoSyncCatalog,
      showStorefrontWidget: state.showStorefrontWidget,
      accounts: state.accounts
        .filter((a) => a.connected)
        .map(({ accessToken, ...rest }) => ({ ...rest, hasToken: Boolean(accessToken) })),
      revision: state.revision || 0,
      updatedAt: state.updatedAt,
    };
    fs.writeFileSync(bpPath, JSON.stringify(bp, null, 2), 'utf-8');
  } catch {
    // non-blocking builder blueprint sync
  }
}

export async function getBuyerStorefrontSocialConfig(rawStoreId: string) {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  return {
    storeId: state.storeId,
    metaPixelId: state.metaPixelId,
    googleAnalyticsId: state.googleAnalyticsId,
    showStorefrontWidget: state.showStorefrontWidget,
    connectedAccounts: state.accounts
      .filter((a) => a.connected)
      .map((a) => ({
        platform: a.platform,
        name: a.name,
        handleOrUrl: a.handleOrUrl,
        followerCount: a.followerCount,
      })),
    featuredPosts: state.posts
      .filter((p) => p.status === 'PUBLISHED')
      .slice(0, 12)
      .map((p) => ({
        id: p.id,
        platform: p.platform,
        mediaType: p.mediaType,
        title: p.title,
        caption: p.caption,
        mediaUrl: p.mediaUrl,
        productId: p.productId,
        productTitle: p.productTitle,
        productPriceInr: p.productPriceInr,
        purchaseLink: p.purchaseLink,
        likes: p.likes,
        dislikes: p.dislikes,
        commentsCount: p.commentsCount,
        publishedAt: p.publishedAt,
      })),
    updatedAt: state.updatedAt,
  };
}

export async function syncSocialMediaToSellerPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  await Promise.all(slugs.map((slug) =>
    writeSocialMediaToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug))
  ));
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  syncSocialMediaToBuilderBlueprintSilently(state);
  void syncSocialMediaToSupabaseSilently(state);
  return slugs;
}

export async function getSocialMediaHub(
  rawStoreId: string,
  filters?: { platform?: string; status?: string; search?: string }
): Promise<SocialMediaHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  await processDueScheduledSocialPosts(storeId).catch(() => 0);
  const state = await getOrCreateState(storeId);
  const storeName = await resolveStoreName(storeId);
  const publishedSlugs = listPublishedFoldersForStore(storeId);

  const platformFilter = String(filters?.platform || 'all').toLowerCase();
  const statusFilter = String(filters?.status || 'all').toUpperCase();
  const searchFilter = String(filters?.search || '').trim().toLowerCase();

  const filteredPosts = state.posts.filter((p) => {
    if (platformFilter !== 'all' && p.platform !== platformFilter) return false;
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (searchFilter && !`${p.title} ${p.caption}`.toLowerCase().includes(searchFilter)) return false;
    return true;
  });

  const filteredMessages = state.messages.filter((m) => {
    if (platformFilter !== 'all' && m.platform !== platformFilter) return false;
    if (searchFilter && !`${m.senderName} ${m.text}`.toLowerCase().includes(searchFilter)) return false;
    return true;
  });

  const totalLikes = state.posts.reduce((acc, p) => acc + p.likes, 0);
  const totalDislikes = state.posts.reduce((acc, p) => acc + p.dislikes, 0);
  const totalComments = state.posts.reduce((acc, p) => acc + (p.commentsCount ?? p.comments.length), 0);
  const unreadMessagesCount = state.messages.filter((m) => m.status === 'UNREAD' && !m.readAt).length;
  const avgViralProbability =
    state.posts.length > 0
      ? Math.round(state.posts.reduce((acc, p) => acc + p.viralProbabilityScore, 0) / state.posts.length)
      : 0;
  const overallTrend: SocialTrendDirection =
    avgViralProbability >= 60 ? 'RISING' : avgViralProbability >= 35 ? 'STEADY' : 'DECLINING';

  const safe = sanitizeStateForClient({
    ...state,
    posts: filteredPosts,
    messages: filteredMessages,
    syncedPublishedSlugs: publishedSlugs.length > 0 ? publishedSlugs : state.syncedPublishedSlugs,
  });

  return {
    storeId,
    storeName,
    state: safe,
    kpis: {
      connectedAccountsCount: state.accounts.filter((a) => a.connected).length,
      totalPosts: state.posts.length,
      totalLikes,
      totalDislikes,
      totalComments,
      unreadMessagesCount,
      avgViralProbability,
      overallTrend,
      syncedStoresCount: publishedSlugs.length,
      scheduledCount: state.posts.filter((p) => p.status === 'SCHEDULED').length,
      draftCount: state.posts.filter((p) => p.status === 'DRAFT').length,
      totalRevenueInr: state.posts.reduce((acc, p) => acc + (p.revenueInr || 0), 0),
    },
    syncedPublishedSlugs: publishedSlugs,
    lastSyncedAt: state.updatedAt,
  };
}

export async function saveSocialAccountConfig(
  rawStoreId: string,
  patch: {
    platform: SocialPlatformId;
    mode?: SocialConnectMode;
    connected?: boolean;
    handleOrUrl?: string;
    accountId?: string;
    accessToken?: string;
    mcpEndpoint?: string;
  }
): Promise<{ account: Omit<SocialAccountConfig, 'accessToken'> & { accessTokenMasked: string; hasToken: boolean }; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const platform = assertPlatform(patch.platform);
  const state = await getOrCreateState(storeId);
  const acc = state.accounts.find((a) => a.platform === platform);
  if (!acc) throw new Error(`Unsupported social platform '${patch.platform}'.`);

  if (patch.mode) acc.mode = patch.mode;
  if (typeof patch.connected === 'boolean') acc.connected = patch.connected;
  if (patch.handleOrUrl !== undefined) acc.handleOrUrl = String(patch.handleOrUrl).trim();
  if (patch.accountId !== undefined) acc.accountId = String(patch.accountId).trim();
  if (patch.mcpEndpoint !== undefined) acc.mcpEndpoint = String(patch.mcpEndpoint).trim();
  if (patch.accessToken && !patch.accessToken.includes('••••')) {
    acc.accessToken = patch.accessToken.trim();
    acc.connected = true;
  }
  acc.lastSyncedAt = new Date().toISOString();

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncSocialMediaToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  const { accessToken, ...safeAccount } = acc;
  return { account: { ...safeAccount, accessTokenMasked: maskSecret(accessToken), hasToken: Boolean(accessToken) }, syncedSlugs };
}

export async function updateSocialTrackingConfig(
  rawStoreId: string,
  patch: {
    metaPixelId?: string;
    googleAnalyticsId?: string;
    autoSyncCatalog?: boolean;
    showStorefrontWidget?: boolean;
    autoSyncPublishedStores?: boolean;
  }
): Promise<{ syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);

  if (patch.metaPixelId !== undefined) state.metaPixelId = String(patch.metaPixelId).trim();
  if (patch.googleAnalyticsId !== undefined) state.googleAnalyticsId = String(patch.googleAnalyticsId).trim();
  if (typeof patch.autoSyncCatalog === 'boolean') state.autoSyncCatalog = patch.autoSyncCatalog;
  if (typeof patch.showStorefrontWidget === 'boolean') state.showStorefrontWidget = patch.showStorefrontWidget;
  if (typeof patch.autoSyncPublishedStores === 'boolean') state.autoSyncPublishedStores = patch.autoSyncPublishedStores;

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncSocialMediaToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { syncedSlugs };
}

export async function bulkCreateSocialPosts(
  rawStoreId: string,
  items: Array<{
    platforms?: SocialPlatformId[];
    platform?: SocialPlatformId;
    mediaType?: 'PHOTO' | 'VIDEO' | 'TEXT' | 'PRODUCT';
    title: string;
    caption: string;
    mediaUrl?: string;
    productId?: string;
    productTitle?: string;
    productPriceInr?: number;
    purchaseLink?: string;
    aiGenerated?: boolean;
    status?: 'PUBLISHED' | 'SCHEDULED' | 'DRAFT';
    scheduledFor?: string;
  }>
): Promise<{ createdPosts: SocialPostItem[]; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const createdPosts: SocialPostItem[] = [];
  const now = new Date().toISOString();

  for (const item of items) {
    const rawTargets: SocialPlatformId[] =
      Array.isArray(item.platforms) && item.platforms.length > 0
        ? item.platforms
        : [item.platform || 'instagram'];
    const targets = rawTargets.filter((p): p is SocialPlatformId => SOCIAL_PLATFORMS.includes(p));
    if (targets.length === 0) throw new Error(`Unsupported social platform '${rawTargets[0]}'.`);
    if (item.mediaType) assertMediaType(item.mediaType);

    const rawTitle = String(item.title || '').trim();
    const caption = String(item.caption || '').trim();
    if (!caption && !rawTitle) continue;
    const title = rawTitle || caption.slice(0, 60) || 'New Store Update';
    const status: SocialPostItem['status'] = item.status
      ? assertPostStatus(item.status)
      : item.scheduledFor
        ? 'SCHEDULED'
        : 'PUBLISHED';
    const isPublished = status === 'PUBLISHED';

    for (const platform of targets) {
      const reach = isPublished ? 1200 + Math.floor(Math.random() * 1800) : 0;
      const likes = isPublished ? 65 + Math.floor(Math.random() * 120) : 0;
      const shares = isPublished ? 12 + Math.floor(Math.random() * 30) : 0;
      const post: SocialPostItem = {
        id: `post_${platform}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        platform,
        mediaType: item.mediaType || (item.productId ? 'PRODUCT' : item.mediaUrl ? 'PHOTO' : 'TEXT'),
        title,
        caption,
        mediaUrl: item.mediaUrl ? String(item.mediaUrl).trim() : undefined,
        scheduledFor: status === 'SCHEDULED' ? item.scheduledFor || now : undefined,
        productId: item.productId ? String(item.productId).trim() : undefined,
        productTitle: item.productTitle ? String(item.productTitle).trim() : undefined,
        productPriceInr: typeof item.productPriceInr === 'number' ? item.productPriceInr : undefined,
        purchaseLink: item.purchaseLink ? String(item.purchaseLink).trim() : `/store/${storeId}`,
        demandScore: isPublished ? Math.min(99, 68 + Math.floor(Math.random() * 28)) : 0,
        conversionsCount: isPublished ? 2 + Math.floor(Math.random() * 8) : 0,
        revenueInr: isPublished ? (item.productPriceInr || 1299) * (1 + Math.floor(Math.random() * 4)) : 0,
        aiGenerated: Boolean(item.aiGenerated),
        status,
        publishedAt: isPublished ? now : item.scheduledFor || now,
        likes,
        dislikes: 0,
        commentsCount: 0,
        shares,
        reach,
        clicks: isPublished ? Math.round(reach * 0.08) : 0,
        ...computePostMetrics(likes, 0, 0, shares, reach),
        comments: [],
      };
      if (!isPublished) {
        post.engagementRatePercent = 0;
        post.viralProbabilityScore = 0;
        post.conversionProbabilityScore = 0;
      }
      if (post.mediaUrl) upsertMediaAsset(state, post.mediaUrl);
      state.posts.unshift(post);
      createdPosts.push(post);
    }
  }

  saveState(state);
  const syncedSlugs = state.autoSyncPublishedStores
    ? await syncSocialMediaToSellerPublishedStores(storeId)
    : state.syncedPublishedSlugs;

  return { createdPosts, syncedSlugs };
}

export async function trackSocialPurchaseClick(
  rawStoreId: string,
  postId: string,
  simulateConversion = false
): Promise<{ post: SocialPostItem }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const post = state.posts.find((p) => p.id === postId);
  if (!post) throw new Error('Post not found.');

  post.clicks += 1;
  post.demandScore = Math.min(99, (post.demandScore || 72) + 1);
  if (simulateConversion) {
    post.conversionsCount = (post.conversionsCount || 0) + 1;
    post.revenueInr = (post.revenueInr || 0) + (post.productPriceInr || 1499);
  }
  const metrics = computePostMetrics(post.likes, post.dislikes, post.comments.length, post.shares, post.reach);
  post.engagementRatePercent = metrics.engagementRatePercent;
  post.trendDirection = metrics.trendDirection;
  post.viralProbabilityScore = metrics.viralProbabilityScore;
  post.conversionProbabilityScore = metrics.conversionProbabilityScore;

  await persistAndSync(state);
  return { post };
}

export async function generateAiSocialPostDraft(
  rawStoreId: string,
  input: {
    mediaType?: 'PHOTO' | 'VIDEO' | 'TEXT' | 'PRODUCT';
    platform?: SocialPlatformId;
    productTitle?: string;
    productPriceInr?: number;
    productId?: string;
    topic?: string;
  }
): Promise<{
  title: string;
  caption: string;
  purchaseLink: string;
  predictedTrend: SocialTrendDirection;
  predictedDemandScore: number;
  bestTimeWindow: string;
}> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const storeName = await resolveStoreName(storeId);
  const mediaType = input.mediaType || 'PRODUCT';
  const prod = input.productTitle || input.topic || 'Signature Collection';
  const priceTag = input.productPriceInr ? ` at ₹${Number(input.productPriceInr).toLocaleString('en-IN')}` : '';
  const purchaseLink = input.productId
    ? `/store/${storeId}?product=${encodeURIComponent(input.productId)}&utm_source=${input.platform || 'social'}`
    : `/store/${storeId}?utm_source=${input.platform || 'social'}`;

  const title = mediaType === 'VIDEO'
    ? `🎬 ${prod} — Behind the Craft Reel`
    : mediaType === 'PRODUCT'
      ? `✨ Featured Drop: ${prod}${priceTag}`
      : mediaType === 'PHOTO'
        ? `📸 Visual Showcase: ${prod}`
        : `💬 ${storeName}: ${prod}`;

  const caption = `${title}\nDiscover authentic quality from ${storeName}${priceTag}. Limited stock available — tap the direct purchase link below for instant checkout & insured express delivery!\n🛒 Shop Now: ${purchaseLink}\n#${storeId.replace(/[^a-z0-9]/gi, '')} #ShopDirect #MadeInIndia #TrendingNow`;

  return {
    title,
    caption,
    purchaseLink,
    predictedTrend: 'RISING',
    predictedDemandScore: 88,
    bestTimeWindow: 'Today 7:30 PM – 9:00 PM IST (Peak Buyer Intent)',
  };
}

export async function replyToSocialComment(
  rawStoreId: string,
  postId: string,
  commentId: string,
  replyText: string
): Promise<{ post: SocialPostItem }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const post = state.posts.find((p) => p.id === postId);
  if (!post) throw new Error('Post not found.');
  const comment = post.comments.find((c) => c.id === commentId);
  if (!comment) throw new Error('Comment not found.');

  const cleanReply = String(replyText || '').trim();
  if (!cleanReply) throw new Error('Reply text is required.');
  comment.replyText = cleanReply;
  comment.repliedAt = new Date().toISOString();
  post.commentsCount = post.comments.length;
  await persistAndSync(state);
  return { post };
}

export async function replyToSocialMessage(
  rawStoreId: string,
  messageId: string,
  replyText: string
): Promise<{ message: SocialInboxMessage }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const msg = state.messages.find((m) => m.id === messageId);
  if (!msg) throw new Error('Message not found.');

  const cleanReply = String(replyText || '').trim();
  if (!cleanReply) throw new Error('Reply text is required.');
  msg.replyText = cleanReply;
  msg.status = 'REPLIED';
  msg.readAt = msg.readAt || new Date().toISOString();
  msg.repliedAt = new Date().toISOString();
  await persistAndSync(state);
  return { message: msg };
}

export async function reactToSocialPost(
  rawStoreId: string,
  postId: string,
  reaction: 'like' | 'dislike'
): Promise<{ post: SocialPostItem }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const post = state.posts.find((p) => p.id === postId);
  if (!post) throw new Error('Post not found.');

  if (reaction === 'like') post.likes += 1;
  else post.dislikes += 1;

  const metrics = computePostMetrics(post.likes, post.dislikes, post.commentsCount, post.shares, post.reach);
  post.engagementRatePercent = metrics.engagementRatePercent;
  post.viralProbabilityScore = metrics.viralProbabilityScore;
  post.conversionProbabilityScore = metrics.conversionProbabilityScore;
  post.trendDirection = metrics.trendDirection;

  await persistAndSync(state);
  return { post };
}

export interface UpdateSocialPostPatch {
  title?: string;
  caption?: string;
  mediaUrl?: string;
  mediaType?: SocialPostItem['mediaType'];
  platform?: SocialPlatformId;
  purchaseLink?: string;
  productId?: string;
  productTitle?: string;
  productPriceInr?: number;
  status?: SocialPostItem['status'];
  scheduledFor?: string;
}

export async function updateSocialPost(
  rawStoreId: string,
  postId: string,
  patch: UpdateSocialPostPatch
): Promise<{ post: SocialPostItem; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const post = state.posts.find((p) => p.id === postId);
  if (!post) throw new Error('Post not found.');
  const wasPublished = post.status === 'PUBLISHED';

  if (patch.title !== undefined) post.title = String(patch.title).trim() || post.title;
  if (patch.caption !== undefined) post.caption = String(patch.caption).trim();
  if (patch.mediaUrl !== undefined) {
    post.mediaUrl = String(patch.mediaUrl).trim() || undefined;
    if (post.mediaUrl) upsertMediaAsset(state, post.mediaUrl);
  }
  if (patch.mediaType !== undefined) post.mediaType = assertMediaType(patch.mediaType);
  if (patch.platform !== undefined) post.platform = assertPlatform(patch.platform);
  if (patch.purchaseLink !== undefined) post.purchaseLink = String(patch.purchaseLink).trim();
  if (patch.productId !== undefined) post.productId = String(patch.productId).trim() || undefined;
  if (patch.productTitle !== undefined) post.productTitle = String(patch.productTitle).trim() || undefined;
  if (typeof patch.productPriceInr === 'number' && Number.isFinite(patch.productPriceInr)) post.productPriceInr = patch.productPriceInr;
  if (patch.scheduledFor !== undefined) post.scheduledFor = String(patch.scheduledFor).trim() || undefined;

  if (patch.status !== undefined) {
    post.status = assertPostStatus(patch.status);
    if (post.status === 'SCHEDULED') {
      post.scheduledFor = post.scheduledFor || patch.scheduledFor || new Date().toISOString();
    }
    if (post.status === 'PUBLISHED') {
      post.publishedAt = new Date().toISOString();
      post.scheduledFor = undefined;
      if (!wasPublished && !post.likes && !post.reach) seedPublishedMetrics(post);
    }
  }
  post.commentsCount = post.comments.length;
  const syncedSlugs = await persistAndSync(state);
  return { post, syncedSlugs };
}

export async function deleteSocialPost(rawStoreId: string, postId: string): Promise<{ deletedPostId: string; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const idx = state.posts.findIndex((p) => p.id === postId);
  if (idx < 0) throw new Error('Post not found.');
  state.posts.splice(idx, 1);
  const syncedSlugs = await persistAndSync(state);
  return { deletedPostId: postId, syncedSlugs };
}

export async function duplicateSocialPost(
  rawStoreId: string,
  postId: string,
  asStatus: SocialPostItem['status'] = 'DRAFT'
): Promise<{ post: SocialPostItem; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const source = state.posts.find((p) => p.id === postId);
  if (!source) throw new Error('Post not found.');
  const status = assertPostStatus(asStatus);
  const copy: SocialPostItem = {
    ...JSON.parse(JSON.stringify(source)),
    id: `post_${source.platform}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    title: `${source.title} (Copy)`,
    status,
    publishedAt: status === 'PUBLISHED' ? new Date().toISOString() : source.scheduledFor || new Date().toISOString(),
    scheduledFor: status === 'SCHEDULED' ? source.scheduledFor : undefined,
    likes: 0, dislikes: 0, commentsCount: 0, shares: 0, reach: 0, clicks: 0,
    demandScore: 0, conversionsCount: 0, revenueInr: 0,
    engagementRatePercent: 0, viralProbabilityScore: 0, conversionProbabilityScore: 0,
    comments: [],
  };
  if (status === 'PUBLISHED') seedPublishedMetrics(copy);
  state.posts.unshift(copy);
  const syncedSlugs = await persistAndSync(state);
  return { post: copy, syncedSlugs };
}

export async function markSocialMessageRead(
  rawStoreId: string,
  messageId?: string
): Promise<{ updatedCount: number; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  let updatedCount = 0;
  for (const msg of state.messages) {
    if (msg.readAt) continue;
    if (messageId && msg.id !== messageId) continue;
    msg.readAt = new Date().toISOString();
    updatedCount += 1;
  }
  if (messageId && updatedCount === 0 && !state.messages.some((m) => m.id === messageId)) {
    throw new Error('Message not found.');
  }
  const syncedSlugs = updatedCount > 0 ? await persistAndSync(state) : state.syncedPublishedSlugs;
  return { updatedCount, syncedSlugs };
}

export async function registerSocialMediaAsset(
  rawStoreId: string,
  input: { url: string; kind?: SocialMediaAsset['kind']; fileName?: string; mimeType?: string }
): Promise<{ asset: SocialMediaAsset; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const url = String(input?.url || '').trim();
  if (!url) throw new Error('Media URL is required.');
  const state = await getOrCreateState(storeId);
  const asset = upsertMediaAsset(state, url, input)!;
  const syncedSlugs = await persistAndSync(state);
  return { asset, syncedSlugs };
}

export async function deleteSocialMediaAsset(rawStoreId: string, assetId: string): Promise<{ deletedAssetId: string; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const idx = state.mediaAssets.findIndex((a) => a.id === assetId);
  if (idx < 0) throw new Error('Media asset not found.');
  state.mediaAssets.splice(idx, 1);
  const syncedSlugs = await persistAndSync(state);
  return { deletedAssetId: assetId, syncedSlugs };
}

export type SocialWebhookEvent =
  | { type: 'comment'; platform: SocialPlatformId; postId?: string; author: string; text: string; sentiment?: SocialPostComment['sentiment'] }
  | { type: 'message'; platform: SocialPlatformId; senderName: string; senderHandle?: string; text: string }
  | { type: 'reaction'; platform?: SocialPlatformId; postId: string; reaction: 'like' | 'dislike'; count?: number }
  | { type: 'metric'; platform?: SocialPlatformId; postId: string; likes?: number; shares?: number; reach?: number; clicks?: number }
  | { type: 'follower_sync'; platform: SocialPlatformId; followerCount: number; handleOrUrl?: string; accountId?: string };

export async function ingestSocialWebhookEvent(
  rawStoreId: string,
  event: SocialWebhookEvent
): Promise<{ eventType: string; post?: SocialPostItem; message?: SocialInboxMessage; syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  if (!event?.type) throw new Error('Webhook event type is required.');
  const state = await getOrCreateState(storeId);
  state.lastWebhookAt = new Date().toISOString();
  let post: SocialPostItem | undefined;
  let message: SocialInboxMessage | undefined;

  if (event.type === 'comment') {
    const platform = assertPlatform(event.platform);
    const text = String(event.text || '').trim();
    if (!text) throw new Error('Comment text is required.');
    post = event.postId ? state.posts.find((p) => p.id === event.postId) : undefined;
    if (post) {
      post.comments.unshift({
        id: `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        author: String(event.author || 'Buyer').trim(),
        text,
        sentiment: event.sentiment || 'NEUTRAL',
        createdAt: new Date().toISOString(),
      });
      post.commentsCount = post.comments.length;
      Object.assign(post, computePostMetrics(post.likes, post.dislikes, post.commentsCount, post.shares, post.reach));
    } else {
      message = {
        id: `dm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        platform,
        senderName: String(event.author || 'Buyer').trim(),
        senderHandle: platform,
        text,
        status: 'UNREAD',
        receivedAt: new Date().toISOString(),
      };
      state.messages.unshift(message);
    }
  } else if (event.type === 'message') {
    const text = String(event.text || '').trim();
    if (!text) throw new Error('Message text is required.');
    message = {
      id: `dm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      platform: assertPlatform(event.platform),
      senderName: String(event.senderName || 'Buyer').trim(),
      senderHandle: String(event.senderHandle || '').trim(),
      text,
      status: 'UNREAD',
      receivedAt: new Date().toISOString(),
    };
    state.messages.unshift(message);
  } else if (event.type === 'reaction' || event.type === 'metric') {
    post = state.posts.find((p) => p.id === event.postId);
    if (!post) throw new Error('Post not found.');
    if (event.type === 'reaction') {
      const n = Math.max(1, Math.floor(Number(event.count || 1)));
      if (event.reaction === 'like') post.likes += n;
      else post.dislikes += n;
    } else {
      // likes/reach are absolute snapshots (max wins); shares/clicks are deltas.
      if (typeof event.likes === 'number') post.likes = Math.max(post.likes, event.likes);
      if (typeof event.reach === 'number') post.reach = Math.max(post.reach, event.reach);
      if (typeof event.shares === 'number') post.shares += Math.max(0, event.shares);
      if (typeof event.clicks === 'number') post.clicks += Math.max(0, event.clicks);
    }
    Object.assign(post, computePostMetrics(post.likes, post.dislikes, post.commentsCount, post.shares, post.reach));
  } else if (event.type === 'follower_sync') {
    const acc = state.accounts.find((a) => a.platform === assertPlatform(event.platform));
    if (!acc) throw new Error(`Unsupported social platform '${event.platform}'.`);
    if (typeof event.followerCount === 'number' && Number.isFinite(event.followerCount)) acc.followerCount = event.followerCount;
    if (event.handleOrUrl) acc.handleOrUrl = String(event.handleOrUrl).trim();
    if (event.accountId) acc.accountId = String(event.accountId).trim();
    acc.lastSyncedAt = new Date().toISOString();
  } else {
    throw new Error(`Unsupported webhook event type '${(event as any).type}'.`);
  }

  const syncedSlugs = await persistAndSync(state);
  return { eventType: event.type, post, message, syncedSlugs };
}

export function listAllSocialMediaOverviews(): SocialStoreOverview[] {
  return Object.values(readAllStates()).map((s) => ({
    storeId: s.storeId,
    updatedAt: s.updatedAt,
    revision: s.revision || 0,
    connectedAccounts: (s.accounts || []).filter((a) => a.connected).map((a) => a.platform),
    totalPosts: s.posts?.length || 0,
    publishedCount: (s.posts || []).filter((p) => p.status === 'PUBLISHED').length,
    scheduledCount: (s.posts || []).filter((p) => p.status === 'SCHEDULED').length,
    draftCount: (s.posts || []).filter((p) => p.status === 'DRAFT').length,
    unreadMessagesCount: (s.messages || []).filter((m) => m.status === 'UNREAD' && !m.readAt).length,
    totalLikes: (s.posts || []).reduce((acc, p) => acc + (p.likes || 0), 0),
    syncedPublishedSlugs: s.syncedPublishedSlugs || [],
  }));
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildSocialMediaCsv(hub: SocialMediaHubResponse): string {
  const headers = ['Post ID', 'Platform', 'Title', 'Status', 'Likes', 'Dislikes', 'Comments', 'Trend', 'Viral Prob (%)', 'Conv Prob (%)'];
  const rows = hub.state.posts.map((p) => [
    p.id,
    p.platform,
    p.title,
    p.status,
    p.likes,
    p.dislikes,
    p.comments.length,
    p.trendDirection,
    p.viralProbabilityScore,
    p.conversionProbabilityScore,
  ]);
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}

function xmlEscape(val: unknown): string {
  return String(val ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildSheetXml(rows: Array<Array<string | number>>): string {
  const sheetRows = rows
    .map((row, rIdx) => {
      const styleId = rIdx === 0 ? ' s="1"' : '';
      const cells = row
        .map((cell, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return `<c r="${ref}"${styleId}><v>${cell}</v></c>`;
          }
          return `<c r="${ref}"${styleId} t="inlineStr"><is><t>${xmlEscape(cell)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRows}</sheetData>
</worksheet>`;
}

export function buildSocialMediaXlsxBuffer(hub: SocialMediaHubResponse): Buffer {
  const rows: Array<Array<string | number>> = [
    ['Platform', 'Title', 'Status', 'Likes', 'Dislikes', 'Comments', 'Trend', 'Viral Prob %'],
    ...hub.state.posts.map((p) => [
      p.platform,
      p.title,
      p.status,
      p.likes,
      p.dislikes,
      p.comments.length,
      p.trendDirection,
      p.viralProbabilityScore,
    ]),
  ];

  const zip = new AdmZip();
  zip.addFile(
    '[Content_Types].xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
      'utf-8'
    )
  );
  zip.addFile(
    '_rels/.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/_rels/workbook.xml.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/workbook.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="SocialMedia" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/styles.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/></patternFill></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>
</styleSheet>`,
      'utf-8'
    )
  );
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(buildSheetXml(rows), 'utf-8'));
  return zip.toBuffer();
}

function pdfEscape(str: string): string {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function buildSocialMediaPdfBuffer(hub: SocialMediaHubResponse): Buffer {
  const k = hub.kpis;
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB SOCIAL MEDIA, GOOGLE BUSINESS & ENGAGEMENT REPORT', bold: true, size: 11 },
    {
      text: `Store: ${hub.storeName} (${hub.storeId})   |   Generated: ${hub.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: `Connected: ${k.connectedAccountsCount}/5   |   Likes/Dislikes: ${k.totalLikes}/${k.totalDislikes}   |   Avg Viral Prob: ${k.avgViralProbability}% (${k.overallTrend})`, size: 9 },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'PLATFORM          TITLE                          LIKES   DISLIKES  TREND     VIRAL%  STATUS', bold: true, size: 8 },
  ];

  for (const p of hub.state.posts.slice(0, 28)) {
    lines.push({
      text: `${p.platform.padEnd(17, ' ')} ${p.title.slice(0, 29).padEnd(30, ' ')} ${String(p.likes).padEnd(7, ' ')} ${String(p.dislikes).padEnd(9, ' ')} ${p.trendDirection.padEnd(9, ' ')} ${String(p.viralProbabilityScore).padEnd(7, ' ')} ${p.status}`,
      size: 8,
    });
  }

  const streamOps: string[] = ['BT'];
  let y = 760;
  for (const line of lines) {
    const font = line.bold ? '/F2' : '/F1';
    const size = line.size || 9;
    streamOps.push(`${font} ${size} Tf`);
    streamOps.push(`1 0 0 1 40 ${y} Tm`);
    streamOps.push(`(${pdfEscape(line.text)}) Tj`);
    y -= size + 5;
    if (y < 40) break;
  }
  streamOps.push('ET');
  const contentStream = streamOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf-8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf-8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf-8');
}
