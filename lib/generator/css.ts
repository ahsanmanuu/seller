import fs from 'fs';
import path from 'path';
import { Theme } from '../schemas/blueprint';
import { generateThemeCssVariables } from '../theme/inheritance';
import { sanitizeCss } from '../security/sanitize';

/**
 * Generates standalone CSS stylesheet for the published storefront.
 * Uses CSS variables derived from the theme and includes complete standalone styles.
 */
export function generateStoreCss(theme: Theme, customCss?: string): string {
  const cssVars = generateThemeCssVariables(theme);
  const varsBlock = Object.entries(cssVars)
    .map(([key, val]) => `  ${key}: ${val};`)
    .join('\n');

  const isLightModeTheme = (theme as any)?.mode === 'light';
  const rawBg = String(theme?.colors?.background || '').trim();
  const rawSurface = String(theme?.colors?.surface || '').trim();
  const rawText = String(theme?.colors?.text || '').trim();
  const rawMuted = String(theme?.colors?.muted || '').trim();
  const rawBorder = String(theme?.colors?.border || '').trim();

  const resolvedLightBg = isLightModeTheme && rawBg && rawBg.toUpperCase() !== '#090D16' ? rawBg : '#F8FAFC';
  const resolvedLightSurface = isLightModeTheme && rawSurface && rawSurface.toUpperCase() !== '#0F172A' ? rawSurface : '#FFFFFF';
  const resolvedLightText = isLightModeTheme && rawText && rawText.toUpperCase() !== '#F8FAFC' ? rawText : '#0F172A';
  const resolvedLightMuted = isLightModeTheme && rawMuted && rawMuted.toUpperCase() !== '#94A3B8' ? rawMuted : '#64748B';
  const resolvedLightBorder = isLightModeTheme && rawBorder && rawBorder.toUpperCase() !== '#1E293B' ? rawBorder : '#E2E8F0';
  const resolvedLightHeading = theme?.colors?.headingColor || resolvedLightText;

  const resolvedDarkBg = !isLightModeTheme && rawBg && !['#F8FAFC', '#FAF7F2', '#FFFFFF', '#FDFBF7'].includes(rawBg.toUpperCase()) ? rawBg : '#090D16';
  const resolvedDarkSurface = !isLightModeTheme && rawSurface && !['#FFFFFF', '#F8FAFC', '#F1F5F9'].includes(rawSurface.toUpperCase()) ? rawSurface : '#0F172A';
  const resolvedDarkText = !isLightModeTheme && rawText && !['#0F172A', '#090D16', '#1C1917'].includes(rawText.toUpperCase()) ? rawText : '#F8FAFC';
  const resolvedDarkMuted = !isLightModeTheme && rawMuted && !['#64748B', '#475569', '#78716C'].includes(rawMuted.toUpperCase()) ? rawMuted : '#94A3B8';
  const resolvedDarkBorder = !isLightModeTheme && rawBorder && !['#E2E8F0', '#CBD5E1', '#E7E5E4'].includes(rawBorder.toUpperCase()) ? rawBorder : '#334155';
  const resolvedDarkHeading = theme?.colors?.headingColor || '#FFFFFF';

  const sanitizedCustomCss = customCss ? sanitizeCss(customCss) : '';
  let universalPolishCss = '';
  try {
    const polishPath = path.resolve(process.cwd(), 'public', 'static', 'storefront_polish.css');
    if (fs.existsSync(polishPath)) {
      universalPolishCss = fs.readFileSync(polishPath, 'utf-8');
    }
  } catch {
    universalPolishCss = '';
  }

  return `/**
 * SellerHub Storefront Engine - Standalone Production Stylesheet
 * Generated at ${new Date().toISOString()}
 * Standalone CSS with zero builder dependencies.
 */

:root {
${varsBlock}
}

/* Google Material Symbols Outlined */
.material-symbols-outlined {
  font-family: 'Material Symbols Outlined' !important;
  font-weight: normal;
  font-style: normal;
  font-size: 20px;
  line-height: 1;
  letter-spacing: normal;
  text-transform: none;
  display: inline-block;
  white-space: nowrap;
  word-wrap: normal;
  direction: ltr;
  font-feature-settings: 'liga';
  -webkit-font-feature-settings: 'liga';
  -webkit-font-smoothing: antialiased;
  vertical-align: middle;
}

/* Card Anti-Overflow & Dynamic Expansion */
.product-card, .sovereign-card, [class*="product-card"], .card:not([data-bootstrap-id]):not([style*="height"]):not([id$="-modal"] > div) {
  min-height: fit-content !important;
  height: auto !important;
  overflow-wrap: break-word !important;
  word-break: break-word !important;
}

.product-card-body {
  min-height: fit-content;
  overflow-wrap: break-word;
  word-break: break-word;
}

.product-card-title, .product-card-price, .sovereign-hero-title, .sovereign-hero-subtitle {
  overflow-wrap: break-word;
  word-break: break-word;
}

/* Prevent broken image alt text overlay on product photos */
.product-card img, .sovereign-product-card img, [data-aspect-ratio] img, .aspect-square img, .aspect-video img, .aspect-\[4\/3\] img, .aspect-\[3\/4\] img {
  color: transparent !important;
}


/* Base Resets & Global Typography */
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  font-family: var(--font-body, system-ui, -apple-system, sans-serif);
  font-size: var(--font-base-size, 16px);
  color: var(--color-text, #F8FAFC);
  background-color: var(--color-background, #090D16);
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

body {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  overflow-x: clip;
}

/* Accessibility: Focus Visible Ring */
:focus-visible {
  outline: 2px solid var(--color-primary, #D4AF37) !important;
  outline-offset: 2px !important;
}

/* Accessibility: Skip to Content Link */
.skip-link {
  position: absolute;
  top: -9999px;
  left: 16px;
  z-index: 9999;
  background: var(--color-primary, #D4AF37);
  color: #000000;
  padding: 8px 16px;
  border-radius: 6px;
  font-weight: 700;
  text-decoration: none;
  font-size: 0.875rem;
}

.skip-link:focus {
  top: 16px;
}

/* Accessibility: Screen Reader Only */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}

/* Text Resilience & Truncation */
.break-words-safe, .break-words {
  overflow-wrap: anywhere;
  word-break: break-word;
  hyphens: auto;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

h1, h2, h3, h4, h5, h6, .font-heading {
  font-family: var(--font-heading, var(--font-body, inherit));
  color: var(--heading-color, var(--color-text, #F8FAFC));
  font-weight: 700;
  line-height: 1.25;
}

a {
  color: inherit;
  text-decoration: none;
  transition: color 0.2s ease;
}

img {
  max-width: 100%;
  height: auto;
  display: block;
}

button {
  cursor: pointer;
  border: none;
  background: none;
  font-family: inherit;
}

/* Layout Utilities */
.container {
  width: 100%;
  max-width: 1280px;
  margin-left: auto;
  margin-right: auto;
  padding-left: var(--spacing-container-x, 24px);
  padding-right: var(--spacing-container-x, 24px);
}

.section-padding {
  padding-top: var(--spacing-section-y, 64px);
  padding-bottom: var(--spacing-section-y, 64px);
}

/* Announcement Bar — Universal Full-Screen Width */
[data-section-type="announcement-bar"],
[data-component-type="announcement-bar"],
.sovereign-announcement-bar {
  background: var(--color-primary, #D4AF37);
  color: #090D16;
  padding: 6px 16px;
  min-height: 36px;
  height: auto !important;
  width: 100% !important;
  max-width: 100% !important;
  margin-left: 0 !important;
  margin-right: 0 !important;
  overflow: hidden;
  box-sizing: border-box !important;
  text-align: center;
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: nowrap;
  gap: 8px;
}
[data-section-type="announcement-bar"],
[data-component-type="announcement-bar"] {
  background: transparent;
  padding: 0;
  min-height: 0;
  display: block;
}
.sovereign-announcement-bar[data-bar-placement="floating-top"],
.sovereign-announcement-bar[data-bar-placement="floating-bottom"] {
  width: calc(100% - 24px) !important;
  max-width: 1200px !important;
  margin-left: auto !important;
  margin-right: auto !important;
}
.sovereign-ticker-viewport {
  flex: 1 1 0%;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  box-sizing: border-box;
}
.sovereign-announcement-bar img {
  max-height: 44px;
  max-width: 160px;
  flex-shrink: 0;
}

.sovereign-announcement-bar[data-bar-placement="fixed-top"] {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 60;
}

.sovereign-announcement-bar[data-bar-placement="fixed-bottom"] {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 60;
}

.sovereign-announcement-bar[data-bar-placement="sticky-top"] {
  position: sticky;
  top: 0;
  z-index: 55;
}

.sovereign-announcement-bar .sovereign-ann-html-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  vertical-align: middle;
}

.sovereign-announcement-bar .sovereign-ann-html-item img {
  display: inline-block;
  max-height: 48px;
}

/* Navigation Header */
.sovereign-header {
  position: sticky;
  top: 0;
  z-index: 9990;
  background-color: var(--color-surface, #0F172A);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(12px);
  padding: 16px 24px;
}

[data-sovereign-type="header"],
[data-component-type="header"] {
  z-index: 9990 !important;
}
.sovereign-header .sovereign-action-btn .material-symbols-outlined {
  background-color: transparent !important;
}

.sovereign-header.mobile-drawer-open,
[data-theme="light"] .sovereign-header.mobile-drawer-open[data-header-backdrop],
[data-sovereign-type="header"]:has(.mobile-drawer-open),
[data-component-type="header"]:has(.mobile-drawer-open),
[data-sovereign-type="header"].mobile-drawer-open,
[data-component-type="header"].mobile-drawer-open {
  z-index: 9995 !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  transform: none !important;
  filter: none !important;
  contain: none !important;
  overflow: visible !important;
}

.sovereign-header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.sovereign-brand {
  font-family: var(--font-heading);
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--color-text, #FFFFFF);
  display: flex;
  align-items: center;
  gap: 8px;
}

.sovereign-nav-links {
  display: flex;
  align-items: center;
  gap: 24px;
  list-style: none;
}

.sovereign-nav-item {
  white-space: nowrap !important;
}

.sovereign-nav-link:hover {
  color: var(--color-primary, #D4AF37);
}

.sovereign-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.cart-icon-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border-radius: var(--radius-button, 8px);
  background: rgba(255, 255, 255, 0.05);
}

.cart-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  background: var(--color-accent, #E11D48);
  color: #FFFFFF;
  font-size: 0.6875rem;
  font-weight: bold;
  padding: 2px 6px;
  border-radius: 9999px;
}

/* Hero Section */
.sovereign-hero {
  position: relative;
  padding: 96px 24px;
  background-color: var(--color-surface, #0F172A);
  background-size: cover;
  background-position: center;
  text-align: center;
  overflow: hidden;
}

.sovereign-hero.p-0:not([style*="padding"]),
.sovereign-hero[data-banner-mode="original"]:not([style*="padding"]) {
  padding: 0;
  background-size: auto;
}

.hero-banner-img {
  width: 100%;
  height: auto;
  display: block;
}

.hero-banner[data-banner-mode="original"] {
  position: relative;
  min-height: 260px;
}

.hero-banner[data-banner-mode="original"]:not([style*="padding"]) {
  padding: 0;
}

.hero-banner[data-banner-mode="original"] .hero-scrim,
.hero-banner .hero-scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(to top, rgba(2, 6, 23, 0.78), rgba(2, 6, 23, 0.42), rgba(2, 6, 23, 0.25));
}

.hero-banner[data-banner-mode="original"] .hero-overlay-content {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 100%;
  max-height: 600px;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 1.5rem 2rem;
}

.hero-banner[data-banner-mode="original"] .hero-overlay-content.justify-end {
  justify-content: flex-end;
}

.hero-banner[data-banner-mode="original"] .hero-overlay-content.items-start {
  align-items: flex-start;
  text-align: left;
}

.sovereign-hero-title {
  font-size: clamp(2rem, 5vw, 3.75rem);
  font-weight: 800;
  margin-bottom: 16px;
  letter-spacing: -0.02em;
}

.sovereign-hero-subtitle {
  font-size: clamp(1rem, 2vw, 1.25rem);
  color: var(--color-muted, #94A3B8);
  max-width: 680px;
  margin: 0 auto 32px auto;
}

.hero-cta-group {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  flex-wrap: wrap;
}

/* Buttons */
.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 28px;
  border-radius: var(--radius-button, 8px);
  background: var(--color-primary, #D4AF37);
  color: #000000;
  font-weight: 700;
  font-size: 0.9375rem;
  box-shadow: var(--shadow-button, 0 4px 6px rgba(0,0,0,0.3));
  transition: all 0.2s ease;
}

.btn-primary:hover {
  transform: translateY(-1px);
  filter: brightness(1.1);
}

.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 12px 24px;
  border-radius: var(--radius-button, 8px);
  background: rgba(255, 255, 255, 0.1);
  color: var(--color-text, #F8FAFC);
  font-weight: 600;
  font-size: 0.9375rem;
  border: 1px solid rgba(255, 255, 255, 0.2);
  transition: all 0.2s ease;
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.15);
}

/* Product Grid & Cards */
section.product-grid,
section[data-component-type="product-grid"],
.sovereign-product-grid-section {
  display: block;
  width: 100%;
}

.product-grid:not(section):not([data-section-type="product-grid"]):not([data-component-type="product-grid"]) {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--spacing-gap, var(--spacing-grid-gap, 24px));
}

.sovereign-products-grid {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: var(--spacing-gap, var(--spacing-grid-gap, 24px));
  width: 100%;
  align-items: stretch;
}

.sovereign-products-grid > * {
  min-width: 0;
  max-width: 100%;
}

.sovereign-products-grid.grid-cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (min-width: 640px) {
  .sovereign-products-grid.sm\:grid-cols-2 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .sovereign-products-grid.sm\:grid-cols-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 768px) {
  .sovereign-products-grid.md\:grid-cols-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .sovereign-products-grid.lg\:grid-cols-2 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .sovereign-products-grid.lg\:grid-cols-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .sovereign-products-grid.lg\:grid-cols-4 {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .sovereign-products-grid.lg\:grid-cols-6 {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}

.product-card,
.sovereign-product-card {
  border-radius: var(--radius-card, 12px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-width: 0;
  width: 100%;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.sovereign-card:not(.sovereign-overlay-card) {
  border-radius: var(--radius-card, 12px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-width: 0;
  width: 100%;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.sovereign-product-card [class*="aspect-"] {
  position: relative;
  width: 100%;
  overflow: hidden;
  flex-shrink: 0;
}

.sovereign-product-card .aspect-square { aspect-ratio: 1 / 1; }
.sovereign-product-card .aspect-\[3\/4\] { aspect-ratio: 3 / 4; }
.sovereign-product-card .aspect-\[4\/3\] { aspect-ratio: 4 / 3; }
.sovereign-product-card .aspect-\[2\/3\] { aspect-ratio: 2 / 3; }
.sovereign-product-card .aspect-\[4\/5\] { aspect-ratio: 4 / 5; }
.sovereign-product-card .aspect-video { aspect-ratio: 16 / 9; }

.sovereign-product-card [class*="aspect-"] img {
  width: 100% !important;
  height: 100% !important;
  object-fit: var(--img-object-fit, cover) !important;
  display: block;
}

[data-theme="light"] .sovereign-product-card > div:first-child:not([style*="background"]) {
  background-color: #f1f5f9;
}

.product-card:hover {
  transform: translateY(-3px);
}

.product-card-img {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  background: #000;
}

.product-card-body {
  padding: 16px;
  display: flex;
  flex-direction: column;
  flex: 1;
  justify-content: space-between;
  gap: 12px;
}

.product-card-price {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-primary, #D4AF37);
  font-family: monospace;
}

.product-card-compare {
  font-size: 0.875rem;
  color: var(--color-muted, #94A3B8);
  text-decoration: line-through;
  margin-left: 8px;
}

/* Badges */
.badge-status {
  display: inline-block;
  padding: 4px 8px;
  border-radius: var(--radius-badge, 6px);
  font-size: 0.6875rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.badge-sold-out {
  background: rgba(239, 68, 68, 0.2);
  color: #EF4444;
  border: 1px solid rgba(239, 68, 68, 0.4);
}

.badge-featured {
  background: rgba(212, 175, 55, 0.2);
  color: #D4AF37;
  border: 1px solid rgba(212, 175, 55, 0.4);
}

[style*="--badge-bg"] .sovereign-badge-tag,
[style*="--badge-bg"] [data-badge-tag="true"],
[style*="--badge-bg"].sovereign-badge-tag {
  background-color: var(--badge-bg) !important;
}
[style*="--badge-color"] .sovereign-badge-tag,
[style*="--badge-color"] [data-badge-tag="true"],
[style*="--badge-color"].sovereign-badge-tag {
  color: var(--badge-color) !important;
}
[style*="--badge-border"] .sovereign-badge-tag,
[style*="--badge-border"] [data-badge-tag="true"],
[style*="--badge-border"].sovereign-badge-tag {
  border-color: var(--badge-border) !important;
}

/* Dynamic Card, Typography, Hover, CTA & Icon Overrides (Published Storefront Parity) */
[style*="--card-bg"] .product-card:not([style*="background-color"]),
[style*="--card-bg"] .sovereign-product-card:not([style*="background-color"]),
[style*="--card-bg"] .sovereign-card:not([style*="background-color"]),
[style*="--card-bg"] .card:not([style*="background-color"]),
[style*="--card-bg"] [class*="product-card"]:not([style*="background-color"]) {
  background-color: var(--card-bg) !important;
}
[style*="--card-border"] .product-card:not([style*="border-color"]),
[style*="--card-border"] .sovereign-product-card:not([style*="border-color"]),
[style*="--card-border"] .sovereign-card:not([style*="border-color"]),
[style*="--card-border"] .card:not([style*="border-color"]),
[style*="--card-border"] [class*="product-card"]:not([style*="border-color"]) {
  border-color: var(--card-border) !important;
}
[style*="--card-color"] .product-card:not([style*="color"]),
[style*="--card-color"] .sovereign-product-card:not([style*="color"]),
[style*="--card-color"] .sovereign-card:not([style*="color"]),
[style*="--card-color"] .card:not([style*="color"]) {
  color: var(--card-color) !important;
}
[style*="--card-radius"] .product-card:not([style*="border-radius"]),
[style*="--card-radius"] .sovereign-product-card:not([style*="border-radius"]),
[style*="--card-radius"] .sovereign-card:not([style*="border-radius"]),
[style*="--card-radius"] .card:not([style*="border-radius"]) {
  border-radius: var(--card-radius) !important;
}
[style*="--card-shadow"] .product-card:not([style*="box-shadow"]),
[style*="--card-shadow"] .sovereign-product-card:not([style*="box-shadow"]),
[style*="--card-shadow"] .sovereign-card:not([style*="box-shadow"]),
[style*="--card-shadow"] .card:not([style*="box-shadow"]) {
  box-shadow: var(--card-shadow) !important;
}
[style*="--card-padding"] .product-card:not([style*="padding"]),
[style*="--card-padding"] .sovereign-product-card:not([style*="padding"]),
[style*="--card-padding"] .sovereign-card:not([style*="padding"]),
[style*="--card-padding"] .card:not([style*="padding"]) {
  padding: var(--card-padding) !important;
}
[style*="--heading-color"] h1:not([style*="color"]),
[style*="--heading-color"] h2:not([style*="color"]),
[style*="--heading-color"] h3:not([style*="color"]),
[style*="--heading-color"] h4:not([style*="color"]),
[style*="--heading-color"] h5:not([style*="color"]),
[style*="--heading-color"] h6:not([style*="color"]),
[style*="--heading-color"] .font-heading:not([style*="color"]) {
  color: var(--heading-color) !important;
}
[style*="--text-color"] p:not([style*="color"]),
[style*="--text-color"] li:not([style*="color"]),
[style*="--text-color"] label:not([style*="color"]),
[style*="--text-color"] span:not([class*="badge"]):not([class*="material-symbols"]):not([style*="color"]) {
  color: var(--text-color) !important;
}
[style*="--muted-color"] .text-slate-400:not([style*="color"]),
[style*="--muted-color"] .text-slate-500:not([style*="color"]),
[style*="--muted-color"] [class*="text-slate-400"]:not([style*="color"]),
[style*="--muted-color"] [class*="text-slate-500"]:not([style*="color"]) {
  color: var(--muted-color) !important;
}
[style*="--accent-color"] a:not([class*="btn"]):not(.sovereign-desktop-nav-link):not(.footer-link):not([style*="color"]):not([style*="background-color"]),
[style*="--accent-color"] .text-emerald-400:not([style*="color"]),
[style*="--accent-color"] .text-emerald-500:not([style*="color"]),
[style*="--accent-color"] .text-emerald-300:not([style*="color"]) {
  color: var(--accent-color) !important;
}
[style*="--link-color"] a:not(.btn):not(.btn-primary):not([style*="color"]) {
  color: var(--link-color) !important;
}
[style*="--h1-size"] h1 { font-size: var(--h1-size) !important; }
[style*="--h2-size"] h2 { font-size: var(--h2-size) !important; }
[style*="--h3-size"] h3 { font-size: var(--h3-size) !important; }
[style*="--h4-size"] h4 { font-size: var(--h4-size) !important; }
[style*="--h5-size"] h5 { font-size: var(--h5-size) !important; }
[style*="--h6-size"] h6 { font-size: var(--h6-size) !important; }
[style*="--h1-color"] h1 { color: var(--h1-color) !important; }
[style*="--h2-color"] h2:not([style*="color"]) { color: var(--h2-color) !important; }
[style*="--h3-color"] h3 { color: var(--h3-color) !important; }
[style*="--h4-color"] h4 { color: var(--h4-color) !important; }
[style*="--h5-color"] h5 { color: var(--h5-color) !important; }
[style*="--h6-color"] h6 { color: var(--h6-color) !important; }
[style*="--h1-decoration"] h1 { text-decoration-line: var(--h1-decoration) !important; }
[style*="--h2-decoration"] h2 { text-decoration-line: var(--h2-decoration) !important; }
[style*="--h3-decoration"] h3 { text-decoration-line: var(--h3-decoration) !important; }
[style*="--h4-decoration"] h4 { text-decoration-line: var(--h4-decoration) !important; }
[style*="--h5-decoration"] h5 { text-decoration-line: var(--h5-decoration) !important; }
[style*="--h6-decoration"] h6 { text-decoration-line: var(--h6-decoration) !important; }
[style*="--heading-weight"] h1,
[style*="--heading-weight"] h2,
[style*="--heading-weight"] h3,
[style*="--heading-weight"] h4,
[style*="--heading-weight"] h5,
[style*="--heading-weight"] h6 { font-weight: var(--heading-weight) !important; }
[style*="--text-decoration"] h1,
[style*="--text-decoration"] h2,
[style*="--text-decoration"] h3,
[style*="--text-decoration"] h4,
[style*="--text-decoration"] h5,
[style*="--text-decoration"] h6,
[style*="--text-decoration"] p,
[style*="--text-decoration"] li,
[style*="--text-decoration"] label,
[style*="--text-decoration"] span:not([class*="material-symbols"]):not([class*="badge"]),
[style*="--text-decoration"] a:not(.btn):not(.btn-primary):not([role="button"]) {
  text-decoration-line: var(--text-decoration) !important;
  text-decoration-style: var(--text-decoration-style, solid) !important;
  text-decoration-color: var(--text-decoration-color, currentColor) !important;
  text-decoration-thickness: var(--text-decoration-thickness, auto) !important;
}
[style*="--text-transform"] h1, [style*="--text-transform"] h2, [style*="--text-transform"] h3,
[style*="--text-transform"] h4, [style*="--text-transform"] h5, [style*="--text-transform"] h6,
[style*="--text-transform"] p, [style*="--text-transform"] span:not([class*="material-symbols"]), [style*="--text-transform"] a { text-transform: var(--text-transform) !important; }
[style*="--font-style"] h1, [style*="--font-style"] h2, [style*="--font-style"] h3,
[style*="--font-style"] p, [style*="--font-style"] span:not([class*="material-symbols"]), [style*="--font-style"] a { font-style: var(--font-style) !important; }
[style*="--letter-spacing"] h1, [style*="--letter-spacing"] h2, [style*="--letter-spacing"] h3,
[style*="--letter-spacing"] p, [style*="--letter-spacing"] span:not([class*="material-symbols"]) { letter-spacing: var(--letter-spacing) !important; }
[style*="--line-height"] h1, [style*="--line-height"] h2, [style*="--line-height"] h3,
[style*="--line-height"] p, [style*="--line-height"] li { line-height: var(--line-height) !important; }
[style*="--font-family"] :is(h1, h2, h3, h4, h5, h6, p, li, a, span, label, button, .font-heading, .font-sans):not([class*="material-symbols"]) { font-family: var(--font-family) !important; }
[style*="--font-weight"] :is(h1, h2, h3, h4, h5, h6, p, li, a, span, label):not([class*="material-symbols"]) { font-weight: var(--font-weight) !important; }
[style*="--text-align"] :is(h1, h2, h3, h4, h5, h6, p, li, .font-heading, .sovereign-footer-brand-name) { text-align: var(--text-align) !important; }
@media (max-width: 639px) {
  .carousel-indicator-dock {
    flex-wrap: wrap !important;
    justify-content: center !important;
    max-width: calc(100% - 16px) !important;
    border-radius: 16px !important;
  }
  .carousel-track {
    padding: 14px !important;
    gap: 14px !important;
  }
  .sovereign-product-card > div:last-child {
    padding: 10px !important;
    min-width: 0 !important;
  }
  .sovereign-card,
  .sovereign-product-card {
    min-width: 0 !important;
    overflow-wrap: break-word !important;
    word-break: normal !important;
  }
}
[style*="--card-title-size"] [data-card-title], [style*="--card-title-size"] .sovereign-card h3, [style*="--card-title-size"] .sovereign-product-card h3 { font-size: var(--card-title-size) !important; }
[style*="--card-title-color"] [data-card-title], [style*="--card-title-color"] .sovereign-card h3, [style*="--card-title-color"] .sovereign-product-card h3 { color: var(--card-title-color) !important; }
[style*="--card-title-decoration"] [data-card-title], [style*="--card-title-decoration"] .sovereign-card h3, [style*="--card-title-decoration"] .sovereign-product-card h3 { text-decoration-line: var(--card-title-decoration) !important; }
[style*="--card-price-size"] [data-card-price] { font-size: var(--card-price-size) !important; }
[style*="--card-price-color"] [data-card-price] { color: var(--card-price-color) !important; }
[style*="--card-price-decoration"] [data-card-price] { text-decoration-line: var(--card-price-decoration) !important; }
[style*="--card-subtitle-size"] [data-card-subtitle] { font-size: var(--card-subtitle-size) !important; }
[style*="--card-subtitle-color"] [data-card-subtitle] { color: var(--card-subtitle-color) !important; }
.sovereign-announcement-bar[style*="--ann-font-size"],
.sovereign-announcement-bar[style*="--ann-font-size"] .sovereign-ann-item-text {
  font-size: var(--ann-font-size) !important;
}
[style*="--hover-scale"]:not(section):not(header):not(footer):not([data-component-type="carousel"]):not([data-component-type="hero"]):not([data-section-type="product-grid"]):not([data-component-type="product-grid"]):not([data-component-type="collection-list"]):not([data-component-type="section-container"]):not([data-component-type="grid-container"]):not([data-component-type="column-container"]),
[style*="--hover-bg"],
[style*="--hover-color"],
[style*="--hover-border"],
[style*="--hover-shadow"] {
  transition: transform 0.25s ease, background-color 0.25s ease, color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
}
[style*="--hover-scale"]:not(section):not(header):not(footer):not([data-component-type="carousel"]):not([data-component-type="hero"]):not([data-section-type="product-grid"]):not([data-component-type="product-grid"]):not([data-component-type="collection-list"]):not([data-component-type="section-container"]):not([data-component-type="grid-container"]):not([data-component-type="column-container"]):hover,
section[style*="--hover-scale"] .sovereign-product-card:hover,
[style*="--hover-scale"] .sovereign-product-card:hover,
[style*="--hover-scale"] .sovereign-card:hover {
  transform: scale(var(--hover-scale, 1)) !important;
}
[style*="--hover-bg"]:not(section):hover {
  background-color: var(--hover-bg) !important;
}
[style*="--hover-color"]:not(section):hover {
  color: var(--hover-color) !important;
}
[style*="--hover-border"]:not(section):hover {
  border-color: var(--hover-border) !important;
}
[style*="--hover-shadow"]:not(section):hover {
  box-shadow: var(--hover-shadow) !important;
}
[style*="--cta-bg"] .btn-primary,
[style*="--cta-bg"] button[data-add-to-cart="true"],
[style*="--cta-bg"] a[class*="btn"] {
  background-color: var(--cta-bg) !important;
}
[style*="--cta-text"] .btn-primary,
[style*="--cta-text"] button[data-add-to-cart="true"],
[style*="--cta-text"] a[class*="btn"] {
  color: var(--cta-text) !important;
}
[style*="--icon-size"] .material-symbols-outlined:not(.wishlist-icon):not(.sovereign-badge-tag *):not(.sovereign-product-card .text-\[10px\] *),
[style*="--icon-size"] svg:not(.wishlist-icon):not(.sovereign-product-card .text-\[10px\] *) {
  font-size: var(--icon-size) !important;
}
[style*="--icon-color"] .material-symbols-outlined,
[style*="--icon-color"] svg {
  color: var(--icon-color) !important;
}
[style*="--icon-bg"] .material-symbols-outlined {
  background-color: var(--icon-bg) !important;
}
[style*="--img-object-fit"] img {
  object-fit: var(--img-object-fit) !important;
}

/* Footer */
.sovereign-footer,
.sovereign-footer:not([data-align="center"]):not([data-align="right"]) {
  background-color: var(--color-surface, #0F172A);
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding: 64px 24px 32px 24px;
  margin-top: auto;
}

.footer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 32px;
  margin-bottom: 48px;
}

.footer-bottom {
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  padding-top: 24px;
  padding-bottom: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.8125rem;
  color: var(--color-muted, #94A3B8);
}

/* Prevent floating Live Support / Back-to-Top buttons from hiding bottom content on pages without a footer */
body:not(:has(.sovereign-footer)) {
  padding-bottom: 84px;
}

/* Cart Drawer */
.cart-drawer-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(4px);
  z-index: 100;
  display: none;
}

.cart-drawer-overlay.active {
  display: block;
}

.cart-drawer {
  position: fixed;
  top: 0;
  right: 0;
  width: 100%;
  max-width: 440px;
  height: 100vh;
  height: 100dvh;
  background: var(--color-surface, #0F172A);
  color: #F8FAFC;
  border-left: 1px solid rgba(255, 255, 255, 0.1);
  z-index: 101;
  display: flex;
  flex-direction: column;
  transform: translateX(100%);
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.4);
}

.cart-drawer.active {
  transform: translateX(0);
}

.cart-drawer-header {
  padding: 16px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(15, 23, 42, 0.8);
  backdrop-filter: blur(8px);
  flex-shrink: 0;
}

.cart-drawer-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.cart-drawer-header-icon {
  font-size: 1.5rem;
  color: #10B981;
}

.cart-drawer-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: #FFFFFF;
  margin: 0;
  font-family: var(--font-heading, 'Cinzel', serif);
}

.cart-drawer-subtitle {
  font-size: 0.75rem;
  color: #94A3B8;
  margin: 0;
}

.cart-drawer-close-btn {
  font-size: 1.25rem;
  color: #94A3B8;
  background: transparent;
  border: 1px solid transparent;
  padding: 4px 8px;
  cursor: pointer;
  border-radius: 8px;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cart-drawer-close-btn:hover {
  color: #FFFFFF;
  background: rgba(255, 255, 255, 0.1);
}

.cart-drawer-address-section {
  background: rgba(16, 185, 129, 0.08);
  border-bottom: 1px solid rgba(16, 185, 129, 0.2);
  padding: 10px 16px;
  font-size: 0.75rem;
  flex-shrink: 0;
}

.cart-drawer-address-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.cart-drawer-addr-info {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.cart-drawer-addr-icon {
  font-size: 1.125rem;
  color: #10B981;
  flex-shrink: 0;
}

.cart-drawer-addr-label {
  color: #94A3B8;
  margin-right: 4px;
}

.cart-drawer-addr-val {
  color: #FFFFFF;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: inline-block;
  max-width: 220px;
}

.cart-drawer-addr-btn {
  font-size: 0.7rem;
  font-weight: 600;
  color: #10B981;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 6px;
  padding: 3px 8px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.cart-drawer-addr-btn:hover {
  background: rgba(16, 185, 129, 0.25);
}

.cart-drawer-address-dropdown {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed rgba(16, 185, 129, 0.2);
}

.cart-drawer-dropdown-title {
  font-size: 0.7rem;
  color: #94A3B8;
  margin-bottom: 6px;
  font-weight: 600;
}

.cart-drawer-address-options {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 120px;
  overflow-y: auto;
}

.cart-drawer-addr-option {
  padding: 6px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #E2E8F0;
  font-size: 0.7rem;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s;
}

.cart-drawer-addr-option:hover,
.cart-drawer-addr-option.active {
  background: rgba(16, 185, 129, 0.15);
  border-color: #10B981;
  color: #10B981;
}

.cart-drawer-pincode-row {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}

.cart-drawer-pincode-input {
  flex: 1;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  color: #FFFFFF;
  padding: 4px 8px;
  font-size: 0.7rem;
  outline: none;
}

.cart-drawer-pincode-btn {
  background: #10B981;
  color: #022C22;
  font-weight: 700;
  border: none;
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 0.7rem;
  cursor: pointer;
}

.cart-drawer-scroll-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  -webkit-overflow-scrolling: touch;
}

.cart-drawer-items-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cart-drawer-item {
  display: flex;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.06);
  align-items: center;
  transition: all 0.2s;
}

.cart-drawer-item-thumb {
  width: 52px;
  height: 52px;
  border-radius: 8px;
  background: #020617;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cart-drawer-item-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cart-drawer-item-details {
  flex: 1;
  min-width: 0;
}

.cart-drawer-item-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #FFFFFF;
  margin: 0 0 2px 0;
  line-height: 1.35;
  overflow-wrap: break-word;
  word-break: break-word;
}

.cart-drawer-item-price {
  font-size: 0.75rem;
  font-family: monospace;
  font-weight: 700;
  color: var(--color-primary, #10B981);
  margin: 0;
}

.cart-drawer-stepper {
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  padding: 2px 4px;
}

.cart-drawer-qty-btn {
  padding: 1px 7px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  color: #FFFFFF;
  cursor: pointer;
  font-weight: bold;
  font-size: 0.75rem;
  transition: all 0.15s;
}

.cart-drawer-qty-btn:hover {
  background: rgba(16, 185, 129, 0.2);
  border-color: #10B981;
  color: #10B981;
}

.cart-drawer-qty-val {
  font-size: 0.8125rem;
  font-family: monospace;
  font-weight: bold;
  color: #FFFFFF;
  min-width: 16px;
  text-align: center;
}

.cart-drawer-remove-item {
  color: #F43F5E;
  background: transparent;
  border: none;
  font-size: 0.875rem;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.15s;
}

.cart-drawer-remove-item:hover {
  background: rgba(244, 63, 94, 0.15);
}

.cart-drawer-coupon-box {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  padding: 12px;
}

.cart-drawer-coupon-header {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}

.cart-drawer-coupon-title {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #E2E8F0;
}

.cart-drawer-coupon-input-group {
  display: flex;
  gap: 6px;
}

.cart-drawer-coupon-input {
  flex: 1;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  padding: 7px 10px;
  font-size: 0.75rem;
  color: #FFFFFF;
  text-transform: uppercase;
  outline: none;
}

.cart-drawer-coupon-input::placeholder {
  text-transform: none;
  color: #64748B;
}

.cart-drawer-coupon-btn {
  background: #10B981;
  color: #022C22;
  font-weight: 700;
  border: none;
  border-radius: 8px;
  padding: 7px 14px;
  font-size: 0.75rem;
  cursor: pointer;
  transition: all 0.2s;
}

.cart-drawer-coupon-btn:hover {
  filter: brightness(1.1);
}

.cart-drawer-applied-coupon {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.3);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.75rem;
}

.cart-drawer-applied-code {
  color: #10B981;
  font-family: monospace;
}

.cart-drawer-applied-text {
  color: #A7F3D0;
  font-size: 0.7rem;
}

.cart-drawer-coupon-remove-btn {
  color: #F43F5E;
  background: transparent;
  border: none;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 4px;
}

.cart-drawer-coupon-remove-btn:hover {
  text-decoration: underline;
}

.cart-drawer-coupon-msg {
  font-size: 0.7rem;
  margin-top: 6px;
  color: #F43F5E;
}

.cart-drawer-suggestions-box {
  background: rgba(15, 23, 42, 0.4);
  border: 1px dashed rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  padding: 12px;
}

.cart-drawer-suggestions-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.cart-drawer-sugg-icon-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.28);
  color: #FBBF24;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  flex-shrink: 0;
}

.cart-drawer-sugg-icon-badge .material-symbols-outlined {
  font-size: 13px !important;
  line-height: 1 !important;
  color: inherit !important;
}

.cart-page-sugg-icon-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.28);
  color: #FBBF24;
  flex-shrink: 0;
}

.cart-page-sugg-icon-badge .material-symbols-outlined {
  font-size: 13px !important;
  line-height: 1 !important;
  color: inherit !important;
}

/* ── Guest Address Prompt (Cart Drawer) ── */
.cart-drawer-guest-addr-prompt {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.22);
  font-size: 0.72rem;
  color: #FCD34D;
  margin-top: 2px;
}
.cart-drawer-guest-addr-login-btn {
  margin-left: auto;
  padding: 4px 10px;
  border-radius: 8px;
  background: #F59E0B;
  color: #0F172A;
  font-weight: 700;
  font-size: 0.65rem;
  text-decoration: none;
  flex-shrink: 0;
  transition: background 0.15s;
}
.cart-drawer-guest-addr-login-btn:hover {
  background: #FBBF24;
}

.cart-drawer-sugg-title {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #E2E8F0;
}

.cart-drawer-sugg-sub {
  font-size: 0.65rem;
  color: #94A3B8;
}

.cart-drawer-suggestions-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cart-drawer-sugg-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.cart-drawer-sugg-thumb {
  width: 40px;
  height: 40px;
  border-radius: 6px;
  background: #020617;
  overflow: hidden;
  flex-shrink: 0;
}

.cart-drawer-sugg-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cart-drawer-sugg-info {
  flex: 1;
  min-width: 0;
}

.cart-drawer-sugg-name {
  font-size: 0.75rem;
  font-weight: 600;
  color: #FFFFFF;
  margin: 0;
  line-height: 1.35;
  overflow-wrap: break-word;
  word-break: break-word;
}

.cart-drawer-sugg-price {
  font-size: 0.7rem;
  color: #10B981;
  font-family: monospace;
  font-weight: bold;
  margin: 0;
}

.cart-drawer-sugg-add-btn {
  padding: 4px 10px;
  font-size: 0.7rem;
  font-weight: 700;
  border-radius: 6px;
  background: rgba(16, 185, 129, 0.15);
  color: #34D399;
  border: 1px solid rgba(16, 185, 129, 0.3);
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.cart-drawer-sugg-add-btn:hover {
  background: #10B981;
  color: #022C22;
}

.cart-drawer-footer {
  padding: 16px 20px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(15, 23, 42, 0.9);
  backdrop-filter: blur(12px);
  flex-shrink: 0;
}

.cart-drawer-summary-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}

.cart-drawer-summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.8125rem;
  color: #94A3B8;
}

.cart-drawer-summary-label {
  color: #94A3B8;
}

.cart-drawer-summary-val {
  color: #FFFFFF;
}

.cart-drawer-summary-total-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  margin-top: 4px;
}

.cart-drawer-total-label {
  font-size: 0.875rem;
  font-weight: 700;
  color: #FFFFFF;
}

.cart-drawer-total-val {
  font-size: 1.15rem;
  font-weight: 800;
  color: var(--color-primary, #10B981);
}

.cart-drawer-checkout-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 12px;
  border-radius: 10px;
  background: linear-gradient(135deg, #10B981, #059669);
  color: #022C22 !important;
  font-weight: 700;
  font-size: 0.875rem;
  text-decoration: none !important;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.25);
  transition: all 0.2s;
  cursor: pointer;
}

.cart-drawer-checkout-btn:hover {
  filter: brightness(1.1);
  box-shadow: 0 6px 20px rgba(16, 185, 129, 0.35);
  color: #022C22 !important;
}

.cart-drawer-trust-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px 10px;
  margin-top: 12px;
  font-size: 0.68rem;
  color: #94A3B8;
  letter-spacing: 0.01em;
}

.cart-drawer-trust-row .material-symbols-outlined {
  font-size: 14px !important;
  color: #10B981 !important;
  vertical-align: middle;
  line-height: 1;
}

/* ==============================================================================
 * Responsive Breakpoints (Mobile: <640px, Tablet: 640px-1023px, Desktop: >=1024px)
 * ============================================================================== */

@keyframes sovereign-menu-slide-down {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Navigation Anti-Break Rules */
.sovereign-desktop-nav-link,
.sovereign-desktop-nav a,
.sovereign-nav-item,
.sovereign-nav-links a {
  white-space: nowrap !important;
  word-break: keep-all !important;
  hyphens: none !important;
}

/* Mobile & Tablet (<1024px): Hamburger menu and dropdown drawer */
@media (max-width: 1023px) {
  .mobile-menu-btn {
    display: inline-flex !important;
  }
  .sovereign-desktop-nav {
    display: none !important;
  }
  .sovereign-nav-links:not(.mobile-open) {
    display: none !important;
  }
  .sovereign-nav-links.mobile-open {
    display: flex !important;
    flex-direction: column !important;
    position: absolute !important;
    top: 100% !important;
    left: 0 !important;
    right: 0 !important;
    width: 100% !important;
    background: var(--color-surface, #0F172A) !important;
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-bottom: 1px solid rgba(255, 255, 255, 0.12) !important;
    padding: 14px 16px !important;
    gap: 4px !important;
    z-index: 999 !important;
    box-shadow: 0 15px 30px -5px rgba(0, 0, 0, 0.6) !important;
    animation: sovereign-menu-slide-down 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }
  .sovereign-nav-links.mobile-open .sovereign-nav-item {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    width: 100% !important;
    padding: 10px 14px !important;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
    border-radius: 8px !important;
    font-size: 13px !important;
    font-weight: 600 !important;
    color: #E2E8F0 !important;
    transition: all 0.2s ease !important;
  }
  .sovereign-nav-links.mobile-open .sovereign-nav-item:hover {
    background-color: rgba(255, 255, 255, 0.06) !important;
    color: var(--color-primary, #10B981) !important;
  }
}

/* Light Theme Navigation Dropdown Overrides for Mobile & Tablet */
[data-theme="light"] .sovereign-nav-links.mobile-open {
  background: #FFFFFF !important;
  border-bottom: 1px solid #E2E8F0 !important;
  box-shadow: 0 15px 30px -5px rgba(0, 0, 0, 0.1) !important;
}
[data-theme="light"] .sovereign-nav-links.mobile-open .sovereign-nav-item {
  color: #0F172A !important;
  border-bottom: 1px solid #F1F5F9 !important;
}
[data-theme="light"] .sovereign-nav-links.mobile-open .sovereign-nav-item:hover {
  background-color: #F8FAFC !important;
  color: #047857 !important;
}
[data-theme="light"] .mobile-menu-btn {
  color: #0F172A !important;
}
[data-theme="light"] .mobile-menu-btn:hover {
  background-color: #F1F5F9 !important;
}

/* Mobile phones: less than 640px */
@media (max-width: 639px) {
  html, body {
    overflow-x: clip !important;
    width: 100% !important;
    max-width: 100vw !important;
    position: relative;
  }
  .grid-cols-4:not(.sovereign-products-grid), .grid-cols-3:not(.sovereign-products-grid), .grid-cols-2:not(.sovereign-products-grid) {
    grid-template-columns: 1fr !important;
  }
  .section-padding {
    padding-top: 32px !important;
    padding-bottom: 32px !important;
  }
  .container {
    padding-left: 16px !important;
    padding-right: 16px !important;
    width: 100% !important;
    max-width: 100% !important;
    overflow-x: hidden !important;
  }
  .sovereign-header:not([style*="padding"]),
  .sovereign-header {
    padding: 12px 16px !important;
  }
  .sovereign-footer:not([style*="padding"]),
  .sovereign-footer {
    padding: 32px 16px !important;
  }
  .hero-headline, .sovereign-hero-title {
    font-size: 1.75rem !important;
    line-height: 1.25 !important;
  }
  .cart-drawer {
    width: 100% !important;
    max-width: 100% !important;
  }
  img, video, svg, canvas, iframe {
    max-width: 100% !important;
    height: auto;
  }
  input, select, textarea {
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  table {
    display: block !important;
    overflow-x: auto !important;
    width: 100% !important;
  }
  .search-results-dropdown {
    min-width: unset !important;
    left: 0 !important;
    right: 0 !important;
    width: 100% !important;
  }
}

/* Tablet: 640px to 1024px */
@media (min-width: 640px) and (max-width: 1024px) {
  .grid-cols-4:not(.sovereign-products-grid) {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  }
  .section-padding {
    padding-top: 48px;
    padding-bottom: 48px;
  }
  .container {
    padding-left: 20px;
    padding-right: 20px;
  }
  .hero-headline {
    font-size: 2.25rem !important;
  }
  .sovereign-header-search {
    width: 160px !important;
  }
}

/* Desktop: greater than 1024px */
@media (min-width: 1025px) {
  .mobile-menu-btn {
    display: none !important;
  }
  .sovereign-mobile-drawer {
    display: none !important;
  }
  .sovereign-desktop-nav,
  .sovereign-nav-links {
    display: flex !important;
  }
  .grid-cols-4:not(.sovereign-products-grid) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .section-padding {
    padding-top: var(--spacing-section-y, 64px);
    padding-bottom: var(--spacing-section-y, 64px);
  }
  .container {
    padding-left: var(--spacing-container-x, 32px);
    padding-right: var(--spacing-container-x, 32px);
  }
}

/* ==============================================================================
 * Comprehensive Light & Dark Theme Adaptations
 * Harmonizes Tailwind utility classes across both theme modes
 * ============================================================================== */

[data-theme="light"] {
  --color-background: ${resolvedLightBg};
  --color-surface: ${resolvedLightSurface};
  --color-text: ${resolvedLightText};
  --color-muted: ${resolvedLightMuted};
  --color-border: ${resolvedLightBorder};
}

[data-theme="light"] body:not([style*="background"]) {
  background-color: ${resolvedLightBg} !important;
  color: ${resolvedLightText} !important;
}

/* Background surfaces in light mode - guard custom inline backgrounds and dark surface tones */
[data-theme="light"] [class*="bg-slate-900"]:not(button):not(a[role="button"]):not(.btn-primary):not([class*="badge"]):not([style*="background"]):not([data-surface-tone="dark"]):not([data-surface-tone="dark"] *),
[data-theme="light"] [class*="bg-slate-950"]:not(button):not(a[role="button"]):not(.btn-primary):not([class*="badge"]):not([style*="background"]):not([data-surface-tone="dark"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .bg-slate-900:not([style*="background"]):not([data-surface-tone="dark"]),
[data-theme="light"] .bg-slate-950:not([style*="background"]):not([data-surface-tone="dark"]) {
  background-color: ${resolvedLightSurface} !important;
}

[data-theme="light"] [class*="bg-slate-800"]:not(button):not(a[role="button"]):not(.btn-primary):not([class*="badge"]):not([style*="background"]):not([data-surface-tone="dark"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .bg-slate-800:not([style*="background"]):not([data-surface-tone="dark"]) {
  background-color: #F1F5F9 !important;
}

/* Borders in light mode */
[data-theme="light"] [class*="border-slate-800"]:not([style*="border"]):not([data-surface-tone="dark"] *),
[data-theme="light"] [class*="border-slate-700"]:not([style*="border"]):not([data-surface-tone="dark"] *),
[data-theme="light"] [class*="border-slate-900"]:not([style*="border"]):not([data-surface-tone="dark"] *),
[data-theme="light"] [class*="border-slate-600"]:not([style*="border"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .border-slate-800:not([style*="border"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .border-slate-700:not([style*="border"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .border-slate-900:not([style*="border"]):not([data-surface-tone="dark"] *) {
  border-color: ${resolvedLightBorder} !important;
}

/* Light mode general headings and body texts (scoped to avoid overriding custom colors, hero banners, dark sections, buttons, and badges) */
[data-theme="light"] h1:not(.hero-overlay-title):not([style*="color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] h2:not(.hero-overlay-title):not([style*="color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] h3:not([style*="color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] h4:not([style*="color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] h5:not([style*="color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] h6:not([style*="color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .font-heading:not(.hero-overlay-title):not([style*="color"]):not([data-surface-tone="dark"] *) {
  color: var(--heading-color, ${resolvedLightHeading});
}
[data-surface-tone="light"] h2:not([style*="color"]) {
  color: var(--heading-color, ${resolvedLightHeading}) !important;
}

[data-theme="light"] .hero-overlay-title:not([style*="color"]) {
  color: #FFFFFF !important;
}
[data-theme="light"] .sovereign-hero[data-has-banner="true"] .hero-overlay-title:not([style*="color:"]) {
  color: #FFFFFF !important;
}

[data-theme="light"] .sovereign-hero[data-has-banner="true"] .hero-overlay-subtitle:not([style*="color:"]) {
  color: #F1F5F9 !important;
  text-shadow: 0 1px 8px rgba(2, 6, 23, 0.75);
}

[data-theme="light"] .sovereign-hero[data-has-banner="true"] a:not(.btn-primary):not([style*="color:"]) {
  color: #FFFFFF !important;
  border-color: rgba(255, 255, 255, 0.45) !important;
  background-color: rgba(15, 23, 42, 0.45) !important;
}

[data-theme="light"] .text-slate-100:not(.hero-overlay-subtitle):not(button):not(.badge):not(.btn):not(.btn-primary):not([data-add-to-cart]):not(.cart-badge):not(.wishlist-badge):not([style*="color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .text-slate-200:not(.hero-overlay-subtitle):not(button):not(.badge):not(.btn):not(.btn-primary):not([data-add-to-cart]):not(.cart-badge):not(.wishlist-badge):not([style*="color"]):not([data-surface-tone="dark"] *) {
  color: ${resolvedLightText} !important;
}

[data-theme="light"] .text-slate-300:not([style*="color"]):not([style*="--text-color"]) {
  color: #334155 !important;
}
[data-theme="light"] .text-slate-300:not(button):not(.badge):not(.btn):not(.btn-primary):not([data-add-to-cart]):not(.cart-badge):not(.wishlist-badge):not([style*="color"]):not([style*="--text-color"]):not([style*="--muted-color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .text-slate-400:not(button):not(.badge):not(.btn):not(.btn-primary):not([data-add-to-cart]):not(.cart-badge):not(.wishlist-badge):not([style*="color"]):not([style*="--text-color"]):not([style*="--muted-color"]):not([data-surface-tone="dark"] *) {
  color: #334155 !important;
}

[data-theme="light"] .text-slate-500:not([style*="color"]):not([style*="--muted-color"]):not([data-surface-tone="dark"] *) {
  color: ${resolvedLightMuted} !important;
}

/* High Contrast Button Styling in Light Theme */
/* 1. Emerald Primary Buttons & CTAs - High contrast deep forest green text (unless seller set custom CTA colors) */
[data-theme="light"] button.bg-emerald-500:not([style*="background"]),
[data-theme="light"] button.bg-emerald-600:not([style*="background"]),
[data-theme="light"] a.bg-emerald-500:not([style*="background"]),
[data-theme="light"] a.bg-emerald-600:not([style*="background"]),
[data-theme="light"] button[class*="from-emerald"]:not([style*="background"]),
[data-theme="light"] a[class*="from-emerald"]:not([style*="background"]),
[data-theme="light"] .btn-primary:not([style*="background"]),
[data-theme="light"] .btn-checkout-cta:not([style*="background"]) {
  background: #10B981 !important;
  color: #022C22 !important;
  font-weight: 700 !important;
}
[data-theme="light"] button.bg-emerald-500:not([style*="color"]) *,
[data-theme="light"] button.bg-emerald-600:not([style*="color"]) *,
[data-theme="light"] a.bg-emerald-500:not([style*="color"]) *,
[data-theme="light"] a.bg-emerald-600:not([style*="color"]) *,
[data-theme="light"] button[class*="from-emerald"]:not([style*="color"]) *,
[data-theme="light"] a[class*="from-emerald"]:not([style*="color"]) *,
[data-theme="light"] .btn-primary:not([style*="color"]) *,
[data-theme="light"] .btn-checkout-cta:not([style*="color"]) * {
  color: #022C22 !important;
}

/* 2. Secondary, Outline & Filter Buttons in Light Theme */
[data-theme="light"] .product-filter-btn,
[data-theme="light"] button[data-filter],
[data-theme="light"] .btn-secondary,
[data-theme="light"] .btn-outline,
[data-theme="light"] button.bg-slate-900,
[data-theme="light"] button.bg-slate-950,
[data-theme="light"] a.bg-slate-900,
[data-theme="light"] a.bg-slate-950 {
  background-color: #F1F5F9 !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
}
[data-theme="light"] .product-filter-btn *,
[data-theme="light"] button[data-filter] *,
[data-theme="light"] .btn-secondary *,
[data-theme="light"] .btn-outline *,
[data-theme="light"] button.bg-slate-900 *,
[data-theme="light"] button.bg-slate-950 *,
[data-theme="light"] a.bg-slate-900 *,
[data-theme="light"] a.bg-slate-950 * {
  color: #0F172A !important;
}

[data-theme="light"] .product-filter-btn.active,
[data-theme="light"] button[data-filter].active {
  background-color: #10B981 !important;
  border-color: #10B981 !important;
  color: #022C22 !important;
}
[data-theme="light"] .product-filter-btn.active *,
[data-theme="light"] button[data-filter].active * {
  color: #022C22 !important;
}

/* 3. Header Action Buttons in Light Theme (preserving custom button colors) */
[data-theme="light"] .header-auth-btn:not([style*="background"]),
[data-theme="light"] .header-wishlist-btn:not([style*="background"]),
[data-theme="light"] .mobile-menu-btn:not([style*="background"]) {
  background-color: var(--action-btn-bg, #F8FAFC) !important;
  border: 1px solid var(--action-btn-border, #CBD5E1) !important;
  color: var(--action-btn-color, #0F172A) !important;
}
[data-theme="light"] .header-auth-btn:not([style*="color"]) *,
[data-theme="light"] .header-wishlist-btn:not([style*="color"]) *,
[data-theme="light"] .mobile-menu-btn:not([style*="color"]) * {
  color: var(--action-btn-color, #0F172A) !important;
}

[data-theme="light"] .cart-icon-btn:not([style*="background"]) {
  background-color: var(--action-btn-bg, #ECFDF5) !important;
  border: 1px solid var(--action-btn-border, #A7F3D0) !important;
  color: var(--action-btn-color, #065F46) !important;
}
[data-theme="light"] .cart-icon-btn:not([style*="color"]) * {
  color: var(--action-btn-color, #065F46) !important;
}

/* 4. Catch-all for any other buttons in light theme (preserving custom inline colors, PDP tabs & dark surfaces) */
[data-theme="light"] button:not(.btn-primary):not(.product-tab-btn):not(#product-specs-toggle-btn):not(#product-contact-chat-btn):not([class*="bg-emerald"]):not([class*="from-emerald"]):not([class*="bg-rose"]):not([class*="bg-red"]):not(.cart-badge):not(.wishlist-badge):not([style*="color"]):not([style*="background"]):not([data-surface-tone="dark"] button),
[data-theme="light"] a[role="button"]:not(.btn-primary):not(.product-tab-btn):not([class*="bg-emerald"]):not([class*="from-emerald"]):not([style*="color"]):not([style*="background"]) {
  color: #0F172A !important;
}
[data-theme="light"] button:not(.btn-primary):not(.product-tab-btn):not(#product-specs-toggle-btn):not(#product-contact-chat-btn):not([class*="bg-emerald"]):not([class*="from-emerald"]):not([class*="bg-rose"]):not([class*="bg-red"]):not(.cart-badge):not(.wishlist-badge):not([style*="color"]):not([style*="background"]):not([data-surface-tone="dark"] button) *,
[data-theme="light"] a[role="button"]:not(.btn-primary):not(.product-tab-btn):not([class*="bg-emerald"]):not([class*="from-emerald"]):not([style*="color"]):not([style*="background"]) * {
  color: #0F172A !important;
}

/* Product Cards & Storefront Components in Light Theme */
[data-theme="light"] [data-card-style]:not([data-card-style="minimal"]) .product-card:not([style*="background"]),
[data-theme="light"] [data-card-style]:not([data-card-style="minimal"]) .sovereign-product-card:not([style*="background"]),
[data-theme="light"] .product-card:not([style*="background"]),
[data-theme="light"] .sovereign-product-card:not([style*="background"]) {
  background-color: var(--card-bg, #FFFFFF) !important;
}
[data-theme="light"] [data-card-style="minimal"] .product-card:not([style*="background"]),
[data-theme="light"] [data-card-style="minimal"] .sovereign-product-card:not([style*="background"]) {
  background-color: transparent !important;
}
[data-theme="light"] .product-card:not([style*="border-color"]),
[data-theme="light"] .sovereign-product-card:not([style*="border-color"]) {
  border-color: var(--card-border, #E2E8F0) !important;
}
[data-theme="light"] [data-card-style="neo-brutalist"] .sovereign-product-card:not([style*="border-color"]) {
  border-color: var(--card-border, #0F172A) !important;
}
[data-theme="light"] .product-card:not([style*="box-shadow"]),
[data-theme="light"] .sovereign-product-card:not([style*="box-shadow"]) {
  box-shadow: var(--card-shadow, 0 4px 14px rgba(15, 23, 42, 0.06)) !important;
}
[data-theme="light"] [data-card-style="minimal"] .sovereign-product-card:not([style*="box-shadow"]),
[data-theme="light"] [data-card-style="outlined-bold"] .sovereign-product-card:not([style*="box-shadow"]) {
  box-shadow: none !important;
}
[data-theme="light"] [data-card-style="neo-brutalist"] .sovereign-product-card:not([style*="box-shadow"]) {
  box-shadow: 4px 4px 0px var(--accent-color, #10B981) !important;
}

[data-theme="light"] [style*="--card-bg"] .product-card:not([style*="background"]),
[data-theme="light"] [style*="--card-bg"] .sovereign-product-card:not([style*="background"]) {
  background-color: var(--card-bg) !important;
}
[data-theme="light"] [style*="--card-border"] .product-card:not([style*="border-color"]),
[data-theme="light"] [style*="--card-border"] .sovereign-product-card:not([style*="border-color"]) {
  border-color: var(--card-border) !important;
}
[data-theme="light"] [style*="--card-color"] .product-card:not([style*="color"]),
[data-theme="light"] [style*="--card-color"] .sovereign-product-card:not([style*="color"]) {
  color: var(--card-color) !important;
}

[data-theme="light"] .sovereign-product-card h3:not([style*="color"]) a:not([style*="color"]),
[data-theme="light"] .sovereign-product-card h3:not([style*="color"]) {
  color: var(--heading-color, var(--card-color, #0F172A)) !important;
}
[data-theme="light"] .sovereign-product-card h3 a:hover {
  color: var(--accent-color, #059669) !important;
}

[data-theme="light"] .sovereign-product-card .text-emerald-400:not([style*="color"]),
[data-theme="light"] .product-card .text-emerald-400:not([style*="color"]),
[data-theme="light"] .product-price:not([style*="color"]),
[data-theme="light"] [data-price-display]:not([style*="color"]) {
  color: var(--accent-color, #047857) !important; /* Deep rich emerald (WCAG AAA compliant on white) */
  font-weight: 700 !important;
}

[data-theme="light"] [data-button-style="soft"] [data-add-to-cart="true"]:not([style*="background"]),
[data-theme="light"] [data-button-style="soft"] .btn-add-to-cart:not([style*="background"]),
[data-theme="light"] [data-add-to-cart="true"]:not([style*="background"]):not([class*="bg-emerald-500"]):not([class*="bg-transparent"]):not([class*="bg-gradient"]) {
  background-color: var(--cta-bg, #ECFDF5) !important;
  color: var(--cta-text, #065F46) !important;
  border-color: var(--cta-bg, #A7F3D0) !important;
}
[data-theme="light"] [data-button-style="solid"] .btn-add-to-cart:not([style*="background"]) {
  background-color: var(--cta-bg, #10B981) !important;
  color: var(--cta-text, #022C22) !important;
  border-color: var(--cta-bg, #10B981) !important;
}
[data-theme="light"] [data-button-style="outline"] .btn-add-to-cart:not([style*="background"]) {
  background-color: transparent !important;
  color: var(--cta-text, var(--cta-bg, #047857)) !important;
  border-color: var(--cta-bg, #10B981) !important;
}
[data-theme="light"] [data-add-to-cart="true"]:not([style*="background"]):hover,
[data-theme="light"] .btn-add-to-cart:not([style*="background"]):hover {
  background-color: var(--cta-bg, #10B981) !important;
  color: var(--cta-text, #022C22) !important;
  border-color: var(--cta-bg, #10B981) !important;
}

/* Wishlist Button Styling */
.btn-product-wishlist {
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}
.btn-product-wishlist:hover {
  transform: scale(1.1);
}
.btn-product-wishlist.active {
  animation: wishlist-heart-pulse 0.4s ease;
  color: #f43f5e !important;
}
.btn-product-wishlist.active svg,
.btn-product-wishlist.active .wishlist-icon {
  fill: #f43f5e !important;
  color: #f43f5e !important;
}
@keyframes wishlist-heart-pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.3); }
  100% { transform: scale(1); }
}

[data-theme="light"] .btn-product-wishlist,
[data-theme="light"] #product-wishlist-btn,
[data-theme="light"] .btn-product-detail-wishlist {
  background-color: #FFFFFF !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08) !important;
}
[data-theme="light"] .btn-product-wishlist:hover,
[data-theme="light"] #product-wishlist-btn:hover,
[data-theme="light"] .btn-product-detail-wishlist:hover {
  background-color: #FFF1F2 !important;
  border-color: #FDA4AF !important;
  color: #E11D48 !important;
}
[data-theme="light"] .btn-product-wishlist.active,
[data-theme="light"] #product-wishlist-btn.active,
[data-theme="light"] .btn-product-detail-wishlist.active {
  background-color: #FFE4E6 !important;
  border-color: #FB7185 !important;
  color: #E11D48 !important;
}

[data-theme="light"] #product-wishlist-btn .wishlist-btn-text,
[data-theme="light"] .btn-product-detail-wishlist .wishlist-btn-text {
  color: inherit !important;
}

/* Product Detail Studio Elements in Light Theme */
[data-theme="light"] #product-zoom-container {
  background-color: #F8FAFC !important;
  border-color: #E2E8F0 !important;
}
[data-theme="light"] #product-image-prev,
[data-theme="light"] #product-image-next,
[data-theme="light"] #product-thumb-prev,
[data-theme="light"] #product-thumb-next {
  background-color: #FFFFFF !important;
  border-color: #CBD5E1 !important;
  color: #0F172A !important;
  box-shadow: 0 2px 4px rgba(0,0,0,0.06) !important;
}
[data-theme="light"] #product-image-prev:hover,
[data-theme="light"] #product-image-next:hover,
[data-theme="light"] #product-thumb-prev:hover,
[data-theme="light"] #product-thumb-next:hover {
  background-color: #F1F5F9 !important;
  color: #022C22 !important;
}
[data-theme="light"] .product-thumb-btn {
  background-color: #FFFFFF !important;
  border-color: #E2E8F0 !important;
}
[data-theme="light"] .product-thumb-btn.active {
  border-color: var(--color-primary, #10B981) !important;
}
[data-theme="light"] .product-tabs-shell {
  background-color: var(--pdp-tab-bg, #F8FAFC) !important;
  border-color: var(--pdp-tab-border, #E2E8F0) !important;
}
[data-theme="light"] #product-tabs-header {
  border-color: var(--pdp-tab-border, #E2E8F0) !important;
}
[data-theme="light"] .product-tab-btn {
  color: var(--pdp-tab-inactive-color, #475569) !important;
}
[data-theme="light"] .product-tab-btn:hover {
  color: #0F172A !important;
}
[data-theme="light"] .product-tab-btn.active {
  color: var(--pdp-tab-active-color, var(--color-primary, #047857)) !important;
  border-color: var(--pdp-tab-active-color, var(--color-primary, #047857)) !important;
}
[data-theme="light"] .product-tab-count {
  background-color: #E2E8F0 !important;
  color: #334155 !important;
}
[data-theme="light"] .product-tab-btn.active .product-tab-count {
  background-color: rgba(16, 185, 129, 0.14) !important;
  color: #047857 !important;
}
[data-theme="light"] [data-tab-style="pills"] .product-tab-btn.active,
[data-theme="light"] [data-tab-style="segmented"] .product-tab-btn.active,
[data-theme="light"] [data-tab-style="cards"] .product-tab-btn.active {
  background-color: var(--pdp-tab-active-bg, #047857) !important;
  color: #FFFFFF !important;
  border-color: transparent !important;
}
[data-theme="light"] [data-tab-style="pills"] .product-tab-btn.active *,
[data-theme="light"] [data-tab-style="segmented"] .product-tab-btn.active *,
[data-theme="light"] [data-tab-style="cards"] .product-tab-btn.active * {
  color: #FFFFFF !important;
}
[data-theme="light"] #product-specs-toggle-btn {
  background-color: #ECFDF5 !important;
  border-color: #A7F3D0 !important;
  color: #047857 !important;
}
[data-theme="light"] #product-specs-toggle-btn:hover {
  background-color: #D1FAE5 !important;
}
[data-theme="light"] .product-spec-card,
[data-theme="light"] .product-contact-card {
  background-color: var(--pdp-spec-bg, #FFFFFF) !important;
  border-color: var(--pdp-spec-border, #E2E8F0) !important;
}
[data-theme="light"] .product-spec-key,
[data-theme="light"] .product-contact-kicker {
  color: #64748B !important;
}
[data-theme="light"] .product-warranty-key {
  color: #B45309 !important;
}
[data-theme="light"] .product-spec-val,
[data-theme="light"] .product-contact-val {
  color: #0F172A !important;
}
[data-theme="light"] .product-contact-chat-cta {
  color: #0369A1 !important;
}
[data-theme="light"] #sovereign-product-detail-container [class*="bg-slate-900"],
[data-theme="light"] #sovereign-product-detail-container [class*="bg-slate-950"] {
  background-color: var(--pdp-spec-bg, #FFFFFF) !important;
  border-color: var(--pdp-spec-border, #E2E8F0) !important;
  color: #1E293B !important;
}
[data-theme="light"] #sovereign-product-detail-container [class*="text-slate-300"],
[data-theme="light"] #sovereign-product-detail-container [class*="text-slate-400"] {
  color: #475569 !important;
}
[data-theme="light"] #sovereign-product-detail-container [class*="text-white"],
[data-theme="light"] #sovereign-product-detail-container [class*="text-slate-100"] {
  color: #0F172A !important;
}
[data-theme="light"] #product-detail-title {
  color: #0F172A !important;
}
[data-theme="light"] #product-qty-val {
  color: #0F172A !important;
}
[data-theme="light"] #product-qty-minus,
[data-theme="light"] #product-qty-plus {
  color: #475569 !important;
}

/* Universal Contact Page Spacing & Anti-Collapse */
[data-page-path="/contact"] {
  min-height: 100vh !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: space-between !important;
}

[data-page-path="/contact"] > [data-section-id*="header"],
[data-page-path="/contact"] > [data-section-type="header"] {
  flex-shrink: 0 !important;
  margin-bottom: 1.5rem !important;
}

[data-page-path="/contact"] [data-section-type="contact-form"],
[data-section-type="contact-form"] {
  margin-top: 2rem !important;
  margin-bottom: 2.5rem !important;
  padding-top: 1rem !important;
  padding-bottom: 1.5rem !important;
  flex-grow: 1 !important;
}

[data-page-path="/contact"] [data-section-type="rich-text"] {
  margin-top: 1.5rem !important;
  margin-bottom: 2.5rem !important;
  max-width: 960px !important;
  margin-left: auto !important;
  margin-right: auto !important;
}

[data-page-path="/contact"] > [data-section-id*="footer"],
[data-page-path="/contact"] > [data-section-type="footer"] {
  margin-top: auto !important;
  flex-shrink: 0 !important;
}

/* Auth Modal Alerts & Sign In Required Banner */
#auth-modal-error {
  transition: all 0.25s ease;
}

[data-theme="light"] #auth-modal-error,
[data-theme="light"] #login-error-alert,
[data-theme="light"] #register-error-alert {
  background-color: #FEF2F2 !important;
  border: 1px solid #FECACA !important;
  color: #991B1B !important;
  box-shadow: 0 2px 6px -1px rgba(239, 68, 68, 0.1) !important;
}

[data-theme="light"] #auth-modal-error-text {
  color: #991B1B !important;
  font-weight: 500 !important;
}

[data-theme="light"] #auth-modal-error-dismiss {
  color: #DC2626 !important;
}

[data-theme="light"] #auth-modal-error-dismiss:hover {
  color: #7F1D1D !important;
}

/* Specifically when "Sign In Required" banner is active */
#auth-modal-error.auth-signin-required-banner {
  background-color: rgba(245, 158, 11, 0.15) !important;
  border: 1px solid rgba(245, 158, 11, 0.45) !important;
  color: #FCD34D !important;
}

[data-theme="light"] #auth-modal-error.auth-signin-required-banner {
  background-color: #FFFBEB !important;
  border: 1px solid #FCD34D !important;
  color: #92400E !important;
  box-shadow: 0 4px 12px -2px rgba(245, 158, 11, 0.15) !important;
}

[data-theme="light"] #auth-modal-error.auth-signin-required-banner #auth-modal-error-text {
  color: #92400E !important;
  font-weight: 600 !important;
}

[data-theme="light"] #auth-modal-error.auth-signin-required-banner #auth-modal-error-dismiss {
  color: #B45309 !important;
}

[data-theme="light"] #auth-modal-success {
  background-color: #ECFDF5 !important;
  border: 1px solid #A7F3D0 !important;
  color: #065F46 !important;
}

[data-theme="light"] #auth-modal-success-text {
  color: #065F46 !important;
}

/* ==============================================================================
 * Comprehensive Dark Theme High-Contrast & Input Visibility Rules
 * ============================================================================== */
[data-theme="dark"] {
  color-scheme: dark;
  --color-background: ${resolvedDarkBg} !important;
  --color-surface: ${resolvedDarkSurface} !important;
  --color-surface-hover: #1E293B !important;
  --color-text: ${resolvedDarkText} !important;
  --color-text-secondary: #CBD5E1 !important;
  --color-text-muted: ${resolvedDarkMuted} !important;
  --color-border: ${resolvedDarkBorder} !important;
}

[data-theme="dark"] html,
[data-theme="dark"] body:not([style*="background"]),
[data-theme="dark"] [data-page-path],
[data-theme="dark"] main:not([style*="background"]) {
  background-color: ${resolvedDarkBg} !important;
  color: ${resolvedDarkText} !important;
}

/* 1. Internal Input Text Boxes, Textareas & Selects in Dark Theme */
[data-theme="dark"] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="search"]),
[data-theme="dark"] textarea,
[data-theme="dark"] select {
  background-color: #0B1120 !important;
  color: #FFFFFF !important;
  border: 1.5px solid #334155 !important;
  border-radius: 12px;
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.4) !important;
  caret-color: #10B981 !important;
}

[data-theme="dark"] input:not([type="search"])::placeholder,
[data-theme="dark"] textarea::placeholder {
  color: #94A3B8 !important;
  opacity: 1 !important;
}

[data-theme="dark"] input:not([type="search"]):focus,
[data-theme="dark"] textarea:focus,
[data-theme="dark"] select:focus {
  background-color: #0F172A !important;
  color: #FFFFFF !important;
  border-color: #10B981 !important;
  outline: 2px solid rgba(16, 185, 129, 0.4) !important;
  outline-offset: 1px;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.2), inset 0 2px 4px rgba(0, 0, 0, 0.35) !important;
}

[data-theme="dark"] select option {
  background-color: #0F172A !important;
  color: #F8FAFC !important;
  padding: 8px 12px;
}

[data-theme="dark"] input[type="checkbox"],
[data-theme="dark"] input[type="radio"] {
  accent-color: #10B981 !important;
}

/* 2. Text Visibility & Contrast Boosts in Dark Theme (WCAG AAA / AA) without clobbering custom colors or light sections */
[data-theme="dark"] h1:not([style*="color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] h2:not([style*="color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] h3:not([style*="color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] h4:not([style*="color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] h5:not([style*="color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] h6:not([style*="color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] .font-heading:not([style*="color"]):not([data-surface-tone="light"] *) {
  color: var(--heading-color, ${resolvedDarkHeading});
}

[data-theme="dark"] label:not([style*="color"]):not([style*="--text-color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] .form-label:not([style*="color"]):not([style*="--text-color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] span.font-semibold:not(.badge):not(.cart-badge):not(.wishlist-badge):not(.product-spec-key):not(.product-warranty-key):not(.product-contact-kicker):not(.product-contact-chat-cta):not(.product-tab-count):not([style*="color"]):not([style*="--text-color"]):not([data-surface-tone="light"] *) {
  color: #E2E8F0 !important;
}

[data-theme="dark"] .text-slate-400:not([style*="color"]):not([style*="--muted-color"]):not([style*="--text-color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] .text-gray-400:not([style*="color"]):not([style*="--muted-color"]):not([style*="--text-color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] .text-zinc-400:not([style*="color"]):not([style*="--muted-color"]):not([style*="--text-color"]):not([data-surface-tone="light"] *) {
  color: #CBD5E1 !important;
}

[data-theme="dark"] .text-slate-500:not([style*="color"]):not([style*="--muted-color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] .text-slate-600:not([style*="color"]):not([style*="--muted-color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] .text-gray-500:not([style*="color"]):not([style*="--muted-color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] .text-gray-600:not([style*="color"]):not([style*="--muted-color"]):not([data-surface-tone="light"] *) {
  color: #94A3B8 !important;
}

[data-theme="dark"] .text-slate-300:not([style*="color"]):not([style*="--text-color"]):not([style*="--muted-color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] .text-gray-300:not([style*="color"]):not([style*="--text-color"]):not([style*="--muted-color"]):not([data-surface-tone="light"] *) {
  color: #E2E8F0 !important;
}

/* 3. Cards & Product Displays in Dark Theme (preserving seller custom colors & card variants) */
[data-theme="dark"] .product-card:not([style*="background"]):not([class*="bg-"]),
[data-theme="dark"] .sovereign-product-card:not([style*="background"]):not([class*="bg-"]),
[data-theme="dark"] [data-card-style="bordered"] .sovereign-product-card:not([style*="background"]) {
  background-color: var(--card-bg, rgba(15, 23, 42, 0.8)) !important;
}
[data-theme="dark"] .product-card:not([style*="border-color"]):not([class*="border-"]),
[data-theme="dark"] .sovereign-product-card:not([style*="border-color"]):not([class*="border-"]),
[data-theme="dark"] [data-card-style="bordered"] .sovereign-product-card:not([style*="border-color"]) {
  border-color: var(--card-border, rgba(51, 65, 85, 0.7)) !important;
}
[data-theme="dark"] [style*="--card-bg"] .product-card:not([style*="background"]),
[data-theme="dark"] [style*="--card-bg"] .sovereign-product-card:not([style*="background"]) {
  background-color: var(--card-bg) !important;
}
[data-theme="dark"] [style*="--card-border"] .product-card:not([style*="border-color"]),
[data-theme="dark"] [style*="--card-border"] .sovereign-product-card:not([style*="border-color"]) {
  border-color: var(--card-border) !important;
}

[data-theme="dark"] .sovereign-product-card h3:not([style*="color"]) a:not([style*="color"]),
[data-theme="dark"] .sovereign-product-card h3:not([style*="color"]) {
  color: var(--heading-color, var(--card-color, #F1F5F9)) !important;
}

[data-theme="dark"] .sovereign-product-card h3 a:hover {
  color: var(--accent-color, #6EE7B7) !important;
}

[data-theme="dark"] .text-emerald-400:not([style*="color"]) {
  color: var(--accent-color, #34D399) !important;
}

[data-theme="dark"] button.bg-emerald-500,
[data-theme="dark"] .btn-primary {
  color: #022C22 !important;
  font-weight: 700 !important;
}

[data-theme="dark"] .btn-product-wishlist {
  background-color: rgba(15, 23, 42, 0.85) !important;
  border: 1px solid rgba(51, 65, 85, 0.8) !important;
  color: #CBD5E1 !important;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3) !important;
}

[data-theme="dark"] .btn-product-wishlist:hover,
[data-theme="dark"] .btn-product-wishlist.active {
  background-color: rgba(136, 19, 55, 0.4) !important;
  border-color: #FB7185 !important;
  color: #FB7185 !important;
}

/* 4. Product Detail Tabs in Dark Theme & Universal Tab Styles */
.product-tabs-shell {
  transition: border-color 0.2s ease, background-color 0.2s ease;
}
.product-tab-btn {
  border-radius: 0;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}
[data-tab-style="pills"] #product-tabs-header {
  border-bottom-width: 0 !important;
  gap: 0.5rem;
  padding-bottom: 0.25rem;
}
[data-tab-style="pills"] .product-tab-btn {
  border-bottom-width: 0 !important;
  border-radius: 9999px !important;
  padding: 0.45rem 0.9rem !important;
  border: 1px solid rgba(148, 163, 184, 0.22) !important;
}
[data-tab-style="segmented"] #product-tabs-header {
  border-bottom-width: 0 !important;
  background: rgba(15, 23, 42, 0.45);
  border: 1px solid var(--pdp-tab-border, rgba(148, 163, 184, 0.2));
  border-radius: 0.85rem;
  padding: 0.25rem !important;
  gap: 0.25rem;
}
[data-theme="light"] [data-tab-style="segmented"] #product-tabs-header {
  background: #E2E8F0;
}
[data-tab-style="segmented"] .product-tab-btn {
  border-bottom-width: 0 !important;
  border-radius: 0.65rem !important;
  padding: 0.45rem 0.85rem !important;
}
[data-tab-style="cards"] #product-tabs-header {
  border-bottom-width: 0 !important;
  gap: 0.5rem;
}
[data-tab-style="cards"] .product-tab-btn {
  border-bottom-width: 0 !important;
  border-radius: 0.75rem !important;
  padding: 0.55rem 0.9rem !important;
  border: 1px solid var(--pdp-tab-border, rgba(148, 163, 184, 0.22)) !important;
}
.product-spec-card,
.product-contact-card {
  transition: border-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
}
.product-spec-card:hover,
.product-contact-card:hover {
  transform: translateY(-1px);
}
@media (max-width: 640px) {
  #product-tabs-header {
    scroll-snap-type: x proximity;
    -webkit-overflow-scrolling: touch;
    padding-right: 1rem;
  }
  .product-tab-btn {
    scroll-snap-align: start;
  }
}

[data-theme="dark"] .product-tabs-shell {
  background-color: var(--pdp-tab-bg, rgba(15, 23, 42, 0.65)) !important;
  border-color: var(--pdp-tab-border, #1E293B) !important;
}
[data-theme="dark"] .product-tab-btn {
  color: var(--pdp-tab-inactive-color, #CBD5E1) !important;
}
[data-theme="dark"] [data-tab-style="underline"] .product-tab-btn {
  border-bottom: 2px solid transparent !important;
}
[data-theme="dark"] .product-tab-btn:hover {
  color: #FFFFFF !important;
}
[data-theme="dark"] .product-tab-btn.active {
  color: var(--pdp-tab-active-color, #34D399) !important;
  font-weight: 700 !important;
}
[data-theme="dark"] [data-tab-style="underline"] .product-tab-btn.active {
  border-bottom-color: var(--pdp-tab-active-color, #10B981) !important;
}
[data-theme="dark"] [data-tab-style="pills"] .product-tab-btn.active,
[data-theme="dark"] [data-tab-style="segmented"] .product-tab-btn.active,
[data-theme="dark"] [data-tab-style="cards"] .product-tab-btn.active {
  background-color: var(--pdp-tab-active-bg, rgba(16, 185, 129, 0.16)) !important;
  border-color: var(--pdp-tab-active-color, rgba(16, 185, 129, 0.45)) !important;
  color: var(--pdp-tab-active-color, #34D399) !important;
}
[data-theme="dark"] .product-spec-card,
[data-theme="dark"] .product-contact-card,
[data-theme="dark"] .product-tab-pane [class*="bg-slate-900"] {
  background-color: var(--pdp-spec-bg, #0F172A) !important;
  border-color: var(--pdp-spec-border, #334155) !important;
}
[data-theme="dark"] .product-spec-key,
[data-theme="dark"] .product-contact-kicker {
  color: #94A3B8 !important;
}
[data-theme="dark"] .product-warranty-key {
  color: #FBBF24 !important;
}
[data-theme="dark"] .product-contact-chat-cta {
  color: #38BDF8 !important;
}
[data-theme="dark"] #product-detail-description {
  color: #E2E8F0 !important;
}

/* 5. Checkout & Cart Components in Dark Theme */
[data-theme="dark"] #checkout-name,
[data-theme="dark"] #checkout-email,
[data-theme="dark"] #checkout-phone,
[data-theme="dark"] #checkout-address,
[data-theme="dark"] #checkout-city,
[data-theme="dark"] #checkout-state,
[data-theme="dark"] #checkout-pincode,
[data-theme="dark"] #checkout-postal-code,
[data-theme="dark"] #checkout-country,
[data-theme="dark"] #checkout-coupon-input,
[data-theme="dark"] #cart-page-coupon-input {
  background-color: #0B1120 !important;
  color: #FFFFFF !important;
  border: 1.5px solid #334155 !important;
}

[data-theme="dark"] label[class*="border-slate-800"] {
  background-color: #0B1120 !important;
  border: 1px solid #334155 !important;
  color: #F8FAFC !important;
}

[data-theme="dark"] label[class*="border-slate-800"]:hover {
  border-color: #10B981 !important;
  background-color: #0F172A !important;
}

[data-theme="dark"] #checkout-available-promos .promo-chip {
  background-color: #1E293B !important;
  border: 1px solid #334155 !important;
  color: #F8FAFC !important;
}

[data-theme="dark"] #checkout-available-promos .promo-chip:hover {
  background-color: rgba(16, 185, 129, 0.2) !important;
  border-color: #10B981 !important;
  color: #34D399 !important;
}

[data-theme="dark"] #checkout-active-coupon {
  background-color: rgba(16, 185, 129, 0.18) !important;
  border-color: #10B981 !important;
  color: #34D399 !important;
}

/* 6. Navigation & Action Buttons in Dark Theme (preserving seller custom navLinkColor/CTA colors & light surfaces) */
[data-theme="dark"] nav a:not([style*="color"]):not([class*="btn"]):not([data-surface-tone="light"] *),
[data-theme="dark"] .sovereign-nav-links a:not([style*="color"]):not([data-surface-tone="light"] *),
[data-theme="dark"] header a:not([style*="color"]):not([class*="btn"]):not([data-surface-tone="light"] *) {
  color: var(--nav-link-color, var(--link-color, #E2E8F0)) !important;
}

[data-theme="dark"] nav a:not([style*="color"]):not([class*="btn"]):not([data-surface-tone="light"] *):hover,
[data-theme="dark"] .sovereign-nav-links a:not([style*="color"]):not([data-surface-tone="light"] *):hover,
[data-theme="dark"] header a:not([style*="color"]):not([class*="btn"]):not([data-surface-tone="light"] *):hover {
  color: var(--nav-hover-color, var(--accent-color, #34D399)) !important;
}

[data-theme="dark"] .header-auth-btn:not([style*="background"]),
[data-theme="dark"] .header-wishlist-btn:not([style*="background"]),
[data-theme="dark"] .mobile-menu-btn:not([style*="background"]) {
  background-color: var(--action-btn-bg, rgba(15, 23, 42, 0.8)) !important;
  border: 1px solid var(--action-btn-border, #334155) !important;
  color: var(--action-btn-color, #F8FAFC) !important;
}

[data-theme="dark"] .header-auth-btn:hover,
[data-theme="dark"] .header-wishlist-btn:hover,
[data-theme="dark"] .mobile-menu-btn:hover,
[data-theme="dark"] .cart-icon-btn:hover {
  background-color: var(--action-btn-hover-bg, #1E293B) !important;
  border-color: var(--action-btn-hover-bg, #10B981) !important;
  color: var(--action-btn-hover-color, #FFFFFF) !important;
}

[data-theme="dark"] .cart-icon-btn:not([style*="background"]) {
  background-color: var(--action-btn-bg, rgba(16, 185, 129, 0.15)) !important;
  border: 1px solid var(--action-btn-border, rgba(16, 185, 129, 0.4)) !important;
  color: var(--action-btn-color, #34D399) !important;
}

/* 7. Footer in Dark Theme (preserving seller custom background, headings, text & link colors) */
[data-theme="dark"] .sovereign-footer:not([style*="background"]) {
  background-color: #0B1120 !important;
  border-top: 1px solid #1E293B !important;
}

[data-theme="dark"] .sovereign-footer:not([data-surface-tone="light"]) h3:not([style*="color"]):not([style*="--heading-color"]),
[data-theme="dark"] .sovereign-footer:not([data-surface-tone="light"]) h4:not([style*="color"]):not([style*="--heading-color"]),
[data-theme="dark"] .sovereign-footer:not([data-surface-tone="light"]) .footer-heading:not([style*="color"]):not([style*="--heading-color"]) {
  color: var(--heading-color, #FFFFFF) !important;
}
[data-surface-tone="dark"] .footer-heading {
  color: var(--heading-color, #FFFFFF) !important;
}

[data-theme="dark"] .sovereign-footer:not([data-surface-tone="light"]) p:not([style*="color"]):not([style*="--text-color"]),
[data-theme="dark"] .sovereign-footer:not([data-surface-tone="light"]) .footer-text:not([style*="color"]):not([style*="--text-color"]) {
  color: var(--text-color, var(--muted-color, #CBD5E1)) !important;
}

[data-theme="dark"] .sovereign-footer:not([data-surface-tone="light"]) a:not([style*="color"]):not([style*="--footer-link-color"]):not([style*="--link-color"]),
[data-theme="dark"] .sovereign-footer:not([data-surface-tone="light"]) .footer-bottom:not([style*="color"]):not([style*="--text-color"]) {
  color: var(--footer-link-color, var(--link-color, #CBD5E1)) !important;
}

[data-theme="dark"] .sovereign-footer:not([style*="--accent-color"]):not([data-surface-tone="light"]) a:hover {
  color: var(--accent-color, #34D399) !important;
}

[data-theme="light"] input,
[data-theme="light"] textarea,
[data-theme="light"] select {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
  border-color: #CBD5E1 !important;
}

[data-theme="light"] input::placeholder,
[data-theme="light"] textarea::placeholder {
  color: #475569 !important;
  opacity: 1 !important;
}

[data-theme="light"] .cart-drawer {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
  border-left: 1px solid #E2E8F0 !important;
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.12) !important;
}

[data-theme="light"] .cart-drawer-header {
  background-color: #F8FAFC !important;
  border-bottom: 1px solid #E2E8F0 !important;
}

[data-theme="light"] .cart-drawer-title {
  color: #0F172A !important;
}

[data-theme="light"] .cart-drawer-subtitle {
  color: #64748B !important;
}

[data-theme="light"] .cart-drawer-close-btn {
  color: #475569 !important;
  background: #F1F5F9 !important;
  border: 1px solid #E2E8F0 !important;
}

[data-theme="light"] .cart-drawer-close-btn:hover {
  color: #0F172A !important;
  background: #E2E8F0 !important;
}

[data-theme="light"] .cart-drawer-address-section {
  background: #ECFDF5 !important;
  border-bottom: 1px solid #A7F3D0 !important;
}

[data-theme="light"] .cart-drawer-addr-icon {
  color: #059669 !important;
}

[data-theme="light"] .cart-drawer-addr-label {
  color: #047857 !important;
}

[data-theme="light"] .cart-drawer-addr-val {
  color: #064E3B !important;
  font-weight: 700 !important;
}

[data-theme="light"] .cart-drawer-addr-btn {
  color: #047857 !important;
  background: #FFFFFF !important;
  border: 1px solid #A7F3D0 !important;
}

[data-theme="light"] .cart-drawer-addr-btn:hover {
  background: #D1FAE5 !important;
}

[data-theme="light"] .cart-drawer-dropdown-title {
  color: #047857 !important;
}

[data-theme="light"] .cart-drawer-addr-option {
  background: #FFFFFF !important;
  border: 1px solid #E2E8F0 !important;
  color: #1E293B !important;
}

[data-theme="light"] .cart-drawer-addr-option:hover,
[data-theme="light"] .cart-drawer-addr-option.active {
  background: #D1FAE5 !important;
  border-color: #059669 !important;
  color: #047857 !important;
}

[data-theme="light"] .cart-drawer-pincode-input {
  background: #FFFFFF !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] .cart-drawer-item {
  background: #F8FAFC !important;
  border: 1px solid #E2E8F0 !important;
}

[data-theme="light"] .cart-drawer-item-title {
  color: #0F172A !important;
  font-weight: 700 !important;
}

[data-theme="light"] .cart-drawer-item-price {
  color: #059669 !important;
}

[data-theme="light"] .cart-drawer-stepper {
  background: #FFFFFF !important;
  border: 1px solid #CBD5E1 !important;
}

[data-theme="light"] .cart-drawer-qty-btn {
  background: #F1F5F9 !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] .cart-drawer-qty-btn:hover {
  background: #E2E8F0 !important;
  color: #059669 !important;
}

[data-theme="light"] .cart-drawer-qty-val {
  color: #0F172A !important;
}

[data-theme="light"] .cart-drawer-remove-item {
  color: #E11D48 !important;
}

[data-theme="light"] .cart-drawer-coupon-box {
  background: #F8FAFC !important;
  border: 1px solid #E2E8F0 !important;
}

[data-theme="light"] .cart-drawer-coupon-title {
  color: #1E293B !important;
}

[data-theme="light"] .cart-drawer-coupon-input {
  background: #FFFFFF !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] .cart-drawer-coupon-input::placeholder {
  color: #94A3B8 !important;
}

[data-theme="light"] .cart-drawer-applied-coupon {
  background: #D1FAE5 !important;
  border: 1px solid #6EE7B7 !important;
}

[data-theme="light"] .cart-drawer-applied-code {
  color: #047857 !important;
}

[data-theme="light"] .cart-drawer-applied-text {
  color: #065F46 !important;
}

[data-theme="light"] .cart-drawer-coupon-remove-btn {
  color: #E11D48 !important;
}

[data-theme="light"] .cart-drawer-suggestions-box {
  background: #F8FAFC !important;
  border: 1px dashed #CBD5E1 !important;
}

[data-theme="light"] .cart-drawer-sugg-icon-badge {
  background: #FEF3C7 !important;
  border: 1px solid #FDE68A !important;
  color: #B45309 !important;
  box-shadow: 0 1px 2px rgba(180, 83, 9, 0.08) !important;
}

[data-theme="light"] .cart-drawer-sugg-icon-badge .material-symbols-outlined {
  color: #B45309 !important;
}

[data-theme="light"] .cart-page-sugg-icon-badge {
  background: #FEF3C7 !important;
  border: 1px solid #FDE68A !important;
  color: #B45309 !important;
}

[data-theme="light"] .cart-page-sugg-icon-badge .material-symbols-outlined {
  color: #B45309 !important;
}

/* ── Light Theme: Guest Address Prompt ── */
[data-theme="light"] .cart-drawer-guest-addr-prompt {
  background: #FEF3C7 !important;
  border: 1px solid #FDE68A !important;
  color: #92400E !important;
}
[data-theme="light"] .cart-drawer-guest-addr-login-btn {
  background: #D97706 !important;
  color: #FFFFFF !important;
}
[data-theme="light"] .cart-drawer-guest-addr-login-btn:hover {
  background: #B45309 !important;
}

[data-theme="light"] .cart-drawer-sugg-title {
  color: #1E293B !important;
}

[data-theme="light"] .cart-drawer-sugg-sub {
  color: #64748B !important;
}

[data-theme="light"] .cart-drawer-sugg-card {
  background: #FFFFFF !important;
  border: 1px solid #E2E8F0 !important;
}

[data-theme="light"] .cart-drawer-sugg-name {
  color: #0F172A !important;
}

[data-theme="light"] .cart-drawer-sugg-price {
  color: #059669 !important;
}

[data-theme="light"] .cart-drawer-sugg-add-btn {
  background: #ECFDF5 !important;
  color: #047857 !important;
  border: 1px solid #A7F3D0 !important;
}

[data-theme="light"] .cart-drawer-sugg-add-btn:hover {
  background: #059669 !important;
  color: #FFFFFF !important;
}

[data-theme="light"] .cart-drawer-footer {
  background-color: #FFFFFF !important;
  border-top: 1px solid #E2E8F0 !important;
}

[data-theme="light"] .cart-drawer-summary-label {
  color: #64748B !important;
}

[data-theme="light"] .cart-drawer-summary-val {
  color: #0F172A !important;
}

[data-theme="light"] .cart-drawer-total-label {
  color: #0F172A !important;
}

[data-theme="light"] .cart-drawer-total-val {
  color: #059669 !important;
}

[data-theme="light"] .cart-drawer-checkout-btn {
  background: linear-gradient(135deg, #10B981, #059669) !important;
  color: #FFFFFF !important;
}

[data-theme="light"] .cart-drawer-trust-row {
  color: #64748B !important;
}

[data-theme="light"] .cart-drawer-trust-row .material-symbols-outlined {
  color: #059669 !important;
}

/* Light Theme: Shopping Bag Page (cart.html) */
[data-theme="light"] #sovereign-cart-page-container .rounded-2xl {
  background: #FFFFFF !important;
  border-color: #E2E8F0 !important;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05) !important;
}

[data-theme="light"] #cart-page-address-bar {
  background: #ECFDF5 !important;
  border-color: #A7F3D0 !important;
}

[data-theme="light"] #cart-page-active-address {
  color: #064E3B !important;
}

[data-theme="light"] #cart-page-change-addr-btn {
  background: #FFFFFF !important;
  border-color: #A7F3D0 !important;
  color: #047857 !important;
}

[data-theme="light"] #cart-page-items-list h4 {
  color: #0F172A !important;
}

[data-theme="light"] #cart-page-subtotal {
  color: #0F172A !important;
}

[data-theme="light"] #cart-page-coupon-input {
  background: #FFFFFF !important;
  border-color: #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] #cart-page-coupon-btn {
  background: #F1F5F9 !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] #cart-page-coupon-btn:hover {
  background: #E2E8F0 !important;
}

[data-theme="light"] #cart-page-applied-chip {
  background: #D1FAE5 !important;
  border-color: #6EE7B7 !important;
}

[data-theme="light"] #cart-page-applied-code {
  color: #047857 !important;
}

[data-theme="light"] #cart-page-applied-desc {
  color: #065F46 !important;
}

[data-theme="light"] #cart-page-suggestions-section h2 {
  color: #0F172A !important;
}

[data-theme="light"] .cart-sugg-card {
  background: #FFFFFF !important;
  border: 1px solid #E2E8F0 !important;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04) !important;
}

[data-theme="light"] .cart-sugg-title {
  color: #0F172A !important;
}

[data-theme="light"] .sovereign-header:not([style*="background"]) {
  background-color: rgba(255, 255, 255, 0.95) !important;
  border-bottom: 1px solid #E2E8F0 !important;
}

[data-theme="light"] .sovereign-footer:not([style*="background"]) {
  background-color: ${resolvedLightSurface} !important;
  border-top: 1px solid ${resolvedLightBorder} !important;
  color: #334155 !important;
}

[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--heading-color"]):not([data-surface-tone="dark"]) h3:not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--heading-color"]):not([data-surface-tone="dark"]) h4:not([style*="color"]),
[data-theme="light"] .sovereign-footer h4:not([style*="color"]):not([style*="--heading-color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--heading-color"]):not([data-surface-tone="dark"]) .footer-heading:not([style*="color"]) {
  color: var(--heading-color, #0F172A) !important;
  font-weight: 700 !important;
}

[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--text-color"]):not([data-surface-tone="dark"]) p:not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--text-color"]):not([data-surface-tone="dark"]) span:not(.badge):not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--text-color"]):not([data-surface-tone="dark"]) div:not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--text-color"]):not([data-surface-tone="dark"]) .footer-text:not([style*="color"]) {
  color: var(--text-color, #475569) !important;
}

[data-theme="light"] .sovereign-footer a:not([style*="color"]):not([style*="--accent-color"]):not([style*="--footer-link-color"]):not([style*="--link-color"]):not([data-surface-tone="dark"] *),
[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--accent-color"]):not([style*="--footer-link-color"]):not([data-surface-tone="dark"]) a:not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--accent-color"]):not([style*="--footer-link-color"]):not([data-surface-tone="dark"]) ul li a:not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--accent-color"]):not([style*="--footer-link-color"]):not([data-surface-tone="dark"]) .footer-link:not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="color"]):not([style*="--accent-color"]):not([style*="--footer-link-color"]):not([data-surface-tone="dark"]) .footer-bottom a:not([style*="color"]) {
  color: var(--footer-link-color, var(--link-color, #334155)) !important;
  font-weight: 500 !important;
}

[data-theme="light"] .sovereign-footer:not([style*="--accent-color"]):not([data-surface-tone="dark"]) a:hover,
[data-theme="light"] .sovereign-footer:not([style*="--accent-color"]):not([data-surface-tone="dark"]) ul li a:hover,
[data-theme="light"] .sovereign-footer:not([style*="--accent-color"]):not([data-surface-tone="dark"]) .footer-link:hover,
[data-theme="light"] .sovereign-footer:not([style*="--accent-color"]):not([data-surface-tone="dark"]) .footer-bottom a:hover {
  color: var(--accent-color, #059669) !important;
}

[data-theme="light"] .sovereign-footer:not([style*="--muted-color"]):not([style*="color"]):not([data-surface-tone="dark"]) .text-slate-200:not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="--muted-color"]):not([style*="color"]):not([data-surface-tone="dark"]) .text-slate-300:not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="--muted-color"]):not([style*="color"]):not([data-surface-tone="dark"]) .text-slate-400:not([style*="color"]),
[data-theme="light"] .sovereign-footer:not([style*="--muted-color"]):not([style*="color"]):not([data-surface-tone="dark"]) .text-slate-500:not([style*="color"]) {
  color: #475569 !important;
}

[data-theme="light"] .sovereign-footer .border-slate-800:not([style*="border"]),
[data-theme="light"] .sovereign-footer .border-slate-700:not([style*="border"]) {
  border-color: #E2E8F0 !important;
}

[data-theme="light"] .sovereign-footer input[type="email"] {
  background-color: #FFFFFF !important;
  border-color: #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] .sovereign-hero:not([style*="background"]) {
  background-color: #F1F5F9 !important;
}

/* Ticker / Announcement Marquee Animation */
@keyframes sovereign-marquee {
  0% {
    transform: translateX(0%);
  }
  100% {
    transform: translateX(-50%);
  }
}

.sovereign-ticker-viewport {
  overflow: hidden;
  white-space: nowrap;
  width: 100%;
}

.sovereign-ticker-track {
  display: inline-flex;
  width: max-content;
  align-items: center;
  gap: 2.5rem;
  white-space: nowrap;
  will-change: transform;
  animation: sovereign-marquee 20s linear infinite;
}

.sovereign-ticker-track.pause-on-hover:hover {
  animation-play-state: paused !important;
}

/* SellerHub Auth Modal & Registration Panel Viewport Containment (Always top layer above shopping bag & drawers) */
#sovereign-auth-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000 !important;
}

#sovereign-auth-overlay.opacity-0 {
  pointer-events: none !important;
}

#sovereign-auth-overlay.hidden,
#sovereign-auth-modal.hidden,
#product-lightbox-modal.hidden,
#checkout-payment-pipeline-modal.hidden,
#checkout-order-success.hidden {
  display: none !important;
  pointer-events: none !important;
}

#checkout-payment-pipeline-modal,
#checkout-order-success {
  position: fixed !important;
  inset: 0 !important;
  top: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  left: 0 !important;
  width: 100vw !important;
  height: 100dvh !important;
  padding: 16px !important;
  background: rgba(2, 6, 23, 0.72) !important;
  -webkit-backdrop-filter: blur(14px) !important;
  backdrop-filter: blur(14px) !important;
  overflow-y: auto !important;
  -webkit-overflow-scrolling: touch !important;
}

#checkout-payment-pipeline-modal {
  z-index: 2147483000 !important;
}

#checkout-order-success {
  z-index: 2147482999 !important;
}

#checkout-payment-pipeline-modal:not(.hidden),
#checkout-order-success:not(.hidden) {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  animation: sovereign-fade-in 0.2s ease-out both !important;
}

#checkout-payment-pipeline-modal > div,
#checkout-order-success > div {
  position: relative !important;
  width: 100% !important;
  max-width: min(512px, calc(100vw - 24px)) !important;
  max-height: calc(100dvh - 32px) !important;
  overflow-y: auto !important;
  margin: auto !important;
  border-radius: 20px !important;
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65) !important;
  animation: sovereign-zoom-in 0.24s cubic-bezier(0.16, 1, 0.3, 1) both !important;
}

[data-theme="light"] #checkout-payment-pipeline-modal {
  background: rgba(15, 23, 42, 0.55) !important;
}

[data-theme="light"] #checkout-payment-pipeline-modal > div {
  background: #ffffff !important;
  color: #0f172a !important;
  border-color: rgba(16, 185, 129, 0.45) !important;
}

[data-theme="light"] #checkout-payment-pipeline-modal > div h3,
[data-theme="light"] #checkout-payment-pipeline-modal > div .text-white {
  color: #0f172a !important;
}

[data-theme="light"] #checkout-payment-pipeline-modal > div .bg-slate-950 {
  background: #f8fafc !important;
  border-color: #e2e8f0 !important;
}

#sovereign-auth-modal {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 10001 !important;
  padding: 12px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

#sovereign-auth-modal.flex {
  display: flex !important;
  align-items: center;
  justify-content: center;
  animation: sovereign-fade-in 0.22s ease-out both !important;
}

@keyframes sovereign-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes sovereign-slide-up {
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes sovereign-zoom-in {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

.sovereign-anim-fade-in {
  animation: sovereign-fade-in 0.45s ease-out both;
}

.sovereign-anim-slide-up {
  animation: sovereign-slide-up 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.sovereign-anim-zoom-in {
  animation: sovereign-zoom-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.sovereign-anim-pulse {
  animation: soverPulse 2.2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

@keyframes sovereign-float-gentle {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-5px); }
}

@keyframes sovereign-shimmer-sweep {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

@keyframes sovereign-neon-breathe {
  0%, 100% { box-shadow: 0 0 12px var(--theme-ambient-glow, rgba(16, 185, 129, 0.25)); }
  50% { box-shadow: 0 0 26px var(--theme-ambient-glow, rgba(16, 185, 129, 0.55)); }
}

@keyframes sovereign-tilt-rise {
  from { opacity: 0; transform: translateY(18px) rotateX(4deg) scale(0.98); }
  to { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
}

.sovereign-anim-float {
  animation: sovereign-float-gentle 4.2s ease-in-out infinite;
}

.sovereign-anim-shimmer {
  background-size: 200% 100%;
  animation: sovereign-shimmer-sweep 3.2s linear infinite;
}

.sovereign-anim-glow-pulse {
  animation: sovereign-neon-breathe 2.8s ease-in-out infinite;
}

.sovereign-anim-tilt-rise {
  animation: sovereign-tilt-rise 0.55s cubic-bezier(0.16, 1, 0.3, 1) both;
}

/* Pro Storefront Theme Effect Presets */
[data-theme-effect="luxe-shimmer"] [data-component-type="header"] {
  backdrop-filter: blur(18px) saturate(160%);
}
[data-theme-effect="luxe-shimmer"] .sovereign-product-card,
[data-theme-effect="luxe-shimmer"] .product-card,
[data-theme-effect="luxe-shimmer"] [data-component-type="collection-list"] article {
  transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.35s ease, border-color 0.35s ease;
}
[data-theme-effect="luxe-shimmer"] .sovereign-product-card:hover,
[data-theme-effect="luxe-shimmer"] .product-card:hover,
[data-theme-effect="luxe-shimmer"] [data-component-type="collection-list"] article:hover {
  transform: translateY(-5px);
  box-shadow: 0 22px 45px -15px rgba(212, 175, 55, 0.32), 0 0 0 1px rgba(212, 175, 55, 0.35);
}

[data-theme-effect="editorial-silk"] .sovereign-product-card,
[data-theme-effect="editorial-silk"] .product-card,
[data-theme-effect="editorial-silk"] [data-component-type="collection-list"] article {
  transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.42s ease;
}
[data-theme-effect="editorial-silk"] .sovereign-product-card:hover,
[data-theme-effect="editorial-silk"] .product-card:hover,
[data-theme-effect="editorial-silk"] [data-component-type="collection-list"] article:hover {
  transform: translateY(-4px);
  box-shadow: 0 18px 34px -12px rgba(15, 118, 110, 0.16);
}

[data-theme-effect="kinetic-pulse"] [data-component-type="header"] {
  backdrop-filter: blur(16px) saturate(180%);
}
[data-theme-effect="kinetic-pulse"] .sovereign-product-card,
[data-theme-effect="kinetic-pulse"] .product-card,
[data-theme-effect="kinetic-pulse"] [data-component-type="collection-list"] article {
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.25s ease, border-color 0.25s ease;
}
[data-theme-effect="kinetic-pulse"] .sovereign-product-card:hover,
[data-theme-effect="kinetic-pulse"] .product-card:hover,
[data-theme-effect="kinetic-pulse"] [data-component-type="collection-list"] article:hover {
  transform: translateY(-4px) scale(1.015);
  box-shadow: 0 0 26px rgba(6, 182, 212, 0.35), 0 0 0 1px rgba(168, 85, 247, 0.5);
}

[data-theme-effect="organic-float"] .sovereign-product-card,
[data-theme-effect="organic-float"] .product-card,
[data-theme-effect="organic-float"] [data-component-type="collection-list"] article {
  transition: transform 0.38s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.38s ease;
}
[data-theme-effect="organic-float"] .sovereign-product-card:hover,
[data-theme-effect="organic-float"] .product-card:hover,
[data-theme-effect="organic-float"] [data-component-type="collection-list"] article:hover {
  transform: translateY(-5px);
  box-shadow: 0 16px 32px -10px rgba(21, 128, 61, 0.2);
}

[data-theme-effect="bento-spring"] .sovereign-product-card,
[data-theme-effect="bento-spring"] .product-card,
[data-theme-effect="bento-spring"] [data-component-type="collection-list"] article {
  transition: transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.32s ease;
}
[data-theme-effect="bento-spring"] .sovereign-product-card:hover,
[data-theme-effect="bento-spring"] .product-card:hover,
[data-theme-effect="bento-spring"] [data-component-type="collection-list"] article:hover {
  transform: translateY(-6px) scale(1.01);
  box-shadow: 0 20px 36px -12px rgba(79, 70, 229, 0.22);
}

@keyframes sovereign-modal-spring-in {
  0% {
    opacity: 0;
    transform: scale(0.95) translateY(12px);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

#sovereign-auth-modal.flex .sovereign-modal-card,
#checkout-order-success.flex .sovereign-modal-card,
#product-lightbox-modal:not(.hidden) > div {
  animation: sovereign-modal-spring-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) both !important;
}

/* Modal Card with strict responsive height containment across laptop/tablet/mobile */
.sovereign-modal-card {
  position: relative;
  width: 100%;
  max-width: 28rem; /* 448px */
  margin: auto !important;
  max-height: min(88vh, calc(100dvh - 24px), 620px) !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  border-radius: 20px !important;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6) !important;
}

.sovereign-modal-card > div:first-child,
.sovereign-modal-card > header,
#sovereign-auth-tabs,
.sovereign-modal-card > div:last-child {
  flex-shrink: 0 !important;
}

/* Modal Body with guaranteed internal scrolling */
.sovereign-modal-body,
.sovereign-modal-card > div.overflow-y-auto {
  flex: 1 1 0% !important;
  min-height: 0 !important;
  overflow-y: auto !important;
  overscroll-behavior: contain;
  padding: 16px 20px !important;
}

/* Mobile & Short Viewport (< 720px height or < 640px width) Adaptations */
@media (max-height: 720px), (max-width: 640px) {
  #sovereign-auth-modal {
    padding: 8px !important;
    align-items: flex-start !important;
  }
  .sovereign-modal-card {
    max-height: calc(100dvh - 16px) !important;
    border-radius: 16px !important;
    margin-top: 8px !important;
    margin-bottom: 8px !important;
  }
  .sovereign-modal-card .px-6 {
    padding-left: 14px !important;
    padding-right: 14px !important;
  }
  .sovereign-modal-card .py-4 {
    padding-top: 10px !important;
    padding-bottom: 10px !important;
  }
  .sovereign-modal-body,
  .sovereign-modal-card > div.overflow-y-auto {
    padding: 12px 14px !important;
    gap: 10px !important;
  }
  .sovereign-modal-card form {
    gap: 10px !important;
  }
  .sovereign-modal-card input {
    padding-top: 8px !important;
    padding-bottom: 8px !important;
  }
  .sovereign-modal-card button[type="submit"] {
    padding-top: 10px !important;
    padding-bottom: 10px !important;
  }
}

/* Light Theme Adaptations for Popups, Modals, Drawers & Form Inputs */
[data-theme="light"] #sovereign-auth-modal > div,
[data-theme="light"] #checkout-order-success > div,
[data-theme="light"] .sovereign-modal-card {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
  border-color: #E2E8F0 !important;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15) !important;
}

[data-theme="light"] #sovereign-auth-modal [class*="bg-slate-950"],
[data-theme="light"] #sovereign-auth-modal [class*="bg-slate-900"],
[data-theme="light"] #sovereign-auth-modal [class*="from-slate-9"],
[data-theme="light"] #sovereign-auth-modal [class*="to-slate-9"],
[data-theme="light"] #sovereign-auth-modal input,
[data-theme="light"] #sovereign-auth-modal select,
[data-theme="light"] #sovereign-auth-modal textarea {
  background-color: #FFFFFF !important;
  background-image: none !important;
  color: #0F172A !important;
  border-color: #CBD5E1 !important;
}

[data-theme="light"] #sovereign-auth-modal input::placeholder,
[data-theme="light"] #sovereign-auth-modal textarea::placeholder {
  color: #475569 !important;
  opacity: 1 !important;
}

[data-theme="light"] #sovereign-auth-close {
  color: #334155 !important;
}
[data-theme="light"] #sovereign-auth-close:hover {
  color: #0F172A !important;
  background-color: #E2E8F0 !important;
}

[data-theme="light"] #sovereign-auth-modal h2,
[data-theme="light"] #sovereign-auth-modal h3,
[data-theme="light"] #sovereign-auth-modal label {
  color: #0F172A !important;
}

[data-theme="light"] #sovereign-auth-modal p,
[data-theme="light"] #sovereign-auth-modal span.text-slate-400 {
  color: #475569 !important;
}

[data-theme="light"] .auth-badge-user-account,
[data-theme="light"] #sovereign-auth-modal .auth-badge-user-account,
[data-theme="light"] [class*="auth-badge-user-account"] {
  background-color: #ECFDF5 !important;
  color: #065F46 !important;
  border: 1px solid #A7F3D0 !important;
  font-weight: 700 !important;
}

[data-theme="light"] #sovereign-auth-title {
  color: #0F172A !important;
}

[data-theme="light"] #sovereign-auth-subtitle {
  color: #64748B !important;
}

[data-theme="light"] #sovereign-auth-tabs {
  background-color: #F8FAFC !important;
  border-bottom: 1px solid #E2E8F0 !important;
}

[data-theme="light"] #auth-tab-btn-signin,
[data-theme="light"] #auth-tab-btn-register {
  color: #64748B !important;
}

[data-theme="light"] #auth-tab-btn-signin[class*="text-emerald-400"],
[data-theme="light"] #auth-tab-btn-register[class*="text-emerald-400"],
[data-theme="light"] #auth-tab-btn-signin.text-emerald-400,
[data-theme="light"] #auth-tab-btn-register.text-emerald-400 {
  color: #047857 !important;
  border-color: #059669 !important;
  background-color: #ECFDF5 !important;
}

[data-theme="light"] #sovereign-auth-modal .text-emerald-300,
[data-theme="light"] #sovereign-auth-modal [class*="text-emerald-300"],
[data-theme="light"] #sovereign-auth-modal .text-emerald-400,
[data-theme="light"] #sovereign-auth-modal [class*="text-emerald-400"] {
  color: #047857 !important;
}

[data-theme="light"] #sovereign-auth-modal .bg-emerald-500\/20,
[data-theme="light"] #sovereign-auth-modal [class*="bg-emerald-500\/20"],
[data-theme="light"] #sovereign-auth-modal .bg-emerald-500\/10,
[data-theme="light"] #sovereign-auth-modal [class*="bg-emerald-500\/10"] {
  background-color: #ECFDF5 !important;
}

[data-theme="light"] #sovereign-auth-modal .border-emerald-500\/30,
[data-theme="light"] #sovereign-auth-modal [class*="border-emerald-500\/30"] {
  border-color: #A7F3D0 !important;
}

[data-theme="light"] #auth-modal-demo-login {
  background-color: #EEF2FF !important;
  color: #4338CA !important;
  border-color: #C7D2FE !important;
}

[data-theme="light"] #sovereign-auth-modal .border-slate-800 {
  border-color: #E2E8F0 !important;
}

[data-theme="light"] #sovereign-auth-modal .text-slate-500 {
  color: #64748B !important;
}

[data-theme="light"] #sovereign-auth-close {
  color: #64748B !important;
}

[data-theme="light"] #sovereign-auth-close:hover {
  color: #0F172A !important;
  background-color: #F1F5F9 !important;
}

/* Light Theme Standalone Auth Pages: Register & Login */
[data-theme="light"] #sec_auth_register .bg-slate-900\/90,
[data-theme="light"] #sec_auth_login .bg-slate-900\/90,
[data-theme="light"] section:has(#sovereign-register-form) > div,
[data-theme="light"] section:has(#sovereign-login-form) > div {
  background-color: #FFFFFF !important;
  border-color: #E2E8F0 !important;
  color: #0F172A !important;
  box-shadow: 0 20px 40px -15px rgba(0,0,0,0.07) !important;
}

[data-theme="light"] section:has(#sovereign-register-form) h2,
[data-theme="light"] section:has(#sovereign-login-form) h2 {
  color: #0F172A !important;
}

[data-theme="light"] section:has(#sovereign-register-form) p,
[data-theme="light"] section:has(#sovereign-login-form) p {
  color: #475569 !important;
}

[data-theme="light"] section:has(#sovereign-register-form) label,
[data-theme="light"] section:has(#sovereign-login-form) label {
  color: #0F172A !important;
}

[data-theme="light"] #sovereign-register-form input,
[data-theme="light"] #sovereign-login-form input {
  background-color: #F8FAFC !important;
  color: #0F172A !important;
  border-color: #CBD5E1 !important;
}

[data-theme="light"] section:has(#sovereign-register-form) a,
[data-theme="light"] section:has(#sovereign-login-form) a {
  color: #047857 !important;
}

/* Universal Light Theme Safeguard for light green text on light backgrounds */
[data-theme="light"] .text-emerald-300 {
  color: #047857 !important;
}
[data-theme="light"] span.text-emerald-400:not(.bg-emerald-500 *) {
  color: #047857 !important;
}

[data-theme="light"] .sovereign-toast {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
  border-color: #E2E8F0 !important;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1) !important;
}

/* SellerHub Header Search Box & Input Transparency */
.sovereign-header-search {
  background-color: transparent !important;
  transition: all 0.2s ease;
}

.sovereign-header-search input[type="search"] {
  background-color: transparent !important;
  color: inherit !important;
  border: none !important;
  outline: none !important;
}

.sovereign-header-search input[type="search"]::placeholder,
.sovereign-search-container input[type="search"]::placeholder {
  color: #CBD5E1 !important;
  opacity: 1 !important;
}

[data-theme="light"] .sovereign-header-search,
[data-theme="light"] .sovereign-search-container {
  background-color: rgba(248, 250, 252, 0.92) !important;
  border-color: #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] .sovereign-header-search input[type="search"],
[data-theme="light"] .sovereign-search-container input[type="search"] {
  color: #0F172A !important;
}
[data-theme="light"] .sovereign-header-search input::placeholder,
[data-theme="light"] .sovereign-search-container input::placeholder {
  color: #475569 !important;
  opacity: 1 !important;
}

[data-theme="light"] .sovereign-header[data-surface-tone="dark"] .sovereign-header-search,
[data-theme="light"] .sovereign-header[data-surface-tone="dark"] .sovereign-search-container {
  background-color: rgba(15, 23, 42, 0.78) !important;
  border-color: rgba(148, 163, 184, 0.35) !important;
  color: #F8FAFC !important;
}
[data-theme="light"] .sovereign-header[data-surface-tone="dark"] .sovereign-header-search input,
[data-theme="light"] .sovereign-header[data-surface-tone="dark"] .sovereign-search-container input {
  color: #F8FAFC !important;
}
[data-theme="light"] .sovereign-header[data-surface-tone="dark"] .sovereign-header-search input::placeholder,
[data-theme="light"] .sovereign-header[data-surface-tone="dark"] .sovereign-search-container input::placeholder {
  color: #CBD5E1 !important;
  opacity: 1 !important;
}

/* Live Instant Search Autocomplete Dropdown */
.sovereign-search-container,
.sovereign-header-search {
  position: relative;
  cursor: text;
}

.sovereign-search-container input[type="search"],
.sovereign-header-search input[type="search"] {
  cursor: text !important;
}

.search-results-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  left: auto;
  right: 0;
  width: min(380px, calc(100vw - 24px));
  min-width: 260px;
  max-height: 420px;
  overflow-y: auto;
  background: #0F172A !important;
  color: #F8FAFC !important;
  border: 1px solid var(--color-border, #1E293B);
  border-radius: 14px;
  box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5), 0 8px 10px -6px rgba(0,0,0,0.5);
  z-index: 1000;
  padding: 8px;
  display: none;
}

.search-results-dropdown.active {
  display: block;
}

.search-result-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  transition: background 0.15s ease;
  cursor: pointer;
  text-decoration: none;
  color: #F8FAFC !important;
}
.search-result-title {
  color: #F8FAFC !important;
}
.search-result-category {
  color: #94A3B8 !important;
}
.search-result-price {
  color: #34D399 !important;
}

.search-result-item:hover,
.search-result-item.search-item-active {
  background: rgba(16, 185, 129, 0.14);
}

/* Header Active Route Link Indicators */
.sovereign-desktop-nav-link,
.sovereign-desktop-nav-link:hover,
.sovereign-desktop-nav-link.nav-link-active {
  text-decoration: none !important;
}
.sovereign-desktop-nav-link.nav-link-active {
  position: relative;
  color: var(--nav-active-color, var(--color-primary, #10B981)) !important;
  font-weight: 700 !important;
}
[data-nav-active-style="none"] .sovereign-desktop-nav-link.nav-link-active::after {
  display: none !important;
}
[data-nav-active-style="underline"] .sovereign-desktop-nav-link.nav-link-active::after,
[data-nav-active-style="underline"] .sovereign-desktop-nav-link.nav-link-active.menu-anim-underline-slide::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  width: 100%;
  bottom: -4px;
  height: 2px;
  border-radius: 9999px;
  background-color: var(--nav-active-color, var(--color-primary, #10B981));
}
[data-nav-active-style="pill"] .sovereign-desktop-nav-link.nav-link-active {
  background: rgba(16, 185, 129, 0.14);
  padding: 4px 10px;
  border-radius: 9999px;
}
[data-nav-active-style="dot"] .sovereign-desktop-nav-link.nav-link-active::after {
  content: '';
  display: block;
  width: 5px;
  height: 5px;
  margin: 2px auto 0;
  border-radius: 9999px;
  background-color: var(--nav-active-color, var(--color-primary, #10B981));
}

[data-theme="light"] .sovereign-header[data-header-backdrop="glass-blur"] {
  background-color: rgba(255, 255, 255, 0.85) !important;
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}

[data-theme="light"] .search-results-dropdown {
  background: #FFFFFF !important;
  color: #0F172A !important;
  border-color: #CBD5E1 !important;
  box-shadow: 0 20px 25px -5px rgba(15,23,42,0.14);
}

[data-theme="light"] .search-result-item {
  color: #0F172A !important;
}
[data-theme="light"] .search-result-title {
  color: #0F172A !important;
}
[data-theme="light"] .search-result-category {
  color: #475569 !important;
}
[data-theme="light"] .search-result-price {
  color: #059669 !important;
}

/* ========================================================================= */
/* Comprehensive Global Light Theme High-Contrast Overrides                  */
/* ========================================================================= */
[data-theme="light"] {
  color-scheme: light;
  --color-background: ${resolvedLightBg} !important;
  --color-text: ${resolvedLightText} !important;
  --color-surface: ${resolvedLightSurface} !important;
  --color-surface-hover: #F1F5F9 !important;
  --color-border: ${resolvedLightBorder} !important;
  --color-text-secondary: #334155 !important;
  --color-text-muted: ${resolvedLightMuted} !important;
}

[data-theme="light"] html,
[data-theme="light"] body:not([style*="background"]),
[data-theme="light"] [data-page-path],
[data-theme="light"] main:not([style*="background"]) {
  background-color: ${resolvedLightBg} !important;
  color: ${resolvedLightText} !important;
}

/* Background surfaces in light mode */
[data-theme="light"] [class*="bg-slate-950"]:not(button):not(a[role="button"]):not(.btn-primary):not([class*="badge"]):not([style*="background"]):not([data-surface-tone="dark"]):not([data-surface-tone="dark"] *),
[data-theme="light"] [class*="bg-slate-900"]:not(button):not(a[role="button"]):not(.btn-primary):not([class*="badge"]):not([style*="background"]):not([data-surface-tone="dark"]):not([data-surface-tone="dark"] *),
[data-theme="light"] header.sticky:not([style*="background"]),
[data-theme="light"] .sovereign-header:not([style*="background"]) {
  background-color: ${resolvedLightSurface} !important;
  border-color: ${resolvedLightBorder} !important;
}

[data-theme="light"] [class*="bg-slate-800"]:not(button):not(a[role="button"]):not(.btn-primary):not([class*="badge"]):not([style*="background"]):not([data-surface-tone="dark"]):not([data-surface-tone="dark"] *) {
  background-color: #F1F5F9 !important;
  border-color: ${resolvedLightBorder} !important;
}

/* Borders in light mode */
[data-theme="light"] [class*="border-slate-"]:not([style*="border"]):not([data-surface-tone="dark"] *) {
  border-color: ${resolvedLightBorder} !important;
}

/* Text colors in light mode (respecting inline colors, CSS variables, buttons & dark surfaces) */
[data-theme="light"] .text-white:not([style*="color"]):not(button):not(.btn):not(.btn-primary):not([class*="bg-emerald"]):not([class*="bg-rose"]):not(.hero-overlay-title):not(.sovereign-overlay-card *):not([data-surface-tone="dark"] *),
[data-theme="light"] .text-slate-100:not([style*="color"]):not(.sovereign-overlay-card *):not([data-surface-tone="dark"] *),
[data-theme="light"] .text-slate-200:not([style*="color"]):not(.sovereign-overlay-card *):not([data-surface-tone="dark"] *) {
  color: ${resolvedLightText} !important;
}

[data-theme="light"] .text-slate-300:not([style*="color"]):not([style*="--text-color"]):not([style*="--muted-color"]):not(button):not(.btn-primary):not([data-surface-tone="dark"] *),
[data-theme="light"] .text-slate-400:not([style*="color"]):not([style*="--text-color"]):not([style*="--muted-color"]):not(button):not(.btn-primary):not([data-surface-tone="dark"] *) {
  color: #334155 !important;
}

[data-theme="light"] .text-slate-500:not([style*="color"]):not([style*="--muted-color"]):not([data-surface-tone="dark"] *) {
  color: ${resolvedLightMuted} !important;
}

/* Form Controls & Inputs in light mode */
[data-theme="light"] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="search"]),
[data-theme="light"] textarea,
[data-theme="light"] select {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
  border: 1.5px solid #CBD5E1 !important;
  border-radius: 12px;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.05) !important;
  caret-color: #047857 !important;
}

[data-theme="light"] input::placeholder,
[data-theme="light"] textarea::placeholder {
  color: #475569 !important;
  opacity: 1 !important;
}

[data-theme="light"] input:not([type="search"]):focus,
[data-theme="light"] textarea:focus,
[data-theme="light"] select:focus {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
  border-color: #10B981 !important;
  outline: 2px solid rgba(16, 185, 129, 0.35) !important;
  outline-offset: 1px;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.15) !important;
}

[data-theme="light"] select option {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
}

/* Dark Theme Modals, Drawers & Popups */
[data-theme="dark"] #sovereign-auth-modal > div,
[data-theme="dark"] #checkout-order-success > div,
[data-theme="dark"] .sovereign-modal-card {
  background-color: #0F172A !important;
  color: #F8FAFC !important;
  border: 1px solid #334155 !important;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7) !important;
}

[data-theme="dark"] #sovereign-auth-modal input,
[data-theme="dark"] #sovereign-auth-modal select,
[data-theme="dark"] #sovereign-auth-modal textarea {
  background-color: #0B1120 !important;
  color: #FFFFFF !important;
  border: 1.5px solid #334155 !important;
}

[data-theme="dark"] #sovereign-auth-modal input:focus {
  border-color: #10B981 !important;
}

[data-theme="dark"] #sovereign-auth-modal input::placeholder,
[data-theme="dark"] #sovereign-auth-modal textarea::placeholder {
  color: #CBD5E1 !important;
  opacity: 1 !important;
}

[data-theme="dark"] #sovereign-auth-modal label {
  color: #E2E8F0 !important;
}

[data-theme="dark"] #sovereign-auth-modal p,
[data-theme="dark"] #sovereign-auth-modal span.text-slate-400 {
  color: #CBD5E1 !important;
}

[data-theme="dark"] .sovereign-toast {
  background-color: #0F172A !important;
  color: #F8FAFC !important;
  border: 1px solid #334155 !important;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5) !important;
}

/* Navigation Links */
[data-theme="light"] nav:not([style*="color"]) a:not([style*="color"]),
[data-theme="light"] .sovereign-nav-links:not([style*="color"]) a:not([style*="color"]),
[data-theme="light"] header:not([style*="color"]):not([style*="--text-color"]) a:not([style*="color"]) {
  color: var(--text-color, #1E293B) !important;
}

[data-theme="light"] nav a:not([style*="color"]):hover,
[data-theme="light"] .sovereign-nav-links a:not([style*="color"]):hover,
[data-theme="light"] header a:not([style*="color"]):hover {
  color: var(--accent-color, #047857) !important;
}

/* Policy Content Headings & Text */
[data-theme="light"] .policy-html-content h2,
[data-theme="light"] .policy-html-content h3,
[data-theme="light"] .policy-html-content h4 {
  color: #0F172A !important;
}

[data-theme="light"] .policy-html-content p,
[data-theme="light"] .policy-html-content li {
  color: #334155 !important;
}

/* Checkout Promotions Tray in Light Mode */
[data-theme="light"] #checkout-available-promos .promo-chip {
  background-color: #F1F5F9 !important;
  border-color: #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] #checkout-available-promos .promo-chip:hover {
  background-color: #E2E8F0 !important;
  border-color: #10B981 !important;
}

[data-theme="light"] #checkout-active-coupon {
  background-color: #ECFDF5 !important;
  border-color: #A7F3D0 !important;
  color: #065F46 !important;
}

/* ========================================================================= */
/* Checkout Clearance & Theme Styling Suite                                  */
/* ========================================================================= */

/* Checkout and Cart Section Clearance Above Footer */
.checkout-page-container,
[data-component-type="checkout-summary"],
[data-section-type="checkout-summary"],
.checkout-summary-section {
  margin-bottom: 5rem !important;
  padding-bottom: 3rem !important;
}

/* Guest Address Notice (Checkout) */
#checkout-guest-address-notice {
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.25);
  color: #FCD34D;
}
#btn-checkout-signin-prompt {
  background: #F59E0B;
  color: #0F172A;
  font-weight: 700;
  transition: all 0.15s ease;
}
#btn-checkout-signin-prompt:hover {
  background: #FBBF24;
}

/* 1. Pin on Map Button in Light Theme */
[data-theme="light"] #btn-checkout-map-picker {
  background-color: #ECFDF5 !important;
  border: 1.5px solid #10B981 !important;
  color: #047857 !important;
  font-weight: 700 !important;
  box-shadow: 0 1px 3px rgba(16, 185, 129, 0.15) !important;
}
[data-theme="light"] #btn-checkout-map-picker * {
  color: #047857 !important;
}
[data-theme="light"] #btn-checkout-map-picker:hover {
  background-color: #D1FAE5 !important;
  border-color: #059669 !important;
  color: #022C22 !important;
}
[data-theme="light"] #btn-checkout-map-picker:hover * {
  color: #022C22 !important;
}

/* 2. Address Preset Chips in Light Theme */
[data-theme="light"] .addr-preset-chip {
  background-color: #FFFFFF !important;
  border: 1.5px solid #CBD5E1 !important;
  color: #1E293B !important;
  font-weight: 600 !important;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05) !important;
}
[data-theme="light"] .addr-preset-chip * {
  color: #1E293B !important;
}
[data-theme="light"] .addr-preset-chip:hover {
  background-color: #F1F5F9 !important;
  border-color: #94A3B8 !important;
}
[data-theme="light"] .addr-preset-chip.active,
[data-theme="light"] .addr-preset-chip[class*="border-emerald-500"],
[data-theme="light"] .addr-preset-chip[class*="bg-emerald"] {
  background-color: #ECFDF5 !important;
  border: 2px solid #059669 !important;
  color: #065F46 !important;
  font-weight: 700 !important;
  box-shadow: 0 2px 6px rgba(5, 150, 105, 0.18) !important;
}
[data-theme="light"] .addr-preset-chip.active *,
[data-theme="light"] .addr-preset-chip[class*="border-emerald-500"] *,
[data-theme="light"] .addr-preset-chip[class*="bg-emerald"] * {
  color: #065F46 !important;
}
[data-theme="light"] #btn-add-new-addr-chip {
  background-color: #F8FAFC !important;
  border: 1.5px dashed #94A3B8 !important;
  color: #475569 !important;
  font-weight: 600 !important;
}
[data-theme="light"] #btn-add-new-addr-chip:hover {
  background-color: #F1F5F9 !important;
  border-color: #059669 !important;
  color: #065F46 !important;
}

/* Guest Address Notice in Light Theme */
[data-theme="light"] #checkout-guest-address-notice {
  background-color: #FEF3C7 !important;
  border: 1.5px solid #FDE68A !important;
  color: #92400E !important;
}
[data-theme="light"] #checkout-guest-address-notice * {
  color: #92400E !important;
}
[data-theme="light"] #btn-checkout-signin-prompt {
  background-color: #D97706 !important;
  color: #FFFFFF !important;
}
[data-theme="light"] #btn-checkout-signin-prompt * {
  color: #FFFFFF !important;
}
[data-theme="light"] #btn-checkout-signin-prompt:hover {
  background-color: #B45309 !important;
}

/* 3. Insured Delivery Guarantee Box in Light Theme */
[data-theme="light"] .insured-delivery-guarantee-badge,
[data-theme="light"] .checkout-page-container [class*="bg-emerald-950/30"],
[data-theme="light"] .checkout-summary-section [class*="bg-emerald-950/30"] {
  background-color: #ECFDF5 !important;
  border: 1.5px solid #6EE7B7 !important;
  color: #065F46 !important;
  font-weight: 600 !important;
}
[data-theme="light"] .insured-delivery-guarantee-badge *,
[data-theme="light"] .checkout-page-container [class*="bg-emerald-950/30"] * {
  color: #065F46 !important;
}

/* 4. Recommendations + Add Upsell Button in Light Theme */
[data-theme="light"] .btn-checkout-upsell-add {
  background-color: #ECFDF5 !important;
  border: 1.5px solid #10B981 !important;
  color: #047857 !important;
  font-weight: 700 !important;
}
[data-theme="light"] .btn-checkout-upsell-add:hover {
  background-color: #059669 !important;
  border-color: #047857 !important;
  color: #FFFFFF !important;
}
[data-theme="light"] #checkout-upsells-box {
  background-color: #FFFFFF !important;
  border: 1.5px solid #E2E8F0 !important;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05) !important;
}
[data-theme="light"] #checkout-upsells-list > div {
  background-color: #F8FAFC !important;
  border: 1px solid #E2E8F0 !important;
}
[data-theme="light"] #checkout-upsells-list a {
  color: #0F172A !important;
  font-weight: 600 !important;
}
[data-theme="light"] #checkout-upsells-list a:hover {
  color: #059669 !important;
}

/* 5. Checkout Main Cards, Headers, and Inputs in Light Mode */
[data-theme="light"] .checkout-page-container [class*="bg-slate-900/70"],
[data-theme="light"] .checkout-page-container [class*="bg-slate-900/80"],
[data-theme="light"] .checkout-page-container .bg-slate-900 {
  background-color: #FFFFFF !important;
  border: 1.5px solid #E2E8F0 !important;
  box-shadow: 0 4px 18px rgba(15, 23, 42, 0.06) !important;
}
[data-theme="light"] .checkout-page-container h1,
[data-theme="light"] .checkout-page-container h2,
[data-theme="light"] .checkout-page-container h3,
[data-theme="light"] .checkout-page-container h4 {
  color: #0F172A !important;
}
[data-theme="light"] .checkout-page-container .text-white {
  color: #0F172A !important;
}
[data-theme="light"] .checkout-page-container .text-slate-200,
[data-theme="light"] .checkout-page-container .text-slate-300 {
  color: #334155 !important;
}
[data-theme="light"] .checkout-page-container .text-slate-400 {
  color: #64748B !important;
}
[data-theme="light"] .checkout-page-container .border-slate-800,
[data-theme="light"] .checkout-page-container [class*="border-slate-800/80"],
[data-theme="light"] .checkout-page-container [class*="border-slate-800/40"] {
  border-color: #E2E8F0 !important;
}
[data-theme="light"] .checkout-page-container input[type="text"],
[data-theme="light"] .checkout-page-container input[type="email"],
[data-theme="light"] .checkout-page-container input[type="tel"],
[data-theme="light"] .checkout-page-container input[type="password"],
[data-theme="light"] .checkout-page-container select {
  background-color: #F8FAFC !important;
  border: 1.5px solid #CBD5E1 !important;
  color: #0F172A !important;
}
[data-theme="light"] .checkout-page-container input:focus,
[data-theme="light"] .checkout-page-container select:focus {
  background-color: #FFFFFF !important;
  border-color: #059669 !important;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.15) !important;
}
[data-theme="light"] .checkout-page-container .bg-slate-950,
[data-theme="light"] .checkout-page-container [class*="bg-slate-950/70"],
[data-theme="light"] .checkout-page-container [class*="bg-slate-950/80"],
[data-theme="light"] .checkout-page-container [class*="bg-slate-950/40"] {
  background-color: #F8FAFC !important;
  border-color: #E2E8F0 !important;
}
[data-theme="light"] .checkout-page-container #pay-view-upi > div {
  background-color: #F8FAFC !important;
  border: 1.5px solid #CBD5E1 !important;
}

/* 6. Map Modal Responsive Sizing + Light Mode */
#checkout-map-modal {
  position: fixed !important;
  inset: 0 !important;
  z-index: 9999 !important;
  overflow: hidden !important;
  padding: 12px !important;
}
#checkout-map-modal > div {
  width: 100% !important;
  max-width: 36rem !important;
  min-height: 0 !important;
  height: auto !important;
  max-height: calc(100vh - 24px) !important;
  max-height: calc(100dvh - 24px) !important;
  align-self: center !important;
  overflow: hidden !important;
  display: flex !important;
  flex-direction: column !important;
}
#checkout-map-modal .map-modal-body {
  min-height: 0 !important;
  flex: 1 1 auto !important;
  overflow-y: auto !important;
  overflow-x: hidden !important;
  -webkit-overflow-scrolling: touch;
}
[data-theme="light"] #checkout-address-error-banner {
  background-color: #FEF2F2 !important;
  border: 1.5px solid #EF4444 !important;
  color: #991B1B !important;
}
[data-theme="light"] #checkout-address-error-banner *,
[data-theme="light"] #checkout-address-error-text {
  color: #991B1B !important;
}
[data-theme="light"] #checkout-address-error-banner .material-symbols-outlined {
  color: #DC2626 !important;
}
[data-theme="light"] #checkout-address-status-badge {
  background-color: #F8FAFC !important;
  border: 1.5px solid #CBD5E1 !important;
  color: #0F172A !important;
}
[data-theme="light"] #checkout-address-status-text {
  color: #334155 !important;
}
[data-theme="light"] #checkout-address-status-badge[class*="bg-emerald-950"] {
  background-color: #ECFDF5 !important;
  border-color: #10B981 !important;
}
[data-theme="light"] #checkout-address-status-badge[class*="bg-emerald-950"] #checkout-address-status-text,
[data-theme="light"] #checkout-address-status-badge[class*="bg-emerald-950"] #checkout-address-status-icon {
  color: #065F46 !important;
}
[data-theme="light"] #map-pin-lookup-result {
  background-color: #ECFDF5 !important;
  border: 1.5px solid #10B981 !important;
  color: #065F46 !important;
}
[data-theme="light"] #map-pin-lookup-result * {
  color: #065F46 !important;
}
[data-theme="light"] #checkout-map-modal > div {
  background-color: #FFFFFF !important;
  border: 1.5px solid #CBD5E1 !important;
  box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.3) !important;
}
[data-theme="light"] #checkout-map-modal h4 {
  color: #0F172A !important;
}
[data-theme="light"] #checkout-map-modal p {
  color: #475569 !important;
}
[data-theme="light"] #checkout-map-modal .map-tab-btn {
  color: #334155 !important;
}
[data-theme="light"] #checkout-map-modal .map-tab-btn.bg-emerald-500 {
  background-color: #10B981 !important;
  color: #022C22 !important;
  font-weight: 700 !important;
}
[data-theme="light"] #checkout-map-modal .btn-map-preset,
[data-theme="light"] #checkout-map-modal .btn-away-preset {
  background-color: #F8FAFC !important;
  border: 1.5px solid #E2E8F0 !important;
  color: #0F172A !important;
}
[data-theme="light"] #checkout-map-modal .btn-map-preset *,
[data-theme="light"] #checkout-map-modal .btn-away-preset * {
  color: #0F172A !important;
}
[data-theme="light"] #checkout-map-modal .btn-map-preset .text-slate-400,
[data-theme="light"] #checkout-map-modal .btn-away-preset .text-slate-400 {
  color: #64748B !important;
}
[data-theme="light"] #checkout-map-modal .btn-map-preset:hover,
[data-theme="light"] #checkout-map-modal .btn-away-preset:hover {
  background-color: #F1F5F9 !important;
  border-color: #94A3B8 !important;
}
[data-theme="light"] #checkout-map-modal .btn-map-preset.border-emerald-500,
[data-theme="light"] #checkout-map-modal .btn-away-preset.border-emerald-500 {
  background-color: #ECFDF5 !important;
  border: 2px solid #059669 !important;
}
[data-theme="light"] #checkout-map-modal .btn-map-preset.border-emerald-500 *,
[data-theme="light"] #checkout-map-modal .btn-away-preset.border-emerald-500 * {
  color: #065F46 !important;
}
[data-theme="light"] #checkout-map-modal input {
  background-color: #F8FAFC !important;
  border: 1.5px solid #CBD5E1 !important;
  color: #0F172A !important;
}
[data-theme="light"] #checkout-map-modal #map-gps-status {
  background-color: #ECFDF5 !important;
  border: 1.5px solid #A7F3D0 !important;
  color: #065F46 !important;
}
[data-theme="light"] #checkout-map-modal #map-gps-status * {
  color: #065F46 !important;
}

/* ========================================================================= */
/* Live Store Assistant - Comprehensive Theme & High Contrast Styling        */
/* ========================================================================= */

/* Floating Launch Button */
#sovereign-ai-chat-btn,
.chat-floating-btn {
  background: #059669 !important;
  color: #FFFFFF !important;
  border: 1px solid rgba(52, 211, 153, 0.4) !important;
  transition: all 0.2s ease !important;
}
#sovereign-ai-chat-btn *,
.chat-floating-btn * {
  color: #FFFFFF !important;
}
#sovereign-ai-chat-btn:hover,
.chat-floating-btn:hover {
  background: #047857 !important;
  color: #FFFFFF !important;
  border-color: #34D399 !important;
  box-shadow: 0 10px 25px -5px rgba(5, 150, 105, 0.45) !important;
}
#sovereign-ai-chat-btn:hover *,
.chat-floating-btn:hover * {
  color: #FFFFFF !important;
}

/* Chat Drawer General Container */
#sovereign-ai-chat-drawer {
  transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

/* Base Message Bubbles and Links */
.chat-msg-bot a {
  text-decoration: underline;
  font-weight: 600;
  transition: color 0.15s ease;
}

/* ------------------------------------------------------------------------- */
/* LIGHT MODE STYLING                                                        */
/* ------------------------------------------------------------------------- */
[data-theme="light"] #sovereign-ai-chat-drawer {
  background-color: #FFFFFF !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
  box-shadow: 0 20px 45px -10px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.05) !important;
}

/* Header in Light Mode */
[data-theme="light"] #sovereign-ai-chat-drawer .chat-header,
[data-theme="light"] #sovereign-ai-chat-drawer [class*="bg-slate-950/70"] {
  background-color: #F8FAFC !important;
  border-bottom: 1px solid #E2E8F0 !important;
}

[data-theme="light"] #sovereign-ai-chat-title {
  color: #0F172A !important;
}

[data-theme="light"] #sovereign-ai-chat-subtitle {
  color: #475569 !important;
}

[data-theme="light"] #sovereign-ai-chat-drawer .chat-header-avatar {
  background-color: #ECFDF5 !important;
  border-color: #A7F3D0 !important;
  color: #047857 !important;
}

[data-theme="light"] #sovereign-ai-chat-drawer .chat-status-badge {
  background-color: #ECFDF5 !important;
  border: 1px solid #A7F3D0 !important;
  color: #065F46 !important;
}

/* Header & Input Action Buttons in Light Mode */
[data-theme="light"] #sovereign-ai-chat-drawer .chat-action-btn,
[data-theme="light"] #sovereign-chat-tts-toggle,
[data-theme="light"] #sovereign-chat-close,
[data-theme="light"] #sovereign-chat-media-btn,
[data-theme="light"] #sovereign-chat-mic-btn {
  background-color: #F1F5F9 !important;
  border: 1px solid #E2E8F0 !important;
  color: #334155 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-action-btn *,
[data-theme="light"] #sovereign-chat-tts-toggle *,
[data-theme="light"] #sovereign-chat-close *,
[data-theme="light"] #sovereign-chat-media-btn *,
[data-theme="light"] #sovereign-chat-mic-btn * {
  color: #334155 !important;
}

/* Action Buttons Hover in Light Mode (Texts & Icons 100% Visible) */
[data-theme="light"] #sovereign-ai-chat-drawer .chat-action-btn:hover,
[data-theme="light"] #sovereign-chat-tts-toggle:hover,
[data-theme="light"] #sovereign-chat-media-btn:hover,
[data-theme="light"] #sovereign-chat-mic-btn:hover {
  background-color: #ECFDF5 !important;
  border-color: #10B981 !important;
  color: #047857 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-action-btn:hover *,
[data-theme="light"] #sovereign-chat-tts-toggle:hover *,
[data-theme="light"] #sovereign-chat-media-btn:hover *,
[data-theme="light"] #sovereign-chat-mic-btn:hover * {
  color: #047857 !important;
}

[data-theme="light"] #sovereign-chat-close:hover,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-close-btn:hover {
  background-color: #FEE2E2 !important;
  border-color: #FCA5A5 !important;
  color: #B91C1C !important;
}
[data-theme="light"] #sovereign-chat-close:hover *,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-close-btn:hover * {
  color: #B91C1C !important;
}

/* Quick Prompts Ribbon in Light Mode */
[data-theme="light"] #sovereign-chat-quick-prompts,
[data-theme="light"] #sovereign-ai-chat-drawer [class*="bg-slate-950/40"] {
  background-color: #F8FAFC !important;
  border-bottom: 1px solid #E2E8F0 !important;
}

/* Quick Chips in Light Mode */
[data-theme="light"] #sovereign-ai-chat-drawer .quick-chip {
  background-color: #FFFFFF !important;
  border: 1px solid #CBD5E1 !important;
  color: #1E293B !important;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .quick-chip * {
  color: #1E293B !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .quick-chip:hover {
  background-color: #ECFDF5 !important;
  border-color: #10B981 !important;
  color: #065F46 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .quick-chip:hover * {
  color: #065F46 !important;
}

/* Messages Container in Light Mode */
[data-theme="light"] #sovereign-chat-messages {
  background-color: #FFFFFF !important;
}

/* Bot Message Bubble in Light Mode */
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot .chat-msg-bubble,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot > div:last-child {
  background-color: #F8FAFC !important;
  border: 1px solid #E2E8F0 !important;
  color: #0F172A !important;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05) !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot .chat-msg-bubble p,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot > div:last-child p {
  color: #0F172A !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot .chat-msg-hint,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot .text-slate-400 {
  color: #475569 !important;
  font-weight: 500 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot strong,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot b {
  color: #022C22 !important;
  font-weight: 700 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot a {
  color: #047857 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot a:hover {
  color: #065F46 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot code {
  background-color: #E2E8F0 !important;
  color: #065F46 !important;
  border: 1px solid #CBD5E1 !important;
  font-weight: 600 !important;
  padding: 1px 4px !important;
  border-radius: 4px !important;
}

/* User Message Bubble */
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-user .chat-msg-bubble,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-user > div:last-child {
  background-color: #059669 !important;
  color: #FFFFFF !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-user * {
  color: #FFFFFF !important;
}

/* Product Cards inside Chat in Light Mode */
[data-theme="light"] #sovereign-ai-chat-drawer .chat-product-card {
  background-color: #FFFFFF !important;
  border: 1px solid #E2E8F0 !important;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05) !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-product-title {
  color: #0F172A !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-product-price {
  color: #047857 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-product-btn {
  background-color: #F1F5F9 !important;
  color: #0F172A !important;
  border: 1px solid #CBD5E1 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-product-btn:hover {
  background-color: #047857 !important;
  color: #FFFFFF !important;
  border-color: #047857 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .chat-product-btn:hover * {
  color: #FFFFFF !important;
}

/* Voice Dictation Bar in Light Mode */
[data-theme="light"] #sovereign-chat-voice-indicator {
  background-color: #ECFDF5 !important;
  border-top: 1px solid #A7F3D0 !important;
  color: #065F46 !important;
}
[data-theme="light"] #sovereign-chat-voice-stop {
  color: #DC2626 !important;
}
[data-theme="light"] #sovereign-chat-voice-stop:hover {
  color: #991B1B !important;
  text-decoration: underline !important;
}

/* Media Preview in Light Mode */
[data-theme="light"] #sovereign-chat-media-preview,
[data-theme="light"] #sovereign-ai-chat-drawer [class*="bg-slate-950/60"] {
  background-color: #F8FAFC !important;
  border-top: 1px solid #E2E8F0 !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .remove-att-btn {
  background-color: rgba(15, 23, 42, 0.85) !important;
  color: #FFFFFF !important;
}
[data-theme="light"] #sovereign-ai-chat-drawer .remove-att-btn:hover {
  background-color: #DC2626 !important;
  color: #FFFFFF !important;
}

/* Input Footer in Light Mode */
[data-theme="light"] #sovereign-ai-chat-drawer .chat-input-footer,
[data-theme="light"] #sovereign-ai-chat-drawer [class*="bg-slate-950/80"] {
  background-color: #F8FAFC !important;
  border-top: 1px solid #E2E8F0 !important;
}

[data-theme="light"] #sovereign-chat-input {
  background-color: #FFFFFF !important;
  border: 1.5px solid #CBD5E1 !important;
  color: #0F172A !important;
}
[data-theme="light"] #sovereign-chat-input::placeholder {
  color: #64748B !important;
}
[data-theme="light"] #sovereign-chat-input:focus {
  border-color: #10B981 !important;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.2) !important;
}

[data-theme="light"] #sovereign-chat-send-btn,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-send-btn {
  background: linear-gradient(135deg, #10B981, #059669) !important;
  color: #FFFFFF !important;
  border: 1px solid rgba(16, 185, 129, 0.4) !important;
}
[data-theme="light"] #sovereign-chat-send-btn *,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-send-btn * {
  color: #FFFFFF !important;
}
[data-theme="light"] #sovereign-chat-send-btn:hover,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-send-btn:hover {
  background: linear-gradient(135deg, #059669, #047857) !important;
  color: #FFFFFF !important;
  box-shadow: 0 4px 12px rgba(5, 150, 105, 0.35) !important;
}
[data-theme="light"] #sovereign-chat-send-btn:hover *,
[data-theme="light"] #sovereign-ai-chat-drawer .chat-send-btn:hover * {
  color: #FFFFFF !important;
}

/* ------------------------------------------------------------------------- */
/* DARK MODE STYLING                                                         */
/* ------------------------------------------------------------------------- */
[data-theme="dark"] #sovereign-ai-chat-drawer {
  background-color: rgba(15, 23, 42, 0.98) !important;
  border: 1px solid #334155 !important;
  color: #F8FAFC !important;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6) !important;
}

/* Header in Dark Mode */
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-header,
[data-theme="dark"] #sovereign-ai-chat-drawer [class*="bg-slate-950/70"] {
  background-color: #0B1120 !important;
  border-bottom: 1px solid #1E293B !important;
}

[data-theme="dark"] #sovereign-ai-chat-title {
  color: #FFFFFF !important;
}

[data-theme="dark"] #sovereign-ai-chat-subtitle {
  color: #94A3B8 !important;
}

[data-theme="dark"] #sovereign-ai-chat-drawer .chat-header-avatar {
  background-color: rgba(16, 185, 129, 0.2) !important;
  border-color: rgba(16, 185, 129, 0.4) !important;
  color: #34D399 !important;
}

[data-theme="dark"] #sovereign-ai-chat-drawer .chat-status-badge {
  background-color: rgba(16, 185, 129, 0.2) !important;
  border: 1px solid rgba(52, 211, 153, 0.3) !important;
  color: #34D399 !important;
}

/* Header & Input Action Buttons in Dark Mode */
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-action-btn,
[data-theme="dark"] #sovereign-chat-tts-toggle,
[data-theme="dark"] #sovereign-chat-close,
[data-theme="dark"] #sovereign-chat-media-btn,
[data-theme="dark"] #sovereign-chat-mic-btn {
  background-color: #1E293B !important;
  border: 1px solid #334155 !important;
  color: #94A3B8 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-action-btn *,
[data-theme="dark"] #sovereign-chat-tts-toggle *,
[data-theme="dark"] #sovereign-chat-close *,
[data-theme="dark"] #sovereign-chat-media-btn *,
[data-theme="dark"] #sovereign-chat-mic-btn * {
  color: #94A3B8 !important;
}

/* Action Buttons Hover in Dark Mode (Texts & Icons 100% Visible) */
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-action-btn:hover,
[data-theme="dark"] #sovereign-chat-tts-toggle:hover,
[data-theme="dark"] #sovereign-chat-media-btn:hover,
[data-theme="dark"] #sovereign-chat-mic-btn:hover {
  background-color: #064E3B !important;
  border-color: #10B981 !important;
  color: #34D399 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-action-btn:hover *,
[data-theme="dark"] #sovereign-chat-tts-toggle:hover *,
[data-theme="dark"] #sovereign-chat-media-btn:hover *,
[data-theme="dark"] #sovereign-chat-mic-btn:hover * {
  color: #34D399 !important;
}

[data-theme="dark"] #sovereign-chat-close:hover,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-close-btn:hover {
  background-color: #7F1D1D !important;
  border-color: #EF4444 !important;
  color: #FECDD3 !important;
}
[data-theme="dark"] #sovereign-chat-close:hover *,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-close-btn:hover * {
  color: #FECDD3 !important;
}

/* Quick Prompts Ribbon in Dark Mode */
[data-theme="dark"] #sovereign-chat-quick-prompts,
[data-theme="dark"] #sovereign-ai-chat-drawer [class*="bg-slate-950/40"] {
  background-color: #0B1120 !important;
  border-bottom: 1px solid #1E293B !important;
}

/* Quick Chips in Dark Mode */
[data-theme="dark"] #sovereign-ai-chat-drawer .quick-chip {
  background-color: #1E293B !important;
  border: 1px solid #334155 !important;
  color: #E2E8F0 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .quick-chip * {
  color: #E2E8F0 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .quick-chip:hover {
  background-color: #064E3B !important;
  border-color: #10B981 !important;
  color: #6EE7B7 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .quick-chip:hover * {
  color: #6EE7B7 !important;
}

/* Messages Container in Dark Mode */
[data-theme="dark"] #sovereign-chat-messages {
  background-color: #0B1120 !important;
}

/* Bot Message Bubble in Dark Mode */
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot .chat-msg-bubble,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot > div:last-child {
  background-color: #1E293B !important;
  border: 1px solid #334155 !important;
  color: #F1F5F9 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot .chat-msg-bubble p,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot > div:last-child p {
  color: #F1F5F9 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot .chat-msg-hint,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot .text-slate-400 {
  color: #94A3B8 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot strong,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot b {
  color: #FFFFFF !important;
  font-weight: 700 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot a {
  color: #34D399 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot a:hover {
  color: #6EE7B7 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-bot code {
  background-color: #0F172A !important;
  color: #6EE7B7 !important;
  border: 1px solid #334155 !important;
  padding: 1px 4px !important;
  border-radius: 4px !important;
}

/* User Message Bubble in Dark Mode */
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-user .chat-msg-bubble,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-user > div:last-child {
  background-color: #059669 !important;
  color: #FFFFFF !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-msg-user * {
  color: #FFFFFF !important;
}

/* Product Cards inside Chat in Dark Mode */
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-product-card {
  background-color: #0F172A !important;
  border: 1px solid #334155 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-product-title {
  color: #F8FAFC !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-product-price {
  color: #34D399 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-product-btn {
  background-color: #1E293B !important;
  color: #F1F5F9 !important;
  border: 1px solid #475569 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-product-btn:hover {
  background-color: #10B981 !important;
  color: #022C22 !important;
  border-color: #10B981 !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-product-btn:hover * {
  color: #022C22 !important;
}

/* Voice Dictation Bar in Dark Mode */
[data-theme="dark"] #sovereign-chat-voice-indicator {
  background-color: #064E3B !important;
  border-top: 1px solid #059669 !important;
  color: #6EE7B7 !important;
}
[data-theme="dark"] #sovereign-chat-voice-stop {
  color: #F87171 !important;
}
[data-theme="dark"] #sovereign-chat-voice-stop:hover {
  color: #FECDD3 !important;
  text-decoration: underline !important;
}

/* Media Preview in Dark Mode */
[data-theme="dark"] #sovereign-chat-media-preview,
[data-theme="dark"] #sovereign-ai-chat-drawer [class*="bg-slate-950/60"] {
  background-color: #0B1120 !important;
  border-top: 1px solid #1E293B !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .remove-att-btn {
  background-color: rgba(15, 23, 42, 0.85) !important;
  color: #FFFFFF !important;
}
[data-theme="dark"] #sovereign-ai-chat-drawer .remove-att-btn:hover {
  background-color: #DC2626 !important;
  color: #FFFFFF !important;
}

/* Input Footer in Dark Mode */
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-input-footer,
[data-theme="dark"] #sovereign-ai-chat-drawer [class*="bg-slate-950/80"] {
  background-color: #0B1120 !important;
  border-top: 1px solid #1E293B !important;
}

[data-theme="dark"] #sovereign-chat-input {
  background-color: #0B1120 !important;
  border: 1.5px solid #334155 !important;
  color: #FFFFFF !important;
}
[data-theme="dark"] #sovereign-chat-input::placeholder {
  color: #94A3B8 !important;
}
[data-theme="dark"] #sovereign-chat-input:focus {
  background-color: #0F172A !important;
  border-color: #10B981 !important;
}

[data-theme="dark"] #sovereign-chat-send-btn,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-send-btn {
  background: linear-gradient(135deg, #10B981, #059669) !important;
  color: #022C22 !important;
}
[data-theme="dark"] #sovereign-chat-send-btn *,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-send-btn * {
  color: #022C22 !important;
}
[data-theme="dark"] #sovereign-chat-send-btn:hover,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-send-btn:hover {
  background: linear-gradient(135deg, #34D399, #10B981) !important;
  color: #022C22 !important;
}
[data-theme="dark"] #sovereign-chat-send-btn:hover *,
[data-theme="dark"] #sovereign-ai-chat-drawer .chat-send-btn:hover * {
  color: #022C22 !important;
}

@keyframes sound-wave {
  0%, 100% { height: 4px; }
  50% { height: 16px; }
}

@keyframes bounce-subtle {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6px); }
}

.animate-bounce-subtle {
  animation: bounce-subtle 3s ease-in-out infinite;
}

/* Collision prevention: hide floating AI button when Cart Drawer, Auth Modal, or Lightbox is active */
.cart-drawer.active ~ #sovereign-ai-chat-btn,
.cart-drawer-overlay.active ~ #sovereign-ai-chat-btn,
body:has(#sovereign-cart-drawer.active) #sovereign-ai-chat-btn,
body:has(#sovereign-auth-modal.flex) #sovereign-ai-chat-btn,
body:has(#product-lightbox-modal:not(.hidden)) #sovereign-ai-chat-btn {
  opacity: 0 !important;
  pointer-events: none !important;
  transform: translateY(20px) scale(0.9) !important;
  transition: opacity 0.2s, transform 0.2s !important;
}

/* Photo Zoom & Gallery Enhancements */
#product-zoom-container {
  overflow: hidden !important;
  position: relative !important;
  aspect-ratio: 1 / 1 !important;
  width: 100% !important;
}

#product-zoom-container img {
  transform-origin: center center;
  transition: transform 0.15s cubic-bezier(0.2, 0, 0.2, 1);
  will-change: transform, transform-origin;
}

/* Stable vertical centering for PDP gallery navigation arrows - strictly prevents jumping on click */
#product-image-prev,
#product-image-next {
  position: absolute !important;
  top: 50% !important;
  transform: translateY(-50%) !important;
  z-index: 20 !important;
  width: 2.25rem !important;
  height: 2.25rem !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  border-radius: 9999px !important;
  transition: background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease !important;
  margin: 0 !important;
  padding: 0 !important;
  box-sizing: border-box !important;
  user-select: none !important;
}

#product-image-prev {
  left: 0.75rem !important;
  right: auto !important;
}

#product-image-next {
  right: 0.75rem !important;
  left: auto !important;
}

#product-image-prev:active,
#product-image-next:active,
#product-image-prev:focus,
#product-image-next:focus {
  top: 50% !important;
  transform: translateY(-50%) !important;
}

.product-thumb-btn {
  transition: all 0.2s ease;
}

.product-thumb-btn.active {
  border-color: #10B981 !important;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.4) !important;
  opacity: 1 !important;
}

/* Header Popmenu in Dark and Light themes */
#header-user-popmenu {
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
}

[data-theme="light"] #header-user-popmenu {
  background: #FFFFFF !important;
  border-color: #E2E8F0 !important;
  color: #0F172A !important;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1) !important;
}

[data-theme="light"] #header-user-popmenu [class*="bg-slate-950"] {
  background: #F8FAFC !important;
  border-color: #E2E8F0 !important;
}

[data-theme="light"] #header-user-popmenu a {
  color: #334155 !important;
}

[data-theme="light"] #header-user-popmenu a:hover {
  background: #F1F5F9 !important;
  color: #0F172A !important;
}

/* Mobile account popmenu: 2-column tile grid instead of a tall vertical stack.
   Restructures the existing menu (no markup change): identity header, divider and
   sign-out span both columns; the 8 account links become centered icon tiles. */
@media (max-width: 640px) {
  #header-user-popmenu { width: min(92vw, 340px) !important; }
  #header-user-popmenu.hidden { display: none !important; }
  #header-user-popmenu:not(.hidden) {
    display: grid !important;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    padding: 10px !important;
  }
  #header-user-popmenu > div,
  #header-user-popmenu > button { grid-column: 1 / -1; }
  #header-user-popmenu > a {
    display: flex !important;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    text-align: center;
    padding: 10px 6px !important;
    border-radius: 12px;
    background: rgba(30, 41, 59, 0.55);
    min-height: 66px;
  }
  #header-user-popmenu > a:hover { background: rgba(51, 65, 85, 0.8); }
  #header-user-popmenu > a > .material-symbols-outlined { font-size: 20px; }
  #header-user-popmenu > a > .flex-1 { flex: none !important; font-size: 10px; line-height: 1.25; font-weight: 600; }
  #header-user-popmenu > a > span[id$="-badge"] { font-size: 9px; padding: 1px 6px; }
  [data-theme="light"] #header-user-popmenu > a { background: #F1F5F9; }
  [data-theme="light"] #header-user-popmenu > a:hover { background: #E2E8F0 !important; }
}

/* Contact page & Rich text section contrast in light & dark modes (respecting custom backgrounds/colors) */
[data-theme="light"] [data-section-id="sec_contact_info"] > div > div:not([style*="background"]),
[data-theme="light"] [data-component-id="sec_contact_info"]:not([style*="background"]),
[data-theme="light"] [data-section-type="rich-text"] > div > div:not([style*="background"]):not([data-surface-tone="dark"] *),
[data-theme="light"] [data-component-type="rich-text"]:not([style*="background"]):not([data-surface-tone="dark"]),
[data-theme="light"] .prose-invert:not([style*="background"]):not([data-surface-tone="dark"] *) {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
  border-color: #E2E8F0 !important;
}

[data-theme="light"] [data-section-id="sec_contact_info"] h1:not([style*="color"]),
[data-theme="light"] [data-section-id="sec_contact_info"] h2:not([style*="color"]),
[data-theme="light"] [data-section-id="sec_contact_info"] h3:not([style*="color"]),
[data-theme="light"] [data-section-id="sec_contact_info"] h4:not([style*="color"]),
[data-theme="light"] [data-component-id="sec_contact_info"] h4:not([style*="color"]),
[data-theme="light"] [data-section-type="rich-text"]:not([data-surface-tone="dark"] *) h1:not([style*="color"]),
[data-theme="light"] [data-section-type="rich-text"]:not([data-surface-tone="dark"] *) h2:not([style*="color"]),
[data-theme="light"] [data-section-type="rich-text"]:not([data-surface-tone="dark"] *) h3:not([style*="color"]),
[data-theme="light"] [data-section-type="rich-text"]:not([data-surface-tone="dark"] *) h4:not([style*="color"]),
[data-theme="light"] .prose-invert:not([data-surface-tone="dark"] *) h1:not([style*="color"]),
[data-theme="light"] .prose-invert:not([data-surface-tone="dark"] *) h2:not([style*="color"]),
[data-theme="light"] .prose-invert:not([data-surface-tone="dark"] *) h3:not([style*="color"]),
[data-theme="light"] .prose-invert:not([data-surface-tone="dark"] *) h4:not([style*="color"]) {
  color: var(--heading-color, #0F172A) !important;
}

[data-theme="light"] [data-section-id="sec_contact_info"] p:not([style*="color"]),
[data-theme="light"] [data-component-id="sec_contact_info"] p:not([style*="color"]),
[data-theme="light"] [data-section-type="rich-text"]:not([data-surface-tone="dark"] *) p:not([style*="color"]),
[data-theme="light"] .prose-invert:not([data-surface-tone="dark"] *) p:not([style*="color"]) {
  color: var(--text-color, #334155) !important;
}

[data-theme="light"] [data-section-id="sec_contact_form"] .bg-slate-950:not([style*="background"]),
[data-theme="light"] [data-section-id="sec_contact_form"] [class*="bg-slate-950"]:not([style*="background"]),
[data-theme="light"] [data-section-type="contact-form"] [class*="bg-slate-950"]:not([style*="background"]),
[data-theme="light"] .map-location-card:not([style*="background"]) {
  background-color: #FFFFFF !important;
  border-color: #E2E8F0 !important;
}

[data-theme="light"] [data-section-id="sec_contact_form"] .text-white:not([style*="color"]),
[data-theme="light"] [data-section-type="contact-form"] .text-white:not([style*="color"]) {
  color: #0F172A !important;
}

[data-theme="light"] [data-section-id="sec_contact_form"] .text-slate-400:not([style*="color"]),
[data-theme="light"] [data-section-type="contact-form"] .text-slate-400:not([style*="color"]) {
  color: #64748B !important;
}

[data-theme="dark"] [data-section-id="sec_contact_info"] > div > div:not([style*="background"]),
[data-theme="dark"] [data-component-id="sec_contact_info"]:not([style*="background"]),
[data-theme="dark"] [data-section-type="rich-text"] > div > div:not([style*="background"]):not([data-surface-tone="light"] *),
[data-theme="dark"] [data-component-type="rich-text"]:not([style*="background"]):not([data-surface-tone="light"]),
[data-theme="dark"] .prose-invert:not([style*="background"]):not([data-surface-tone="light"] *) {
  background-color: #0F172A !important;
  color: #F8FAFC !important;
  border-color: #1E293B !important;
}

[data-theme="dark"] [data-section-id="sec_contact_info"] h4:not([style*="color"]),
[data-theme="dark"] [data-component-id="sec_contact_info"] h4:not([style*="color"]),
[data-theme="dark"] [data-section-type="rich-text"]:not([data-surface-tone="light"] *) h4:not([style*="color"]),
[data-theme="dark"] .prose-invert:not([data-surface-tone="light"] *) h4:not([style*="color"]) {
  color: var(--heading-color, #FFFFFF) !important;
}

[data-theme="dark"] [data-section-id="sec_contact_info"] p:not([style*="color"]),
[data-theme="dark"] [data-component-id="sec_contact_info"] p:not([style*="color"]),
[data-theme="dark"] [data-section-type="rich-text"]:not([data-surface-tone="light"] *) p:not([style*="color"]),
[data-theme="dark"] .prose-invert:not([data-surface-tone="light"] *) p:not([style*="color"]) {
  color: var(--text-color, #94A3B8) !important;
}

/* ==============================================================================
   WALLET & TRANSACTIONS & ACCOUNT PORTAL — LIGHT & DARK THEME ADAPTATION
   ============================================================================== */

/* Light Theme: Wallet Hero Card & Components */
[data-theme="light"] .wallet-hero-card,
html[data-theme="light"] .wallet-hero-card,
body[data-theme="light"] .wallet-hero-card,
[data-bs-theme="light"] .wallet-hero-card {
  background: #FFFFFF !important;
  background-image: linear-gradient(135deg, #FFFFFF 0%, #F0FDF4 100%) !important;
  border: 1px solid #A7F3D0 !important;
  box-shadow: 0 10px 25px -5px rgba(16, 185, 129, 0.08), 0 4px 6px -2px rgba(0, 0, 0, 0.03) !important;
  color: #0F172A !important;
}

[data-theme="light"] #account-pane-wallet > div:first-of-type,
html[data-theme="light"] #account-pane-wallet > div:first-of-type,
body[data-theme="light"] #account-pane-wallet > div:first-of-type {
  background: transparent !important;
  background-image: none !important;
  border-bottom: 1px solid #E2E8F0 !important;
  box-shadow: none !important;
}

[data-theme="light"] #account-pane-wallet h3,
[data-theme="light"] #account-pane-wallet h3 span,
[data-theme="light"] #account-pane-wallet h4,
[data-theme="light"] .wallet-hero-card h4,
[data-theme="light"] .wallet-topup-heading,
[data-theme="light"] #wallet-ledger-heading,
html[data-theme="light"] #account-pane-wallet h3,
body[data-theme="light"] #account-pane-wallet h3 {
  color: #0F172A !important;
}

[data-theme="light"] #account-pane-wallet h3 span.material-symbols-outlined {
  color: #059669 !important;
}

[data-theme="light"] .wallet-hero-card .text-slate-400,
[data-theme="light"] .wallet-subtext,
[data-theme="light"] .wallet-balance-label,
[data-theme="light"] #account-pane-wallet p,
html[data-theme="light"] .wallet-subtext,
body[data-theme="light"] .wallet-subtext {
  color: #475569 !important;
}

[data-theme="light"] #wallet-display-balance,
html[data-theme="light"] #wallet-display-balance,
body[data-theme="light"] #wallet-display-balance {
  color: #059669 !important;
}

[data-theme="light"] .wallet-hero-card .text-white {
  color: #0F172A !important;
}

/* Light Theme: 5% Cashback Perk Badge */
[data-theme="light"] .wallet-perk-badge,
html[data-theme="light"] .wallet-perk-badge,
body[data-theme="light"] .wallet-perk-badge,
[data-theme="light"] #account-pane-wallet [class*="bg-emerald-950"],
[data-theme="light"] #account-pane-wallet [class*="border-emerald-700"] {
  background: #ECFDF5 !important;
  background-image: none !important;
  border: 1px solid #6EE7B7 !important;
  color: #065F46 !important;
  box-shadow: 0 2px 4px rgba(16, 185, 129, 0.08) !important;
}

[data-theme="light"] .wallet-perk-title,
[data-theme="light"] .wallet-perk-badge .wallet-perk-title,
[data-theme="light"] .wallet-perk-badge [class*="text-emerald"],
[data-theme="light"] #account-pane-wallet [class*="bg-emerald-950"] [class*="text-emerald"],
html[data-theme="light"] .wallet-perk-title {
  color: #047857 !important;
  font-weight: 700 !important;
}

[data-theme="light"] .wallet-perk-desc,
[data-theme="light"] .wallet-perk-badge .wallet-perk-desc,
[data-theme="light"] .wallet-perk-badge [class*="text-slate"],
[data-theme="light"] #account-pane-wallet [class*="bg-emerald-950"] [class*="text-slate"],
html[data-theme="light"] .wallet-perk-desc {
  color: #065F46 !important;
  font-weight: 500 !important;
}

/* Light Theme: Active Wallet Badge */
[data-theme="light"] #account-pane-wallet [class*="bg-emerald-500/20"] {
  background-color: #ECFDF5 !important;
  border: 1px solid #A7F3D0 !important;
  color: #047857 !important;
}

/* Light Theme: Top-Up Preset Buttons */
[data-theme="light"] .btn-wallet-preset,
[data-theme="light"] #account-pane-wallet .btn-wallet-preset {
  background: #FFFFFF !important;
  border-color: #CBD5E1 !important;
  color: #0F172A !important;
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05) !important;
}

[data-theme="light"] .btn-wallet-preset:hover,
[data-theme="light"] #account-pane-wallet .btn-wallet-preset:hover {
  background: #ECFDF5 !important;
  border-color: #10B981 !important;
  color: #047857 !important;
}

/* Light Theme: Wallet Top-Up Form Input & Controls */
[data-theme="light"] .wallet-controls,
[data-theme="light"] #account-pane-wallet [class*="border-slate-800"] {
  border-color: #E2E8F0 !important;
}

[data-theme="light"] #wallet-topup-form input,
[data-theme="light"] #wallet-custom-amount,
[data-theme="light"] .wallet-amount-input {
  background: #FFFFFF !important;
  border-color: #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] #wallet-topup-form input::placeholder,
[data-theme="light"] #wallet-custom-amount::placeholder,
[data-theme="light"] .wallet-amount-input::placeholder {
  color: #94A3B8 !important;
}

[data-theme="light"] #wallet-topup-form input:focus,
[data-theme="light"] #wallet-custom-amount:focus,
[data-theme="light"] .wallet-amount-input:focus {
  border-color: #10B981 !important;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.2) !important;
}

[data-theme="light"] .wallet-currency-prefix {
  color: #64748B !important;
}

[data-theme="light"] #btn-wallet-topup {
  background: #10B981 !important;
  color: #022C22 !important;
  font-weight: 700 !important;
  border: 1px solid #059669 !important;
}

[data-theme="light"] #btn-wallet-topup:hover {
  background: #059669 !important;
  color: #FFFFFF !important;
}

[data-theme="light"] #btn-wallet-topup * {
  color: inherit !important;
}

/* Light Theme: Transaction Ledger Table */
[data-theme="light"] .wallet-ledger-card,
[data-theme="light"] #account-pane-wallet [class*="bg-slate-900"] {
  background: #FFFFFF !important;
  border-color: #E2E8F0 !important;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03) !important;
}

[data-theme="light"] #wallet-transactions-list {
  border-color: #E2E8F0 !important;
}

[data-theme="light"] #wallet-transactions-list > div,
[data-theme="light"] .wallet-txn-row {
  border-color: #F1F5F9 !important;
}

[data-theme="light"] #wallet-transactions-list > div:hover,
[data-theme="light"] .wallet-txn-row:hover {
  background: #F8FAFC !important;
}

[data-theme="light"] .wallet-txn-title,
[data-theme="light"] #wallet-transactions-list .text-white {
  color: #0F172A !important;
}

[data-theme="light"] .wallet-txn-subtext,
[data-theme="light"] #wallet-transactions-list .text-slate-400 {
  color: #64748B !important;
}

[data-theme="light"] #wallet-txns-count {
  color: #64748B !important;
}

[data-theme="light"] #wallet-transactions-list [class*="bg-emerald-950"],
[data-theme="light"] .wallet-txn-icon[class*="bg-emerald-950"] {
  background: #ECFDF5 !important;
  border-color: #A7F3D0 !important;
  color: #047857 !important;
}

[data-theme="light"] #wallet-transactions-list [class*="bg-rose-950"],
[data-theme="light"] .wallet-txn-icon[class*="bg-rose-950"] {
  background: #FFF1F2 !important;
  border-color: #FECDD3 !important;
  color: #BE123C !important;
}

[data-theme="light"] #wallet-transactions-list .text-emerald-400,
[data-theme="light"] .wallet-txn-amount.text-emerald-400,
[data-theme="light"] .wallet-txn-status {
  color: #059669 !important;
}

[data-theme="light"] #wallet-transactions-list .text-slate-200,
[data-theme="light"] .wallet-txn-amount.text-slate-200 {
  color: #0F172A !important;
}

/* Light Theme: Account Portal Header Card */
[data-theme="light"] #sovereign-account-portal > div:first-of-type {
  background: #FFFFFF !important;
  border-color: #E2E8F0 !important;
  color: #0F172A !important;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05) !important;
}

[data-theme="light"] #account-user-name {
  color: #0F172A !important;
}

[data-theme="light"] #account-user-email,
[data-theme="light"] #account-user-id {
  color: #64748B !important;
}

[data-theme="light"] .account-wallet-chip {
  background: #ECFDF5 !important;
  border-color: #A7F3D0 !important;
  color: #065F46 !important;
}

[data-theme="light"] #account-header-wallet-balance {
  color: #059669 !important;
}

/* Light Theme: Account Portal Tab Buttons & Badges */
[data-theme="light"] .account-tab-btn {
  color: #475569 !important;
  border-bottom: 2px solid transparent !important;
}

[data-theme="light"] .account-tab-btn * {
  color: inherit !important;
}

[data-theme="light"] .account-tab-btn:hover {
  color: #0F172A !important;
}

[data-theme="light"] .account-tab-btn.active,
[data-theme="light"] .account-tab-btn[class*="border-emerald-400"] {
  color: #059669 !important;
  border-color: #10B981 !important;
  font-weight: 700 !important;
}

[data-theme="light"] .account-tab-btn.active *,
[data-theme="light"] .account-tab-btn[class*="border-emerald-400"] * {
  color: #059669 !important;
}

[data-theme="light"] #account-orders-badge,
[data-theme="light"] #account-addresses-badge,
[data-theme="light"] #account-wishlist-badge {
  background-color: #F1F5F9 !important;
  border: 1px solid #E2E8F0 !important;
  color: #334155 !important;
}

[data-theme="light"] #account-wallet-badge {
  background-color: #ECFDF5 !important;
  border: 1px solid #A7F3D0 !important;
  color: #047857 !important;
}

[data-theme="light"] .account-tab-btn.active #account-orders-badge {
  background-color: #ECFDF5 !important;
  border-color: #A7F3D0 !important;
  color: #065F46 !important;
}

/* Light Theme: Account Pane Headers & Subtext */
[data-theme="light"] .account-pane h3,
[data-theme="light"] #account-pane-orders h3,
[data-theme="light"] #account-pane-wallet h3,
[data-theme="light"] #account-pane-addresses h3,
[data-theme="light"] #account-pane-wishlist h3,
[data-theme="light"] #account-pane-profile h3 {
  color: #0F172A !important;
}

[data-theme="light"] .account-pane h3 span.material-symbols-outlined {
  color: #059669 !important;
}

[data-theme="light"] #account-pane-wishlist h3 span.material-symbols-outlined {
  color: #E11D48 !important;
}

[data-theme="light"] .account-pane p,
[data-theme="light"] #account-orders-count,
[data-theme="light"] #wallet-txns-count {
  color: #475569 !important;
}

[data-theme="light"] .account-pane .border-slate-800,
[data-theme="light"] .account-pane [class*="border-slate-800"] {
  border-color: #E2E8F0 !important;
}

/* Light Theme: Explore Shop Button in Account Header */
[data-theme="light"] #sovereign-account-portal a[href*="shop.html"],
[data-theme="light"] .btn-explore-shop {
  background-color: #F1F5F9 !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
  font-weight: 600 !important;
}

[data-theme="light"] #sovereign-account-portal a[href*="shop.html"]:hover,
[data-theme="light"] .btn-explore-shop:hover {
  background-color: #E2E8F0 !important;
  color: #047857 !important;
}

[data-theme="light"] #sovereign-account-portal a[href*="shop.html"] *,
[data-theme="light"] .btn-explore-shop * {
  color: #0F172A !important;
}

/* Light Theme: Orders Cards */
[data-theme="light"] #account-orders-list > div {
  background: #FFFFFF !important;
  border-color: #E2E8F0 !important;
  color: #0F172A !important;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05) !important;
}

[data-theme="light"] #account-orders-list .text-white {
  color: #0F172A !important;
}

[data-theme="light"] #account-orders-list .text-slate-200 {
  color: #334155 !important;
}

[data-theme="light"] #account-orders-list .text-slate-400 {
  color: #64748B !important;
}

[data-theme="light"] #account-orders-list [class*="bg-slate-950"] {
  background: #F8FAFC !important;
  border-color: #E2E8F0 !important;
}

/* Light Theme: Stepper in Orders */
[data-theme="light"] #account-orders-list .ring-emerald-950 {
  --tw-ring-color: #D1FAE5 !important;
}
[data-theme="light"] #account-orders-list .ring-sky-950 {
  --tw-ring-color: #E0F2FE !important;
}
[data-theme="light"] #account-orders-list .bg-slate-800 {
  background-color: #E2E8F0 !important;
  color: #64748B !important;
}
[data-theme="light"] #account-orders-list .text-slate-500 {
  color: #94A3B8 !important;
}

/* Light Theme: Wishlist Cards */
[data-theme="light"] #account-wishlist-grid > div {
  background-color: #FFFFFF !important;
  border: 1px solid #E2E8F0 !important;
  color: #0F172A !important;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05) !important;
}

[data-theme="light"] #account-wishlist-grid h4,
[data-theme="light"] #account-wishlist-grid .text-white {
  color: #0F172A !important;
}

[data-theme="light"] #account-wishlist-grid p,
[data-theme="light"] #account-wishlist-grid .text-slate-400 {
  color: #64748B !important;
}

[data-theme="light"] #account-wishlist-grid [class*="bg-slate-950"] {
  background-color: #F8FAFC !important;
  border-color: #E2E8F0 !important;
}

/* Light Theme: Address Book Cards & Modal */
[data-theme="light"] #account-addresses-grid > div {
  background: #FFFFFF !important;
  border-color: #E2E8F0 !important;
  color: #0F172A !important;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05) !important;
}

[data-theme="light"] #account-addresses-grid .text-white {
  color: #0F172A !important;
}

[data-theme="light"] #account-addresses-grid .text-slate-300,
[data-theme="light"] #account-addresses-grid .text-slate-400 {
  color: #475569 !important;
}

[data-theme="light"] #address-form-modal {
  background: #FFFFFF !important;
  border-color: #E2E8F0 !important;
  color: #0F172A !important;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1) !important;
}

[data-theme="light"] #address-form-modal input,
[data-theme="light"] #address-form-modal select {
  background: #FFFFFF !important;
  border-color: #CBD5E1 !important;
  color: #0F172A !important;
}

[data-theme="light"] #address-form-modal label {
  color: #334155 !important;
}

/* Light Theme: Profile & Password Forms */
[data-theme="light"] #account-profile-form,
[data-theme="light"] #account-password-form {
  background: #FFFFFF !important;
  border-color: #E2E8F0 !important;
  color: #0F172A !important;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05) !important;
}

[data-theme="light"] #account-profile-form h4,
[data-theme="light"] #account-password-form h4 {
  color: #0F172A !important;
  border-color: #E2E8F0 !important;
}

[data-theme="light"] #account-profile-form label,
[data-theme="light"] #account-password-form label {
  color: #334155 !important;
}

[data-theme="light"] #account-profile-form input,
[data-theme="light"] #account-password-form input {
  background: #FFFFFF !important;
  border-color: #CBD5E1 !important;
  color: #0F172A !important;
}

html[data-theme="light"] #prof-field-email,
[data-theme="light"] #prof-field-email {
  background: #F8FAFC !important;
  border-color: #E2E8F0 !important;
  color: #64748B !important;
}

/* Light & Dark Theme: Account Verified User Badge (SID Card + Popmenu + Email Pill) */
html[data-theme="light"] #account-verified-badge,
[data-theme="light"] #account-verified-badge,
html[data-theme="light"] .verified-user-badge,
[data-theme="light"] .verified-user-badge {
  background-color: #D1FAE5 !important;
  border: 1px solid #059669 !important;
  color: #064E3B !important;
}

html[data-theme="light"] #account-verified-badge *,
[data-theme="light"] #account-verified-badge span,
[data-theme="light"] #account-verified-badge .material-symbols-outlined,
html[data-theme="light"] .verified-user-badge *,
[data-theme="light"] .verified-user-badge span,
[data-theme="light"] .verified-user-badge .material-symbols-outlined {
  color: #064E3B !important;
}

html[data-theme="dark"] #account-verified-badge,
[data-theme="dark"] #account-verified-badge,
html[data-theme="dark"] .verified-user-badge,
[data-theme="dark"] .verified-user-badge {
  background-color: rgba(6, 78, 59, 0.85) !important;
  border: 1px solid rgba(16, 185, 129, 0.6) !important;
  color: #6EE7B7 !important;
}

html[data-theme="dark"] #account-verified-badge *,
[data-theme="dark"] #account-verified-badge span,
[data-theme="dark"] #account-verified-badge .material-symbols-outlined,
html[data-theme="dark"] .verified-user-badge *,
[data-theme="dark"] .verified-user-badge span,
[data-theme="dark"] .verified-user-badge .material-symbols-outlined {
  color: #6EE7B7 !important;
}

html[data-theme="light"] .account-email-verified-badge,
[data-theme="light"] .account-email-verified-badge {
  background-color: #ECFDF5 !important;
  border: 1px solid #A7F3D0 !important;
  color: #065F46 !important;
}

html[data-theme="dark"] .account-email-verified-badge,
[data-theme="dark"] .account-email-verified-badge {
  background-color: rgba(16, 185, 129, 0.2) !important;
  border: 1px solid rgba(16, 185, 129, 0.4) !important;
  color: #34D399 !important;
}

/* Light & Dark Theme: Remove Avatar Button in Personal Information Card */
html[data-theme="light"] #btn-remove-avatar,
[data-theme="light"] #btn-remove-avatar {
  background-color: #FEF2F2 !important;
  border: 1px solid #FECACA !important;
  color: #B91C1C !important;
  font-weight: 700 !important;
}

html[data-theme="light"] #btn-remove-avatar:hover,
[data-theme="light"] #btn-remove-avatar:hover {
  background-color: #FEE2E2 !important;
  border-color: #F87171 !important;
  color: #991B1B !important;
}

html[data-theme="light"] #btn-remove-avatar *,
[data-theme="light"] #btn-remove-avatar span,
[data-theme="light"] #btn-remove-avatar * {
  color: #B91C1C !important;
}

html[data-theme="light"] #btn-remove-avatar:hover *,
[data-theme="light"] #btn-remove-avatar:hover span {
  color: #991B1B !important;
}

html[data-theme="dark"] #btn-remove-avatar,
[data-theme="dark"] #btn-remove-avatar {
  background-color: rgba(136, 19, 55, 0.45) !important;
  border: 1px solid rgba(225, 29, 72, 0.5) !important;
  color: #FDA4AF !important;
}

html[data-theme="dark"] #btn-remove-avatar:hover,
[data-theme="dark"] #btn-remove-avatar:hover {
  background-color: rgba(159, 18, 57, 0.65) !important;
  border-color: rgba(244, 63, 94, 0.65) !important;
  color: #FFE4E6 !important;
}

html[data-theme="dark"] #btn-remove-avatar *,
[data-theme="dark"] #btn-remove-avatar span {
  color: #FDA4AF !important;
}

/* Light & Dark Theme: Update Password Button */
html[data-theme="light"] #btn-change-password,
[data-theme="light"] #btn-change-password {
  background-color: #F1F5F9 !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
}

html[data-theme="light"] #btn-change-password:hover,
[data-theme="light"] #btn-change-password:hover {
  background-color: #E2E8F0 !important;
  border-color: #94A3B8 !important;
  color: #0F172A !important;
}

html[data-theme="light"] #btn-change-password *,
[data-theme="light"] #btn-change-password * {
  color: #0F172A !important;
}

html[data-theme="dark"] #btn-change-password,
[data-theme="dark"] #btn-change-password {
  background-color: #1E293B !important;
  border: 1px solid #334155 !important;
  color: #FFFFFF !important;
}

html[data-theme="dark"] #btn-change-password *,
[data-theme="dark"] #btn-change-password * {
  color: #FFFFFF !important;
}

/* Dark Theme: Wallet Hero Card & Components */
[data-theme="dark"] .wallet-hero-card,
[data-theme="dark"] #account-pane-wallet > div:first-of-type {
  background: linear-gradient(135deg, #0F172A 0%, #0F172A 60%, rgba(6, 78, 59, 0.4) 100%) !important;
  border-color: rgba(16, 185, 129, 0.3) !important;
  color: #F8FAFC !important;
}

[data-theme="dark"] .wallet-perk-badge {
  background: rgba(6, 78, 59, 0.6) !important;
  border-color: rgba(5, 150, 105, 0.6) !important;
  color: #A7F3D0 !important;
}

[data-theme="dark"] .btn-wallet-preset {
  background: #1E293B !important;
  border-color: #334155 !important;
  color: #E2E8F0 !important;
}

[data-theme="dark"] .btn-wallet-preset:hover {
  background: rgba(6, 78, 59, 0.6) !important;
  border-color: #10B981 !important;
  color: #6EE7B7 !important;
}

[data-theme="dark"] #wallet-topup-form input,
[data-theme="dark"] #wallet-custom-amount,
[data-theme="dark"] .wallet-amount-input {
  background: #020617 !important;
  border-color: #334155 !important;
  color: #FFFFFF !important;
}

[data-theme="dark"] .wallet-ledger-card {
  background: rgba(15, 23, 42, 0.6) !important;
  border-color: #1E293B !important;
}

[data-theme="dark"] #wallet-transactions-list > div:hover,
[data-theme="dark"] .wallet-txn-row:hover {
  background: rgba(30, 41, 59, 0.4) !important;
}

/* ==============================================================================
   SIGNOUT, SIGNIN & AUTH BUTTONS — DYNAMIC LIGHT & DARK THEME ADAPTATION
   ============================================================================== */

/* Light Theme: Signout Buttons (High-Contrast Red on Soft Rose) */
html[data-theme="light"] #account-logout-btn,
[data-theme="light"] #account-logout-btn,
html[data-theme="light"] #auth-modal-signout-btn,
[data-theme="light"] #auth-modal-signout-btn,
html[data-theme="light"] #popmenu-logout-btn,
[data-theme="light"] #popmenu-logout-btn,
html[data-theme="light"] button[id*="logout"],
[data-theme="light"] button[id*="logout"],
html[data-theme="light"] button[id*="signout"],
[data-theme="light"] button[id*="signout"],
html[data-theme="light"] .btn-signout,
[data-theme="light"] .btn-signout {
  background-color: #FEF2F2 !important;
  border: 1px solid #FECACA !important;
  color: #B91C1C !important;
  font-weight: 700 !important;
  box-shadow: 0 1px 2px 0 rgba(185, 28, 28, 0.05) !important;
}

html[data-theme="light"] #account-logout-btn:hover,
[data-theme="light"] #account-logout-btn:hover,
html[data-theme="light"] #auth-modal-signout-btn:hover,
[data-theme="light"] #auth-modal-signout-btn:hover,
html[data-theme="light"] #popmenu-logout-btn:hover,
[data-theme="light"] #popmenu-logout-btn:hover,
html[data-theme="light"] button[id*="logout"]:hover,
[data-theme="light"] button[id*="logout"]:hover,
html[data-theme="light"] button[id*="signout"]:hover,
[data-theme="light"] button[id*="signout"]:hover,
html[data-theme="light"] .btn-signout:hover,
[data-theme="light"] .btn-signout:hover {
  background-color: #FEE2E2 !important;
  border-color: #F87171 !important;
  color: #991B1B !important;
}

html[data-theme="light"] #account-logout-btn *,
[data-theme="light"] #account-logout-btn *,
html[data-theme="light"] #auth-modal-signout-btn *,
[data-theme="light"] #auth-modal-signout-btn *,
html[data-theme="light"] #popmenu-logout-btn *,
[data-theme="light"] #popmenu-logout-btn *,
html[data-theme="light"] button[id*="logout"] *,
[data-theme="light"] button[id*="logout"] *,
html[data-theme="light"] button[id*="signout"] *,
[data-theme="light"] button[id*="signout"] * {
  color: #B91C1C !important;
}

/* Dark Theme: Signout Buttons (Luminous Rose on Deep Maroon) */
html[data-theme="dark"] #account-logout-btn,
[data-theme="dark"] #account-logout-btn,
html[data-theme="dark"] #auth-modal-signout-btn,
[data-theme="dark"] #auth-modal-signout-btn,
html[data-theme="dark"] #popmenu-logout-btn,
[data-theme="dark"] #popmenu-logout-btn,
html[data-theme="dark"] button[id*="logout"],
[data-theme="dark"] button[id*="logout"],
html[data-theme="dark"] button[id*="signout"],
[data-theme="dark"] button[id*="signout"],
html[data-theme="dark"] .btn-signout,
[data-theme="dark"] .btn-signout {
  background-color: rgba(136, 19, 55, 0.4) !important;
  border: 1px solid rgba(225, 29, 72, 0.5) !important;
  color: #FDA4AF !important;
  font-weight: 600 !important;
}

html[data-theme="dark"] #account-logout-btn:hover,
[data-theme="dark"] #account-logout-btn:hover,
html[data-theme="dark"] #auth-modal-signout-btn:hover,
[data-theme="dark"] #auth-modal-signout-btn:hover,
html[data-theme="dark"] #popmenu-logout-btn:hover,
[data-theme="dark"] #popmenu-logout-btn:hover,
html[data-theme="dark"] button[id*="logout"]:hover,
[data-theme="dark"] button[id*="logout"]:hover,
html[data-theme="dark"] button[id*="signout"]:hover,
[data-theme="dark"] button[id*="signout"]:hover {
  background-color: rgba(159, 18, 57, 0.6) !important;
  color: #FFE4E6 !important;
}

html[data-theme="dark"] #account-logout-btn *,
[data-theme="dark"] #account-logout-btn *,
html[data-theme="dark"] #auth-modal-signout-btn *,
[data-theme="dark"] #auth-modal-signout-btn *,
html[data-theme="dark"] #popmenu-logout-btn *,
[data-theme="dark"] #popmenu-logout-btn * {
  color: #FDA4AF !important;
}

/* Light Theme: Signin Buttons, Tab Switchers & Form Submissions */
[data-theme="light"] #header-auth-btn,
[data-theme="light"] .header-auth-btn,
html[data-theme="light"] #header-auth-btn,
body[data-theme="light"] #header-auth-btn {
  background-color: #FFFFFF !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
  font-weight: 600 !important;
}
[data-theme="light"] #header-auth-btn:hover,
[data-theme="light"] .header-auth-btn:hover {
  background-color: #F8FAFC !important;
  border-color: #10B981 !important;
  color: #047857 !important;
}
[data-theme="light"] #header-auth-btn *,
[data-theme="light"] .header-auth-btn * {
  color: #0F172A !important;
}
[data-theme="light"] #header-auth-btn:hover *,
[data-theme="light"] .header-auth-btn:hover * {
  color: #047857 !important;
}

/* Light Theme: Account Login Prompt Button */
[data-theme="light"] #account-login-prompt-btn,
[data-theme="light"] .btn-signin,
html[data-theme="light"] #account-login-prompt-btn,
body[data-theme="light"] #account-login-prompt-btn {
  background-color: #10B981 !important;
  border: 1px solid #059669 !important;
  color: #022C22 !important;
  font-weight: 700 !important;
  box-shadow: 0 2px 4px rgba(16, 185, 129, 0.2) !important;
}
[data-theme="light"] #account-login-prompt-btn *,
[data-theme="light"] .btn-signin * {
  color: #022C22 !important;
}
[data-theme="light"] #account-login-prompt-btn:hover {
  background-color: #059669 !important;
  color: #FFFFFF !important;
}
[data-theme="light"] #account-login-prompt-btn:hover * {
  color: #FFFFFF !important;
}

/* Light Theme: Wishlist and Cart Buttons */
[data-theme="light"] #header-wishlist-btn,
[data-theme="light"] .header-wishlist-btn,
[data-theme="light"] .cart-icon-btn,
[data-theme="light"] .mobile-menu-btn {
  background-color: #FFFFFF !important;
  border: 1px solid #CBD5E1 !important;
  color: #0F172A !important;
}
[data-theme="light"] #header-wishlist-btn *,
[data-theme="light"] .cart-icon-btn * {
  color: #0F172A !important;
}
[data-theme="light"] .cart-icon-btn .cart-badge,
[data-theme="light"] .header-wishlist-btn .wishlist-badge {
  color: #FFFFFF !important;
}

/* Light Theme: Logged-in Header Auth Button */
[data-theme="light"] #header-auth-btn.logged-in,
[data-theme="light"] .header-auth-btn.logged-in {
  background-color: #ECFDF5 !important;
  border: 1px solid #A7F3D0 !important;
  color: #065F46 !important;
  font-weight: 700 !important;
}

[data-theme="light"] #header-auth-btn.logged-in *,
[data-theme="light"] .header-auth-btn.logged-in * {
  color: #065F46 !important;
}

[data-theme="light"] #header-auth-btn.logged-in:hover,
[data-theme="light"] .header-auth-btn.logged-in:hover {
  background-color: #D1FAE5 !important;
  border-color: #059669 !important;
  color: #047857 !important;
}

[data-theme="light"] #header-auth-btn.logged-in:hover *,
[data-theme="light"] .header-auth-btn.logged-in:hover * {
  color: #047857 !important;
}

[data-theme="light"] #auth-tab-btn-signin,
[data-theme="light"] #auth-tab-btn-register {
  color: #475569 !important;
  background-color: #F8FAFC !important;
}
[data-theme="light"] #auth-tab-btn-signin.active,
[data-theme="light"] #auth-tab-btn-signin.bg-emerald-500,
[data-theme="light"] #auth-tab-btn-signin[class*="border-emerald"],
[data-theme="light"] #auth-tab-btn-register.active,
[data-theme="light"] #auth-tab-btn-register.bg-emerald-500,
[data-theme="light"] #auth-tab-btn-register[class*="border-emerald"] {
  background-color: #ECFDF5 !important;
  border-bottom: 2px solid #059669 !important;
  color: #065F46 !important;
  font-weight: 700 !important;
}

[data-theme="light"] #auth-modal-demo-login {
  background-color: #EEF2FF !important;
  border: 1px solid #C7D2FE !important;
  color: #3730A3 !important;
  font-weight: 600 !important;
}
[data-theme="light"] #auth-modal-demo-login * {
  color: #3730A3 !important;
}
[data-theme="light"] #auth-modal-demo-login:hover {
  background-color: #E0E7FF !important;
  border-color: #818CF8 !important;
}

[data-theme="light"] #auth-modal-switch-to-signin,
[data-theme="light"] #auth-modal-switch-to-register {
  color: #475569 !important;
}
[data-theme="light"] #auth-modal-switch-to-signin span,
[data-theme="light"] #auth-modal-switch-to-register span {
  color: #047857 !important;
  font-weight: 700 !important;
  text-decoration: underline !important;
}

[data-theme="light"] #auth-modal-signin-submit,
[data-theme="light"] #auth-modal-reg-submit,
[data-theme="light"] #login-submit-btn,
[data-theme="light"] #register-submit-btn {
  background: #10B981 !important;
  color: #022C22 !important;
  font-weight: 700 !important;
}
[data-theme="light"] #auth-modal-signin-submit *,
[data-theme="light"] #auth-modal-reg-submit *,
[data-theme="light"] #login-submit-btn *,
[data-theme="light"] #register-submit-btn * {
  color: #022C22 !important;
}

/* Dark Theme: Signin Buttons, Tab Switchers & Form Submissions with Explicit High-Visibility Borders */
[data-theme="dark"] #header-auth-btn,
[data-theme="dark"] .header-auth-btn,
html[data-theme="dark"] #header-auth-btn,
body[data-theme="dark"] #header-auth-btn {
  background-color: rgba(15, 23, 42, 0.85) !important;
  border: 1px solid #334155 !important;
  color: #F8FAFC !important;
}
[data-theme="dark"] #header-auth-btn:hover,
[data-theme="dark"] .header-auth-btn:hover {
  background-color: #1E293B !important;
  border-color: #34D399 !important;
  color: #34D399 !important;
}

/* Dark Theme: Explicit Search Container & Button Borders */
[data-theme="dark"] .sovereign-header-search,
[data-theme="dark"] .sovereign-search-container,
html[data-theme="dark"] .sovereign-header-search,
body[data-theme="dark"] .sovereign-header-search {
  background-color: rgba(15, 23, 42, 0.85) !important;
  border: 1px solid #334155 !important;
  color: #F8FAFC !important;
}
[data-theme="dark"] .sovereign-header-search:hover,
[data-theme="dark"] .sovereign-search-container:hover {
  border-color: #475569 !important;
}
[data-theme="dark"] .sovereign-header-search:focus-within,
[data-theme="dark"] .sovereign-search-container:focus-within {
  border-color: #10B981 !important;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25) !important;
}
[data-theme="dark"] .sovereign-header-search input,
[data-theme="dark"] .sovereign-search-container input {
  color: #FFFFFF !important;
}
[data-theme="dark"] .sovereign-header-search input::placeholder,
[data-theme="dark"] .sovereign-search-container input::placeholder {
  color: #94A3B8 !important;
}
[data-theme="dark"] .sovereign-header-search .search-icon,
[data-theme="dark"] .sovereign-search-container .search-icon,
[data-theme="dark"] .sovereign-header-search button,
[data-theme="dark"] .sovereign-search-container button {
  color: #94A3B8 !important;
}

/* Dark Theme: Header Action Buttons Explicit Borders */
[data-theme="dark"] #header-wishlist-btn,
[data-theme="dark"] .header-wishlist-btn,
[data-theme="dark"] .cart-icon-btn,
[data-theme="dark"] .mobile-menu-btn {
  background-color: rgba(15, 23, 42, 0.85) !important;
  border: 1px solid #334155 !important;
  color: #F8FAFC !important;
}
[data-theme="dark"] #header-wishlist-btn:hover,
[data-theme="dark"] .header-wishlist-btn:hover,
[data-theme="dark"] .cart-icon-btn:hover,
[data-theme="dark"] .mobile-menu-btn:hover {
  background-color: #1E293B !important;
  border-color: #475569 !important;
}

/* Dark Theme: Logged-in Header Auth Button */
[data-theme="dark"] #header-auth-btn.logged-in,
[data-theme="dark"] .header-auth-btn.logged-in {
  background-color: rgba(6, 78, 59, 0.5) !important;
  border: 1px solid rgba(16, 185, 129, 0.5) !important;
  color: #6EE7B7 !important;
  font-weight: 700 !important;
}

[data-theme="dark"] #header-auth-btn.logged-in *,
[data-theme="dark"] .header-auth-btn.logged-in * {
  color: #6EE7B7 !important;
}

[data-theme="dark"] #header-auth-btn.logged-in:hover,
[data-theme="dark"] .header-auth-btn.logged-in:hover {
  background-color: rgba(6, 78, 59, 0.7) !important;
  border-color: #34D399 !important;
  color: #A7F3D0 !important;
}

[data-theme="dark"] #header-auth-btn.logged-in:hover *,
[data-theme="dark"] .header-auth-btn.logged-in:hover * {
  color: #A7F3D0 !important;
}

[data-theme="dark"] #auth-tab-btn-signin,
[data-theme="dark"] #auth-tab-btn-register {
  color: #94A3B8 !important;
}
[data-theme="dark"] #auth-tab-btn-signin.active,
[data-theme="dark"] #auth-tab-btn-signin[class*="border-emerald"],
[data-theme="dark"] #auth-tab-btn-register.active,
[data-theme="dark"] #auth-tab-btn-register[class*="border-emerald"] {
  background-color: rgba(6, 78, 59, 0.4) !important;
  border-bottom: 2px solid #34D399 !important;
  color: #34D399 !important;
  font-weight: 700 !important;
}

[data-theme="dark"] #auth-modal-demo-login {
  background-color: rgba(49, 46, 129, 0.4) !important;
  border: 1px solid rgba(99, 102, 241, 0.3) !important;
  color: #A5B4FC !important;
}
[data-theme="dark"] #auth-modal-demo-login * {
  color: #A5B4FC !important;
}

[data-theme="dark"] #auth-modal-signin-submit,
[data-theme="dark"] #auth-modal-reg-submit,
[data-theme="dark"] #login-submit-btn,
[data-theme="dark"] #register-submit-btn {
  background: linear-gradient(to right, #10B981, #14B8A6) !important;
  color: #022C22 !important;
  font-weight: 700 !important;
}

/* ==============================================================================
   CIRCULAR USER AVATAR & PHOTO UPLOAD VISUALS
   ============================================================================== */
#account-avatar-badge,
.account-avatar-badge,
.account-avatar-circle,
#profile-avatar-preview,
#auth-modal-profile-avatar,
#popmenu-avatar {
  border-radius: 9999px !important;
  aspect-ratio: 1 / 1 !important;
  overflow: hidden !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
}

#account-avatar-badge img,
.account-avatar-badge img,
.account-avatar-circle img,
#profile-avatar-preview img,
#auth-modal-profile-avatar img,
#popmenu-avatar img {
  border-radius: 9999px !important;
  width: 100% !important;
  height: 100% !important;
  object-fit: cover !important;
  aspect-ratio: 1 / 1 !important;
  display: block !important;
}

/* ==============================================================================
   HOME SECTION CARDS & PUBLISHED CONTENT CARDS — DYNAMIC THEME ADAPTATION
   ============================================================================== */
[data-theme="light"] .home-section-card:not([style*="background"]),
[data-theme="light"] .sovereign-section-card:not([style*="background"]),
[data-theme="light"] .sovereign-card:not(.sovereign-overlay-card):not([style*="background"]),
[data-theme="light"] .card:not([style*="background"]),
[data-theme="light"] .feature-card:not([style*="background"]),
[data-theme="light"] .testimonial-card:not([style*="background"]),
[data-theme="light"] .faq-card:not([style*="background"]) {
  background-color: var(--card-bg, #FFFFFF) !important;
  border-color: var(--card-border, #E2E8F0) !important;
  color: var(--card-color, #0F172A) !important;
}

.sovereign-overlay-card,
[data-theme="light"] .sovereign-overlay-card,
[data-theme="dark"] .sovereign-overlay-card,
[data-theme="light"] .collections a.sovereign-card.justify-end {
  background-color: #020617 !important;
  color: #FFFFFF !important;
}
.sovereign-overlay-card h3:not([style*="color"]),
[data-theme="light"] .sovereign-overlay-card h3:not([style*="color"]),
[data-theme="light"] .collections a.sovereign-card.justify-end h3:not([style*="color"]) {
  color: #FFFFFF !important;
}
.sovereign-overlay-card p:not([style*="color"]),
[data-theme="light"] .sovereign-overlay-card p:not([style*="color"]),
[data-theme="light"] .collections a.sovereign-card.justify-end p:not([style*="color"]) {
  color: #E2E8F0 !important;
}
.sovereign-overlay-card span:not([class*="text-emerald"]):not([style*="color"]),
[data-theme="light"] .sovereign-overlay-card span:not([class*="text-emerald"]):not([style*="color"]),
[data-theme="light"] .collections a.sovereign-card.justify-end span:not([class*="text-emerald"]):not([style*="color"]) {
  color: #F8FAFC !important;
}
.sovereign-overlay-card span[class*="text-emerald"]:not([style*="color"]),
[data-theme="light"] .sovereign-overlay-card span[class*="text-emerald"]:not([style*="color"]),
[data-theme="light"] .collections a.sovereign-card.justify-end span[class*="text-emerald"]:not([style*="color"]) {
  color: #34D399 !important;
}

[data-theme="light"] .home-section-card:not([style*="color"]):not([style*="--heading-color"]) h1:not([style*="color"]),
[data-theme="light"] .home-section-card:not([style*="color"]):not([style*="--heading-color"]) h2:not([style*="color"]),
[data-theme="light"] .home-section-card:not([style*="color"]):not([style*="--heading-color"]) h3:not([style*="color"]),
[data-theme="light"] .home-section-card:not([style*="color"]):not([style*="--heading-color"]) h4:not([style*="color"]),
[data-theme="light"] .home-section-card:not([style*="color"]):not([style*="--text-color"]) p:not([style*="color"]),
[data-theme="light"] .home-section-card:not([style*="color"]):not([style*="--text-color"]) span:not(.badge):not([class*="bg-emerald"]):not([style*="color"]),
[data-theme="light"] .sovereign-card:not(.sovereign-overlay-card):not([style*="color"]):not([style*="--heading-color"]) h1:not([style*="color"]),
[data-theme="light"] .sovereign-card:not(.sovereign-overlay-card):not([style*="color"]):not([style*="--heading-color"]) h2:not([style*="color"]),
[data-theme="light"] .sovereign-card:not(.sovereign-overlay-card):not([style*="color"]):not([style*="--heading-color"]) h3:not([style*="color"]),
[data-theme="light"] .sovereign-card:not(.sovereign-overlay-card):not([style*="color"]):not([style*="--heading-color"]) h4:not([style*="color"]),
[data-theme="light"] .sovereign-card:not(.sovereign-overlay-card):not([style*="color"]):not([style*="--text-color"]) p:not([style*="color"]),
[data-theme="light"] .sovereign-card:not(.sovereign-overlay-card):not([style*="color"]):not([style*="--text-color"]) span:not(.badge):not([class*="bg-emerald"]):not([style*="color"]) {
  color: var(--card-color, #0F172A) !important;
}

[data-theme="dark"] .home-section-card:not([style*="background"]),
[data-theme="dark"] .sovereign-section-card:not([style*="background"]),
[data-theme="dark"] .sovereign-card:not([style*="background"]),
[data-theme="dark"] .card:not([style*="background"]) {
  background-color: var(--card-bg, rgba(15, 23, 42, 0.7)) !important;
  border-color: var(--card-border, #1E293B) !important;
  color: var(--card-color, #F8FAFC) !important;
}

/* ==========================================================================
   Bootstrap Framework & SellerHub Theme Harmonization
   ========================================================================== */
.sovereign-bootstrap-component {
  width: 100%;
  box-sizing: border-box;
}

.sovereign-bootstrap-component .btn-primary,
.btn.btn-primary {
  background-color: var(--color-primary, #10B981) !important;
  border-color: var(--color-primary, #10B981) !important;
  color: #020617 !important;
  font-weight: 600;
  transition: all 0.2s ease;
}

.sovereign-bootstrap-component .btn-primary:hover,
.btn.btn-primary:hover {
  filter: brightness(1.1);
  transform: translateY(-1px);
}

.sovereign-bootstrap-component .btn-outline-primary,
.btn.btn-outline-primary {
  border-color: var(--color-primary, #10B981) !important;
  color: var(--color-primary, #10B981) !important;
}

.sovereign-bootstrap-component .btn-outline-primary:hover,
.btn.btn-outline-primary:hover {
  background-color: var(--color-primary, #10B981) !important;
  color: #020617 !important;
}

[data-theme="light"], [data-bs-theme="light"] {
  --bs-body-bg: #FFFFFF;
  --bs-body-color: #0F172A;
  --bs-tertiary-bg: #F8FAFC;
  --bs-border-color: #E2E8F0;
}

[data-theme="dark"], [data-bs-theme="dark"] {
  --bs-body-bg: #090D16;
  --bs-body-color: #F8FAFC;
  --bs-tertiary-bg: #0F172A;
  --bs-border-color: #1E293B;
}

/* Light theme overrides for Bootstrap elements */
[data-theme="light"] .sovereign-bootstrap-component .card,
[data-theme="light"] .sovereign-bootstrap-component .modal-content,
[data-theme="light"] .sovereign-bootstrap-component .accordion-item {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
  border-color: #E2E8F0 !important;
}

[data-theme="light"] .sovereign-bootstrap-component .accordion-button:not(.collapsed) {
  background-color: rgba(16, 185, 129, 0.1) !important;
  color: #065F46 !important;
}

[data-theme="light"] .sovereign-bootstrap-component .form-control,
[data-theme="light"] .sovereign-bootstrap-component .form-select {
  background-color: #FFFFFF !important;
  color: #0F172A !important;
  border-color: #CBD5E1 !important;
}

/* Dark theme overrides for Bootstrap elements */
[data-theme="dark"] .sovereign-bootstrap-component .card,
[data-theme="dark"] .sovereign-bootstrap-component .modal-content,
[data-theme="dark"] .sovereign-bootstrap-component .accordion-item {
  background-color: #0F172A !important;
  color: #F8FAFC !important;
  border-color: #1E293B !important;
}

[data-theme="dark"] .sovereign-bootstrap-component .accordion-button {
  background-color: #0F172A !important;
  color: #F8FAFC !important;
}

[data-theme="dark"] .sovereign-bootstrap-component .accordion-button:not(.collapsed) {
  background-color: rgba(16, 185, 129, 0.15) !important;
  color: #34D399 !important;
}

[data-theme="dark"] .sovereign-bootstrap-component .form-control,
[data-theme="dark"] .sovereign-bootstrap-component .form-select {
  background-color: #020617 !important;
  color: #F8FAFC !important;
  border-color: #334155 !important;
}

/* ==============================================================================
   RESPONSIVE MOBILE VIEW STRUCTURAL ALIGNMENT & HARMONIZATION (<640px)
   ============================================================================== */
@media (max-width: 639px) {
  /* Header Container & Action Row */
  .sovereign-header {
    padding: 8px 12px !important;
  }
  
  .sovereign-header .shrink-0 {
    gap: 6px !important;
    flex-wrap: nowrap !important;
  }

  .header-auth-btn,
  .header-wishlist-btn,
  .cart-icon-btn {
    padding: 6px 8px !important;
    font-size: 11px !important;
    white-space: nowrap !important;
    flex-shrink: 0 !important;
  }

  /* Compact button styling on mobile (preserve icon wrappers & count badges) */
  #header-auth-label,
  .header-auth-btn > span:not(.auth-icon):not(.material-symbols-outlined):not(#header-auth-label):not(:first-child),
  .header-wishlist-btn > span:not(.wishlist-icon):not(.material-symbols-outlined):not(.wishlist-badge):not(:first-child),
  .cart-icon-btn > span:not(.cart-icon):not(.material-symbols-outlined):not(.cart-badge):not(:first-child) {
    display: none !important;
  }
  .header-auth-btn > span:first-child,
  .header-wishlist-btn > span:first-child,
  .cart-icon-btn > span:first-child,
  .header-auth-btn .auth-icon,
  .header-wishlist-btn .wishlist-icon,
  .cart-icon-btn .cart-icon {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
  }
  .header-auth-btn,
  .header-wishlist-btn,
  .cart-icon-btn {
    position: relative !important;
    min-width: 34px !important;
    min-height: 34px !important;
    justify-content: center !important;
  }
  .header-wishlist-btn .wishlist-badge,
  .cart-icon-btn .cart-badge {
    position: absolute !important;
    top: -4px !important;
    right: -4px !important;
  }
  .header-auth-btn svg,
  .header-wishlist-btn svg,
  .cart-icon-btn svg {
    display: inline-block !important;
    width: 16px !important;
    height: 16px !important;
    opacity: 1 !important;
    visibility: visible !important;
  }
  .sovereign-carousel,
  .sovereign-products-grid,
  .sovereign-testimonials,
  section {
    max-width: 100% !important;
    overflow-x: clip !important;
  }
  .carousel-prev { left: 8px !important; }
  .carousel-next { right: 8px !important; }

  /* Cards on Mobile */
  .product-card,
  .sovereign-card,
  .card,
  .wallet-hero-card,
  .wallet-ledger-card,
  #sovereign-account-portal > div:first-of-type {
    padding: 16px !important;
    border-radius: 16px !important;
    overflow-wrap: break-word !important;
    word-break: break-word !important;
  }

  /* Wallet Hero Card on Mobile */
  .wallet-hero-card {
    padding: 16px !important;
  }

  .wallet-hero-card .flex-col,
  .wallet-hero-card > div:first-of-type {
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 12px !important;
  }

  .wallet-perk-badge {
    width: 100% !important;
    max-width: 100% !important;
    margin-top: 6px !important;
  }

  .wallet-controls .flex-wrap {
    display: grid !important;
    grid-template-columns: repeat(4, 1fr) !important;
    gap: 4px !important;
  }

  .btn-wallet-preset {
    padding: 6px 4px !important;
    font-size: 10px !important;
    text-align: center !important;
  }

  #wallet-topup-form {
    flex-direction: column !important;
    width: 100% !important;
  }

  #btn-wallet-topup {
    width: 100% !important;
    justify-content: center !important;
  }

  /* Account Portal Header Row on Mobile */
  #sovereign-account-portal > div:first-of-type {
    padding: 16px !important;
    flex-direction: column !important;
    align-items: stretch !important;
    text-align: left !important;
    gap: 14px !important;
  }

  #sovereign-account-portal > div:first-of-type > div:first-of-type {
    flex-direction: row !important;
    align-items: center !important;
    text-align: left !important;
    gap: 12px !important;
  }

  #sovereign-account-portal > div:first-of-type > div:last-of-type {
    display: flex !important;
    width: 100% !important;
    justify-content: flex-start !important;
    flex-wrap: wrap !important;
    gap: 8px !important;
  }

  /* Footer on Mobile: Full alignment and structure (respect seller-selected center/right align) */
  .sovereign-footer:not([style*="padding"]) {
    padding: 32px 16px 40px !important;
  }
  .sovereign-footer:not([data-align="center"]):not([data-align="right"]) {
    text-align: left !important;
  }

  .sovereign-footer .grid {
    grid-template-columns: 1fr !important;
    gap: 24px !important;
  }
  .sovereign-footer:not([data-align="center"]):not([data-align="right"]) .grid,
  .sovereign-footer:not([data-align="center"]):not([data-align="right"]) h3,
  .sovereign-footer:not([data-align="center"]):not([data-align="right"]) h4,
  .sovereign-footer:not([data-align="center"]):not([data-align="right"]) p {
    text-align: left !important;
  }

  .sovereign-footer .footer-bottom {
    flex-direction: column !important;
    align-items: flex-start !important;
    text-align: left !important;
    gap: 14px !important;
  }

  .sovereign-footer .footer-bottom > div {
    text-align: left !important;
    width: 100% !important;
  }

  .sovereign-footer .footer-bottom .flex-wrap {
    justify-content: flex-start !important;
    gap: 8px 16px !important;
  }

  .sovereign-footer .footer-link {
    display: inline-block !important;
  }
}

/* =========================================================================
 * SellerHub Header Button Micro-Animations & Pro-Grade Physics
 * ========================================================================= */
.menu-anim-none {
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.menu-anim-hover-lift {
  transition: transform 0.26s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.26s cubic-bezier(0.16, 1, 0.3, 1) !important;
}
.menu-anim-hover-lift:hover {
  transform: translateY(-2.5px) !important;
  box-shadow: 0 8px 18px -2px rgba(0, 0, 0, 0.16), 0 2px 6px -1px rgba(0, 0, 0, 0.08) !important;
}
.menu-anim-hover-lift:active {
  transform: translateY(0) scale(0.97) !important;
  box-shadow: 0 2px 6px -1px rgba(0, 0, 0, 0.12) !important;
}

.menu-anim-hover-glow {
  transition: box-shadow 0.28s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.25s ease, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1) !important;
}
.menu-anim-hover-glow:hover {
  transform: translateY(-1.5px) !important;
  box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.45), 0 6px 18px -2px rgba(16, 185, 129, 0.25) !important;
  border-color: rgba(16, 185, 129, 0.8) !important;
}
[data-theme="dark"] .menu-anim-hover-glow:hover {
  box-shadow: 0 0 18px 2px rgba(16, 185, 129, 0.35), 0 4px 12px rgba(0, 0, 0, 0.5) !important;
}
.menu-anim-hover-glow:active {
  transform: scale(0.97) !important;
}

.menu-anim-underline-slide {
  position: relative;
  overflow: visible;
  transition: color 0.2s ease;
}
.menu-anim-underline-slide::after {
  content: '';
  position: absolute;
  bottom: -2px;
  left: 50%;
  width: 0%;
  height: 2px;
  background: #10B981;
  transition: width 0.3s cubic-bezier(0.16, 1, 0.3, 1), left 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  border-radius: 9999px;
}
.menu-anim-underline-slide:hover::after {
  width: 100%;
  left: 0;
}
.menu-anim-underline-slide:active {
  transform: scale(0.97);
}

.menu-anim-pulse {
  animation: soverPulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite !important;
}
@keyframes soverPulse {
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.25);
    transform: scale(1);
  }
  50% {
    box-shadow: 0 0 0 5px rgba(16, 185, 129, 0);
    transform: scale(1.02);
  }
}

.sovereign-desktop-nav-link:hover {
  color: var(--nav-hover-color, #10B981) !important;
}

.menu-anim-bounce-sm,
.menu-anim-bounce {
  transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
}
.menu-anim-bounce-sm:hover,
.menu-anim-bounce:hover {
  transform: translateY(-3px) scale(1.02) !important;
}
.menu-anim-bounce-sm:active,
.menu-anim-bounce:active {
  transform: translateY(0) scale(0.97) !important;
}

.menu-anim-magnetic-scale,
.menu-anim-magnetic {
  transition: transform 0.26s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.26s cubic-bezier(0.16, 1, 0.3, 1) !important;
}
.menu-anim-magnetic-scale:hover,
.menu-anim-magnetic:hover {
  transform: scale(1.05) translateY(-1px) !important;
}
.menu-anim-magnetic-scale:active,
.menu-anim-magnetic:active {
  transform: scale(0.97) !important;
}

/* =========================================================================
 * Pro-Grade Storefront Micro-Interactions & Elevating Transitions
 * ========================================================================= */
button:not(:disabled),
.sovereign-btn,
[role="button"]:not([aria-disabled="true"]),
.btn-primary,
.btn-secondary,
.quick-view-btn,
.wishlist-btn,
.category-pill,
.chip-filter {
  transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.22s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease, border-color 0.2s ease !important;
}

button:not(:disabled):active,
.sovereign-btn:active,
[role="button"]:not([aria-disabled="true"]):active,
.quick-view-btn:active,
.wishlist-btn:active {
  transform: scale(0.96) !important;
}

/* Card Spring Hover Elevating */
.sovereign-card,
.product-card,
[data-section-type="featured-products"] .group {
  transition: transform 0.32s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.32s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.28s ease !important;
}

.sovereign-card:hover,
.product-card:not([style*="box-shadow"]):hover,
[data-section-type="featured-products"] .group:hover {
  transform: translateY(-4px) !important;
}

[data-card-style]:not([data-card-style="minimal"]):not([data-card-style="neo-brutalist"]) .product-card:not([style*="box-shadow"]):hover {
  box-shadow: 0 16px 32px -8px rgba(15, 23, 42, 0.08), 0 4px 12px -2px rgba(15, 23, 42, 0.04) !important;
}

[data-theme="dark"] .sovereign-card:hover,
[data-theme="dark"] [data-card-style]:not([data-card-style="minimal"]):not([data-card-style="neo-brutalist"]) .product-card:not([style*="box-shadow"]):hover,
[data-theme="dark"] [data-section-type="featured-products"] .group:hover {
  box-shadow: 0 16px 36px -8px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.08) !important;
}

/* Smooth Product Image Magnification on Card Hover */
.product-card:hover img,
[data-section-type="featured-products"] .group:hover img {
  transform: scale(1.04);
  transition: transform 0.45s cubic-bezier(0.16, 1, 0.3, 1) !important;
}
.product-card img,
[data-section-type="featured-products"] .group img {
  transition: transform 0.45s cubic-bezier(0.16, 1, 0.3, 1) !important;
}

/* =========================================================================
 * Benchmark Components & Video Suite Styles
 * ========================================================================= */
.video-cards-section,
.refurbished-grading-section,
.exchange-valuation-section,
.wholesale-tiered-pricing-section,
.flash-sale-bar-section,
.bank-offers-section,
.photo-reviews-section,
.spec-comparison-section,
.pincode-checker-section,
.qc-certificate-section {
  position: relative;
  width: 100%;
  box-sizing: border-box;
}

.video-card video {
  display: block;
}

.video-card:hover .video-play-btn > div {
  transform: scale(1.15);
  background-color: rgba(16, 185, 129, 0.8) !important;
  border-color: #10B981 !important;
}

.grade-tab-btn.active {
  background: linear-gradient(to right, #10B981, #14B8A6) !important;
  color: #022C22 !important;
  box-shadow: 0 10px 15px -3px rgba(16, 185, 129, 0.2) !important;
}

.flash-timer-display div {
  min-width: 38px;
  text-align: center;
}

/* =========================================================================
 * PRODUCTION UX/UI POLISH & WCAG 2.2 ACCESSIBILITY LAYER
 * Applied uniformly to Store Builder, Published Stores & Future Stores
 * ========================================================================= */
html {
  scroll-behavior: smooth;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}

/* Comfortable WCAG 2.2 AA Touch & Pointer Targets */
header nav a,
.sovereign-header-nav a {
  min-height: 36px;
  padding: 6px 10px;
  display: inline-flex;
  align-items: center;
  border-radius: 8px;
  transition: color 0.18s ease, background-color 0.18s ease;
}

header button,
header a.btn,
header [data-header-action],
.sovereign-header-search button {
  min-height: 36px;
  min-width: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.sovereign-header-search input[type="search"] {
  min-height: 32px;
}

/* Crisp Tabular Numerals & Micro-Interactions */
.product-card-price,
[data-price],
.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.product-card,
.sovereign-product-card {
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease, border-color 0.25s ease;
}

button:active:not(:disabled),
.btn:active:not(:disabled) {
  transform: scale(0.98);
}

/* Back-to-Top Floating Action Button (Stacked cleanly above Live Support) */
#sovereign-back-to-top {
  position: fixed;
  right: 16px;
  bottom: 72px;
  z-index: 900;
  min-width: 44px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 9999px;
  border: 1px solid rgba(16, 185, 129, 0.45);
  background: rgba(15, 23, 42, 0.92);
  color: #f8fafc !important;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.35);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translateY(10px);
  transition: opacity 0.22s ease, transform 0.22s ease, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

[data-theme="light"] #sovereign-back-to-top {
  background: #ffffff !important;
  color: #0f172a !important;
  border-color: #cbd5e1 !important;
  box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.14) !important;
}

#sovereign-back-to-top.visible {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(0);
}

#sovereign-back-to-top:hover,
[data-theme="light"] #sovereign-back-to-top:hover {
  background: #10b981 !important;
  color: #022c22 !important;
  border-color: #10b981 !important;
}

/* Modern Web Platform Tokens, Native Dialog/Popover Transitions & Motion Engine */
:root {
  --primary: var(--color-primary, #10b981);
  --surface: var(--color-surface, #0f172a);
  --radius: var(--border-radius, 14px);
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
}

/* Native <dialog> with @starting-style & allow-discrete */
dialog.sovereign-dialog {
  opacity: 0;
  transform: translateY(12px) scale(0.97);
  transition: opacity 0.28s var(--ease-out-expo), transform 0.28s var(--ease-out-expo), overlay 0.28s allow-discrete, display 0.28s allow-discrete;
}
dialog.sovereign-dialog[open] {
  opacity: 1;
  transform: translateY(0) scale(1);
}
dialog.sovereign-dialog::backdrop {
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  opacity: 0;
  transition: opacity 0.28s var(--ease-out-expo), overlay 0.28s allow-discrete, display 0.28s allow-discrete;
}
dialog.sovereign-dialog[open]::backdrop {
  opacity: 1;
}
@starting-style {
  dialog.sovereign-dialog[open] {
    opacity: 0;
    transform: translateY(12px) scale(0.97);
  }
  dialog.sovereign-dialog[open]::backdrop {
    opacity: 0;
  }
}

/* Native Popover API Toast & Menus */
[popover].sovereign-toast-popover {
  position: fixed;
  inset: auto 20px 88px auto;
  margin: 0;
  padding: 10px 16px;
  border-radius: var(--radius, 12px);
  border: 1px solid rgba(16, 185, 129, 0.45);
  background: rgba(15, 23, 42, 0.96);
  color: #f8fafc;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 18px 40px -10px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(12px);
  z-index: 10050;
  opacity: 0;
  transform: translateY(10px) scale(0.96);
  transition: opacity 0.24s var(--ease-out-expo), transform 0.24s var(--ease-out-expo), overlay 0.24s allow-discrete, display 0.24s allow-discrete;
}
.sovereign-recent-purchase {
  position: fixed;
  left: 20px;
  bottom: 88px;
  z-index: 10050;
  display: none;
  align-items: center;
  gap: 12px;
  max-width: min(350px, calc(100vw - 32px));
  padding: 10px 12px;
  border-radius: 16px;
  border: 1px solid rgba(15, 23, 42, 0.1);
  background: rgba(255, 255, 255, 0.96);
  color: #0f172a;
  box-shadow: 0 20px 45px -12px rgba(15, 23, 42, 0.22), 0 4px 12px rgba(15, 23, 42, 0.08);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease;
}
.sovereign-recent-purchase:hover { transform: translateY(-2px); box-shadow: 0 24px 50px -12px rgba(15, 23, 42, 0.28); }
.dark .sovereign-recent-purchase, [data-theme="dark"] .sovereign-recent-purchase {
  background: rgba(24, 34, 53, 0.96);
  border-color: rgba(148, 163, 184, 0.24);
  color: #f8fafc;
}
.sovereign-recent-purchase.show { display: flex; animation: srp-in 0.38s cubic-bezier(0.16, 1, 0.3, 1); }
.sovereign-recent-purchase .srp-media {
  position: relative; width: 52px; height: 52px; border-radius: 12px; flex-shrink: 0; overflow: hidden;
  background: linear-gradient(135deg, #ecfdf5, #e0e7ff);
  border: 1px solid rgba(16, 185, 129, 0.25);
  display: flex; align-items: center; justify-content: center;
}
.sovereign-recent-purchase .srp-thumb { width: 100%; height: 100%; object-fit: cover; display: block; }
.sovereign-recent-purchase .srp-avatar {
  width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #10b981, #0d9488);
  color: #ffffff; font-weight: 800; font-size: 18px;
}
.sovereign-recent-purchase .srp-verified-dot {
  position: absolute; right: 3px; bottom: 3px; width: 11px; height: 11px; border-radius: 9999px;
  background: #10b981; border: 2px solid #ffffff; box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25);
}
.sovereign-recent-purchase .srp-text { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
.sovereign-recent-purchase .srp-kicker {
  display: inline-flex; align-items: center; gap: 4px;
  font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #059669;
}
.dark .sovereign-recent-purchase .srp-kicker, [data-theme="dark"] .sovereign-recent-purchase .srp-kicker { color: #34d399; }
.sovereign-recent-purchase #srp-main { font-size: 12px; font-weight: 700; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sovereign-recent-purchase #srp-sub { font-size: 11px; font-weight: 500; color: #475569; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dark .sovereign-recent-purchase #srp-sub, [data-theme="dark"] .sovereign-recent-purchase #srp-sub { color: #cbd5e1; }
.sovereign-recent-purchase #srp-close {
  background: rgba(100, 116, 139, 0.1); border: none; color: #64748b; width: 22px; height: 22px; border-radius: 9999px;
  font-size: 14px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
  transition: background 0.15s ease, color 0.15s ease;
}
.sovereign-recent-purchase #srp-close:hover { background: rgba(244, 63, 94, 0.15); color: #e11d48; }
@keyframes srp-in { from { opacity: 0; transform: translateY(14px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
[popover].sovereign-toast-popover:popover-open {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  opacity: 1;
  transform: translateY(0) scale(1);
}
@starting-style {
  [popover].sovereign-toast-popover:popover-open {
    opacity: 0;
    transform: translateY(10px) scale(0.96);
  }
}

/* Free-Shipping Progress Bar */
.cart-free-shipping-bar {
  padding: 10px 14px;
  margin-bottom: 12px;
  border-radius: var(--radius, 12px);
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.22);
}
.sovereign-progress {
  appearance: none;
  -webkit-appearance: none;
  background: rgba(148, 163, 184, 0.22);
  border: none;
}
.sovereign-progress::-webkit-progress-bar {
  background: rgba(148, 163, 184, 0.22);
  border-radius: 9999px;
}
.sovereign-progress::-webkit-progress-value {
  background: linear-gradient(90deg, var(--primary, #10b981), #34d399);
  border-radius: 9999px;
  transition: width 0.35s var(--ease-out-expo);
}
.sovereign-progress::-moz-progress-bar {
  background: linear-gradient(90deg, var(--primary, #10b981), #34d399);
  border-radius: 9999px;
}

/* Native <details> Exclusive FAQ Accordion */
details.faq-item > summary {
  list-style: none;
}
details.faq-item > summary::-webkit-details-marker {
  display: none;
}
details.faq-item[open] .faq-chevron {
  transform: rotate(180deg);
}

/* View Transitions & Skeleton Shimmer */
.sovereign-hero {
  view-transition-name: sovereign-hero-banner;
}
.sovereign-product-card {
  contain: layout;
}
@keyframes shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
.sovereign-skeleton {
  background: linear-gradient(90deg, rgba(148, 163, 184, 0.08) 25%, rgba(148, 163, 184, 0.18) 50%, rgba(148, 163, 184, 0.08) 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite linear;
}

/* Scroll Reveal & 60fps Micro-Interactions (Motion Safe) */
@media (prefers-reduced-motion: no-preference) {
  [data-animate] {
    opacity: 0;
    transform: translateY(18px);
    transition: opacity 0.55s var(--ease-out-expo), transform 0.55s var(--ease-out-expo);
    will-change: opacity, transform;
  }
  [data-animate="fade-in"] {
    transform: none;
  }
  [data-animate="scale-in"] {
    transform: scale(0.96);
  }
  [data-animate].is-visible {
    opacity: 1;
    transform: translateY(0) scale(1);
    will-change: auto;
  }
  /* Never hide product grids or product cards at opacity: 0 on slow/blocked JS */
  .sovereign-product-card[data-animate],
  .product-card[data-animate],
  section[data-component-type="product-grid"][data-animate],
  .sovereign-product-grid-section[data-animate] {
    opacity: 1;
    transform: none;
  }
  .sovereign-product-card:hover {
    transform: translateY(-4px);
  }
  .sovereign-product-card:hover img {
    transform: scale(1.05);
  }
  .btn-primary:hover,
  .btn-add-to-cart:hover {
    transform: translateY(-1px);
  }
  .btn-primary:active,
  .btn-add-to-cart:active {
    transform: scale(0.98);
  }
}

/* Desktop Dropdowns, Side Menu Drawer & Pop Menu Styling + Animations */
.sovereign-nav-dropdown {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(8px);
  transition: opacity 0.22s var(--ease-out-expo), transform 0.22s var(--ease-out-expo), visibility 0.22s;
  background-color: var(--dropdown-bg, rgba(15, 23, 42, 0.96));
  color: var(--dropdown-color, #e2e8f0);
  border-color: var(--dropdown-border, rgba(51, 65, 85, 0.8));
}
[data-dropdown-animation="scale"] .sovereign-nav-dropdown {
  transform: scale(0.95);
  transform-origin: top center;
}
[data-dropdown-animation="slide"] .sovereign-nav-dropdown {
  transform: translateY(-6px);
}
[data-dropdown-animation="none"] .sovereign-nav-dropdown {
  transition: none;
  transform: none;
}
.sovereign-nav-item:hover > .sovereign-nav-dropdown,
.sovereign-nav-item:focus-within > .sovereign-nav-dropdown,
.sovereign-nav-item.dropdown-open > .sovereign-nav-dropdown {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateY(0) scale(1);
}
.sovereign-dropdown-item:hover {
  background-color: var(--dropdown-hover-bg, rgba(30, 41, 59, 0.85)) !important;
}
[data-theme="light"] .sovereign-nav-dropdown {
  background-color: var(--dropdown-bg, rgba(255, 255, 255, 0.98)) !important;
  color: var(--dropdown-color, #0f172a) !important;
  border-color: var(--dropdown-border, #e2e8f0) !important;
}
[data-theme="light"] .sovereign-dropdown-item {
  color: var(--dropdown-color, #0f172a) !important;
}
[data-theme="light"] .sovereign-dropdown-item:hover {
  background-color: var(--dropdown-hover-bg, #f1f5f9) !important;
}

/* True Slide-In Side Menu Drawer (left / right) + Top Dropdown */
.sovereign-mobile-drawer {
  z-index: 9998 !important;
}
.sovereign-mobile-drawer[data-drawer-position="left"],
.sovereign-mobile-drawer[data-drawer-position="right"] {
  position: fixed;
  top: 0;
  bottom: 0;
  height: 100dvh;
  max-height: 100dvh;
  width: min(var(--drawer-width, 300px), 88vw);
  margin: 0;
  border-radius: 0;
  overflow-y: auto;
  z-index: 9998 !important;
}
.sovereign-mobile-drawer[data-drawer-position="left"] {
  left: 0;
  right: auto;
  border-right-width: 1px;
}
.sovereign-mobile-drawer[data-drawer-position="right"] {
  right: 0;
  left: auto;
  border-left-width: 1px;
}
@media (prefers-reduced-motion: no-preference) {
  .sovereign-mobile-drawer[data-drawer-position="left"].mobile-open {
    animation: sovereignDrawerLeft 0.28s var(--ease-out-expo) both;
  }
  .sovereign-mobile-drawer[data-drawer-position="right"].mobile-open {
    animation: sovereignDrawerRight 0.28s var(--ease-out-expo) both;
  }
  .sovereign-mobile-drawer[data-drawer-animation="fade"].mobile-open {
    animation: sovereignFadeIn 0.24s ease both;
  }
  .sovereign-mobile-drawer[data-drawer-animation="scale"].mobile-open {
    animation: sovereignScaleIn 0.24s var(--ease-out-expo) both;
  }
  .sovereign-popmenu[data-popmenu-animation="fade-scale"]:not(.hidden) {
    animation: sovereignScaleIn 0.22s var(--ease-out-expo) both;
  }
  .sovereign-popmenu[data-popmenu-animation="slide-down"]:not(.hidden) {
    animation: sovereignSlideDown 0.22s var(--ease-out-expo) both;
  }
}
@keyframes sovereignDrawerLeft {
  from { opacity: 0; transform: translateX(-100%); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes sovereignDrawerRight {
  from { opacity: 0; transform: translateX(100%); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes sovereignFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes sovereignScaleIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes sovereignSlideDown {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}
[data-theme="light"] .sovereign-mobile-drawer:not([style*="background-color"]) {
  background-color: #ffffff !important;
  color: #0f172a !important;
  border-color: #e2e8f0 !important;
}
[data-theme="light"] .sovereign-mobile-drawer a,
[data-theme="light"] .sovereign-mobile-drawer summary {
  color: #0f172a !important;
}
[data-theme="light"] .sovereign-mobile-drawer a:hover,
[data-theme="light"] .sovereign-mobile-drawer summary:hover {
  background-color: var(--drawer-hover-bg, #f1f5f9) !important;
}
/* Mobile drawer + popmenu own their link colour. The storefront header stamps --link-color on
   <header>, and that inherited custom property outranked the drawer's own color rule, painting
   light-slate text on the forced-white drawer (invisible). Re-declaring it here neutralises the
   leak at the source without fighting specificity. */
[data-theme="light"] .sovereign-mobile-drawer,
[data-theme="light"] #header-user-popmenu { --link-color: #0F172A; }
[data-theme="dark"] .sovereign-mobile-drawer,
[data-theme="dark"] #header-user-popmenu { --link-color: #E2E8F0; }
/* Drawer tiles (Orders / Wishlist / Support) must match the drawer surface in each theme instead
   of staying near-black inside the white drawer. Intentionally NOT guarded by
   :not([data-surface-tone="dark"] *) so it applies inside dark-toned headers. */
[data-theme="light"] .sovereign-mobile-drawer [class*="bg-slate-900"],
[data-theme="light"] .sovereign-mobile-drawer [class*="bg-slate-800"] { background-color: #F1F5F9 !important; }
[data-theme="dark"] .sovereign-mobile-drawer [class*="bg-slate-900"] { background-color: rgba(15, 23, 42, 0.9) !important; }

input::placeholder,
textarea::placeholder {
  opacity: 1 !important;
}

/* Accessible Focus Outlines */
:focus-visible {
  outline: 2px solid var(--primary, #10b981);
  outline-offset: 2px;
}

/* Respect Reduced Motion Preferences */
@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

/* =========================================================================
 * LIGHT THEME BADGE, TAG & TRUST PILL HIGH-CONTRAST OVERRIDES
 * ========================================================================= */
[data-theme="light"] .sovereign-badge-tag,
[data-theme="light"] [data-badge-tag="true"],
[data-theme="light"] .product-card [class*="bg-emerald-950"],
[data-theme="light"] [class*="bg-emerald-950"] {
  background-color: #ecfdf5 !important;
  color: #065f46 !important;
  border-color: #a7f3d0 !important;
}

[data-theme="light"] .product-card [class*="text-emerald-400"],
[data-theme="light"] .product-card [class*="text-emerald-300"],
[data-theme="light"] [class*="text-emerald-400"]:not(.sovereign-overlay-card *):not([data-surface-tone="dark"] *) {
  color: #047857 !important;
}

/* Protect Collection & Category Overlay Card Text & Badges in Light & Dark Modes */
[data-theme="light"] .sovereign-overlay-card:not([style*="background-color"]),
[data-theme="light"] .collections a.sovereign-card.justify-end:not([style*="background-color"]) {
  background-color: #020617 !important;
  color: #FFFFFF !important;
}
[data-nav-active-style="pill"] nav a[aria-current="page"],
[data-nav-active-style="pill"] .sovereign-nav-link.active {
  background-color: color-mix(in srgb, var(--nav-active-color, #10B981) 18%, transparent) !important;
  color: var(--nav-active-color, #10B981) !important;
  border-radius: 9999px;
  padding: 4px 12px;
}
[data-nav-active-style="dot"] nav a[aria-current="page"],
[data-nav-active-style="dot"] .sovereign-nav-link.active {
  position: relative;
  color: var(--nav-active-color, #10B981) !important;
}
[data-nav-active-style="dot"] nav a[aria-current="page"]::after,
[data-nav-active-style="dot"] .sovereign-nav-link.active::after {
  content: '';
  display: block;
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background-color: var(--nav-active-color, #10B981);
  margin: 2px auto 0;
}
[data-nav-active-style="underline"] nav a[aria-current="page"],
[data-nav-active-style="underline"] .sovereign-nav-link.active {
  color: var(--nav-active-color, #10B981) !important;
  text-decoration: underline;
  text-underline-offset: 6px;
}
[data-theme="light"] .sovereign-overlay-card h3:not([style*="color"]),
[data-theme="light"] .collections a.sovereign-card.justify-end h3:not([style*="color"]) {
  color: #FFFFFF !important;
}
[data-theme="light"] .sovereign-overlay-card p:not([style*="color"]),
[data-theme="light"] .collections a.sovereign-card.justify-end p:not([style*="color"]) {
  color: #F1F5F9 !important;
}
[data-theme="light"] .sovereign-overlay-card .sovereign-badge-tag:not([style*="color"]),
[data-theme="light"] .collections a.sovereign-card.justify-end .sovereign-badge-tag:not([style*="color"]) {
  background-color: rgba(2, 6, 23, 0.85) !important;
  color: #34D399 !important;
  border-color: rgba(52, 211, 153, 0.4) !important;
}
[data-theme="light"] .sovereign-overlay-card [class*="text-emerald"]:not([style*="color"]),
[data-theme="light"] .collections a.sovereign-card.justify-end [class*="text-emerald"]:not([style*="color"]) {
  color: #34D399 !important;
}

[data-theme="light"] .product-card [class*="text-sky-400"],
[data-theme="light"] [class*="text-sky-400"] {
  color: #0369a1 !important;
}

[data-theme="light"] .product-card [class*="bg-rose-500"],
[data-theme="light"] [class*="bg-rose-500"] {
  background-color: #ffe4e6 !important;
  color: #be123c !important;
  border-color: #fecdd3 !important;
}

[data-theme="light"] .product-card [class*="text-rose-400"],
[data-theme="light"] [class*="text-rose-400"] {
  color: #be123c !important;
}

[data-theme="light"] .product-card [class*="bg-amber-500"],
[data-theme="light"] [class*="bg-amber-500"],
[data-theme="light"] [class*="bg-amber-950"] {
  background-color: #fef3c7 !important;
  color: #b45309 !important;
  border-color: #fde68a !important;
}

[data-theme="light"] .product-card [class*="text-amber-400"],
[data-theme="light"] .product-card [class*="text-amber-300"],
[data-theme="light"] [class*="text-amber-400"],
[data-theme="light"] [class*="text-amber-300"] {
  color: #b45309 !important;
}

[data-theme="light"] .product-card [class*="text-cyan-400"],
[data-theme="light"] .product-card [class*="text-cyan-300"],
[data-theme="light"] [class*="text-cyan-400"],
[data-theme="light"] [class*="text-cyan-300"] {
  color: #0e7490 !important;
}

[data-theme="light"] .product-card .bg-emerald-500,
[data-theme="light"] .product-card .bg-cyan-500 {
  color: #022c22 !important;
}

[data-theme="light"] .product-card .bg-rose-600 {
  background-color: #e11d48 !important;
  color: #ffffff !important;
}

[data-theme="light"] .btn-product-wishlist:not(.is-wishlisted) {
  background-color: rgba(255, 255, 255, 0.92) !important;
  color: #334155 !important;
  border-color: #cbd5e1 !important;
}

[data-theme="light"] .btn-product-wishlist.is-wishlisted {
  color: #e11d48 !important;
}

/* =========================================================================
 * CATEGORY FILTER RAIL & DROPDOWN (DARK & LIGHT THEME)
 * ========================================================================= */
.no-scrollbar::-webkit-scrollbar,
.sovereign-category-rail::-webkit-scrollbar {
  display: none;
}
.no-scrollbar,
.sovereign-category-rail {
  -ms-overflow-style: none;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.sovereign-category-filters {
  width: 100%;
  max-width: 100%;
  overflow: hidden;
}

.sovereign-category-select {
  min-height: 36px;
  max-width: 100%;
  text-overflow: ellipsis;
}

@media (min-width: 640px) {
  .sovereign-category-select {
    max-width: 200px;
  }
}

[data-theme="light"] .product-filter-btn:not(.active):not(.bg-emerald-500) {
  background-color: #ffffff !important;
  color: #334155 !important;
  border-color: #cbd5e1 !important;
}

[data-theme="light"] .product-filter-btn:not(.active):not(.bg-emerald-500):hover {
  background-color: #f8fafc !important;
  color: #0f172a !important;
  border-color: #10b981 !important;
}

[data-theme="light"] .product-filter-btn.active,
[data-theme="light"] .product-filter-btn.bg-emerald-500 {
  background-color: #10b981 !important;
  color: #022c22 !important;
  border-color: #10b981 !important;
}

[data-theme="light"] .sovereign-category-select {
  background-color: #ffffff !important;
  color: #0f172a !important;
  border-color: #cbd5e1 !important;
}

/* =========================================================================
 * CATALOG CONTROL BAR: SORT & VIEW ALL STATUS/ACTION PILL
 * ========================================================================= */
.sovereign-sort-select {
  min-height: 36px;
}

.sovereign-view-all-link {
  text-decoration: none !important;
  min-height: 36px;
  max-width: 100%;
}

.sovereign-view-all-link:hover .sovereign-action-chip {
  filter: brightness(1.08);
  transform: translateY(-0.5px);
}

.sovereign-action-chip {
  transition: transform 0.15s ease, filter 0.15s ease;
}

[data-theme="light"] .sovereign-sort-select {
  background-color: #ffffff !important;
  color: #0f172a !important;
  border-color: #cbd5e1 !important;
}

[data-theme="light"] .sovereign-view-all-link {
  background-color: #f8fafc !important;
  border-color: #cbd5e1 !important;
  color: #0f172a !important;
}

[data-theme="light"] .sovereign-count-chip {
  color: #334155 !important;
}

[data-theme="light"] .sovereign-action-chip {
  background-color: #10b981 !important;
  color: #022c22 !important;
}

[data-theme="light"] .sovereign-action-chip.sovereign-action-done {
  background-color: #ecfdf5 !important;
  color: #047857 !important;
  border: 1px solid #a7f3d0 !important;
}

/* ==============================================================================
   COMPLETE TEXT VISIBILITY SAFEGUARDS (Published Storefront)
   ============================================================================== */
[data-component-type="product-grid"] h3.line-clamp-2:not([data-explicit-title-lines]),
.sovereign-products-grid h3.line-clamp-2:not([data-explicit-title-lines]),
[data-component-type="product-card"] h3.line-clamp-2:not([data-explicit-title-lines]) {
  display: block !important;
  -webkit-line-clamp: unset !important;
  overflow: visible !important;
}

.sovereign-product-card h3,
.sovereign-product-card h3 a {
  overflow-wrap: anywhere;
  word-break: break-word;
}

@media (max-width: 767px) {
  .hero-banner[data-banner-mode="original"] {
    height: auto !important;
    min-height: 260px;
  }
  .hero-banner[data-banner-mode="original"] .hero-banner-img {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    object-fit: cover !important;
  }
  .hero-banner[data-banner-mode="original"] .hero-overlay-content {
    position: relative !important;
    height: auto !important;
    max-height: none !important;
  }
}

/* ==============================================================================
   AUTOMATIC SURFACE-TONE CONTRAST PROTECTION (Dark Sections in Light Mode & Vice Versa)
   ============================================================================== */
[data-surface-tone="dark"]:not([style*="color"]) {
  color: #F1F5F9 !important;
}
[data-surface-tone="dark"] h1:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="dark"] h2:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="dark"] h3:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="dark"] h4:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="dark"] h5:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="dark"] h6:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="dark"] .footer-heading:not([style*="color"]):not([style*="--heading-color"]) {
  color: var(--heading-color, #FFFFFF) !important;
}
[data-surface-tone="dark"] p:not([style*="color"]):not([style*="--text-color"]):not(.badge),
[data-surface-tone="dark"] .footer-text:not([style*="color"]):not([style*="--text-color"]),
[data-surface-tone="dark"] .text-slate-300:not([style*="color"]):not(button),
[data-surface-tone="dark"] .text-slate-400:not([style*="color"]):not(button) {
  color: var(--text-color, var(--muted-color, #CBD5E1)) !important;
}
[data-surface-tone="dark"] .text-white:not([style*="color"]),
[data-surface-tone="dark"] .text-slate-100:not([style*="color"]),
[data-surface-tone="dark"] .text-slate-200:not([style*="color"]) {
  color: #F8FAFC !important;
}
[data-surface-tone="dark"] a:not([style*="color"]):not(.btn):not(.btn-primary):not([class*="bg-emerald"]),
[data-surface-tone="dark"] .footer-link:not([style*="color"]),
[data-surface-tone="dark"] .footer-bottom:not([style*="color"]) {
  color: var(--footer-link-color, var(--link-color, #E2E8F0)) !important;
}

[data-surface-tone="light"]:not([style*="color"]) {
  color: #0F172A !important;
}
[data-surface-tone="light"] h1:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="light"] h2:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="light"] h3:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="light"] h4:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="light"] h5:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="light"] h6:not([style*="color"]):not([style*="--heading-color"]),
[data-surface-tone="light"] .footer-heading:not([style*="color"]):not([style*="--heading-color"]) {
  color: var(--heading-color, #0F172A) !important;
}
[data-surface-tone="light"] p:not([style*="color"]):not([style*="--text-color"]):not(.badge),
[data-surface-tone="light"] .footer-text:not([style*="color"]):not([style*="--text-color"]),
[data-surface-tone="light"] .text-slate-300:not([style*="color"]):not(button),
[data-surface-tone="light"] .text-slate-400:not([style*="color"]):not(button) {
  color: var(--text-color, #334155) !important;
}
[data-surface-tone="light"] .text-white:not([style*="color"]),
[data-surface-tone="light"] .text-slate-100:not([style*="color"]),
[data-surface-tone="light"] .text-slate-200:not([style*="color"]) {
  color: #0F172A !important;
}
[data-surface-tone="light"] a:not([style*="color"]):not(.btn):not(.btn-primary):not([class*="bg-emerald"]),
[data-surface-tone="light"] .footer-link:not([style*="color"]),
[data-surface-tone="light"] .footer-bottom:not([style*="color"]) {
  color: var(--footer-link-color, var(--link-color, #334155)) !important;
}

/* Scoped Section, Subsection & HTML Text, Link & Button Overrides */
[style*="--font-size"] p:not([style*="font-size"]),
[style*="--font-size"] li:not([style*="font-size"]),
[style*="--font-size"] td:not([style*="font-size"]),
[style*="--font-size"] span:not([class*="material-symbols"]):not([class*="badge"]):not([style*="font-size"]) { font-size: var(--font-size) !important; }
[style*="--link-font-size"] a:not(.btn):not(.btn-primary):not([role="button"]):not([style*="font-size"]) { font-size: var(--link-font-size) !important; }
[style*="--btn-font-size"] button:not([style*="font-size"]),
[style*="--btn-font-size"] .btn:not([style*="font-size"]),
[style*="--btn-font-size"] .btn-primary:not([style*="font-size"]),
[style*="--btn-font-size"] a[role="button"]:not([style*="font-size"]) { font-size: var(--btn-font-size) !important; }
[style*="--cta-bg"] button:not([class*="carousel-dot"]):not([data-hero-dot]):not([data-banner-dot]):not([class*="btn-outline"]):not([style*="background"]),
[style*="--cta-bg"] .btn:not([class*="btn-outline"]):not([style*="background"]),
[style*="--cta-bg"] .btn-primary:not([style*="background"]),
[style*="--cta-bg"] a[role="button"]:not([style*="background"]) { background: var(--cta-bg) !important; background-color: var(--cta-bg) !important; border-color: var(--cta-bg) !important; }
[style*="--cta-text"] button:not([class*="carousel-dot"]):not([data-hero-dot]):not([data-banner-dot]):not([style*="color"]),
[style*="--cta-text"] .btn:not([style*="color"]),
[style*="--cta-text"] .btn-primary:not([style*="color"]),
[style*="--cta-text"] a[role="button"]:not([style*="color"]) { color: var(--cta-text) !important; }

/* Universal Storefront Design System & UX Polish (Mapped 1:1 with Seller Builder) */
${universalPolishCss}

/* User Custom CSS (Sanitized) */
${sanitizedCustomCss}
`;
}

/**
 * Writes the generated stylesheet to /published/{storeId}/assets/css/store.css.
 */
export async function writeStoreCss(
  outputDir: string,
  theme: Theme,
  customCss?: string
): Promise<void> {
  const cssDir = path.join(outputDir, 'assets', 'css');
  if (!fs.existsSync(cssDir)) {
    fs.mkdirSync(cssDir, { recursive: true });
  }

  const resolvedCustomCss =
    customCss !== undefined ? customCss : (theme as any)?.customCss;
  const cssContent = generateStoreCss(theme, resolvedCustomCss);
  fs.writeFileSync(path.join(cssDir, 'store.css'), cssContent, 'utf-8');
}

