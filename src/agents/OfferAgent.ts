import { BaseAgent } from "./BaseAgent.js";
import { db } from "../db/database.js";

export class OfferAgent extends BaseAgent {
  public readonly name = "OfferAgent";
  public readonly displayName = "Offer, Promo & Affiliate Agent";

  public initialize(): void {}

  public validateCoupon(code: string, storeId: string, orderSubtotal: number): { valid: boolean; discountAmount: number; message: string } {
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === code.toUpperCase() && c.storeId === storeId);
    if (!coupon) {
      return { valid: false, discountAmount: 0, message: "Invalid coupon code" };
    }

    if (orderSubtotal < coupon.minOrderValue) {
      return { valid: false, discountAmount: 0, message: `Minimum order value ₹${coupon.minOrderValue} required for this coupon` };
    }

    let discount = 0;
    if (coupon.discountType === "PERCENTAGE") {
      discount = (orderSubtotal * coupon.discountValue) / 100;
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }
    } else {
      discount = coupon.discountValue;
    }

    discount = Math.round(discount * 100) / 100;
    this.recordExecution(storeId);

    return {
      valid: true,
      discountAmount: discount,
      message: `Coupon ${coupon.code} applied! Saved ₹${discount}`
    };
  }

  public trackAffiliateCommission(orderTotal: number, affiliateCode: string): { commission: number; affiliateCode: string } {
    const rate = 0.05; // 5% affiliate commission
    const commission = Math.round((orderTotal * rate) * 100) / 100;
    return { commission, affiliateCode };
  }
}

export const offerAgent = new OfferAgent();

