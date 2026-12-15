import { BaseAgent } from "./BaseAgent.js";
import { eventBus, SystemEvent } from "../events/eventBus.js";
import { db } from "../db/database.js";
import { Order } from "../db/schema.js";

export class LogisticsAgent extends BaseAgent {
  public readonly name = "LogisticsAgent";
  public readonly displayName = "Logistics & Tracking Agent (Shiprocket SLA)";

  public initialize(): void {
    eventBus.subscribe("order.confirmed", async (event: SystemEvent<{ order: Order }>) => {
      await this.allocateCourierAndDispatch(event.payload.order);
    });
  }

  public async allocateCourierAndDispatch(order: Order): Promise<Order> {
    const config = this.getConfig(order.storeId);
    if (!config.enabled) return order;

    // Smart courier allocation: Metro vs Tier-2/3
    const isMetroPincode = /^(11|40|56|60|70|50)/.test(order.customer.pincode);
    const carrier = isMetroPincode ? "BlueDart Express Air" : "Delhivery Surface";
    const awbPrefix = isMetroPincode ? "BD" : "DL";
    const awbNumber = `${awbPrefix}${Math.floor(100000000 + Math.random() * 900000000)}`;
    const estimatedDays = isMetroPincode ? 2 : 4;

    order.logistics = {
      carrier,
      awbNumber,
      trackingUrl: `https://shiprocket.co/tracking/${awbNumber}`,
      estimatedDelivery: `${estimatedDays} Days`,
      status: "Ready for Pickup"
    };
    order.orderStatus = "PROCESSING";

    db.save();
    this.recordExecution(order.storeId);

    await eventBus.publish("logistics.dispatched", {
      orderId: order.id,
      carrier,
      awbNumber,
      trackingUrl: order.logistics.trackingUrl
    }, this.name);

    return order;
  }
}

export const logisticsAgent = new LogisticsAgent();

