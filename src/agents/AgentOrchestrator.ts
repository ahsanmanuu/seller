import { productAgent, ProductAgent } from "./ProductAgent.js";
import { orderAgent, OrderAgent } from "./OrderAgent.js";
import { logisticsAgent, LogisticsAgent } from "./LogisticsAgent.js";
import { socialMediaAgent, SocialMediaAgent } from "./SocialMediaAgent.js";
import { marketingAgent, MarketingAgent } from "./MarketingAgent.js";
import { supportAgent, SupportAgent } from "./SupportAgent.js";
import { userBehaviorAgent, UserBehaviorAgent } from "./UserBehaviorAgent.js";
import { financeAgent, FinanceAgent } from "./FinanceAgent.js";
import { notificationAgent, NotificationAgent } from "./NotificationAgent.js";
import { cartAgent, CartAgent } from "./CartAgent.js";
import { offerAgent, OfferAgent } from "./OfferAgent.js";
import { reviewAgent, ReviewAgent } from "./ReviewAgent.js";
import { BaseAgent } from "./BaseAgent.js";
import { db } from "../db/database.js";

export class AgentOrchestrator {
  public agents: Map<string, BaseAgent> = new Map();

  constructor() {
    this.register(productAgent);
    this.register(orderAgent);
    this.register(logisticsAgent);
    this.register(socialMediaAgent);
    this.register(marketingAgent);
    this.register(supportAgent);
    this.register(userBehaviorAgent);
    this.register(financeAgent);
    this.register(notificationAgent);
    this.register(cartAgent);
    this.register(offerAgent);
    this.register(reviewAgent);
  }

  private register(agent: BaseAgent) {
    this.agents.set(agent.name, agent);
  }

  public initializeAll() {
    console.log("[AgentOrchestrator] Initializing 12 Autonomous Agents...");
    for (const [name, agent] of this.agents.entries()) {
      agent.initialize();
    }
    console.log("[AgentOrchestrator] All 12 agents initialized and listening on event bus.");
  }

  public getAgentSummary(storeId?: string) {
    const list = [];
    for (const [name, agent] of this.agents.entries()) {
      const conf = agent.getConfig(storeId);
      list.push({
        name: agent.name,
        displayName: agent.displayName,
        enabled: conf.enabled,
        scope: conf.scope,
        model: conf.model,
        invocationsToday: conf.telemetry.invocationsToday,
        successRate: conf.telemetry.successRate,
        lastExecutedAt: conf.telemetry.lastExecutedAt,
      });
    }
    return list;
  }

  public toggleAgent(agentName: string, enabled: boolean, storeId?: string): boolean {
    const conf = storeId
      ? db.agentConfigs.find((c) => c.agentName === agentName && c.storeId === storeId)
      : db.agentConfigs.find((c) => c.agentName === agentName && c.scope === "GLOBAL");

    if (conf) {
      conf.enabled = enabled;
      db.save();
      return true;
    }
    return false;
  }
}

export const orchestrator = new AgentOrchestrator();

