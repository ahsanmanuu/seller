import { BaseAgent } from "./BaseAgent.js";
import { eventBus } from "../events/eventBus.js";
import { db } from "../db/database.js";
import { Review } from "../db/schema.js";

export class ReviewAgent extends BaseAgent {
  public readonly name = "ReviewAgent";
  public readonly displayName = "Review & Sentiment Moderation Agent";

  public initialize(): void {}

  public async moderateAndAnalyze(reviewData: {
    storeId: string;
    productId: string;
    customerName: string;
    customerCity: string;
    rating: number;
    comment: string;
  }): Promise<Review> {
    const config = this.getConfig(reviewData.storeId);

    // Simple NLP Sentiment calculation
    const comment = reviewData.comment.toLowerCase();
    const positiveWords = ["great", "magnificent", "beautiful", "fast", "authentic", "love", "solid", "excellent", "superb", "heavy", "good"];
    const negativeWords = ["fake", "broken", "cracked", "delay", "poor", "terrible", "bad", "scam", "cheap"];

    let posCount = 0;
    let negCount = 0;
    for (const w of positiveWords) if (comment.includes(w)) posCount++;
    for (const w of negativeWords) if (comment.includes(w)) negCount++;

    let sentiment: "POSITIVE" | "NEUTRAL" | "NEGATIVE" = "POSITIVE";
    let score = 0.85;

    if (negCount > posCount || reviewData.rating <= 2) {
      sentiment = "NEGATIVE";
      score = 0.2;
    } else if (reviewData.rating === 3 || (posCount === 0 && negCount === 0)) {
      sentiment = "NEUTRAL";
      score = 0.5;
    }

    // Check for spam / abusive text
    const isSpam = comment.includes("http") || comment.includes(".com") || comment.includes("free money");
    const isApproved = !isSpam;

    const review: Review = {
      id: "rev_" + Date.now().toString().slice(-6),
      storeId: reviewData.storeId,
      productId: reviewData.productId,
      customerName: reviewData.customerName,
      customerCity: reviewData.customerCity,
      rating: reviewData.rating,
      comment: reviewData.comment,
      sentiment,
      sentimentScore: score,
      verifiedPurchase: true,
      isApproved,
      createdAt: new Date().toISOString()
    };

    db.reviews.unshift(review);
    db.save();
    this.recordExecution(reviewData.storeId);

    await eventBus.publish("review.submitted", { review }, this.name);
    return review;
  }
}

export const reviewAgent = new ReviewAgent();

