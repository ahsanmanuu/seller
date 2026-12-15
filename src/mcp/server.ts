import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { db } from "../db/database.js";
import { orchestrator } from "../agents/AgentOrchestrator.js";
import { productAgent } from "../agents/ProductAgent.js";
import { orderAgent } from "../agents/OrderAgent.js";
import { logisticsAgent } from "../agents/LogisticsAgent.js";
import { financeAgent } from "../agents/FinanceAgent.js";
import { socialMediaAgent } from "../agents/SocialMediaAgent.js";
import { supportAgent } from "../agents/SupportAgent.js";
import { cartAgent } from "../agents/CartAgent.js";

// Initialize all agents
orchestrator.initializeAll();

const server = new Server(
  {
    name: "sellerhub-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

// 1. List Available MCP Tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "sellerhub_list_stores",
        description: "List all merchant stores active on SellerHub.",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "sellerhub_get_store_metrics",
        description: "Get real-time sales, order, and lead metrics for a specific seller store.",
        inputSchema: {
          type: "object",
          properties: {
            storeId: { type: "string", description: "ID of the store (e.g. store_artisan_01)" },
          },
          required: ["storeId"],
        },
      },
      {
        name: "sellerhub_generate_product_seo",
        description: "Invoke the Product Agent to generate SEO titles, descriptions, and vernacular copy for a product.",
        inputSchema: {
          type: "object",
          properties: {
            title: { type: "string" },
            category: { type: "string" },
            storeId: { type: "string" },
          },
          required: ["title", "category"],
        },
      },
      {
        name: "sellerhub_calculate_gst_invoice",
        description: "Invoke the Finance Agent to calculate Indian GST (CGST/SGST/IGST) and generate e-invoice schemas.",
        inputSchema: {
          type: "object",
          properties: {
            amount: { type: "number", description: "Total order amount in INR" },
            customerState: { type: "string", description: "Destination state in India" },
          },
          required: ["amount", "customerState"],
        },
      },
      {
        name: "sellerhub_ingest_social_lead",
        description: "Capture and score an inbound lead from WhatsApp, Instagram, Facebook, or LinkedIn.",
        inputSchema: {
          type: "object",
          properties: {
            channel: { type: "string", enum: ["WHATSAPP", "INSTAGRAM", "FACEBOOK", "LINKEDIN"] },
            customerName: { type: "string" },
            query: { type: "string" },
            storeId: { type: "string" },
          },
          required: ["channel", "customerName", "query"],
        },
      },
      {
        name: "sellerhub_ask_support_agent",
        description: "Query the 24/7 store support chatbot using RAG over product catalog.",
        inputSchema: {
          type: "object",
          properties: {
            storeId: { type: "string" },
            question: { type: "string" },
          },
          required: ["storeId", "question"],
        },
      },
      {
        name: "sellerhub_get_agent_telemetry",
        description: "Inspect the status, invocation counts, and health of all 12 autonomous AI agents.",
        inputSchema: { type: "object", properties: {} },
      },
    ],
  };
});

// 2. Handle MCP Tool Execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "sellerhub_list_stores": {
      return {
        content: [{ type: "text", text: JSON.stringify(db.stores, null, 2) }],
      };
    }

    case "sellerhub_get_store_metrics": {
      const storeId = (args as any)?.storeId;
      const store = db.stores.find((s) => s.id === storeId);
      const orders = db.orders.filter((o) => o.storeId === storeId);
      const leads = db.leads.filter((l) => l.storeId === storeId);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ store, activeOrders: orders.length, leadsCount: leads.length }, null, 2),
          },
        ],
      };
    }

    case "sellerhub_generate_product_seo": {
      const { title, category, storeId } = args as any;
      const dummyProd: any = {
        id: "temp_" + Date.now(),
        storeId: storeId || "store_artisan_01",
        title,
        category,
        tags: [],
      };
      const result = await productAgent.enrichProduct(dummyProd);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }

    case "sellerhub_calculate_gst_invoice": {
      const { amount, customerState } = args as any;
      const dummyOrder: any = {
        id: "temp_ord",
        orderNumber: "TEMP-101",
        storeId: "store_artisan_01",
        totalAmount: amount,
        customer: { state: customerState },
      };
      const result = await financeAgent.generateGstInvoice(dummyOrder);
      return {
        content: [{ type: "text", text: JSON.stringify(result.gstInvoice, null, 2) }],
      };
    }

    case "sellerhub_ingest_social_lead": {
      const { channel, customerName, query, storeId } = args as any;
      const lead = await socialMediaAgent.ingestLead({
        storeId: storeId || "store_artisan_01",
        channel,
        customerName,
        query,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(lead, null, 2) }],
      };
    }

    case "sellerhub_ask_support_agent": {
      const { storeId, question } = args as any;
      const answer = await supportAgent.answerCustomerQuery(storeId || "store_artisan_01", question);
      return {
        content: [{ type: "text", text: JSON.stringify(answer, null, 2) }],
      };
    }

    case "sellerhub_get_agent_telemetry": {
      const telemetry = orchestrator.getAgentSummary("store_artisan_01");
      return {
        content: [{ type: "text", text: JSON.stringify(telemetry, null, 2) }],
      };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

// Run with standard stdio transport for Antigravity / Gemini CLI connection
export async function runMcpServer() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("SellerHub MCP Server running on stdio.");
}

if (process.argv[1]?.includes("server.ts") || process.argv[1]?.includes("mcp")) {
  runMcpServer().catch((err) => {
    console.error("Fatal error starting SellerHub MCP Server:", err);
    process.exit(1);
  });
}

