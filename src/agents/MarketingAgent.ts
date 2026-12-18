import { BaseAgent } from "./BaseAgent.js";
import { eventBus } from "../events/eventBus.js";

export class MarketingAgent extends BaseAgent {
  public readonly name = "MarketingAgent";
  public readonly displayName = "Marketing & Festive Campaigns Agent";

  public initialize(): void {}

  public async generateFestiveCampaign(storeId: string, festival = "Diwali"): Promise<{ campaignTitle: string; broadcastCopy: string; suggestedDiscount: string }> {
    const prompt = `Generate a high-converting WhatsApp marketing campaign broadcast message for an Indian artisan store for ${festival}. Include an emoji rich offer with coupon code DIWALI30, free shipping above ₹999, and a warm festive greeting.`;
    const fallbackCopy = `🪔 *Shubh Diwali from ArtisanCrafts by Priya!* ✨\n\nCelebrate the festival of lights with 100% authentic, hand-carved pure brass diyas and artisanal home decor. \n\n🎁 *Special Festive Offer:* Flat 30% OFF with code *DIWALI30*\n🚚 *Free Express 2-Day Delivery* on orders above ₹999\n💵 Cash on Delivery Available pan-India\n\nTap here to browse & order directly on WhatsApp: https://artisancrafts.sellerhub.in`;

    const result = await this.callGemini(prompt, fallbackCopy);
    this.recordExecution(storeId);

    await eventBus.publish("marketing.campaign_generated", { festival, storeId }, this.name);
    return {
      campaignTitle: `${festival} SellerHub Blitz`,
      broadcastCopy: result,
      suggestedDiscount: "30% OFF with code DIWALI30"
    };
  }
}

export const marketingAgent = new MarketingAgent();

