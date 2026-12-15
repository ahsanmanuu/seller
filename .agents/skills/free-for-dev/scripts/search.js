#!/usr/bin/env node

/**
 * CLI Search Utility for Free Developer Resources (free-for-dev)
 * Usage:
 *   node search.js <query>
 *   node search.js --category "Email"
 *   node search.js "postgres" --category "Managed Data Services" --limit 5
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Paths
const jsonPath = path.resolve(__dirname, "../../../../data/free-resources.json");
const readmePath = path.resolve(__dirname, "../../../../free-for-dev/README.md");

function loadCatalog() {
  if (fs.existsSync(jsonPath)) {
    try {
      return JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
    } catch (e) {
      // ignore
    }
  }

  // Parse directly from README if needed
  if (!fs.existsSync(readmePath)) {
    console.error("❌ Catalog not found. Run ./scripts/install.sh first.");
    process.exit(1);
  }

  const content = fs.readFileSync(readmePath, "utf-8");
  const lines = content.split(/\r?\n/);
  let started = false;
  let currentCat = "";
  const allServices = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("## ")) {
      started = true;
      currentCat = line.replace("## ", "").trim();
      continue;
    }
    if (!started) continue;

    const topMatch = line.match(/^\s{0,3}\*\s*\[([^\]]+)\]\(([^)]+)\)(.*)/);
    if (topMatch) {
      const desc = topMatch[3].replace(/^[\s\-–—:]+/, "").trim();
      allServices.push({
        category: currentCat,
        name: topMatch[1].trim(),
        url: topMatch[2].trim(),
        description: desc,
        highlights: [],
      });
    }
  }

  return {
    source: "https://github.com/ripienaar/free-for-dev",
    totalResources: allServices.length,
    resources: allServices,
  };
}

// Parse command line arguments
const args = process.argv.slice(2);
let query = "";
let category = "";
let limit = 10;

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--category" || arg === "-c") {
    category = args[++i] || "";
  } else if (arg === "--limit" || arg === "-l") {
    limit = parseInt(args[++i], 10) || 10;
  } else if (!arg.startsWith("-")) {
    query = (query ? query + " " : "") + arg;
  }
}

const catalog = loadCatalog();
let results = catalog.resources;

if (category) {
  const catLower = category.toLowerCase();
  results = results.filter((r) => r.category.toLowerCase().includes(catLower));
}

if (query) {
  const qLower = query.toLowerCase();
  results = results.filter(
    (r) =>
      r.name.toLowerCase().includes(qLower) ||
      r.description.toLowerCase().includes(qLower) ||
      r.category.toLowerCase().includes(qLower) ||
      (r.highlights && r.highlights.some((h) => h.toLowerCase().includes(qLower)))
  );
}

console.log(`\n🔍 Free-for-Dev Search: Found ${results.length} result(s) (showing top ${Math.min(limit, results.length)})`);
if (query) console.log(`   Query: "${query}"`);
if (category) console.log(`   Category: "${category}"`);
console.log("─".repeat(70));

results.slice(0, limit).forEach((r, idx) => {
  console.log(`\x1b[36m[${idx + 1}] ${r.name}\x1b[0m \x1b[90m(${r.category})\x1b[0m`);
  console.log(`    🔗 ${r.url}`);
  if (r.description) {
    console.log(`    ℹ️  ${r.description}`);
  }
  if (r.highlights && r.highlights.length > 0) {
    r.highlights.slice(0, 3).forEach((h) => {
      console.log(`       • ${h}`);
    });
  }
  console.log("");
});
