import { BaseAgent } from "./BaseAgent.js";
import { eventBus } from "../events/eventBus.js";
import { notificationAgent } from "./NotificationAgent.js";

export class CartAgent extends BaseAgent {
  public readonly name = "CartAgent";
  public readonly displayName = "Cart Recovery Agent (WhatsApp & SMS)";

  public initialize(): void {}

  public async triggerRecoveryWorkflow(cartData: {
    storeId: string;
    customerName: string;
    customerPhone: string;
    cartValue: number;
    itemsSummary: string;
  }): Promise<{ stage: number; message: string; discountCodeApplied: string }> {
    const config = this.getConfig(cartData.storeId);
    if (!config.enabled) {
      return { stage: 0, message: "Cart Agent disabled", discountCodeApplied: "" };
    }

    // Check silent hours in IST: 10 PM (22:00) to 8 AM (08:00)
    const currentHourUtc = new Date().getUTCHours();
    const currentHourIst = (currentHourUtc + 5.5) % 24;
    const isSilentHours = currentHourIst >= 22 || currentHourIst < 8;

    const discountCode = "NAMASTE5";
    const message = `Namaste ${cartData.customerName}! You left ${cartData.itemsSummary} in your cart at ArtisanCrafts. Complete your order today with code ${discountCode} for an extra 5% off + Free Express Shipping!`;

    if (!isSilentHours) {
      await notificationAgent.sendNotification({
        recipient: cartData.customerPhone,
        type: "WHATSAPP",
        template: "cart_recovery_step1",
        params: {
          customerName: cartData.customerName,
          items: cartData.itemsSummary,
          code: discountCode
        }
      });
    }

    this.recordExecution(cartData.storeId);
    await eventBus.publish("cart.recovered_nudge_sent", {
      phone: cartData.customerPhone,
      discountCode,
      cartValue: cartData.cartValue
    }, this.name);

    return { stage: 1, message, discountCodeApplied: discountCode };
  }
}

export const cartAgent = new CartAgent();

