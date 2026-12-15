import { BaseAgent } from "./BaseAgent.js";
import { eventBus, SystemEvent } from "../events/eventBus.js";
import { db } from "../db/database.js";
import { Order } from "../db/schema.js";

export class OrderAgent extends BaseAgent {
  public readonly name = "OrderAgent";
  public readonly displayName = "Order & Fraud Agent (COD & RTO Check)";

  public initialize(): void {
    eventBus.subscribe("order.placed", async (event: SystemEvent<{ order: Order }>) => {
      await this.processOrder(event.payload.order);
    });
  }

  public async processOrder(order: Order): Promise<Order> {
    const config = this.getConfig(order.storeId);
    if (!config.enabled) return order;

    // Rule-based + AI Fraud Assessment
    let riskScore = 10;
    const reasons: string[] = [];

    // Check payment method
    if (order.paymentMethod === "COD") {
      riskScore += 25;
      reasons.push("COD payment selected (standard RTO evaluation required)");
    } else {
      reasons.push("Prepaid verified transaction (UPI/NetBanking)");
    }

    // High-risk pincode test (simulated Indian RTO blacklist)
    const suspiciousPincodes = ["110099", "400099", "700099"];
    if (suspiciousPincodes.includes(order.customer.pincode)) {
      riskScore += 50;
      reasons.push(`Pincode ${order.customer.pincode} flagged in regional courier RTO risk database`);
    }

    // High order value check
    if (order.totalAmount > 15000 && order.paymentMethod === "COD") {
      riskScore += 30;
      reasons.push("High value COD order (> ₹15,000) requires phone confirmation");
    }

    const isApproved = riskScore < 70;
    order.fraudScore = {
      score: riskScore,
      reasons,
      isApproved
    };

    if (isApproved) {
      order.orderStatus = "CONFIRMED";
      this.recordExecution(order.storeId, true);
      db.save();
      await eventBus.publish("order.confirmed", { order }, this.name);
    } else {
      order.orderStatus = "FRAUD_FLAGGED";
      this.recordExecution(order.storeId, false);
      db.save();
      await eventBus.publish("order.fraud_flagged", { order, reasons }, this.name);
    }

    return order;
  }
}

export const orderAgent = new OrderAgent();

