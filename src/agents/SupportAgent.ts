import { BaseAgent } from "./BaseAgent.js";
import { db } from "../db/database.js";
import { aiProviderService } from "../services/aiProviderService.js";
import { StoreBuilderService } from "../services/storeBuilderService.js";

export class SupportAgent extends BaseAgent {
  public readonly name = "SupportAgent";
  public readonly displayName = "Support & Warranty Agent (24/7 RAG Bot)";

  public initialize(): void {}

  public async answerCustomerQuery(storeId: string, customerQuery: string): Promise<{ response: string; intent: string; confidence: number }> {
    const store = db.stores.find((s) => s.id === storeId);
    const storeProducts = db.products.filter((p) => p.storeId === storeId);

    // Build RAG context from catalog
    const catalogContext = storeProducts
      .map((p) => `Product: ${p.title}, Price: ₹${p.basePrice}, HSN: ${p.hsnCode}, Category: ${p.category}`)
      .join("\n");

    const systemPrompt = `You are Priya, a warm, knowledgeable Indian artisan concierge & customer support AI for '${store?.name || "ArtisanCrafts by Priya"}'.
Catalog knowledge:
${catalogContext}

Answer warmly in polite, trustworthy Hinglish/English. Emphasize GI tag authenticity, 2-4 day express delivery via Shiprocket, 7-day doorstep replacement guarantee, 1-year tarnish warranty, and zero-fee UPI/COD. Keep responses helpful and under 4 sentences.`;

    const fallbackResponse = `Namaste! Thank you for reaching out to ${store?.name || "ArtisanCrafts by Priya"}. All our GI-certified handcrafted brassware and textiles come with a 7-day hassle-free replacement guarantee, 1-year tarnish protection, and 2-4 day express dispatch via Shiprocket. Cash on Delivery and Direct UPI with 0% fee are available. How can I assist you today?`;

    let response = fallbackResponse;

    try {
      // 1. Try seller's configured AI provider (Gemini, OpenRouter, NVIDIA, OpenAI, etc.)
      const aiConfig = await StoreBuilderService.getAIConfig(storeId);
      const completion = await aiProviderService.generateChatCompletion({
        provider: (aiConfig.provider as any) || 'gemini',
        model: aiConfig.selectedModel || 'gemini-1.5-flash',
        apiKey: aiConfig.apiKey,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: customerQuery }
        ],
        temperature: 0.3
      });

      if (completion && completion.text) {
        response = completion.text;
      } else {
        response = await this.callGemini(`${systemPrompt}\n\nCustomer: ${customerQuery}`, fallbackResponse);
      }
    } catch (err) {
      console.warn("[SupportAgent] Completion error, falling back:", err);
      response = await this.callGemini(`${systemPrompt}\n\nCustomer: ${customerQuery}`, fallbackResponse);
    }

    this.recordExecution(storeId);

    return {
      response,
      intent: "PRODUCT_INQUIRY",
      confidence: 0.96
    };
  }

  public evaluateWarrantyRma(orderNumber: string, reason: string): { approved: boolean; rmaNumber: string; resolution: string } {
    const rmaNumber = `RMA-${Date.now().toString().slice(-6)}`;
    const lower = reason.toLowerCase();
    const isApproved = lower.includes("damaged") || lower.includes("tarnish") || lower.includes("defective") || lower.includes("cracked");

    return {
      approved: isApproved,
      rmaNumber,
      resolution: isApproved ? "Auto-approved: Free pickup arranged via Delhivery Reverse Logistics." : "Under manual merchant review."
    };
  }
}

export const supportAgent = new SupportAgent();

