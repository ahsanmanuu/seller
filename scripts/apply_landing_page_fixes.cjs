const fs = require('fs');

let content = fs.readFileSync('stitch-designs/landing_page.html', 'utf8');

// 1. Fix FAQ Accordion CSS (eliminate 12px closed height & border artifact)
const oldFaqCss = `    /* Accordion transition */
    .faq-answer {
      max-height: 0;
      overflow: hidden;
      transition: max-height 0.35s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease;
      opacity: 0;
    }
    .faq-answer.open {
      max-height: 320px;
      opacity: 1;
    }`;

const newFaqCss = `    /* Accordion transition */
    .faq-answer {
      max-height: 0;
      overflow: hidden;
      transition: max-height 0.35s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease, margin 0.35s ease, padding 0.35s ease;
      opacity: 0;
      padding-top: 0 !important;
      margin-top: 0 !important;
      border-top-width: 0 !important;
    }
    .faq-answer.open {
      max-height: 320px;
      opacity: 1;
      padding-top: 0.75rem !important;
      margin-top: 0.5rem !important;
      border-top-width: 1px !important;
    }`;

content = content.replace(oldFaqCss, newFaqCss);

// 2. Add id="agents" to Section 2 (12 Autonomous AI Agents)
content = content.replace(
  '<section class="max-w-[1440px] mx-auto px-4 sm:px-8 py-20 w-full">\n      <div class="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 mb-12">',
  '<section id="agents" class="max-w-[1440px] mx-auto px-4 sm:px-8 py-20 w-full">\n      <div class="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 mb-12">'
);

// 3. Add id="themes" to Section 3 (20 Sovereign Production Themes)
content = content.replace(
  '<section class="max-w-[1440px] mx-auto px-4 sm:px-8 py-20 w-full border-t border-black/10 dark:border-white/[0.08]">\n      <div class="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 mb-12">\n        <div class="space-y-3 max-w-2xl">\n          <span class="px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-500 text-xs font-bold uppercase tracking-wider">Template Engine</span>',
  '<section id="themes" class="max-w-[1440px] mx-auto px-4 sm:px-8 py-20 w-full border-t border-black/10 dark:border-white/[0.08]">\n      <div class="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 mb-12">\n        <div class="space-y-3 max-w-2xl">\n          <span class="px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-500 text-xs font-bold uppercase tracking-wider">Template Engine</span>'
);

// 4. Add Explore 20 Free Themes CTA button right after theme cards
const themesCtaHtml = `
      <!-- Explore Full Themes Gallery CTA -->
      <div class="mt-12 text-center">
        <a href="/themes" class="inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl text-sm font-extrabold text-white bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600 shadow-xl shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer">
          <span class="material-symbols-outlined text-lg notranslate" translate="no">palette</span>
          <span>Explore All 20 Free Production Themes Gallery</span>
          <span class="material-symbols-outlined text-lg notranslate" translate="no">arrow_forward</span>
        </a>
      </div>
    </section>`;

content = content.replace(
  '        <!-- Theme 6 -->[\\s\\S]*?<\\/div>\\s*<\\/div>\\s*<\\/section>',
  (match) => {
    return match.replace(/<\/section>$/, themesCtaHtml);
  }
);

// 5. Fix double event handler on hero forms: remove onclick="window.handleHeroStart(event)" from submit buttons inside form
content = content.replace(
  /<button type="submit" onclick="window\.handleHeroStart\(event\)" class="w-full sm:w-auto px-6 py-3\.5 rounded-xl/g,
  '<button type="submit" class="w-full sm:w-auto px-6 py-3.5 rounded-xl'
);

// 6. Update initialization to format pricing tiers according to user region/currency
const oldInit = `      // INITIALIZATION
      detectUserRegion();
      startBannerAutoplay();`;

const newInit = `      // Function to sync pricing display with active region
      function syncPricingWithRegion() {
        const pricePro = document.getElementById("price-pro-display");
        const priceEnt = document.getElementById("price-ent-display");
        const rate = currentRegion.rate || 1;
        const sym = currentRegion.symbol || "$";
        if (pricePro) pricePro.innerText = sym + (isAnnualBilling ? Math.round(22 * rate) : Math.round(29 * rate)).toLocaleString();
        if (priceEnt) priceEnt.innerText = sym + (isAnnualBilling ? Math.round(75 * rate) : Math.round(99 * rate)).toLocaleString();
      }

      // INITIALIZATION
      detectUserRegion();
      syncPricingWithRegion();
      startBannerAutoplay();`;

content = content.replace(oldInit, newInit);

// Also sync pricing when region changes in selectRegion
content = content.replace(
  'updatePricesForCurrency();',
  'updatePricesForCurrency();\n        syncPricingWithRegion();'
);

fs.writeFileSync('stitch-designs/landing_page.html', content, 'utf8');
console.log('Successfully applied all landing page fixes!');

