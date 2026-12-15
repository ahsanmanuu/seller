import { BaseAgent } from "./BaseAgent.js";
import { eventBus } from "../events/eventBus.js";
import { db } from "../db/database.js";
import { SocialLead } from "../db/schema.js";
import { v4 as uuidv4 } from "uuid";

export class SocialMediaAgent extends BaseAgent {
  public readonly name = "SocialMediaAgent";
  public readonly displayName = "Social Media & Inbound Leads Agent";

  public initialize(): void {
    // Listens for external webhooks or scraper feeds
  }

  public async ingestLead(leadData: {
    storeId: string;
    channel: "WHATSAPP" | "INSTAGRAM" | "FACEBOOK" | "LINKEDIN";
    customerName: string;
    customerPhone?: string;
    customerHandle?: string;
    query: string;
  }): Promise<SocialLead> {
    const config = this.getConfig(leadData.storeId);

    // Score lead intent
    let score = 50;
    let intent: "HIGH" | "MEDIUM" | "LOW" | "BULK_B2B" = "MEDIUM";
    const tags: string[] = [];

    const lowerQuery = leadData.query.toLowerCase();
    if (lowerQuery.includes("bulk") || lowerQuery.includes("corporate") || lowerQuery.includes("wholesale") || lowerQuery.includes("pcs")) {
      score = 92;
      intent = "BULK_B2B";
      tags.push("B2B Inquiry");
    } else if (lowerQuery.includes("price") || lowerQuery.includes("buy") || lowerQuery.includes("order") || lowerQuery.includes("urgent")) {
      score = 88;
      intent = "HIGH";
      tags.push("High Intent");
    } else {
      score = 65;
      tags.push("General Inquiry");
    }

    const lead: SocialLead = {
      id: "lead_" + uuidv4().substring(0, 8),
      storeId: leadData.storeId,
      channel: leadData.channel,
      customerName: leadData.customerName,
      customerPhone: leadData.customerPhone,
      customerHandle: leadData.customerHandle,
      query: leadData.query,
      intent,
      score,
      status: "NEW",
      assignedAgent: this.name,
      tags,
      createdAt: new Date().toISOString()
    };

    db.leads.unshift(lead);
    db.save();
    this.recordExecution(leadData.storeId);

    await eventBus.publish("lead.captured", { lead }, this.name);
    return lead;
  }
}

export const socialMediaAgent = new SocialMediaAgent();

