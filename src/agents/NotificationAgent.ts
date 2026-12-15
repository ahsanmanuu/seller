import { BaseAgent } from "./BaseAgent.js";
import { eventBus, SystemEvent } from "../events/eventBus.js";

export class NotificationAgent extends BaseAgent {
  public readonly name = "NotificationAgent";
  public readonly displayName = "Email, SMS & WhatsApp Dispatcher Agent";

  public initialize(): void {
    eventBus.subscribe("order.confirmed", async (event: SystemEvent<any>) => {
      const order = event.payload.order;
      await this.sendNotification({
        recipient: order.customer.phone,
        type: "WHATSAPP",
        template: "order_confirmation_v2",
        params: {
          customerName: order.customer.name,
          orderNumber: order.orderNumber,
          amount: `₹${order.totalAmount}`
        }
      });
    });

    eventBus.subscribe("logistics.dispatched", async (event: SystemEvent<any>) => {
      await this.sendNotification({
        recipient: event.payload.orderId,
        type: "SMS",
        template: "order_dispatched_dlt",
        params: {
          awb: event.payload.awbNumber,
          carrier: event.payload.carrier
        }
      });
    });
  }

  public async sendNotification(payload: {
    recipient: string;
    type: "WHATSAPP" | "SMS" | "EMAIL";
    template: string;
    params: Record<string, string>;
  }): Promise<{ success: boolean; messageId: string }> {
    const messageId = `msg_${payload.type.toLowerCase()}_${Date.now()}`;
    // Log outbound message delivery
    console.log(`[NotificationAgent] Dispatching ${payload.type} to ${payload.recipient} via template: ${payload.template}`);
    this.recordExecution();
    return { success: true, messageId };
  }
}

export const notificationAgent = new NotificationAgent();

