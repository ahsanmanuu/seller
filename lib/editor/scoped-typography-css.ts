import type { StyleOverride } from '@/lib/schemas/blueprint';

const cssSize = (v: unknown): string => {
  if (v === undefined || v === null || v === '') return '';
  const s = String(v).trim();
  if (!s) return '';
  return /^\d+(\.\d+)?$/.test(s) ? `${s}px` : s;
};

/**
 * Generates section-scoped CSS rules for individual H1-H6 headings and paragraphs (`p`)
 * targeting BOTH `[data-component-id]` (builder canvas) and `.sovereign-node-*` (published HTML,
 * which survives `cleanBuilderAttributes`). Works identically across header, footer, cards,
 * sliders, hero, contact, announcement-bar, and custom sections.
 */
export function buildScopedTypographyCss(nodeId: string, styles?: Partial<StyleOverride> | Record<string, any> | null): string {
  if (!nodeId || !styles || typeof styles !== 'object') return '';
  const s = styles as Record<string, any>;
  const safeId = String(nodeId).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return '';
  const safeClass = String(nodeId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const scopes = [`[data-component-id="${safeId}"]`, `.sovereign-node-${safeClass}`];
  const sel = (sub: string) => scopes.map((sc) => `${sc} ${sub}`).join(',');
  const rules: string[] = [];

  for (const tag of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const) {
    const decls: string[] = [];
    const sz = cssSize(s[`${tag}Size`]);
    if (sz) decls.push(`font-size:${sz} !important`);
    if (s[`${tag}Color`]) decls.push(`color:${s[`${tag}Color`]} !important`);
    if (s[`${tag}FontWeight`]) decls.push(`font-weight:${s[`${tag}FontWeight`]} !important`);
    if (s[`${tag}FontFamily`]) decls.push(`font-family:${s[`${tag}FontFamily`]} !important`);
    if (s[`${tag}LineHeight`]) decls.push(`line-height:${s[`${tag}LineHeight`]} !important`);
    if (s[`${tag}TextDecoration`]) decls.push(`text-decoration:${s[`${tag}TextDecoration`]} !important`);
    if (decls.length > 0) {
      rules.push(`${sel(tag)}{${decls.join(';')};}`);
    }
  }

  // Paragraph (`p`) individual styling
  const pDecls: string[] = [];
  const pSz = cssSize(s.pSize);
  if (pSz) pDecls.push(`font-size:${pSz} !important`);
  if (s.pColor) pDecls.push(`color:${s.pColor} !important`);
  if (s.pFontWeight) pDecls.push(`font-weight:${s.pFontWeight} !important`);
  if (s.pFontFamily) pDecls.push(`font-family:${s.pFontFamily} !important`);
  if (s.pLineHeight) pDecls.push(`line-height:${s.pLineHeight} !important`);
  if (s.pTextDecoration) pDecls.push(`text-decoration:${s.pTextDecoration} !important`);
  if (pDecls.length > 0) {
    rules.push(`${sel('p:not(.sovereign-footer-brand-name):not(.sr-only)')}{${pDecls.join(';')};}`);
  }

  // Card title/price/subtitle scoped rules (covers cards & sliders universally)
  const cardTitleDecls: string[] = [];
  const ctSz = cssSize(s.cardTitleSize);
  if (ctSz) cardTitleDecls.push(`font-size:${ctSz} !important`);
  if (s.cardTitleColor) cardTitleDecls.push(`color:${s.cardTitleColor} !important`);
  if (s.cardTitleDecoration) cardTitleDecls.push(`text-decoration:${s.cardTitleDecoration} !important`);
  if (cardTitleDecls.length > 0) {
    rules.push(`${scopes.flatMap((sc) => [`${sc} [data-card-title]`, `${sc} .product-title`, `${sc} .card-title`]).join(',')}{${cardTitleDecls.join(';')};}`);
  }

  const cardPriceDecls: string[] = [];
  const cpSz = cssSize(s.cardPriceSize);
  if (cpSz) cardPriceDecls.push(`font-size:${cpSz} !important`);
  if (s.cardPriceColor) cardPriceDecls.push(`color:${s.cardPriceColor} !important`);
  if (s.cardPriceDecoration) cardPriceDecls.push(`text-decoration:${s.cardPriceDecoration} !important`);
  if (cardPriceDecls.length > 0) {
    rules.push(`${scopes.flatMap((sc) => [`${sc} [data-card-price]`, `${sc} .product-price`, `${sc} .card-price`]).join(',')}{${cardPriceDecls.join(';')};}`);
  }

  const cardSubDecls: string[] = [];
  const csSz = cssSize(s.cardSubtitleSize);
  if (csSz) cardSubDecls.push(`font-size:${csSz} !important`);
  if (s.cardSubtitleColor) cardSubDecls.push(`color:${s.cardSubtitleColor} !important`);
  if (cardSubDecls.length > 0) {
    rules.push(`${scopes.flatMap((sc) => [`${sc} [data-card-subtitle]`, `${sc} .card-subtitle`]).join(',')}{${cardSubDecls.join(';')};}`);
  }

  return rules.join('');
}
