import { Router } from "express";
import { themeManager } from "../themes/themeManager.js";
import { db } from "../db/database.js";
import { SupabaseDB } from "../services/supabaseService.js";
import { requireAuth } from "../middleware/auth.js";
import { requireStoreRole, tenantContextMiddleware } from "../middleware/tenantContext.js";

export const themeRouter = Router();

const themeMutationGuard = [requireAuth, tenantContextMiddleware, requireStoreRole("admin")];

// GET /api/themes - Get all 20 production themes
themeRouter.get("/", (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  let themes = themeManager.getAllThemes();

  if (category) {
    themes = themeManager.getThemesByCategory(category);
  }

  res.json({
    status: "SUCCESS",
    totalThemes: themes.length,
    themes,
  });
});

// GET /api/themes/categories - List categories
themeRouter.get("/categories", (req, res) => {
  const all = themeManager.getAllThemes();
  const categories = Array.from(new Set(all.map((t) => t.category)));
  res.json({
    status: "SUCCESS",
    categories,
  });
});

// GET /api/themes/:id - Get specific theme definition
themeRouter.get("/:id", (req, res) => {
  const theme = themeManager.getThemeById(req.params.id);
  if (!theme) {
    return res.status(404).json({
      status: "ERROR",
      message: `Theme '${req.params.id}' not found in 20-theme catalog.`,
    });
  }

  res.json({
    status: "SUCCESS",
    theme,
  });
});

// GET /api/themes/store/:storeId/active - Get active store theme
themeRouter.get("/store/:storeId/active", (req, res) => {
  const storeId = String(req.params.storeId || "store_artisan_01");
  const result = themeManager.getStoreTheme(storeId);
  res.json({
    status: "SUCCESS",
    ...result,
  });
});

// POST /api/themes/store/:storeId/apply - Apply a theme to store
themeRouter.post("/store/:storeId/apply", ...themeMutationGuard, (req, res) => {
  const storeId = String(req.params.storeId || "store_artisan_01");
  const { themeId, overrides } = req.body;

  if (!themeId) {
    return res.status(400).json({
      status: "ERROR",
      message: "Missing 'themeId' in request body.",
    });
  }

  try {
    const result = themeManager.setStoreTheme(storeId, themeId, overrides);

    // Synchronize into db.stores and store.settings.theme for unified persistence
    const store = db.stores.find((s) => s.id === storeId || s.slug === storeId) || db.stores[0];
    if (store) {
      store.themeId = themeId;
      store.settings = store.settings || db.generateDefaultStoreSettings(store);
      (store.settings as any).theme = (store.settings as any).theme || {};
      (store.settings as any).theme.activeThemeId = themeId;
      (store.settings as any).theme.themeId = themeId;

      const targetTheme = themeManager.getThemeById(themeId);
      if (targetTheme) {
        (store.settings as any).theme.primaryColor = overrides?.colors?.primary || targetTheme.colors?.primary || '#10b981';
        (store.settings as any).theme.secondaryColor = overrides?.colors?.secondary || targetTheme.colors?.secondary || '#8b5cf6';
        (store.settings as any).theme.accentColor = overrides?.colors?.accent || targetTheme.colors?.accent || '#fbbf24';
        (store.settings as any).theme.surfaceFloor = overrides?.colors?.surfaceFloor || targetTheme.colors?.surfaceFloor || '#090d16';
        (store.settings as any).theme.fontFamily = overrides?.typography?.headlineFont || targetTheme.typography?.headlineFont || 'Playfair Display';
      }

      if (overrides && typeof overrides === 'object') {
        if (overrides.colors) {
          if (overrides.colors.primary) (store.settings as any).theme.primaryColor = overrides.colors.primary;
          if (overrides.colors.secondary) (store.settings as any).theme.secondaryColor = overrides.colors.secondary;
          if (overrides.colors.accent) (store.settings as any).theme.accentColor = overrides.colors.accent;
          if (overrides.colors.surfaceFloor) (store.settings as any).theme.surfaceFloor = overrides.colors.surfaceFloor;
        }
        if (overrides.typography) {
          if (overrides.typography.headlineFont) (store.settings as any).theme.fontFamily = overrides.typography.headlineFont;
        }

        (store.settings as any).theme.elementOverrides = (store.settings as any).theme.elementOverrides || {};
        (store.settings as any).theme.sectionSettings = (store.settings as any).theme.sectionSettings || {};

        if (overrides.header?.announcement?.text) {
          (store.settings as any).theme.elementOverrides['preview-section-sec_announcement'] = { title: overrides.header.announcement.text };
          (store.settings as any).theme.sectionSettings['announcement-bar'] = {
            ...((store.settings as any).theme.sectionSettings['announcement-bar'] || {}),
            text: overrides.header.announcement.text
          };
        }
        if (overrides.header?.announcement?.badge) {
          (store.settings as any).theme.elementOverrides['announcement-tag'] = { title: overrides.header.announcement.badge };
        }
        if (overrides.hero?.headline) {
          (store.settings as any).theme.elementOverrides['preview-hero-title'] = { title: overrides.hero.headline };
          (store.settings as any).theme.sectionSettings['slideshow'] = {
            ...((store.settings as any).theme.sectionSettings['slideshow'] || {}),
            heading: overrides.hero.headline
          };
        }
        if (overrides.hero?.badge) {
          (store.settings as any).theme.elementOverrides['preview-hero-badge'] = { badge: overrides.hero.badge };
        }
        if (overrides.offer?.headline) {
          (store.settings as any).theme.elementOverrides['preview-offer-title'] = { title: overrides.offer.headline };
        }
        if (overrides.offer?.couponCode) {
          (store.settings as any).theme.elementOverrides['preview-offer-code'] = { title: overrides.offer.couponCode };
        }
      }

      store.settings.updatedAt = new Date().toISOString();
      db.save();
      try {
        SupabaseDB.updateStoreSettings(store.id, store.settings).catch(() => {});
      } catch (e) {}
    }

    res.json({
      status: "SUCCESS",
      ...result,
      storeSettingsTheme: (store?.settings as any)?.theme
    });
  } catch (err: any) {
    res.status(400).json({
      status: "ERROR",
      message: err.message,
    });
  }
});

// PUT /api/themes/store/:storeId/customize - Granular theme customization
themeRouter.put("/store/:storeId/customize", ...themeMutationGuard, (req, res) => {
  const storeId = String(req.params.storeId || "store_artisan_01");
  const overrides = req.body;

  try {
    const result = themeManager.customizeStoreTheme(storeId, overrides);
    res.json({
      status: "SUCCESS",
      ...result,
    });
  } catch (err: any) {
    res.status(400).json({
      status: "ERROR",
      message: err.message,
    });
  }
});

