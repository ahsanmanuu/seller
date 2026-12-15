const http = require('http');
const fs = require('fs');
const path = require('path');

const targetLangs = ['hi', 'bn', 'te', 'ta', 'mr', 'gu', 'kn', 'ml', 'pa', 'ur', 'es', 'fr', 'de', 'ar', 'ja', 'zh-CN', 'pt', 'it', 'ru', 'ko'];

const coreKeys = [
  "Home",
  "Features",
  "Exclusive Features",
  "Themes",
  "Themes Gallery",
  "Free",
  "Live Store",
  "Live Stores & Templates",
  "Seller Portal",
  "Seller Cockpit",
  "AI Studio",
  "SuperAdmin",
  "Calculator",
  "Savings Calculator",
  "Pricing",
  "FAQ",
  "Sign In",
  "Start Free Trial",
  "Start 14-Day Free Trial",
  "Enter Seller Dashboard",
  "Launch Store",
  "All Stores (6)",
  "Live D2C Storefronts & Templates",
  "Production storefronts running with 0% commissions on SellerHub sovereign infrastructure.",
  "Select Language / भाषा चुनें",
  "Regional Settings & Currency",
  "Indian Rupee",
  "US Dollar",
  "British Pound",
  "Euro",
  "Auto-Detected",
  "Select",
  "Add to Bag",
  "Instant 1-Click UPI / RuPay Checkout",
  "Subtotal",
  "Discount",
  "Shipping",
  "Total Due",
  "Total Payable",
  "Orders",
  "Inventory",
  "Storefront",
  "Telemetry",
  "Wishlist",
  "Documentation",
  "Store Health",
  "Shiprocket Sync",
  "Terminal Support",
  "Security Vault",
  "Terminal Settings",
  "Architect storefronts that convert relentlessly.",
  "The modern autonomous e-commerce engine for ambitious independent brands and digital creators. Keep 100% of your profits with 0% platform commissions, 20 production themes, and 12 AI agents running your store on autopilot.",
  "14-day free trial",
  "No credit card required",
  "0% Extra platform tax",
  "Enter your brand name or email...",
  "World-Class Themes. Zero Design Fees. Zero Code.",
  "Engineered for Independence.",
  "Exclusive Capabilities Built to Outperform.",
  "Sub-400ms Edge Checkout",
  "12 Autonomous AI Swarm Agents",
  "20 Production-Grade Themes",
  "Omnichannel Inventory Ledger",
  "Smart Courier Auto-Allocation",
  "0% Sovereign Commission",
  "Verified",
  "Live Store",
  "6 Active",
  "All Systems Operational (99.99% Uptime)",
  "All Storefronts Live On Edge CDN",
  "0% Platform Commission",
  "Sub-400ms Bharat UPI Checkout"
];

function fetchTranslation(texts, targetLang) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ texts, targetLang });
    const req = http.request('http://127.0.0.1:3000/api/translate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve(parsed.translations || {});
        } catch (e) {
          resolve({});
        }
      });
    });
    req.on('error', () => resolve({}));
    req.write(postData);
    req.end();
  });
}

async function main() {
  console.log(`Building full multi-language dictionary for ${coreKeys.length} keys across ${targetLangs.length} languages...`);
  const finalDict = {};

  coreKeys.forEach(k => {
    finalDict[k] = {};
  });

  for (const lang of targetLangs) {
    console.log(`Translating keys to ${lang}...`);
    // Split into chunks of 25
    for (let i = 0; i < coreKeys.length; i += 25) {
      const chunk = coreKeys.slice(i, i + 25);
      const res = await fetchTranslation(chunk, lang);
      for (const [k, v] of Object.entries(res)) {
        if (v && v.trim()) {
          finalDict[k][lang] = v.trim();
        }
      }
    }
  }

  console.log('Writing updated dictionary to universal_translator.js...');
  const translatorPath = path.join('stitch-designs', 'universal_translator.js');
  let content = fs.readFileSync(translatorPath, 'utf8');

  const dictStr = JSON.stringify(finalDict, null, 4);
  const replacement = `const CLIENT_DICTIONARY = ${dictStr};`;

  content = content.replace(/const CLIENT_DICTIONARY = \{[\s\S]*?\n  \};/, replacement);
  fs.writeFileSync(translatorPath, content, 'utf8');

  console.log('Dictionary successfully built and saved!');
}

main().catch(console.error);

