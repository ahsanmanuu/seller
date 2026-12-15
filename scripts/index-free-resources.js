#!/usr/bin/env node

/**
 * Parses free-for-dev/README.md and builds data/free-resources.json
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rootDir = path.resolve(__dirname, "..");
const mdPath = path.join(rootDir, "free-for-dev", "README.md");
const dataDir = path.join(rootDir, "data");
const jsonPath = path.join(dataDir, "free-resources.json");

if (!fs.existsSync(mdPath)) {
  console.error("❌ free-for-dev/README.md not found. Ensure repository is cloned.");
  process.exit(1);
}

const content = fs.readFileSync(mdPath, "utf-8");
const lines = content.split(/\r?\n/);

let started = false;
let currentCat = "";
const categories = {};
const allServices = [];
let currentService = null;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.startsWith("## ")) {
    started = true;
    currentCat = line.replace("## ", "").trim();
    if (!categories[currentCat]) categories[currentCat] = 0;
    currentService = null;
    continue;
  }
  if (!started) continue;

  const topMatch = line.match(/^\s{0,3}\*\s*\[([^\]]+)\]\(([^)]+)\)(.*)/);
  if (topMatch) {
    let desc = topMatch[3].replace(/^[\s\-–—:]+/, "").trim();
    currentService = {
      id: "res_" + (allServices.length + 1),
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

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const payload = {
  source: "https://github.com/ripienaar/free-for-dev",
  indexedAt: new Date().toISOString(),
  totalResources: allServices.length,
  categoryCount: Object.keys(categories).length,
  categories,
  resources: allServices,
};

fs.writeFileSync(jsonPath, JSON.stringify(payload, null, 2), "utf-8");
console.log(`✓ Successfully indexed ${allServices.length} free developer services across ${Object.keys(categories).length} categories.`);
console.log(`📁 Saved to: ${jsonPath}`);

