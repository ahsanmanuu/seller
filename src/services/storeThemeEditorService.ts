/**
 * Store Theme Editor Service (Flow 15)
 *
 * Responsibilities:
 * - Theme token schema (colors, fonts, spacing, border radius, shadows, button styles)
 * - Canvas instant token synchronization (CSS variables generation)
 * - Draft theme editing, versioning & publishing
 * - Storefront published version isolation
 */

import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import {
  ThemeTokens,
  ThemeVersionRecord,
} from '../db/schema.js';

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export const DEFAULT_THEME_TOKENS: ThemeTokens = {
  colors: {
    primary: '#10b981',
    secondary: '#8b5cf6',
    accent: '#f59e0b',
    surfaceFloor: '#090d16',
    surfaceCard: '#131b2e',
    textPrimary: '#f8fafc',
    textSecondary: '#94a3b8',
    border: '#1e293b',
    muted: '#64748b',
  },
  fonts: {
    headlineFont: 'Playfair Display, serif',
    bodyFont: 'Inter, sans-serif',
    monoFont: 'JetBrains Mono, monospace',
    fontSizeBase: '16px',
    fontScale: '1.25',
  },
  spacing: {
    base: '4px',
    scale: '1.5',
    sectionPadding: '4rem 2rem',
    containerMaxWidth: '1280px',
    containerPadding: '1rem',
  },
  borderRadius: {
    none: '0px',
    small: '4px',
    medium: '8px',
    large: '16px',
    pill: '9999px',
  },
  shadows: {
    none: 'none',
    small: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    medium: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    large: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
  },
  buttonStyles: {
    borderRadius: '8px',
    shadow: '0 2px 4px 0 rgba(0, 0, 0, 0.1)',
    padding: '0.75rem 1.5rem',
    fontWeight: '600',
    hoverTransition: 'all 0.2s ease-in-out',
  },
  customCss: '',
};

export class StoreThemeEditorService {
  /**
   * Get current active theme tokens for a store.
   * If custom tokens exist, returns them; otherwise falls back to defaults.
   */
  public static getActiveThemeTokens(storeId: string): {
    tokens: ThemeTokens;
    themeId: string;
    version: number;
    isPublished: boolean;
  } {
    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
    const themeId = store?.themeId || 'royal-jaipur';

    // 1. If merchant is editing draft tokens, draft takes precedence in the editor
    const draftTokens = (store?.settings as any)?.themeTokens;
    if (draftTokens) {
      const tokens: ThemeTokens = {
        colors: { ...DEFAULT_THEME_TOKENS.colors, ...(draftTokens.colors || {}) },
        fonts: { ...DEFAULT_THEME_TOKENS.fonts, ...(draftTokens.fonts || {}) },
        spacing: { ...DEFAULT_THEME_TOKENS.spacing, ...(draftTokens.spacing || {}) },
        borderRadius: { ...DEFAULT_THEME_TOKENS.borderRadius, ...(draftTokens.borderRadius || {}) },
        shadows: { ...DEFAULT_THEME_TOKENS.shadows, ...(draftTokens.shadows || {}) },
        buttonStyles: { ...DEFAULT_THEME_TOKENS.buttonStyles, ...(draftTokens.buttonStyles || {}) },
        customCss: draftTokens.customCss || '',
      };
      return {
        tokens,
        themeId,
        version: 0,
        isPublished: false,
      };
    }

    // 2. Otherwise check if an active theme version is published
    const publishedVersion = (db.themeVersions || []).find(
      (v: any) => v.storeId === storeId && (v.isPublished || v.published)
    );

    if (publishedVersion) {
      return {
        tokens: publishedVersion.tokens,
        themeId: publishedVersion.themeId,
        version: publishedVersion.version,
        isPublished: true,
      };
    }

    // 3. Check store settings / config
    const rawTokens = (store?.themeConfig as any)?.tokens;
    const tokens: ThemeTokens = rawTokens
      ? {
          colors: { ...DEFAULT_THEME_TOKENS.colors, ...(rawTokens.colors || {}) },
          fonts: { ...DEFAULT_THEME_TOKENS.fonts, ...(rawTokens.fonts || {}) },
          spacing: { ...DEFAULT_THEME_TOKENS.spacing, ...(rawTokens.spacing || {}) },
          borderRadius: { ...DEFAULT_THEME_TOKENS.borderRadius, ...(rawTokens.borderRadius || {}) },
          shadows: { ...DEFAULT_THEME_TOKENS.shadows, ...(rawTokens.shadows || {}) },
          buttonStyles: { ...DEFAULT_THEME_TOKENS.buttonStyles, ...(rawTokens.buttonStyles || {}) },
          customCss: rawTokens.customCss || '',
        }
      : DEFAULT_THEME_TOKENS;

    return {
      tokens,
      themeId,
      version: 0,
      isPublished: false,
    };
  }

  /**
   * Compile ThemeTokens into standard CSS variables.
   * This string can be injected directly into the canvas/iframe for INSTANT visual updates.
   */
  public static compileCssVariables(tokens: ThemeTokens): string {
    const { colors, fonts, spacing, borderRadius, shadows, buttonStyles } = tokens;

    return `
:root {
  --color-primary: ${colors.primary};
  --color-secondary: ${colors.secondary};
  --color-accent: ${colors.accent};
  --color-surface-floor: ${colors.surfaceFloor};
  --color-surface-card: ${colors.surfaceCard};
  --color-text-primary: ${colors.textPrimary};
  --color-text-secondary: ${colors.textSecondary};
  --color-border: ${colors.border};
  --color-muted: ${colors.muted || colors.textSecondary};

  --font-headline: ${fonts.headlineFont};
  --font-body: ${fonts.bodyFont};
  --font-mono: ${fonts.monoFont || 'monospace'};
  --font-size-base: ${fonts.fontSizeBase || '16px'};
  --font-scale: ${fonts.fontScale || '1.25'};

  --spacing-base: ${spacing.base};
  --spacing-section: ${spacing.sectionPadding || '4rem 2rem'};
  --container-max-width: ${spacing.containerMaxWidth || '1280px'};

  --radius-none: ${borderRadius.none};
  --radius-sm: ${borderRadius.small};
  --radius-md: ${borderRadius.medium};
  --radius-lg: ${borderRadius.large};
  --radius-pill: ${borderRadius.pill};

  --shadow-none: ${shadows.none};
  --shadow-sm: ${shadows.small};
  --shadow-md: ${shadows.medium};
  --shadow-lg: ${shadows.large};

  --btn-radius: ${buttonStyles.borderRadius};
  --btn-shadow: ${buttonStyles.shadow};
  --btn-padding: ${buttonStyles.padding};
  --btn-font-weight: ${buttonStyles.fontWeight};
  --btn-transition: ${buttonStyles.hoverTransition || 'all 0.2s ease'};
}
${tokens.customCss || ''}
`.trim();
  }

  /**
   * Save draft theme tokens. Does not alter the published storefront yet.
   */
  public static async saveDraftThemeTokens(
    storeId: string,
    partialTokens: DeepPartial<ThemeTokens>,
    themeId?: string
  ): Promise<{ tokens: ThemeTokens; cssVariables: string }> {
    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
    if (!store) {
      throw new Error(`Store "${storeId}" not found.`);
    }

    const current = this.getActiveThemeTokens(storeId).tokens;
    const mergedTokens: ThemeTokens = {
      colors: { ...current.colors, ...(partialTokens.colors || {}) },
      fonts: { ...current.fonts, ...(partialTokens.fonts || {}) },
      spacing: { ...current.spacing, ...(partialTokens.spacing || {}) },
      borderRadius: { ...current.borderRadius, ...(partialTokens.borderRadius || {}) },
      shadows: { ...current.shadows, ...(partialTokens.shadows || {}) },
      buttonStyles: { ...current.buttonStyles, ...(partialTokens.buttonStyles || {}) },
      customCss: partialTokens.customCss !== undefined ? partialTokens.customCss : current.customCss,
    };

    if (!store.settings) (store as any).settings = {};
    (store.settings as any).themeTokens = mergedTokens;
    if (themeId) store.themeId = themeId;
    store.updatedAt = new Date().toISOString();
    db.save();

    const cssVariables = this.compileCssVariables(mergedTokens);

    await emit('theme.created' as any, {
      storeId,
      themeId: store.themeId,
      action: 'draft_saved',
    });

    return { tokens: mergedTokens, cssVariables };
  }

  /**
   * Publish theme: Creates an immutable ThemeVersionRecord, marks previous versions unpromoted,
   * and synchronizes the published tokens to the store's canonical storefront config.
   */
  public static async publishTheme(
    storeId: string,
    name = 'Published Theme Version',
    authorId = 'seller_admin'
  ): Promise<ThemeVersionRecord> {
    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
    if (!store) {
      throw new Error(`Store "${storeId}" not found.`);
    }

    if (!db.themeVersions) db.themeVersions = [];

    // Get current draft tokens
    const { tokens } = this.getActiveThemeTokens(storeId);
    const existingVersions = db.themeVersions.filter((v: any) => v.storeId === storeId);
    const nextVersionNumber = existingVersions.length + 1;

    // Unpublish previous versions
    for (const v of existingVersions) {
      v.isPublished = false;
      v.published = false;
    }

    const now = new Date().toISOString();
    const versionId = `thm_ver_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const newVersion: ThemeVersionRecord = {
      id: versionId,
      storeId,
      themeId: store.themeId || 'royal-jaipur',
      name: name,
      version: nextVersionNumber,
      tokens,
      isPublished: true,
      published: true,
      publishedAt: now,
      createdAt: now,
      createdBy: authorId,
    };

    db.themeVersions.push(newVersion);

    // Synchronize to store canonical config for published storefront
    store.themeConfig = {
      ...(store.themeConfig || {}),
      activeVersionId: newVersion.id,
      tokens: newVersion.tokens,
      primaryColor: newVersion.tokens.colors.primary,
      secondaryColor: newVersion.tokens.colors.secondary,
      fontFamily: newVersion.tokens.fonts.headlineFont,
    };
    if (!store.settings) (store as any).settings = {};
    (store.settings as any).themeTokens = newVersion.tokens;
    store.updatedAt = now;
    db.save();

    // Supabase sync
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('theme_versions').insert({
          id: newVersion.id,
          store_id: newVersion.storeId,
          theme_id: newVersion.themeId,
          name: newVersion.name,
          version: newVersion.version,
          tokens: newVersion.tokens,
          is_published: true,
          published_at: newVersion.publishedAt,
          created_at: newVersion.createdAt,
          created_by: newVersion.createdBy,
        });
      } catch {}
    }

    await emit('theme.created' as any, {
      storeId,
      themeId: newVersion.themeId,
      version: newVersion.version,
      versionId: newVersion.id,
      action: 'published',
    });

    return newVersion;
  }

  /**
   * List theme versions for a store.
   */
  public static listThemeVersions(storeId: string): ThemeVersionRecord[] {
    return (db.themeVersions || [])
      .filter((v: any) => v.storeId === storeId)
      .sort((a: any, b: any) => b.version - a.version);
  }

  /**
   * Rollback to a previous theme version.
   */
  public static async rollbackThemeVersion(storeId: string, versionId: string): Promise<ThemeVersionRecord> {
    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
    if (!store) {
      throw new Error(`Store "${storeId}" not found.`);
    }

    const versions = (db.themeVersions || []).filter((v: any) => v.storeId === storeId);
    const targetVersion = versions.find((v: any) => v.id === versionId);
    if (!targetVersion) {
      throw new Error(`Theme version "${versionId}" not found.`);
    }

    // Mark target as published, others as false
    for (const v of versions) {
      v.isPublished = v.id === versionId;
    }

    // Apply tokens to store
    store.themeConfig = {
      ...(store.themeConfig || {}),
      activeVersionId: targetVersion.id,
      tokens: targetVersion.tokens,
      primaryColor: targetVersion.tokens.colors.primary,
      secondaryColor: targetVersion.tokens.colors.secondary,
      fontFamily: targetVersion.tokens.fonts.headlineFont,
    };
    if (!store.settings) (store as any).settings = {};
    (store.settings as any).themeTokens = targetVersion.tokens;
    store.updatedAt = new Date().toISOString();
    db.save();

    return targetVersion;
  }
}
