import { GoogleGenerativeAI } from "@google/generative-ai";
import { config } from "../config/env.js";
import { eventBus, SystemEvent } from "../events/eventBus.js";
import { db } from "../db/database.js";
import { AgentConfig } from "../db/schema.js";

export abstract class BaseAgent {
  public abstract readonly name: string;
  public abstract readonly displayName: string;
  protected genAI: GoogleGenerativeAI | null = null;

  constructor() {
    if (config.geminiApiKey) {
      this.genAI = new GoogleGenerativeAI(config.geminiApiKey);
    }
  }

  public abstract initialize(): void;

  /**
   * Retrieves configuration hierarchy: Local store override -> Global admin default
   */
  public getConfig(storeId?: string): AgentConfig {
    if (storeId) {
      const local = db.agentConfigs.find(
        (c) => c.agentName === this.name && c.storeId === storeId && c.scope === "LOCAL"
      );
      if (local) return local;
    }
    const globalConfig = db.agentConfigs.find(
      (c) => c.agentName === this.name && c.scope === "GLOBAL"
    );
    if (globalConfig) return globalConfig;

    // Fallback default
    return {
      agentName: this.name,
      displayName: this.displayName,
      scope: "GLOBAL",
      enabled: true,
      model: "gemini-1.5-flash",
      temperature: 0.2,
      rules: {},
      telemetry: {
        invocationsToday: 0,
        successRate: 100,
        lastExecutedAt: new Date().toISOString()
      }
    };
  }

  /**
   * Updates telemetry counters after task completion
   */
  protected recordExecution(storeId?: string, success = true) {
    const conf = this.getConfig(storeId);
    conf.telemetry.invocationsToday += 1;
    conf.telemetry.lastExecutedAt = new Date().toISOString();
    db.save();
  }

  /**
   * Executes LLM reasoning with Gemini, or falls back to an intelligent deterministic rule response
   */
  protected async callGemini(prompt: string, fallbackResponse: string, modelName = "gemini-1.5-flash"): Promise<string> {
    if (!this.genAI) {
      return fallbackResponse;
    }
    try {
      const model = this.genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const text = result.response.text();
      return text || fallbackResponse;
    } catch (err) {
      console.warn(`[${this.name}] Gemini call error, using fallback reasoning:`, err);
      return fallbackResponse;
    }
  }
}

