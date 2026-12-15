import { BaseAgent } from "./BaseAgent.js";
import { eventBus, SystemEvent } from "../events/eventBus.js";
import { db } from "../db/database.js";
import { Product } from "../db/schema.js";

export class ProductAgent extends BaseAgent {
  public readonly name = "ProductAgent";
  public readonly displayName = "Product Agent (Catalog & Vernacular SEO)";

  public initialize(): void {
    eventBus.subscribe("product.created", async (event: SystemEvent<{ product: Product }>) => {
      await this.enrichProduct(event.payload.product);
    });
  }

  public async enrichProduct(product: Product): Promise<{ seoTitle: string; seoDescription: string; vernacularDescription: string }> {
    const config = this.getConfig(product.storeId);
    if (!config.enabled) return { seoTitle: "", seoDescription: "", vernacularDescription: "" };

    const prompt = `As an expert Indian e-commerce catalog optimizer for '${product.title}', category '${product.category}', generate:
1. SEO Title for Google India search.
2. High-conversion Meta Description highlighting authentic craftsmanship and GST invoice.
3. Vernacular Hinglish description suitable for WhatsApp catalog selling.`;

    const fallbackSeoTitle = `Buy ${product.title} Online - Best Price in India | Official Store`;
    const fallbackDesc = `Shop authentic ${product.title} with 100% genuine guarantee, Pan-India Express Delivery via Shiprocket, COD available, and official GST tax invoice.`;
    const fallbackVernacular = `Namaste! Abhi order karein authentic ${product.title}. Premium quality, direct artisan craft, aur 7-din easy return ke saath. WhatsApp par turant buy karein!`;

    const result = await this.callGemini(prompt, `${fallbackSeoTitle}\n---\n${fallbackDesc}\n---\n${fallbackVernacular}`);
    const parts = result.split("---");
    const seoTitle = (parts[0] || fallbackSeoTitle).trim();
    const seoDescription = (parts[1] || fallbackDesc).trim();
    const vernacularDescription = (parts[2] || fallbackVernacular).trim();

    product.aiMetadata = {
      seoTitle,
      seoDescription,
      sentimentSummary: product.aiMetadata?.sentimentSummary || "Verified authentic artisan product.",
      generatedAt: new Date().toISOString()
    };
    db.save();

    this.recordExecution(product.storeId);
    await eventBus.publish("product.enriched", { productId: product.id, seoTitle, seoDescription }, this.name);
    return { seoTitle, seoDescription, vernacularDescription };
  }
}

export const productAgent = new ProductAgent();

