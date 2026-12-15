import { Router } from "express";
import { freeForDevService } from "../utils/freeForDevParser.js";

export const freeResourceRouter = Router();

// GET /api/free-resources - Search and filter 1,299+ free-tier developer tools
freeResourceRouter.get("/", (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q : undefined;
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  const limit = Math.min(parseInt(String(req.query.limit || "20"), 10) || 20, 100);
  const offset = Math.max(parseInt(String(req.query.offset || "0"), 10) || 0, 0);

  const result = freeForDevService.search(query, category, limit, offset);
  res.json({
    status: "SUCCESS",
    ...result,
  });
});

// GET /api/free-resources/categories - List all categories with counts
freeResourceRouter.get("/categories", (req, res) => {
  const categories = freeForDevService.getCategories();
  res.json({
    status: "SUCCESS",
    ...categories,
  });
});

// GET /api/free-resources/recommendations - Curated zero-cost stack for SellerHub VPS
freeResourceRouter.get("/recommendations", (req, res) => {
  const recommendations = freeForDevService.getRecommendedVpsStack();
  res.json({
    status: "SUCCESS",
    architectureTier: "Zero-Cost VPS Hybrid (Hetzner / Contabo / Free Cloud)",
    recommendations,
  });
});

// GET /api/free-resources/:id - Get specific resource by ID
freeResourceRouter.get("/:id", (req, res) => {
  const id = req.params.id;
  const catalog = freeForDevService.loadCatalog();
  const resource = catalog.resources.find((r) => r.id === id);

  if (!resource) {
    return res.status(404).json({
      status: "ERROR",
      message: `Resource with id '${id}' not found.`,
    });
  }

  res.json({
    status: "SUCCESS",
    resource,
  });
});

