import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface FreeResource {
  id: string;
  category: string;
  name: string;
  url: string;
  description: string;
  highlights: string[];
}

export interface FreeDevCatalog {
  source: string;
  indexedAt: string;
  totalResources: number;
  categoryCount: number;
  categories: Record<string, number>;
  resources: FreeResource[];
}

class FreeForDevService {
  private catalog: FreeDevCatalog | null = null;
  private readonly jsonPath = path.resolve(__dirname, "../../data/free-resources.json");
  private readonly mdPath = path.resolve(__dirname, "../../free-for-dev/README.md");

  constructor() {
    this.loadCatalog();
  }

  public loadCatalog(): FreeDevCatalog {
    if (this.catalog) {
      return this.catalog;
    }

    // Try reading pre-built JSON
    if (fs.existsSync(this.jsonPath)) {
      try {
        const raw = fs.readFileSync(this.jsonPath, "utf-8");
        this.catalog = JSON.parse(raw);
        return this.catalog!;
      } catch (err) {
        console.warn("Failed to parse free-resources.json, falling back to README.md parser:", err);
      }
    }

    // Fallback: parse README.md
    if (fs.existsSync(this.mdPath)) {
      this.catalog = this.parseMarkdownFile(this.mdPath);
      // Cache to JSON
      try {
        const dataDir = path.dirname(this.jsonPath);
        if (!fs.existsSync(dataDir)) {
          fs.mkdirSync(dataDir, { recursive: true });
        }
        fs.writeFileSync(this.jsonPath, JSON.stringify(this.catalog, null, 2), "utf-8");
      } catch (writeErr) {
        console.warn("Could not write cached json:", writeErr);
      }
      return this.catalog;
    }

    // Fallback empty catalog
    this.catalog = {
      source: "https://github.com/ripienaar/free-for-dev",
      indexedAt: new Date().toISOString(),
      totalResources: 0,
      categoryCount: 0,
      categories: {},
      resources: [],
    };
    return this.catalog;
  }

  public parseMarkdownFile(filePath: string): FreeDevCatalog {
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split(/\r?\n/);

    let started = false;
    let currentCat = "";
    const categories: Record<string, number> = {};
    const allServices: FreeResource[] = [];
    let currentService: FreeResource | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith("## ")) {
        started = true;
        currentCat = line.replace("## ", "").trim();
        if (!categories[currentCat]) {
          categories[currentCat] = 0;
        }
        currentService = null;
        continue;
      }
      if (!started) continue;

      const topMatch = line.match(/^\s{0,3}\*\s*\[([^\]]+)\]\(([^)]+)\)(.*)/);
      if (topMatch) {
        const desc = topMatch[3].replace(/^[\s\-–—:]+/, "").trim();
        currentService = {
          id: `res_${allServices.length + 1}`,
          category: currentCat,
          name: topMatch[1].trim(),
          url: topMatch[2].trim(),
          description: desc,
          highlights: [],
        };
        allServices.push(currentService);
        categories[currentCat] = (categories[currentCat] || 0) + 1;
        continue;
      }

      const subMatch = line.match(/^\s{4,8}\*\s*(.*)/);
      if (subMatch && currentService) {
        currentService.highlights.push(subMatch[1].trim());
      }
    }

    return {
      source: "https://github.com/ripienaar/free-for-dev",
      indexedAt: new Date().toISOString(),
      totalResources: allServices.length,
      categoryCount: Object.keys(categories).length,
      categories,
      resources: allServices,
    };
  }

  public search(query?: string, category?: string, limit: number = 20, offset: number = 0) {
    const catalog = this.loadCatalog();
    let results = catalog.resources;

    if (category && category.trim().length > 0) {
      const catLower = category.toLowerCase().trim();
      results = results.filter((r) => r.category.toLowerCase().includes(catLower));
    }

    if (query && query.trim().length > 0) {
      const qLower = query.toLowerCase().trim();
      results = results.filter(
        (r) =>
          r.name.toLowerCase().includes(qLower) ||
          r.description.toLowerCase().includes(qLower) ||
          r.category.toLowerCase().includes(qLower) ||
          r.highlights.some((h) => h.toLowerCase().includes(qLower))
      );
    }

    const total = results.length;
    const paginated = results.slice(offset, offset + limit);

    return {
      total,
      limit,
      offset,
      hasMore: offset + limit < total,
      resources: paginated,
    };
  }

  public getCategories() {
    const catalog = this.loadCatalog();
    return {
      totalCategories: catalog.categoryCount,
      categories: catalog.categories,
    };
  }

  public getRecommendedVpsStack() {
    const catalog = this.loadCatalog();
    // Curated high-impact free tiers mapped directly to SellerHub's lightweight architecture
    const recommendations = [
      {
        layer: "Generative AI & Reasoning",
        preferred: "Google AI Studio (Gemini 2.5 Flash / Flash Lite)",
        url: "https://aistudio.google.com/",
        freeTierDetails: "Free access to Gemini models with high RPM limits, free API keys for agents.",
        match: catalog.resources.find((r) => r.name.includes("Google AI Studio")),
      },
      {
        layer: "Serverless Database (Postgres)",
        preferred: "Neon / Supabase",
        url: "https://neon.tech",
        freeTierDetails: "Free serverless PostgreSQL with branchable storage and zero cold-start fee.",
        match: catalog.resources.find((r) => r.name.toLowerCase().includes("neon")),
      },
      {
        layer: "Object & Media Storage",
        preferred: "Cloudflare R2 / Backblaze B2",
        url: "https://www.cloudflare.com/products/r2/",
        freeTierDetails: "10GB free storage, $0 egress fees. Ideal for product image hosting.",
        match: catalog.resources.find((r) => r.name.toLowerCase().includes("cloudflare")),
      },
      {
        layer: "Transactional Email & SMS",
        preferred: "Brevo / Resend",
        url: "https://www.brevo.com/",
        freeTierDetails: "300 emails/day free forever on Brevo; 3,000 emails/month on Resend.",
        match: catalog.resources.find((r) => r.name.toLowerCase().includes("brevo")),
      },
      {
        layer: "Search Engine & Vector Discovery",
        preferred: "Meilisearch (self-hosted) / Algolia Free Tier",
        url: "https://www.meilisearch.com/",
        freeTierDetails: "Ultra-fast typo-tolerant search indexing under 40MB RAM.",
        match: catalog.resources.find((r) => r.name.toLowerCase().includes("algolia")),
      },
      {
        layer: "Uptime & Health Monitoring",
        preferred: "Uptime Kuma / Better Stack",
        url: "https://betterstack.com/",
        freeTierDetails: "Free heartbeat pings, latency alerts, and incident response.",
        match: catalog.resources.find((r) => r.name.toLowerCase().includes("better stack")),
      },
    ];

    return recommendations;
  }
}

export const freeForDevService = new FreeForDevService();

