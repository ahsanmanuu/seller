'use client';

import React from 'react';
import { Theme, AnatomyDefaults } from '@/lib/schemas/blueprint';
import { AccordionGroup, useExclusiveAccordion } from '../AccordionGroup';

interface AnatomyDefaultsTabProps {
  theme: Theme;
  onUpdateTheme: (theme: Partial<Theme>) => void;
}

export const AnatomyDefaultsTab: React.FC<AnatomyDefaultsTabProps> = ({
  theme,
  onUpdateTheme,
}) => {
  const anatomy = theme.anatomyDefaults || {};
  const anatomyAccordion = useExclusiveAccordion('anat_header');

  const handleAnatomyChange = <K extends keyof AnatomyDefaults>(
    key: K,
    value: AnatomyDefaults[K]
  ) => {
    onUpdateTheme({
      anatomyDefaults: {
        ...anatomy,
        [key]: value,
      },
    });
  };

  return (
    <div className="space-y-2.5 text-xs">
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800">
        <span className="font-bold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Component Anatomy Defaults
        </span>
        <p className="text-[10px] text-slate-500 mt-0.5">
          Global defaults automatically applied to new and existing components unless overridden.
        </p>
      </div>

      {/* 1. Header Anatomy Defaults */}
      <AccordionGroup
        id="anat_header"
        title="Header Anatomy"
        icon="web_asset"
        openKey={anatomyAccordion.openKey}
        onToggle={anatomyAccordion.toggle}
      >
        <div className="space-y-1.5">
          <label className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="text-slate-800 dark:text-slate-200">Sticky on Scroll</span>
            <input
              type="checkbox"
              checked={anatomy.header?.sticky ?? true}
              onChange={(e) =>
                handleAnatomyChange('header', { ...anatomy.header, sticky: e.target.checked })
              }
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="text-slate-800 dark:text-slate-200">Show Search Bar</span>
            <input
              type="checkbox"
              checked={anatomy.header?.showSearch ?? true}
              onChange={(e) =>
                handleAnatomyChange('header', { ...anatomy.header, showSearch: e.target.checked })
              }
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="text-slate-800 dark:text-slate-200">Show Cart Counter</span>
            <input
              type="checkbox"
              checked={anatomy.header?.showCart ?? true}
              onChange={(e) =>
                handleAnatomyChange('header', { ...anatomy.header, showCart: e.target.checked })
              }
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>
        </div>
      </AccordionGroup>

      {/* 2. Footer Anatomy Defaults */}
      <AccordionGroup
        id="anat_footer"
        title="Footer Anatomy"
        icon="view_agenda"
        openKey={anatomyAccordion.openKey}
        onToggle={anatomyAccordion.toggle}
      >
        <div className="space-y-1.5">
          <label className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="text-slate-800 dark:text-slate-200">Show Social Links</span>
            <input
              type="checkbox"
              checked={anatomy.footer?.showSocial ?? true}
              onChange={(e) =>
                handleAnatomyChange('footer', { ...anatomy.footer, showSocial: e.target.checked })
              }
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="text-slate-800 dark:text-slate-200">Show Newsletter Subscribe</span>
            <input
              type="checkbox"
              checked={anatomy.footer?.showNewsletter ?? true}
              onChange={(e) =>
                handleAnatomyChange('footer', { ...anatomy.footer, showNewsletter: e.target.checked })
              }
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>
        </div>
      </AccordionGroup>

      {/* 3. Product Card Anatomy */}
      <AccordionGroup
        id="anat_product_card"
        title="Product Card Anatomy"
        icon="shopping_bag"
        openKey={anatomyAccordion.openKey}
        onToggle={anatomyAccordion.toggle}
      >
        <div className="space-y-2">
          <div className="space-y-1">
            <label className="text-slate-500 dark:text-slate-400">Card Radius</label>
            <select
              value={anatomy.productCard?.cardRadius || '12px'}
              onChange={(e) =>
                handleAnatomyChange('productCard', {
                  ...anatomy.productCard,
                  cardRadius: e.target.value,
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="0px">Square (0px)</option>
              <option value="8px">Subtle (8px)</option>
              <option value="12px">Standard (12px)</option>
              <option value="16px">Curved (16px)</option>
              <option value="24px">Extra Curved (24px)</option>
            </select>
          </div>

          <label className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="text-slate-800 dark:text-slate-200">Show Featured Badge</span>
            <input
              type="checkbox"
              checked={anatomy.productCard?.showBadge ?? true}
              onChange={(e) =>
                handleAnatomyChange('productCard', {
                  ...anatomy.productCard,
                  showBadge: e.target.checked,
                })
              }
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="text-slate-800 dark:text-slate-200">Show Rating Stars</span>
            <input
              type="checkbox"
              checked={anatomy.productCard?.showRating ?? true}
              onChange={(e) =>
                handleAnatomyChange('productCard', {
                  ...anatomy.productCard,
                  showRating: e.target.checked,
                })
              }
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>
        </div>
      </AccordionGroup>

      {/* 3b. Product Detail Page & Photo Studio Anatomy */}
      <AccordionGroup
        id="anat_product_detail"
        title="Product Detail & Zoom Anatomy"
        icon="zoom_in"
        openKey={anatomyAccordion.openKey}
        onToggle={anatomyAccordion.toggle}
      >
        <div className="space-y-2">
          <label className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
            <span className="text-slate-800 dark:text-slate-200">Enable Interactive Photo Zoom</span>
            <input
              type="checkbox"
              checked={anatomy.productDetail?.zoomEnabled ?? true}
              onChange={(e) =>
                handleAnatomyChange('productDetail', {
                  ...anatomy.productDetail,
                  zoomEnabled: e.target.checked,
                })
              }
              className="accent-emerald-500 w-4 h-4 rounded cursor-pointer"
            />
          </label>

          <div className="space-y-1">
            <label className="text-slate-500 dark:text-slate-400">Zoom Mode</label>
            <select
              value={anatomy.productDetail?.zoomMode || 'hover-magnifier'}
              onChange={(e) =>
                handleAnatomyChange('productDetail', {
                  ...anatomy.productDetail,
                  zoomMode: e.target.value,
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="hover-magnifier">Hover Magnifier Lens (2.2x)</option>
              <option value="inner-zoom">Inner Transform Scale</option>
              <option value="modal-lightbox">High-Res Lightbox Modal</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-500 dark:text-slate-400">Thumbnail Scroll Layout</label>
            <select
              value={anatomy.productDetail?.thumbnailLayout || 'bottom-carousel'}
              onChange={(e) =>
                handleAnatomyChange('productDetail', {
                  ...anatomy.productDetail,
                  thumbnailLayout: e.target.value,
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="bottom-carousel">Bottom Carousel with &larr; &rarr; Controls</option>
              <option value="left-strip">Vertical Left Gallery Strip</option>
              <option value="grid">Multi-Photo Grid</option>
            </select>
          </div>
        </div>
      </AccordionGroup>

      {/* 4. Button & Badge Anatomy */}
      <AccordionGroup
        id="anat_button_badge"
        title="Button & Badge Anatomy"
        icon="smart_button"
        openKey={anatomyAccordion.openKey}
        onToggle={anatomyAccordion.toggle}
      >
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-slate-500 dark:text-slate-400">Button Radius</label>
            <select
              value={anatomy.button?.buttonRadius || '8px'}
              onChange={(e) =>
                handleAnatomyChange('button', {
                  ...anatomy.button,
                  buttonRadius: e.target.value,
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="0px">Square</option>
              <option value="8px">Rounded (8px)</option>
              <option value="9999px">Pill / Oval</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-500 dark:text-slate-400">Badge Radius</label>
            <select
              value={anatomy.badge?.badgeRadius || '9999px'}
              onChange={(e) =>
                handleAnatomyChange('badge', {
                  ...anatomy.badge,
                  badgeRadius: e.target.value,
                })
              }
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
            >
              <option value="0px">Square</option>
              <option value="4px">Subtle (4px)</option>
              <option value="9999px">Pill (9999px)</option>
            </select>
          </div>
        </div>
      </AccordionGroup>

      {/* 5. Card Anatomy Defaults */}
      <AccordionGroup
        id="anat_card"
        title="Card Container Anatomy"
        icon="crop_square"
        openKey={anatomyAccordion.openKey}
        onToggle={anatomyAccordion.toggle}
      >
        <div className="space-y-1">
          <label className="text-slate-500 dark:text-slate-400">Border Radius</label>
          <select
            value={anatomy.card?.borderRadius || '12px'}
            onChange={(e) =>
              handleAnatomyChange('card', {
                ...anatomy.card,
                borderRadius: e.target.value,
              })
            }
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            <option value="0px">Square</option>
            <option value="8px">Subtle (8px)</option>
            <option value="12px">Rounded (12px)</option>
            <option value="16px">Curved (16px)</option>
          </select>
        </div>
      </AccordionGroup>

      {/* 6. Section Spacing & Container */}
      <AccordionGroup
        id="anat_spacing"
        title="Section Spacing & Container"
        icon="space_bar"
        openKey={anatomyAccordion.openKey}
        onToggle={anatomyAccordion.toggle}
      >
        <div className="space-y-1">
          <label className="text-slate-500 dark:text-slate-400">Section Spacing</label>
          <select
            value={anatomy.sectionSpacing || 'comfortable'}
            onChange={(e) => handleAnatomyChange('sectionSpacing', e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            <option value="compact">Compact (32px)</option>
            <option value="comfortable">Comfortable (64px)</option>
            <option value="spacious">Spacious (96px)</option>
          </select>
        </div>
      </AccordionGroup>
    </div>
  );
};
