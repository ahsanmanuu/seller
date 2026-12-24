import fs from 'fs';
import path from 'path';
import { resolveRuntimeDataFile, atomicWriteJsonFile, LEGACY_FALLBACK_DIR } from './runtime-paths';
import { listPlatformPromos, validatePlatformPromo } from './platform-plans-promos-service';

export interface PromotionOffer {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed' | 'shipping';
  discountValue: number; // e.g. 15 for 15%, 500 for ₹500, 100 for 100% shipping
  minSpend?: number; // in paise or rupees
  maxDiscount?: number;
  badge: string;
  isPopular?: boolean;
  storeId: string;
  active: boolean;
  expiresAt?: string;
}

const FALLBACK_FILE = resolveRuntimeDataFile('promotions.json', [
  path.join(LEGACY_FALLBACK_DIR, 'promotions.json'),
]);

const DEFAULT_PROMOTIONS: PromotionOffer[] = [
  {
    id: 'promo_festive2026',
    code: 'FESTIVE2026',
    title: 'Festive Season Privilege',
    description: 'Flat 15% discount on all GI-tagged handcrafted creations & brassware.',
    discountType: 'percentage',
    discountValue: 15,
    minSpend: 999,
    badge: '15% OFF',
    isPopular: true,
    storeId: 'artisancrafts',
    active: true,
    expiresAt: '2026-12-31T23:59:59Z',
  },
  {
    id: 'promo_artisan10',
    code: 'ARTISAN10',
    title: 'Atelier Welcome Gift',
    description: '10% instant discount for newly joined sovereign store collectors.',
    discountType: 'percentage',
    discountValue: 10,
    minSpend: 499,
    badge: '10% OFF',
    isPopular: false,
    storeId: 'artisancrafts',
    active: true,
    expiresAt: '2026-12-31T23:59:59Z',
  },
  {
    id: 'promo_giheritage',
    code: 'GIHERITAGE',
    title: 'GI Provenance Privilege',
    description: 'Flat 20% privilege deduction on heritage textiles & Banarasi brocades.',
    discountType: 'percentage',
    discountValue: 20,
    minSpend: 1999,
    badge: '20% OFF',
    isPopular: true,
    storeId: 'artisancrafts',
    active: true,
    expiresAt: '2026-12-31T23:59:59Z',
  },
  {
    id: 'promo_sovereign50',
    code: 'SOVEREIGN50',
    title: 'Royal Collector VIP Club',
    description: 'Special 50% privilege grant on curated masterwork artifacts.',
    discountType: 'percentage',
    discountValue: 50,
    minSpend: 4999,
    badge: '50% OFF',
    isPopular: false,
    storeId: 'artisancrafts',
    active: true,
    expiresAt: '2026-12-31T23:59:59Z',
  },
  {
    id: 'promo_royal20',
    code: 'ROYAL20',
    title: 'Jaipur & Varanasi Royal Order',
    description: '₹200 instant waiver on orders with insured expedited shipping.',
    discountType: 'fixed',
    discountValue: 200,
    minSpend: 1499,
    badge: '₹200 OFF',
    isPopular: false,
    storeId: 'artisancrafts',
    active: true,
    expiresAt: '2026-12-31T23:59:59Z',
  },
  {
    id: 'promo_freeship',
    code: 'FREESHIP',
    title: 'Complimentary Express Transit',
    description: '100% waiver of BlueDart air insured courier packaging fees.',
    discountType: 'shipping',
    discountValue: 100,
    minSpend: 999,
    badge: 'FREE TRANSIT',
    isPopular: true,
    storeId: 'artisancrafts',
    active: true,
    expiresAt: '2026-12-31T23:59:59Z',
  },
];

function loadPromotions(): PromotionOffer[] {
  try {
    if (fs.existsSync(FALLBACK_FILE)) {
      const data = fs.readFileSync(FALLBACK_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Merge default store promotions with persisted runtime records by code so
        // accumulated test/seed data never erases the built-in promotion catalog.
        const byCode = new Map<string, PromotionOffer>();
        for (const promo of DEFAULT_PROMOTIONS) byCode.set(promo.code.toUpperCase(), promo);
        for (const promo of parsed) {
          if (promo && typeof promo.code === 'string') {
            byCode.set(promo.code.toUpperCase(), promo);
          }
        }
        return Array.from(byCode.values());
      }
    }
  } catch (err) {
    console.warn('[promotionsService] Could not read promotions file:', err);
  }
  return [...DEFAULT_PROMOTIONS];
}

function savePromotions(promotions: PromotionOffer[]): void {
  try {
    atomicWriteJsonFile(FALLBACK_FILE, promotions);
  } catch (err) {
    console.warn('[promotionsService] Could not save promotions file:', err);
  }
}

export const promotionsService = {
  async getPromotionsForStore(storeId: string = 'artisancrafts'): Promise<PromotionOffer[]> {
    const all = loadPromotions();
    const nowMs = Date.now();
    const notExpired = (exp?: string) => !exp || Date.parse(exp) > nowMs;
    const storePromos = all.filter(
      (p) => p.active && notExpired(p.expiresAt) && (p.storeId === storeId || p.storeId === '*')
    );

    // Merge SuperAdmin-configured platform promos mapped to seller stores
    const platformPromos = await listPlatformPromos({
      activeOnly: true,
      includeExpired: false,
      scope: 'SELLER_STORES',
      storeId,
    }).catch(() => []);

    const mappedPlatform: PromotionOffer[] = platformPromos.map((pr) => ({
      id: pr.id,
      code: pr.code,
      title: pr.title,
      description: pr.description || `SuperAdmin Platform Offer (${pr.code})`,
      discountType: pr.discountType,
      discountValue: pr.discountValue,
      minSpend: pr.minOrderInr || undefined,
      maxDiscount: pr.maxDiscountInr || undefined,
      badge:
        pr.discountType === 'percentage'
          ? `${pr.discountValue}% OFF`
          : `₹${pr.discountValue} OFF`,
      isPopular: true,
      storeId,
      active: pr.active,
      expiresAt: pr.expiresAt,
    }));

    const seen = new Set(mappedPlatform.map((p) => p.code.toUpperCase()));
    const combined = [
      ...mappedPlatform,
      ...storePromos.filter((p) => !seen.has(p.code.toUpperCase())),
    ];
    return combined.length > 0 ? combined : all.filter((p) => p.active && notExpired(p.expiresAt));
  },

  async validatePromoCode(
    code: string,
    cartSubtotal: number = 0,
    shippingFee: number = 0,
    storeId: string = 'artisancrafts',
    actorRole: 'buyer' | 'user' | 'seller' | 'admin' = 'buyer'
  ): Promise<{
    valid: boolean;
    offer?: PromotionOffer;
    discountAmount: number;
    error?: string;
    forbiddenForRole?: boolean;
  }> {
    if (String(actorRole || '').toLowerCase() === 'seller') {
      return {
        valid: false,
        discountAmount: 0,
        forbiddenForRole: true,
        error: 'Sellers cannot apply promo codes. Only buyers can apply promo codes at checkout.',
      };
    }

    if (!code) {
      return { valid: false, discountAmount: 0, error: 'Please enter a promo code.' };
    }

    const cleanCode = code.trim().toUpperCase();

    // 1. Validate against SuperAdmin Platform Promos first
    const platformCheck = await validatePlatformPromo({
      code: cleanCode,
      subtotalInr: cartSubtotal,
      context: 'SELLER_STORES',
      storeId,
      actorRole,
    }).catch(() => null);

    if (platformCheck?.promo) {
      if (!platformCheck.valid) {
        return {
          valid: false,
          discountAmount: 0,
          error: platformCheck.error || `Promo code "${cleanCode}" is invalid or expired.`,
        };
      }
      const pr = platformCheck.promo;
      return {
        valid: true,
        offer: {
          id: pr.id,
          code: pr.code,
          title: pr.title,
          description: pr.description,
          discountType: pr.discountType,
          discountValue: pr.discountValue,
          minSpend: pr.minOrderInr || undefined,
          maxDiscount: pr.maxDiscountInr || undefined,
          badge:
            pr.discountType === 'percentage'
              ? `${pr.discountValue}% OFF`
              : `₹${pr.discountValue} OFF`,
          storeId,
          active: pr.active,
          expiresAt: pr.expiresAt,
        },
        discountAmount: platformCheck.discountAmount,
      };
    }

    // 2. Fallback to store-level promotions catalog (respecting expiry)
    const promotions = await this.getPromotionsForStore(storeId);
    const offer = promotions.find((p) => p.code.toUpperCase() === cleanCode);

    if (!offer) {
      return {
        valid: false,
        discountAmount: 0,
        error: `Promo code "${cleanCode}" is invalid or expired.`,
      };
    }

    if (offer.expiresAt && Date.parse(offer.expiresAt) <= Date.now()) {
      return {
        valid: false,
        discountAmount: 0,
        error: `Promo code "${cleanCode}" has expired.`,
      };
    }

    if (offer.minSpend && cartSubtotal < offer.minSpend) {
      return {
        valid: false,
        discountAmount: 0,
        error: `Code "${cleanCode}" requires a minimum order subtotal of ₹${offer.minSpend.toLocaleString('en-IN')}.`,
      };
    }

    let discount = 0;
    if (offer.discountType === 'percentage') {
      discount = Math.round((cartSubtotal * offer.discountValue) / 100);
      if (offer.maxDiscount && discount > offer.maxDiscount) {
        discount = offer.maxDiscount;
      }
    } else if (offer.discountType === 'fixed') {
      discount = Math.min(offer.discountValue, cartSubtotal);
    } else if (offer.discountType === 'shipping') {
      discount = shippingFee;
    }

    return {
      valid: true,
      offer,
      discountAmount: discount,
    };
  },

  async addPromotion(offer: Omit<PromotionOffer, 'id'>): Promise<PromotionOffer> {
    const all = loadPromotions();
    const newOffer: PromotionOffer = {
      ...offer,
      id: `promo_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    all.push(newOffer);
    savePromotions(all);
    return newOffer;
  },
};

export const getPromotionsForStore = promotionsService.getPromotionsForStore.bind(promotionsService);
export const validatePromoCode = promotionsService.validatePromoCode.bind(promotionsService);
