import { BaseAgent } from "./BaseAgent.js";
import { eventBus, SystemEvent } from "../events/eventBus.js";
import { db } from "../db/database.js";
import { Order } from "../db/schema.js";

export class FinanceAgent extends BaseAgent {
  public readonly name = "FinanceAgent";
  public readonly displayName = "Finance & GST Agent (IRN Invoices & Escrow)";

  public initialize(): void {
    eventBus.subscribe("order.confirmed", async (event: SystemEvent<{ order: Order }>) => {
      await this.generateGstInvoice(event.payload.order);
    });
  }

  public async generateGstInvoice(order: Order): Promise<Order> {
    const config = this.getConfig(order.storeId);
    if (!config.enabled) return order;

    const store = db.stores.find((s) => s.id === order.storeId);
    const storeState = "Rajasthan"; // Origin state for default seller
    const customerState = order.customer.state || "Maharashtra";

    const isIntraState = storeState.toLowerCase() === customerState.toLowerCase();
    const gstRate = 18; // 18% standard for handicraft metal/brassware
    const taxableValue = Math.round((order.totalAmount / (1 + gstRate / 100)) * 100) / 100;
    const totalGst = Math.round((order.totalAmount - taxableValue) * 100) / 100;

    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    if (isIntraState) {
      cgst = Math.round((totalGst / 2) * 100) / 100;
      sgst = Math.round((totalGst / 2) * 100) / 100;
    } else {
      igst = totalGst;
    }

    const invoiceNum = `INV-2024-${order.orderNumber.replace(/[^0-9]/g, "") || Math.floor(1000 + Math.random() * 9000)}`;
    const mockIrn = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("");

    order.gstInvoice = {
      invoiceNumber: invoiceNum,
      irn: mockIrn,
      cgst,
      sgst,
      igst,
      generatedAt: new Date().toISOString()
    };

    db.save();
    this.recordExecution(order.storeId);

    await eventBus.publish("finance.invoice_generated", {
      orderId: order.id,
      invoiceNumber: invoiceNum,
      irn: mockIrn,
      taxableValue,
      totalGst
    }, this.name);

    return order;
  }

  public calculatePayout(grossSales: number, commissionPercent = 2.5): {
    grossSales: number;
    platformCommission: number;
    tcsGst: number;
    tdsIncomeTax: number;
    netSellerPayout: number;
  } {
    const platformCommission = Math.round((grossSales * (commissionPercent / 100)) * 100) / 100;
    const tcsGst = Math.round((grossSales * 0.01) * 100) / 100; // 1% GST TCS under Sec 52
    const tdsIncomeTax = Math.round((grossSales * 0.01) * 100) / 100; // 1% TDS under Sec 194-O
    const netSellerPayout = Math.round((grossSales - platformCommission - tcsGst - tdsIncomeTax) * 100) / 100;

    return {
      grossSales,
      platformCommission,
      tcsGst,
      tdsIncomeTax,
      netSellerPayout
    };
  }
}

export const financeAgent = new FinanceAgent();

