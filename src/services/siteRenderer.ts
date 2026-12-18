/**
 * Site Renderer: Compiles a PageDocument or SiteDocument into clean,
 * responsive, production-ready storefront markup.
 */

import { PageDocument, SectionNode, SiteDocument } from "../types/storeBuilder.js";
import { StorefrontCommerceAdapter } from "./storefrontCommerceAdapter.js";
import { RouteRegistry } from "./routeRegistry.js";

export class SiteRenderer {
  /**
   * Renders an entire PageDocument into HTML with live commerce bindings.
   */
  public static async renderPage(pageDoc: PageDocument, storeId: string, storeSlug: string = "artisancrafts"): Promise<string> {
    if (!pageDoc) {
      return `<!DOCTYPE html><html class="dark"><body class="bg-[#090D16] text-white p-8"><p>No page document available.</p></body></html>`;
    }
    const products = await StorefrontCommerceAdapter.listProducts(storeId, { limit: 8 });
    const collections = await StorefrontCommerceAdapter.listCollections(storeId);

    const renderedSections = (pageDoc.sections || [])
      .filter((sec) => sec && !sec.metadata?.hidden)
      .map((sec) => this.renderSection(sec, products, collections, storeSlug))
      .join("\n");

    return `
      <!DOCTYPE html>
      <html lang="en" class="dark">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${pageDoc.seo?.title || pageDoc.page?.title || "Storefront Preview"}</title>
        <meta name="description" content="${pageDoc.seo?.description || ""}" />
        <script src="https://cdn.tailwindcss.com"></script>
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" />
        <style>
          body { font-family: 'Plus Jakarta Sans', sans-serif; }
          .font-display { font-family: 'Space Grotesk', sans-serif; }
          .font-mono { font-family: 'JetBrains Mono', monospace; }
          [data-builder-node-id] {
            cursor: pointer;
            transition: outline 0.15s ease-in-out;
          }
          [data-builder-node-id]:hover {
            outline: 1px dashed rgba(16, 185, 129, 0.45);
            outline-offset: 1px;
          }
          [data-builder-node-id].builder-selected {
            outline: 2px solid #10b981 !important;
            outline-offset: 2px !important;
          }
        </style>
      </head>
      <body class="bg-[#090D16] text-slate-100 min-h-screen flex flex-col">
        ${renderedSections}
        <script>
          document.addEventListener('click', function(e) {
            var target = e.target.closest('[data-builder-node-id]');
            if (target) {
              var nodeId = target.getAttribute('data-builder-node-id');
              document.querySelectorAll('[data-builder-node-id]').forEach(function(el) {
                el.classList.remove('builder-selected');
              });
              target.classList.add('builder-selected');
              try {
                window.parent.postMessage({ type: 'SELECT_BUILDER_NODE', nodeId: nodeId }, '*');
              } catch (err) {}
            }
          });
        </script>
      </body>
      </html>
    `;
  }

  public static renderSection(sec: SectionNode, products: any[] = [], collections: any[] = [], storeSlug: string = "artisancrafts"): string {
    if (!sec) return "";
    const nodeId = sec.id || `node_${Date.now()}`;
    const props = sec.props || {};
    const styles = sec.styles || {};
    const isGold = styles?.colorScheme === "festive_gold" || props?.cardStyle === "festive_gold";

    switch (sec.component) {
      case "announcement_bar":
        return `
          <div data-builder-node-id="${nodeId}" class="relative z-50 bg-gradient-to-r from-orange-600 via-amber-600 to-orange-700 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between border-b border-orange-500/30">
            <div class="max-w-7xl mx-auto flex items-center gap-3 w-full justify-between">
              <span class="px-2 py-0.5 rounded-full bg-white/20 text-white font-mono text-[10px] uppercase font-bold">${props.code_text || "OFFER"}</span>
              <span class="truncate flex-1 text-center">${props.text || ""}</span>
              ${props.show_timer ? `<span class="hidden sm:inline-block font-mono bg-black/30 px-2 py-0.5 rounded text-[11px] text-amber-200">${props.timer_text || "02d : 14h : 36m"}</span>` : ""}
            </div>
          </div>
        `;

      case "hero":
        return `
          <section data-builder-node-id="${nodeId}" class="relative w-full max-w-7xl mx-auto my-6 px-4 sm:px-6">
            <div class="relative rounded-3xl overflow-hidden border border-emerald-500/30 bg-[#0e1422] p-8 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-2xl">
              <div class="lg:col-span-7 space-y-5">
                <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-wide">
                  <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>${props.eyebrow || "GI Authenticated"}</span>
                </div>
                <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white font-display tracking-tight leading-tight">${props.heading || ""}</h1>
                <p class="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">${props.body || ""}</p>
                <div class="flex flex-wrap items-center gap-3 pt-2">
                  <a href="${RouteRegistry.resolve(props.buttonTarget, storeSlug)}" class="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/20 active:scale-95">
                    ${props.buttonLabel || "Explore"}
                  </a>
                  ${props.secondaryButtonLabel ? `
                    <button class="px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/10 font-bold text-xs transition-all flex items-center gap-2">
                      <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
                      <span>${props.secondaryButtonLabel}</span>
                    </button>
                  ` : ""}
                </div>
              </div>
              <div class="lg:col-span-5 relative">
                <div class="w-full aspect-square rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-black/40">
                  <img src="${props.image || "/static/hero-studio-art.svg"}" alt="Hero Showcase" class="w-full h-full object-cover" />
                </div>
              </div>
            </div>
          </section>
        `;

      case "product_grid":
        return `
          <section data-builder-node-id="${nodeId}" class="max-w-7xl mx-auto my-12 px-4 sm:px-6 space-y-6">
            <div class="flex items-end justify-between border-b border-white/10 pb-4">
              <div>
                <h2 class="text-2xl font-bold font-display text-white">${props.heading || "Featured Products"}</h2>
                <p class="text-xs text-slate-400 mt-1">${props.subtitle || ""}</p>
              </div>
              <a href="/store/${storeSlug}#showcase" class="text-xs font-bold text-emerald-400 hover:underline flex items-center gap-1">
                <span>View All ${products.length}</span>
                <span class="material-symbols-outlined text-sm">arrow_outward</span>
              </a>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              ${products.slice(0, props.limit || 8).map((p) => `
                <article class="flex flex-col bg-[#0e1422] ${isGold ? "border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.2)]" : "border-white/10"} border rounded-2xl overflow-hidden hover:border-emerald-500/50 transition-all duration-300 group shadow-lg">
                  <div class="relative w-full aspect-square overflow-hidden bg-black/40">
                    <img src="${p.images[0]}" alt="${p.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/60 text-amber-300 border border-amber-500/30 uppercase">
                      ${p.category}
                    </span>
                  </div>
                  <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div class="flex items-center justify-between text-xs text-slate-400 mb-1">
                        <span class="text-amber-400 font-bold">★ ${p.rating}</span>
                        <span class="font-mono text-[10px] text-emerald-400 font-bold">${p.sku}</span>
                      </div>
                      <h3 class="text-sm font-bold text-white group-hover:text-emerald-400 transition-colors line-clamp-1">${p.title}</h3>
                    </div>
                    <div class="pt-3 border-t border-white/10 flex items-center justify-between">
                      <div>
                        <span class="text-base font-bold text-emerald-400 font-mono">₹${Number(p.basePrice).toLocaleString("en-IN")}</span>
                        <span class="text-xs text-slate-500 line-through ml-1.5 font-mono">₹${Number(p.mrp).toLocaleString("en-IN")}</span>
                      </div>
                      <button onclick="if(window.addStorefrontProductToCart){window.addStorefrontProductToCart('${p.id}', '${p.title}', ${p.basePrice});}" class="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all cursor-pointer">
                        Add to Cart
                      </button>
                    </div>
                  </div>
                </article>
              `).join("")}
            </div>
          </section>
        `;

      case "collection_grid":
        return `
          <section data-builder-node-id="${nodeId}" class="max-w-7xl mx-auto my-8 px-4 sm:px-6">
            <h3 class="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 mb-4">${props.heading || "CURATED CATEGORIES"}</h3>
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              ${collections.map((c) => `
                <a href="/store/${storeSlug}?cat=${c.id}" class="p-3.5 rounded-2xl bg-[#0e1422] border border-white/10 hover:border-emerald-500/50 flex flex-col items-center justify-center gap-1.5 transition-all group">
                  <span class="text-2xl">${c.icon}</span>
                  <span class="text-xs font-bold text-white group-hover:text-emerald-400">${c.name}</span>
                  <span class="text-[10px] font-mono text-slate-500">${c.skuCount} SKUs</span>
                </a>
              `).join("")}
            </div>
          </section>
        `;

      case "customer_login":
        return `
          <div data-builder-node-id="${nodeId}" class="max-w-md mx-auto my-12 p-8 rounded-3xl bg-[#0e1422] border border-white/10 shadow-2xl space-y-5">
            <h2 class="text-xl font-bold text-white">${props.title || "Customer Sign In"}</h2>
            <p class="text-xs text-slate-400">${props.subtitle || ""}</p>
            <form class="space-y-3 text-xs" onsubmit="event.preventDefault();">
              <div>
                <label class="block text-slate-300 font-bold mb-1">Email / User ID</label>
                <input type="email" value="ananya.deshmukh@craftindia.in" class="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white" />
              </div>
              <div>
                <label class="block text-slate-300 font-bold mb-1">Password</label>
                <input type="password" value="password123" class="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white" />
              </div>
              <button type="button" class="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs shadow-md">Sign In</button>
            </form>
          </div>
        `;

      case "customer_register":
        return `
          <div data-builder-node-id="${nodeId}" class="max-w-md mx-auto my-12 p-8 rounded-3xl bg-[#0e1422] border border-white/10 shadow-2xl space-y-5">
            <div class="text-center space-y-1">
              <h2 class="text-xl font-bold text-white font-display">${props.title || "Create Customer Account"}</h2>
              <p class="text-xs text-slate-400">${props.subtitle || "Join the sovereign artisan collective"}</p>
            </div>
            <form class="space-y-3 text-xs" onsubmit="event.preventDefault();">
              <div>
                <label class="block text-slate-300 font-bold mb-1">Full Name</label>
                <input type="text" placeholder="e.g. Radhika Sharma" class="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white placeholder-slate-600 focus:border-emerald-500 outline-none" />
              </div>
              <div>
                <label class="block text-slate-300 font-bold mb-1">Email Address</label>
                <input type="email" placeholder="name@example.com" class="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white placeholder-slate-600 focus:border-emerald-500 outline-none" />
              </div>
              ${props.require_phone !== false ? `
                <div>
                  <label class="block text-slate-300 font-bold mb-1">Phone Number (for UPI & Delivery OTP)</label>
                  <input type="tel" placeholder="+91 98765 43210" class="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white placeholder-slate-600 focus:border-emerald-500 outline-none" />
                </div>
              ` : ""}
              <div>
                <label class="block text-slate-300 font-bold mb-1">Password</label>
                <input type="password" placeholder="••••••••••••" class="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white placeholder-slate-600 focus:border-emerald-500 outline-none" />
              </div>
              ${props.terms_checkbox !== false ? `
                <label class="flex items-start gap-2 pt-1 text-[11px] text-slate-400 cursor-pointer">
                  <input type="checkbox" checked class="mt-0.5 rounded border-white/20 bg-black/40 text-emerald-500" />
                  <span>I agree to sovereign GI authenticity standards & privacy policy.</span>
                </label>
              ` : ""}
              <button type="submit" class="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition-all mt-2">
                Create Account
              </button>
            </form>
          </div>
        `;

      case "faq_accordion":
        const faqItems = props.items || [
          { q: "How is GI (Geographical Indication) authenticity verified?", a: "Every GI product is minted with on-chain cryptographic guild provenance and physical hologram seals verified by local master artisan clusters." },
          { q: "What are the settlement fees for Bharat UPI payments?", a: "SellerHub Bharat OS provides 0% gateway commission and instant T+0 settlement directly into artisan bank accounts." },
          { q: "What is your pan-India delivery timeframe?", a: "Expedited safe transport arrives within 48 to 72 hours with end-to-end tamper-evident physical tracking." }
        ];
        return `
          <section data-builder-node-id="${nodeId}" class="max-w-4xl mx-auto my-12 px-4 sm:px-6">
            <div class="text-center space-y-2 mb-8">
              <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                <span>${props.caption || "Direct Guild Transparency"}</span>
              </div>
              <h2 class="text-2xl sm:text-3xl font-bold font-display text-white">${props.heading || "Frequently Asked Questions"}</h2>
            </div>
            <div class="space-y-3">
              ${faqItems.map((item: any) => `
                <details class="group bg-[#0e1422] rounded-2xl border border-white/10 p-4 transition-all open:border-emerald-500/40">
                  <summary class="flex justify-between items-center font-semibold text-sm text-white cursor-pointer list-none select-none">
                    <span>${item.q}</span>
                    <span class="material-symbols-outlined text-slate-400 group-open:rotate-180 transition-transform text-sm">expand_more</span>
                  </summary>
                  <p class="text-xs text-slate-400 mt-3 pt-3 border-t border-white/5 leading-relaxed">${item.a}</p>
                </details>
              `).join("")}
            </div>
          </section>
        `;

      case "testimonials":
        const testItems = props.items || [
          { author: "Ananya Deshmukh", location: "Pune, MH", rating: 5, comment: "The Moradabad brass diya set arrived in museum-grade packaging with genuine GI certification. Outstanding quality!" },
          { author: "Vikram Malhotra", location: "New Delhi, DL", rating: 5, comment: "Direct UPI zero surcharge and instant dispatch. The artisans get 100% of the value — this is the future of Indian craft." },
          { author: "Priya Sundaram", location: "Bengaluru, KA", rating: 5, comment: "Exquisite hand-carved finish. You can feel the master craftsperson's dedication in every detail." }
        ];
        return `
          <section data-builder-node-id="${nodeId}" class="max-w-7xl mx-auto my-12 px-4 sm:px-6">
            <div class="text-center space-y-2 mb-8">
              <h2 class="text-2xl sm:text-3xl font-bold font-display text-white">${props.heading || "100% Verified Buyer Testimonials"}</h2>
              <p class="text-xs text-slate-400 max-w-xl mx-auto">${props.subheading || "Backed by on-chain RuPay and Bharat UPI escrow settlement."}</p>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
              ${testItems.map((t: any) => `
                <div class="bg-[#0e1422] rounded-2xl border border-white/10 p-6 flex flex-col justify-between gap-4">
                  <div class="space-y-3">
                    <div class="flex items-center text-amber-400 text-sm">
                      ${"★".repeat(t.rating || 5)}
                    </div>
                    <p class="text-xs text-slate-300 leading-relaxed italic">"${t.comment}"</p>
                  </div>
                  <div class="pt-4 border-t border-white/5 flex items-center justify-between text-xs">
                    <span class="font-bold text-white">${t.author}</span>
                    <span class="text-slate-500 font-mono text-[11px]">${t.location}</span>
                  </div>
                </div>
              `).join("")}
            </div>
          </section>
        `;

      case "footer":
        return `
          <footer data-builder-node-id="${nodeId}" class="mt-auto border-t border-white/10 bg-[#090D16] py-12 px-4 sm:px-6 text-xs text-slate-400">
            <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
              <div class="space-y-1">
                <div class="font-bold text-white text-sm">ArtisanCrafts by Priya</div>
                <p class="max-w-md">${props.brand_story || ""}</p>
                <div class="font-mono text-[11px] text-emerald-400">${props.gstin || ""}</div>
              </div>
              <div class="text-right space-y-2">
                <div>${props.copyright || "© 2026 SellerHub Bharat OS"}</div>
                <div class="font-mono text-emerald-500 font-bold">● UPI 0% Surcharge Guaranteed</div>
              </div>
            </div>
          </footer>
        `;

      default:
        return `<div data-builder-node-id="${nodeId}" class="p-6 my-4 max-w-7xl mx-auto rounded-2xl bg-white/5 border border-white/10 text-xs">${sec.title || sec.component || "Section"}</div>`;
    }
  }

  public static async renderSite(siteDoc: SiteDocument, storeId: string, pageIdOrSlug?: string): Promise<string> {
    if (!siteDoc || !siteDoc.pages || siteDoc.pages.length === 0) {
      return `<!DOCTYPE html><html class="dark"><body class="bg-[#090D16] text-white p-8"><p>No pages found in site document.</p></body></html>`;
    }
    let targetPage = siteDoc.pages[0];
    if (pageIdOrSlug) {
      const match = siteDoc.pages.find((p) => p && p.page && (p.page.slug === pageIdOrSlug || p.page.slug.endsWith(pageIdOrSlug) || p.page.kind === pageIdOrSlug));
      if (match) targetPage = match;
    }
    return this.renderPage(targetPage, storeId);
  }
}

export const siteRenderer = SiteRenderer;

