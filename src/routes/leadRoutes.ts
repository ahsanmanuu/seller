import { Router } from "express";
import { socialMediaAgent } from "../agents/SocialMediaAgent.js";
import { eventBus } from "../events/eventBus.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { whatsappInboundSchema, metaAdsLeadSchema } from "../schemas/ingestionSchemas.js";
import { IdempotencyService } from "../services/idempotencyService.js";
import {
  webhookSignatureMiddleware,
  verifyWhatsAppChallenge,
} from "../security/webhookSignature.js";
import { db } from "../db/database.js";
import type { Order } from "../db/schema.js";
import { logger } from "../observability/logger.js";

export const leadRouter = Router();

function webhookStoreId(body: any): string {
  return String(
    body?.storeId ||
      body?.payload?.payment?.entity?.notes?.storeId ||
      body?.payload?.payment?.entity?.notes?.store_id ||
      body?.note_attributes?.find?.((entry: any) => entry.name === "storeId")?.value ||
      "store_artisan_01"
  );
}

function findOrderForWebhook(body: any): Order | undefined {
  const orderId = body?.orderId || body?.order_id || body?.payload?.payment?.entity?.notes?.orderId;
  const orderNumber = body?.orderNumber || body?.order_number || body?.name;
  const awbNumber = body?.awb || body?.awb_number || body?.awbNumber;

  return db.orders.find((order) => {
    if (orderId && (order.id === orderId || order.orderNumber === orderId)) return true;
    if (orderNumber && order.orderNumber === orderNumber) return true;
    if (awbNumber && order.logistics?.awbNumber === awbNumber) return true;
    return false;
  });
}

function mapCarrierStatus(raw: string): Order["orderStatus"] | null {
  const status = String(raw || "").toLowerCase();
  if (status.includes("delivered")) return "DELIVERED";
  if (status.includes("out for delivery")) return "OUT_FOR_DELIVERY";
  if (status.includes("rto")) return "RTO_INITIATED";
  if (status.includes("in transit") || status.includes("picked") || status.includes("shipped")) return "SHIPPED";
  if (status.includes("cancel")) return "CANCELLED";
  return null;
}

// GET /api/webhooks/whatsapp - Meta webhook verification challenge
leadRouter.get("/whatsapp", (req, res) => verifyWhatsAppChallenge(req, res));

// POST /api/webhooks/whatsapp - Idempotent WhatsApp Inbound Message Handler
leadRouter.post(
  "/whatsapp",
  webhookSignatureMiddleware("whatsapp"),
  validateRequest({ body: whatsappInboundSchema }),
  async (req, res) => {
  try {
    const body = req.body;
    const eventId = IdempotencyService.deriveEventId("whatsapp", body, body.entry?.[0]?.id || body.messageId);
    const storeId = body.storeId || "store_artisan_01";

    const { alreadyProcessed, result } = await IdempotencyService.executeIdempotent(
      "whatsapp",
      eventId,
      body,
      storeId,
      async () => {
        const customerName = body.entry?.[0]?.changes?.[0]?.value?.contacts?.[0]?.profile?.name || body.customerName || "WhatsApp Buyer";
        const customerPhone = body.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.from || body.customerPhone || "+919876543210";
        const query = body.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.text?.body || body.query || "Inquired about Diwali products";

        const lead = await socialMediaAgent.ingestLead({
          storeId,
          channel: "WHATSAPP",
          customerName,
          customerPhone,
          query,
        });

        return { lead, eventId };
      }
    );

    return res.json({ success: true, alreadyProcessed, lead: result.lead, eventId });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/webhooks/meta-ads - Idempotent Meta Ads Lead Gen Handler
leadRouter.post(
  "/meta-ads",
  webhookSignatureMiddleware("meta_ads"),
  validateRequest({ body: metaAdsLeadSchema }),
  async (req, res) => {
  try {
    const body = req.body;
    const eventId = IdempotencyService.deriveEventId("meta_ads", body, body.formId || body.leadId);
    const storeId = body.storeId || "store_artisan_01";

    const { alreadyProcessed, result } = await IdempotencyService.executeIdempotent(
      "meta_ads",
      eventId,
      body,
      storeId,
      async () => {
        const lead = await socialMediaAgent.ingestLead({
          storeId,
          channel: "FACEBOOK",
          customerName: body.customerName || "Meta Lead Ad Prospect",
          customerPhone: body.customerPhone,
          query: body.query || "Submitted lead ad form for festive handcrafted collection",
        });
        return { lead, eventId };
      }
    );

    return res.json({ success: true, alreadyProcessed, lead: result.lead, eventId });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/webhooks/linkedin - Idempotent LinkedIn B2B Ingestion
leadRouter.post("/linkedin", webhookSignatureMiddleware("linkedin"), async (req, res) => {
  try {
    const body = req.body;
    const eventId = IdempotencyService.deriveEventId("custom", body);
    const storeId = body.storeId || "store_artisan_01";

    const { alreadyProcessed, result } = await IdempotencyService.executeIdempotent(
      "custom",
      eventId,
      body,
      storeId,
      async () => {
        const lead = await socialMediaAgent.ingestLead({
          storeId,
          channel: "LINKEDIN",
          customerName: body.customerName || "LinkedIn B2B Buyer",
          customerHandle: body.customerHandle || "in/corporate-client",
          query: body.query || "Corporate festive gifting bulk procurement inquiry",
        });
        return { lead, eventId };
      }
    );

    return res.json({ success: true, alreadyProcessed, lead: result.lead, eventId });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/webhooks/razorpay - Payment capture webhook (HMAC verified)
leadRouter.post("/razorpay", webhookSignatureMiddleware("razorpay"), async (req, res) => {
  try {
    const body = req.body || {};
    const payment = body.payload?.payment?.entity || {};
    const storeId = webhookStoreId(body);
    const eventId = IdempotencyService.deriveEventId("razorpay", body, body.event_id || payment.id);

    const { alreadyProcessed, result } = await IdempotencyService.executeIdempotent(
      "razorpay",
      eventId,
      body,
      storeId,
      async () => {
        const order = findOrderForWebhook(body);
        if (order && ["captured", "authorized"].includes(payment.status)) {
          order.paymentStatus = "PAID";
          if (order.orderStatus === "PENDING") order.orderStatus = "CONFIRMED";
          await db.save();
          await eventBus.publish("order:paid", { orderId: order.id, storeId: order.storeId, paymentId: payment.id }, "razorpay_webhook");
        }
        return { eventId, orderId: order?.id, paymentStatus: payment.status || "unknown" };
      }
    );

    return res.json({ success: true, alreadyProcessed, ...result });
  } catch (err: any) {
    logger.error("Razorpay webhook failed", { error: err?.message });
    return res.status(500).json({ success: false, error: "Webhook processing failed" });
  }
});

// POST /api/webhooks/shopify - Shopify order lifecycle webhook (base64 HMAC verified)
leadRouter.post("/shopify", webhookSignatureMiddleware("shopify"), async (req, res) => {
  try {
    const body = req.body || {};
    const topic = String(req.headers["x-shopify-topic"] || "unknown");
    const storeId = webhookStoreId(body);
    const eventId = IdempotencyService.deriveEventId(
      "shopify",
      body,
      String(req.headers["x-shopify-event-id"] || "") || body.id
    );

    const { alreadyProcessed, result } = await IdempotencyService.executeIdempotent(
      "shopify",
      eventId,
      body,
      storeId,
      async () => {
        const order = findOrderForWebhook(body);
        if (order && topic === "orders/paid") {
          order.paymentStatus = "PAID";
          await db.save();
          await eventBus.publish("order:paid", { orderId: order.id, storeId: order.storeId, source: "shopify" }, "shopify_webhook");
        }
        return { eventId, topic, orderId: order?.id };
      }
    );

    return res.json({ success: true, alreadyProcessed, ...result });
  } catch (err: any) {
    logger.error("Shopify webhook failed", { error: err?.message });
    return res.status(500).json({ success: false, error: "Webhook processing failed" });
  }
});

// POST /api/webhooks/shiprocket - Shipment tracking webhook (HMAC verified)
leadRouter.post("/shiprocket", webhookSignatureMiddleware("shiprocket"), async (req, res) => {
  try {
    const body = req.body || {};
    const order = findOrderForWebhook(body);
    const storeId = order?.storeId || webhookStoreId(body);
    const eventId = IdempotencyService.deriveEventId(
      "shiprocket",
      body,
      body.event_id || `${body.shipment_id || body.awb || "shipment"}:${body.current_status || body.status || "update"}`
    );

    const { alreadyProcessed, result } = await IdempotencyService.executeIdempotent(
      "shiprocket",
      eventId,
      body,
      storeId,
      async () => {
        const mapped = mapCarrierStatus(body.current_status || body.status || body.shipment_status);
        if (order?.logistics) {
          if (mapped) order.orderStatus = mapped;
          order.logistics.status = String(body.current_status || body.status || order.logistics.status || "IN_TRANSIT");
          if (body.location || body.current_location) {
            order.logistics.currentLocation = String(body.location || body.current_location);
          }
          if (mapped === "DELIVERED" && !order.logistics.deliveredAt) {
            order.logistics.deliveredAt = new Date().toISOString();
          }
          await db.save();
          if (mapped) {
            await eventBus.publish("order:status_updated", {
              orderId: order.id,
              storeId: order.storeId,
              status: order.orderStatus,
              awbNumber: order.logistics.awbNumber,
            }, "shiprocket_webhook");
          }
        }
        return { eventId, orderId: order?.id, status: order?.orderStatus };
      }
    );

    return res.json({ success: true, alreadyProcessed, ...result });
  } catch (err: any) {
    logger.error("Shiprocket webhook failed", { error: err?.message });
    return res.status(500).json({ success: false, error: "Webhook processing failed" });
  }
});

// GET /api/events/recent
leadRouter.get("/recent-events", (req, res) => {
  const limit = parseInt(req.query.limit as string, 10) || 50;
  res.json({ success: true, events: eventBus.getRecentEvents(limit) });
});

