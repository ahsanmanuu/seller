import { BaseAgent } from "./BaseAgent.js";
import { db } from "../db/database.js";
import { Product } from "../db/schema.js";

export class UserBehaviorAgent extends BaseAgent {
  public readonly name = "UserBehaviorAgent";
  public readonly displayName = "User Behaviour & Recommender Agent";

  public initialize(): void {}

  public getRecommendations(productId: string, limit = 3): Product[] {
    const current = db.products.find((p) => p.id === productId);
    if (!current) return db.products.slice(0, limit);

    // Complementary products in same category or matching tags
    const recommendations = db.products
      .filter((p) => p.id !== productId && (p.category === current.category || p.tags.some((t) => current.tags.includes(t))))
      .slice(0, limit);

    return recommendations.length > 0 ? recommendations : db.products.slice(0, limit);
  }

  public calculateChurnRisk(daysSinceLastPurchase: number, totalOrders: number): { riskLevel: "LOW" | "MEDIUM" | "HIGH"; score: number } {
    if (daysSinceLastPurchase > 60 && totalOrders < 2) return { riskLevel: "HIGH", score: 82 };
    if (daysSinceLastPurchase > 30) return { riskLevel: "MEDIUM", score: 48 };
    return { riskLevel: "LOW", score: 15 };
  }
}

export const userBehaviorAgent = new UserBehaviorAgent();

