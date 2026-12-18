/**
 * Production-Grade Shopify-Standard Theme Sections & Schema Catalog
 * Full Liquid implementations with {% schema %} JSON definitions
 * Groups:
 *  A. Promotional & Hero Sections (slideshow, image-banner, marquee, countdown)
 *  B. Products & Collections Sections (featured-collection, collection-list, featured-product, shop-the-look)
 *  C. Storytelling, Media & Content Sections (image-with-text, multicolumn, multirow, collage, video, rich-text)
 *  D. Trust, Social Proof & Conversion Sections (testimonials, logo-list, collapsible-content)
 *  E. Forms, Blog & Utility Sections (newsletter, contact-form, featured-blog, page, custom-liquid, apps)
 */

export interface SectionDefinition {
  id: string;
  name: string;
  group: 'promotional' | 'products' | 'storytelling' | 'trust' | 'utility';
  groupLabel: string;
  icon: string;
  description: string;
  filePath: string;
  liquid: string;
  schema: {
    name: string;
    tag?: string;
    class?: string;
    settings: any[];
    blocks?: any[];
    presets?: any[];
  };
}

export const PRODUCTION_BLOCK_TEMPLATES: Record<string, { type: 'liquid'; category: 'blocks'; content: string }> = {
  "blocks/slide.liquid": {
    type: "liquid",
    category: "blocks",
    content: `{% comment %}
  Slide Child Block for Slideshow
{% endcomment %}
<div class="relative w-full h-full min-h-[420px] rounded-3xl overflow-hidden flex items-center justify-center bg-slate-900" style="background-image: url('{{ block.settings.image | default: 'https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=1600&q=80' }}'); background-size: cover; background-position: center;">
  <div class="absolute inset-0 bg-black/40"></div>
  <div class="relative z-10 max-w-2xl text-center px-6 text-white space-y-3">
    {% if block.settings.heading != blank %}
      <h2 class="text-3xl md:text-5xl font-black font-display tracking-tight">{{ block.settings.heading }}</h2>
    {% endif %}
    {% if block.settings.subheading != blank %}
      <p class="text-sm md:text-base text-slate-200">{{ block.settings.subheading }}</p>
    {% endif %}
    {% if block.settings.button_label != blank %}
      <a href="{{ block.settings.button_link | default: '#' }}" class="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-xl transition-all">
        <span>{{ block.settings.button_label }}</span>
        <span class="material-symbols-outlined text-sm">arrow_forward</span>
      </a>
    {% endif %}
  </div>
</div>
`
  },
  "blocks/collection-card.liquid": {
    type: "liquid",
    category: "blocks",
    content: `{% comment %}
  Collection Card Block with SellerHub Provenance
{% endcomment %}
<div class="group relative rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 aspect-square flex flex-col justify-end p-4 transition-all hover:shadow-xl">
  <img src="{{ block.settings.image | default: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80' }}" class="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt="{{ block.settings.title }}">
  <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
  <div class="relative z-10 text-white">
    <h3 class="font-bold text-base">{{ block.settings.title | default: 'Artisan Collection' }}</h3>
    <span class="text-xs text-emerald-400 font-mono">{{ block.settings.item_count | default: '24 items' }} →</span>
  </div>
</div>
`
  },
  "blocks/product-hotspot.liquid": {
    type: "liquid",
    category: "blocks",
    content: `{% comment %}
  Interactive Product Hotspot Pin
{% endcomment %}
<div class="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer" style="left: {{ block.settings.horizontal_position | default: 50 }}%; top: {{ block.settings.vertical_position | default: 50 }}%;">
  <span class="relative flex h-5 w-5">
    <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
    <span class="relative inline-flex rounded-full h-5 w-5 bg-emerald-500 border-2 border-white text-slate-950 text-[10px] font-bold items-center justify-center">+</span>
  </span>
  <div class="hidden group-hover:flex flex-col absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-3 rounded-xl bg-slate-900/95 text-white backdrop-blur-md border border-white/20 shadow-2xl min-w-[160px] text-xs">
    <span class="font-bold">{{ block.settings.product_title | default: 'Peacock Diya' }}</span>
    <span class="text-emerald-400 font-mono">₹{{ block.settings.price | default: '2,499' }}</span>
  </div>
</div>
`
  },
  "blocks/email-signup.liquid": {
    type: "liquid",
    category: "blocks",
    content: `{% comment %}
  Email Form Block for Newsletter
{% endcomment %}
<form class="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
  <input type="email" placeholder="Enter your email address" required class="flex-1 px-4 py-3 rounded-xl bg-white dark:bg-white/10 border border-slate-300 dark:border-white/20 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none">
  <button type="submit" class="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shrink-0 transition-all">Subscribe →</button>
</form>
`
  }
};

export const PRODUCTION_SECTION_DEFINITIONS: Record<string, SectionDefinition> = {
  // =========================================================================
  // GROUP A: PROMOTIONAL & HERO SECTIONS
  // =========================================================================
  "slideshow": {
    id: "slideshow",
    name: "Slideshow",
    group: "promotional",
    groupLabel: "A. Promotional & Hero",
    icon: "view_carousel",
    description: "Multi-slide hero banner with smooth auto-rotation, configurable pagination, and accessible controls.",
    filePath: "sections/slideshow.liquid",
    schema: {
      name: "Slideshow",
      tag: "section",
      class: "section-slideshow",
      settings: [
        {
          type: "select",
          id: "layout",
          label: "Layout",
          options: [
            { value: "full_width", label: "Full width" },
            { value: "grid", label: "Grid" }
          ],
          default: "full_width"
        },
        {
          type: "select",
          id: "slide_height",
          label: "Slide height",
          options: [
            { value: "adapt", label: "Adapt to first image" },
            { value: "small", label: "Small" },
            { value: "medium", label: "Medium" },
            { value: "large", label: "Large" }
          ],
          default: "medium"
        },
        {
          type: "select",
          id: "pagination_style",
          label: "Pagination style",
          options: [
            { value: "dots", label: "Dots" },
            { value: "counter", label: "Counter" },
            { value: "numbers", label: "Numbers" }
          ],
          default: "dots"
        },
        {
          type: "checkbox",
          id: "auto_rotate",
          label: "Auto-rotate slides",
          default: true
        },
        {
          type: "range",
          id: "change_slides_speed",
          min: 3,
          max: 10,
          step: 1,
          unit: "s",
          label: "Change slides every",
          default: 5
        },
        {
          type: "text",
          id: "accessibility_info",
          label: "Accessibility info",
          default: "Artisan SellerHub Craft Slideshow"
        }
      ],
      blocks: [
        {
          type: "slide",
          name: "Slide",
          settings: [
            { type: "image_picker", id: "image", label: "Slide Image" },
            { type: "text", id: "heading", label: "Heading", default: "SellerHub Heritage Crafts" },
            { type: "text", id: "subheading", label: "Subheading", default: "Handcrafted directly by GI-certified masters across Bharat" },
            { type: "text", id: "button_label", label: "Button label", default: "Explore Collections" },
            { type: "url", id: "button_link", label: "Button link" }
          ]
        }
      ],
      presets: [
        {
          name: "Slideshow",
          blocks: [
            { type: "slide" },
            { type: "slide" }
          ]
        }
      ]
    },
    liquid: `{% comment %}
  SellerHub Slideshow Component
{% endcomment %}
<section id="section-{{ section.id }}" class="slideshow-section relative overflow-hidden {% if section.settings.layout == 'grid' %}max-w-7xl mx-auto px-4 sm:px-6 my-6{% else %}w-full{% endif %}" data-auto-rotate="{{ section.settings.auto_rotate }}" data-speed="{{ section.settings.change_slides_speed }}" aria-label="{{ section.settings.accessibility_info }}">
  <div class="slideshow-track relative w-full overflow-hidden rounded-3xl">
    {% for block in section.blocks %}
      <div class="slideshow-slide {% unless forloop.first %}hidden{% endunless %} w-full transition-opacity duration-700" {{ block.shopify_attributes }}>
        <div class="relative w-full {% case section.settings.slide_height %}{% when 'small' %}h-[340px]{% when 'medium' %}h-[480px]{% when 'large' %}h-[620px]{% else %}min-h-[420px]{% endcase %} flex items-center justify-center bg-slate-900 bg-cover bg-center" style="background-image: url('{{ block.settings.image | default: 'https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=1600&q=80' }}')">
          <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent"></div>
          <div class="relative z-10 max-w-3xl text-center px-6 text-white space-y-4">
            {% if block.settings.heading != blank %}
              <h2 class="text-3xl md:text-5xl font-black font-display tracking-tight">{{ block.settings.heading }}</h2>
            {% endif %}
            {% if block.settings.subheading != blank %}
              <p class="text-sm md:text-base text-slate-200">{{ block.settings.subheading }}</p>
            {% endif %}
            {% if block.settings.button_label != blank %}
              <div class="pt-2">
                <a href="{{ block.settings.button_link | default: '#' }}" class="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-xl transition-all">
                  <span>{{ block.settings.button_label }}</span>
                  <span class="material-symbols-outlined text-sm">arrow_forward</span>
                </a>
              </div>
            {% endif %}
          </div>
        </div>
      </div>
    {% endfor %}
  </div>

  {% if section.blocks.size > 1 %}
    <div class="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-md">
      {% for block in section.blocks %}
        {% if section.settings.pagination_style == 'dots' %}
          <button class="w-2.5 h-2.5 rounded-full {% if forloop.first %}bg-emerald-400 w-6{% else %}bg-white/60{% endif %} transition-all"></button>
        {% elsif section.settings.pagination_style == 'numbers' %}
          <button class="text-[10px] font-mono px-1.5 py-0.5 rounded {% if forloop.first %}bg-emerald-500 text-slate-950 font-bold{% else %}text-white/80{% endif %}">{{ forloop.index }}</button>
        {% else %}
          <span class="text-xs font-mono text-white">1 / {{ section.blocks.size }}</span>
        {% endif %}
      {% endfor %}
    </div>
  {% endif %}
</section>

{% schema %}
{
  "name": "Slideshow",
  "tag": "section",
  "class": "section-slideshow",
  "settings": [
    {
      "type": "select",
      "id": "layout",
      "label": "Layout",
      "options": [
        { "value": "full_width", "label": "Full width" },
        { "value": "grid", "label": "Grid" }
      ],
      "default": "full_width"
    },
    {
      "type": "select",
      "id": "slide_height",
      "label": "Slide height",
      "options": [
        { "value": "adapt", "label": "Adapt to first image" },
        { "value": "small", "label": "Small" },
        { "value": "medium", "label": "Medium" },
        { "value": "large", "label": "Large" }
      ],
      "default": "medium"
    },
    {
      "type": "select",
      "id": "pagination_style",
      "label": "Pagination style",
      "options": [
        { "value": "dots", "label": "Dots" },
        { "value": "counter", "label": "Counter" },
        { "value": "numbers", "label": "Numbers" }
      ],
      "default": "dots"
    },
    {
      "type": "checkbox",
      "id": "auto_rotate",
      "label": "Auto-rotate slides",
      "default": true
    },
    {
      "type": "range",
      "id": "change_slides_speed",
      "min": 3,
      "max": 10,
      "step": 1,
      "unit": "s",
      "label": "Change slides every",
      "default": 5
    },
    {
      "type": "text",
      "id": "accessibility_info",
      "label": "Accessibility info",
      "default": "Artisan SellerHub Craft Slideshow"
    }
  ],
  "blocks": [
    {
      "type": "slide",
      "name": "Slide",
      "settings": [
        { "type": "image_picker", "id": "image", "label": "Slide Image" },
        { "type": "text", "id": "heading", "label": "Heading", "default": "SellerHub Heritage Crafts" },
        { "type": "text", "id": "subheading", "label": "Subheading", "default": "Handcrafted directly by GI-certified masters across Bharat" },
        { "type": "text", "id": "button_label", "label": "Button label", "default": "Explore Collections" },
        { "type": "url", "id": "button_link", "label": "Button link" }
      ]
    }
  ],
  "presets": [
    {
      "name": "Slideshow",
      "blocks": [
        { "type": "slide" },
        { "type": "slide" }
      ]
    }
  ]
}
{% endschema %}`
  },

  "image-banner": {
    id: "image-banner",
    name: "Image Banner / Hero",
    group: "promotional",
    groupLabel: "A. Promotional & Hero",
    icon: "panorama",
    description: "Promotional split or stacked hero banner with 9-point grid alignment, countdown timer block, and dual image support.",
    filePath: "sections/image-banner.liquid",
    schema: {
      name: "Image Banner / Hero",
      tag: "section",
      class: "section-image-banner",
      settings: [
        { "type": "image_picker", "id": "image_1", "label": "First Image" },
        { "type": "image_picker", "id": "image_2", "label": "Second Image" },
        { "type": "range", "id": "image_overlay_opacity", "min": 0, "max": 100, "step": 5, "unit": "%", "label": "Image overlay opacity", "default": 30 },
        {
          "type": "select",
          "id": "banner_height",
          "label": "Banner height",
          "options": [
            { "value": "adapt", "label": "Adapt" },
            { "value": "small", "label": "Small" },
            { "value": "medium", "label": "Medium" },
            { "value": "large", "label": "Large" }
          ],
          "default": "medium"
        },
        {
          "type": "select",
          "id": "desktop_content_position",
          "label": "Desktop content position",
          "options": [
            { "value": "top-left", "label": "Top left" },
            { "value": "top-center", "label": "Top center" },
            { "value": "top-right", "label": "Top right" },
            { "value": "middle-left", "label": "Middle left" },
            { "value": "middle-center", "label": "Middle center" },
            { "value": "middle-right", "label": "Middle right" },
            { "value": "bottom-left", "label": "Bottom left" },
            { "value": "bottom-center", "label": "Bottom center" },
            { "value": "bottom-right", "label": "Bottom right" }
          ],
          "default": "middle-left"
        },
        { "type": "checkbox", "id": "show_text_box", "label": "Show text box container", "default": true },
        {
          "type": "select",
          "id": "mobile_content_alignment",
          "label": "Mobile content alignment",
          "options": [
            { "value": "left", "label": "Left" },
            { "value": "center", "label": "Center" },
            { "value": "right", "label": "Right" }
          ],
          "default": "center"
        },
        { "type": "checkbox", "id": "stack_images_on_mobile", "label": "Stack images on mobile", "default": true }
      ],
      blocks: [
        { "type": "heading", "name": "Heading", "settings": [{ "type": "text", "id": "heading", "label": "Heading", "default": "Jaipur Royal Brasscraft" }] },
        { "type": "text", "name": "Text", "settings": [{ "type": "textarea", "id": "text", "label": "Description", "default": "Heirloom grade beaten brass and cast bronze home pieces." }] },
        { "type": "button", "name": "Button", "settings": [{ "type": "text", "id": "button_label", "label": "Button Label", "default": "Shop New Arrivals" }, { "type": "url", "id": "button_link", "label": "Button Link" }] },
        { "type": "countdown_timer", "name": "Countdown Timer", "settings": [{ "type": "text", "id": "end_time", "label": "End Date (YYYY-MM-DD)", "default": "2026-11-15" }] }
      ],
      presets: [{ "name": "Image Banner / Hero", "blocks": [{ "type": "heading" }, { "type": "text" }, { "type": "button" }] }]
    },
    liquid: `{% comment %}
  Image Banner / Hero Section
{% endcomment %}
<section id="section-{{ section.id }}" class="relative overflow-hidden w-full p-4 sm:p-6">
  <div class="relative rounded-3xl overflow-hidden shadow-2xl bg-slate-900 {% case section.settings.banner_height %}{% when 'small' %}min-h-[320px]{% when 'medium' %}min-h-[460px]{% when 'large' %}min-h-[600px]{% else %}min-h-[420px]{% endcase %} flex {% case section.settings.desktop_content_position %}{% when 'top-left' %}items-start justify-start{% when 'top-center' %}items-start justify-center{% when 'top-right' %}items-start justify-end{% when 'middle-left' %}items-center justify-start{% when 'middle-center' %}items-center justify-center{% when 'middle-right' %}items-center justify-end{% when 'bottom-left' %}items-end justify-start{% when 'bottom-center' %}items-end justify-center{% else %}items-end justify-end{% endcase %} p-6 sm:p-12">
    <img src="{{ section.settings.image_1 | default: 'https://images.unsplash.com/photo-1590736704728-f4730bb30770?auto=format&fit=crop&w=1600&q=80' }}" alt="Banner Background" class="absolute inset-0 w-full h-full object-cover">
    <div class="absolute inset-0 bg-black" style="opacity: {{ section.settings.image_overlay_opacity | default: 30 }}%;"></div>

    <div class="relative z-10 max-w-xl {% if section.settings.show_text_box %}p-6 sm:p-8 rounded-2xl bg-slate-950/80 backdrop-blur-md border border-white/10{% endif %} space-y-4 text-white">
      {% for block in section.blocks %}
        {% case block.type %}
          {% when 'heading' %}
            <h1 class="text-3xl sm:text-5xl font-black font-display tracking-tight">{{ block.settings.heading }}</h1>
          {% when 'text' %}
            <p class="text-xs sm:text-sm text-slate-200">{{ block.settings.text }}</p>
          {% when 'button' %}
            <a href="{{ block.settings.button_link | default: '#' }}" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg transition-all">
              <span>{{ block.settings.button_label }}</span>
              <span class="material-symbols-outlined text-sm">arrow_forward</span>
            </a>
          {% when 'countdown_timer' %}
            <div class="p-3 rounded-xl bg-white/10 border border-white/20 text-xs font-mono flex items-center gap-2">
              <span class="material-symbols-outlined text-amber-400 text-sm">timer</span>
              <span>Ends in: <strong class="text-emerald-400">{{ block.settings.end_time }}</strong></span>
            </div>
        {% endcase %}
      {% endfor %}
    </div>
  </div>
</section>

{% schema %}
{
  "name": "Image Banner / Hero",
  "tag": "section",
  "class": "section-image-banner",
  "settings": [
    { "type": "image_picker", "id": "image_1", "label": "First Image" },
    { "type": "image_picker", "id": "image_2", "label": "Second Image" },
    { "type": "range", "id": "image_overlay_opacity", "min": 0, "max": 100, "step": 5, "unit": "%", "label": "Image overlay opacity", "default": 30 },
    {
      "type": "select",
      "id": "banner_height",
      "label": "Banner height",
      "options": [
        { "value": "adapt", "label": "Adapt" },
        { "value": "small", "label": "Small" },
        { "value": "medium", "label": "Medium" },
        { "value": "large", "label": "Large" }
      ],
      "default": "medium"
    },
    {
      "type": "select",
      "id": "desktop_content_position",
      "label": "Desktop content position",
      "options": [
        { "value": "top-left", "label": "Top left" },
        { "value": "top-center", "label": "Top center" },
        { "value": "top-right", "label": "Top right" },
        { "value": "middle-left", "label": "Middle left" },
        { "value": "middle-center", "label": "Middle center" },
        { "value": "middle-right", "label": "Middle right" },
        { "value": "bottom-left", "label": "Bottom left" },
        { "value": "bottom-center", "label": "Bottom center" },
        { "value": "bottom-right", "label": "Bottom right" }
      ],
      "default": "middle-left"
    },
    { "type": "checkbox", "id": "show_text_box", "label": "Show text box container", "default": true },
    {
      "type": "select",
      "id": "mobile_content_alignment",
      "label": "Mobile content alignment",
      "options": [
        { "value": "left", "label": "Left" },
        { "value": "center", "label": "Center" },
        { "value": "right", "label": "Right" }
      ],
      "default": "center"
    },
    { "type": "checkbox", "id": "stack_images_on_mobile", "label": "Stack images on mobile", "default": true }
  ],
  "blocks": [
    { "type": "heading", "name": "Heading", "settings": [{ "type": "text", "id": "heading", "label": "Heading", "default": "Jaipur Royal Brasscraft" }] },
    { "type": "text", "name": "Text", "settings": [{ "type": "textarea", "id": "text", "label": "Description", "default": "Heirloom grade beaten brass and cast bronze home pieces." }] },
    { "type": "button", "name": "Button", "settings": [{ "type": "text", "id": "button_label", "label": "Button Label", "default": "Shop New Arrivals" }, { "type": "url", "id": "button_link", "label": "Button Link" }] },
    { "type": "countdown_timer", "name": "Countdown Timer", "settings": [{ "type": "text", "id": "end_time", "label": "End Date (YYYY-MM-DD)", "default": "2026-11-15" }] }
  ],
  "presets": [{ "name": "Image Banner / Hero", "blocks": [{ "type": "heading" }, { "type": "text" }, { "type": "button" }] }]
}
{% endschema %}`
  },

  "marquee": {
    id: "marquee",
    name: "Scrolling Text / Marquee",
    group: "promotional",
    groupLabel: "A. Promotional & Hero",
    icon: "animation",
    description: "Continuous dynamic marquee ribbon with directional scroll, speed control, and pause on hover.",
    filePath: "sections/marquee.liquid",
    schema: {
      name: "Scrolling Text / Marquee",
      tag: "section",
      class: "section-marquee",
      settings: [
        {
          "type": "select",
          "id": "direction",
          "label": "Scroll Direction",
          "options": [
            { "value": "left", "label": "Left" },
            { "value": "right", "label": "Right" }
          ],
          "default": "left"
        },
        { "type": "range", "id": "speed", "min": 1, "max": 10, "step": 1, "label": "Speed", "default": 5 },
        { "type": "checkbox", "id": "pause_on_hover", "label": "Pause on hover", "default": true },
        { "type": "range", "id": "item_gap", "min": 10, "max": 100, "step": 5, "unit": "px", "label": "Item Gap", "default": 32 },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "accent-1", "label": "Festive Gold" },
            { "value": "accent-2", "label": "Emerald Green" },
            { "value": "background-1", "label": "Subtle Dark" },
            { "value": "inverse", "label": "High Contrast" }
          ],
          "default": "accent-1"
        }
      ],
      blocks: [
        { "type": "text", "name": "Text", "settings": [{ "type": "text", "id": "text", "label": "Text", "default": "🌟 100% Verified Authentic GI Crafts" }] },
        { "type": "icon", "name": "Icon", "settings": [{ "type": "text", "id": "icon", "label": "Material Icon Name", "default": "verified" }] },
        { "type": "image", "name": "Image", "settings": [{ "type": "image_picker", "id": "image", "label": "Badge Image" }] },
        { "type": "button", "name": "Button", "settings": [{ "type": "text", "id": "label", "label": "Button Label", "default": "Claim Offer" }, { "type": "url", "id": "link", "label": "Link" }] }
      ],
      presets: [{ "name": "Scrolling Text / Marquee", "blocks": [{ "type": "text" }, { "type": "text" }, { "type": "text" }] }]
    },
    liquid: `{% comment %}
  Marquee / Scrolling Text
{% endcomment %}
<div id="section-{{ section.id }}" class="py-3 overflow-hidden border-y border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400 select-none">
  <div class="marquee-inner flex items-center gap-8 whitespace-nowrap animate-marquee">
    {% for block in section.blocks %}
      <div class="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider" {{ block.shopify_attributes }}>
        {% case block.type %}
          {% when 'icon' %}
            <span class="material-symbols-outlined text-base">{{ block.settings.icon }}</span>
          {% when 'image' %}
            <img src="{{ block.settings.image }}" class="h-4 w-4 object-contain inline-block" alt="Badge">
          {% when 'button' %}
            <a href="{{ block.settings.link | default: '#' }}" class="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px]">{{ block.settings.label }}</a>
          {% else %}
            <span>{{ block.settings.text }}</span>
        {% endcase %}
      </div>
    {% endfor %}
  </div>
</div>

{% schema %}
{
  "name": "Scrolling Text / Marquee",
  "tag": "section",
  "class": "section-marquee",
  "settings": [
    {
      "type": "select",
      "id": "direction",
      "label": "Scroll Direction",
      "options": [
        { "value": "left", "label": "Left" },
        { "value": "right", "label": "Right" }
      ],
      "default": "left"
    },
    { "type": "range", "id": "speed", "min": 1, "max": 10, "step": 1, "label": "Speed", "default": 5 },
    { "type": "checkbox", "id": "pause_on_hover", "label": "Pause on hover", "default": true },
    { "type": "range", "id": "item_gap", "min": 10, "max": 100, "step": 5, "unit": "px", "label": "Item Gap", "default": 32 },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "accent-1", "label": "Festive Gold" },
        { "value": "accent-2", "label": "Emerald Green" },
        { "value": "background-1", "label": "Subtle Dark" },
        { "value": "inverse", "label": "High Contrast" }
      ],
      "default": "accent-1"
    }
  ],
  "blocks": [
    { "type": "text", "name": "Text", "settings": [{ "type": "text", "id": "text", "label": "Text", "default": "🌟 100% Verified Authentic GI Crafts" }] },
    { "type": "icon", "name": "Icon", "settings": [{ "type": "text", "id": "icon", "label": "Material Icon Name", "default": "verified" }] },
    { "type": "image", "name": "Image", "settings": [{ "type": "image_picker", "id": "image", "label": "Badge Image" }] },
    { "type": "button", "name": "Button", "settings": [{ "type": "text", "id": "label", "label": "Button Label", "default": "Claim Offer" }, { "type": "url", "id": "link", "label": "Link" }] }
  ],
  "presets": [{ "name": "Scrolling Text / Marquee", "blocks": [{ "type": "text" }, { "type": "text" }, { "type": "text" }] }]
}
{% endschema %}`
  },

  "countdown": {
    id: "countdown",
    name: "Countdown Timer Banner",
    group: "promotional",
    groupLabel: "A. Promotional & Hero",
    icon: "schedule",
    description: "Urgent flash sale and festive countdown ribbon with custom end behavior and expiry fallback.",
    filePath: "sections/countdown.liquid",
    schema: {
      name: "Countdown Timer Banner",
      tag: "section",
      class: "section-countdown",
      settings: [
        { "type": "text", "id": "target_date", "label": "Target Date (YYYY-MM-DD HH:MM)", "default": "2026-11-15 23:59" },
        {
          "type": "select",
          "id": "end_behavior",
          "label": "End Behavior",
          "options": [
            { "value": "hide", "label": "Hide section" },
            { "value": "message", "label": "Show message" }
          ],
          "default": "message"
        },
        { "type": "richtext", "id": "expired_message", "label": "Expired Message", "default": "This festive offer has concluded." },
        { "type": "image_picker", "id": "background_image", "label": "Background Image" },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color Scheme",
          "options": [
            { "value": "amber", "label": "Festive Gold" },
            { "value": "emerald", "label": "Royal Green" },
            { "value": "dark", "label": "Midnight Charcoal" }
          ],
          "default": "amber"
        }
      ],
      presets: [{ "name": "Countdown Timer Banner" }]
    },
    liquid: `{% comment %}
  Countdown Timer Banner
{% endcomment %}
<div id="section-{{ section.id }}" class="p-4 sm:p-6" data-target="{{ section.settings.target_date }}">
  <div class="max-w-7xl mx-auto rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
    <div class="space-y-1 text-center md:text-left">
      <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-white/20">
        <span>🪔</span><span>FLASH FESTIVE OTSAV</span>
      </div>
      <h3 class="text-2xl font-bold font-display">Special Artisan Guild Discount Ends Soon!</h3>
      <p class="text-xs text-white/80">Get flat 30% OFF on all handcrafted brassware. Code: DIWALI30</p>
    </div>

    <div class="flex items-center gap-3 font-mono">
      <div class="text-center p-3 rounded-2xl bg-black/30 min-w-[64px]">
        <div class="text-2xl font-black" id="count-days">04</div>
        <div class="text-[9px] uppercase tracking-wider text-white/70">Days</div>
      </div>
      <div class="text-center p-3 rounded-2xl bg-black/30 min-w-[64px]">
        <div class="text-2xl font-black" id="count-hours">18</div>
        <div class="text-[9px] uppercase tracking-wider text-white/70">Hours</div>
      </div>
      <div class="text-center p-3 rounded-2xl bg-black/30 min-w-[64px]">
        <div class="text-2xl font-black" id="count-mins">42</div>
        <div class="text-[9px] uppercase tracking-wider text-white/70">Mins</div>
      </div>
      <div class="text-center p-3 rounded-2xl bg-black/30 min-w-[64px]">
        <div class="text-2xl font-black text-amber-300" id="count-secs">59</div>
        <div class="text-[9px] uppercase tracking-wider text-white/70">Secs</div>
      </div>
    </div>
  </div>
</div>

{% schema %}
{
  "name": "Countdown Timer Banner",
  "tag": "section",
  "class": "section-countdown",
  "settings": [
    { "type": "text", "id": "target_date", "label": "Target Date (YYYY-MM-DD HH:MM)", "default": "2026-11-15 23:59" },
    {
      "type": "select",
      "id": "end_behavior",
      "label": "End Behavior",
      "options": [
        { "value": "hide", "label": "Hide section" },
        { "value": "message", "label": "Show message" }
      ],
      "default": "message"
    },
    { "type": "richtext", "id": "expired_message", "label": "Expired Message", "default": "This festive offer has concluded." },
    { "type": "image_picker", "id": "background_image", "label": "Background Image" },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color Scheme",
      "options": [
        { "value": "amber", "label": "Festive Gold" },
        { "value": "emerald", "label": "Royal Green" },
        { "value": "dark", "label": "Midnight Charcoal" }
      ],
      "default": "amber"
    }
  ],
  "presets": [{ "name": "Countdown Timer Banner" }]
}
{% endschema %}`
  },

  // =========================================================================
  // GROUP B: PRODUCTS & COLLECTIONS SECTIONS
  // =========================================================================
  "featured-collection": {
    id: "featured-collection",
    name: "Featured Collection",
    group: "products",
    groupLabel: "B. Products & Collections",
    icon: "grid_view",
    description: "Grid or carousel showcase of handpicked products from a specific collection with configurable layout gaps.",
    filePath: "sections/featured-collection.liquid",
    schema: {
      name: "Featured Collection",
      tag: "section",
      class: "section-featured-collection",
      settings: [
        { "type": "collection", "id": "collection", "label": "Collection" },
        { "type": "range", "id": "products_to_show", "min": 2, "max": 24, "step": 1, "label": "Products to show", "default": 8 },
        { "type": "range", "id": "columns_desktop", "min": 1, "max": 6, "step": 1, "label": "Number of columns on desktop", "default": 4 },
        {
          "type": "select",
          "id": "columns_mobile",
          "label": "Number of columns on mobile",
          "options": [
            { "value": "1", "label": "1 column" },
            { "value": "2", "label": "2 columns" }
          ],
          "default": "2"
        },
        {
          "type": "select",
          "id": "layout_type",
          "label": "Layout type",
          "options": [
            { "value": "grid", "label": "Grid" },
            { "value": "carousel", "label": "Carousel" }
          ],
          "default": "grid"
        },
        { "type": "checkbox", "id": "carousel_on_mobile", "label": "Enable carousel on mobile", "default": true },
        { "type": "checkbox", "id": "show_view_all", "label": "Show 'View all' button", "default": true },
        {
          "type": "select",
          "id": "view_all_style",
          "label": "'View all' style",
          "options": [
            { "value": "link", "label": "Link" },
            { "value": "outline", "label": "Outline" },
            { "value": "solid", "label": "Solid" }
          ],
          "default": "solid"
        },
        { "type": "range", "id": "horizontal_gap", "min": 8, "max": 48, "step": 4, "unit": "px", "label": "Horizontal gap", "default": 16 },
        { "type": "range", "id": "vertical_gap", "min": 8, "max": 48, "step": 4, "unit": "px", "label": "Vertical gap", "default": 24 }
      ],
      blocks: [
        { "type": "collection_title", "name": "Collection Title", "settings": [{ "type": "text", "id": "title", "label": "Heading", "default": "Featured Heirlooms" }] },
        { "type": "product_card", "name": "Product Card", "settings": [] }
      ],
      presets: [{ "name": "Featured Collection" }]
    },
    liquid: `{% comment %}
  Featured Collection Section
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-8">
  <div class="flex items-center justify-between mb-6">
    <div>
      <h2 class="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">{{ section.settings.collection | default: 'Featured Masterpieces' }}</h2>
      <p class="text-xs text-slate-500">Heirloom artisanal pieces with direct master provenance.</p>
    </div>
    {% if section.settings.show_view_all %}
      <a href="/collections/all" class="text-xs font-bold font-mono px-3 py-1.5 rounded-xl border border-slate-300 dark:border-white/20 text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-all">View All (142) →</a>
    {% endif %}
  </div>

  <div class="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
    <div class="product-card group rounded-2xl p-3 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:shadow-xl transition-all">
      <div class="aspect-square rounded-xl overflow-hidden mb-3 relative bg-slate-100 dark:bg-white/5">
        <img src="https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=600&q=80" class="w-full h-full object-cover group-hover:scale-105 transition-transform" alt="Royal Diya">
        <span class="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500 text-slate-950">GI #RA-184</span>
      </div>
      <h3 class="font-bold text-xs text-slate-900 dark:text-white truncate">Royal Brass Peacock Diya</h3>
      <div class="flex items-center justify-between mt-2">
        <span class="text-emerald-600 dark:text-emerald-400 font-mono font-bold text-xs">₹2,499</span>
        <button class="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[10px] hover:bg-emerald-400">+ Add</button>
      </div>
    </div>
  </div>
</section>

{% schema %}
{
  "name": "Featured Collection",
  "tag": "section",
  "class": "section-featured-collection",
  "settings": [
    { "type": "collection", "id": "collection", "label": "Collection" },
    { "type": "range", "id": "products_to_show", "min": 2, "max": 24, "step": 1, "label": "Products to show", "default": 8 },
    { "type": "range", "id": "columns_desktop", "min": 1, "max": 6, "step": 1, "label": "Number of columns on desktop", "default": 4 },
    {
      "type": "select",
      "id": "columns_mobile",
      "label": "Number of columns on mobile",
      "options": [
        { "value": "1", "label": "1 column" },
        { "value": "2", "label": "2 columns" }
      ],
      "default": "2"
    },
    {
      "type": "select",
      "id": "layout_type",
      "label": "Layout type",
      "options": [
        { "value": "grid", "label": "Grid" },
        { "value": "carousel", "label": "Carousel" }
      ],
      "default": "grid"
    },
    { "type": "checkbox", "id": "carousel_on_mobile", "label": "Enable carousel on mobile", "default": true },
    { "type": "checkbox", "id": "show_view_all", "label": "Show 'View all' button", "default": true },
    {
      "type": "select",
      "id": "view_all_style",
      "label": "'View all' style",
      "options": [
        { "value": "link", "label": "Link" },
        { "value": "outline", "label": "Outline" },
        { "value": "solid", "label": "Solid" }
      ],
      "default": "solid"
    },
    { "type": "range", "id": "horizontal_gap", "min": 8, "max": 48, "step": 4, "unit": "px", "label": "Horizontal gap", "default": 16 },
    { "type": "range", "id": "vertical_gap", "min": 8, "max": 48, "step": 4, "unit": "px", "label": "Vertical gap", "default": 24 }
  ],
  "blocks": [
    { "type": "collection_title", "name": "Collection Title", "settings": [{ "type": "text", "id": "title", "label": "Heading", "default": "Featured Heirlooms" }] },
    { "type": "product_card", "name": "Product Card", "settings": [] }
  ],
  "presets": [{ "name": "Featured Collection" }]
}
{% endschema %}`
  },

  "collection-list": {
    id: "collection-list",
    name: "Collection List",
    group: "products",
    groupLabel: "B. Products & Collections",
    icon: "collections",
    description: "Curated category cards with image ratios (adapt, portrait, square) and mobile swipe support.",
    filePath: "sections/collection-list.liquid",
    schema: {
      name: "Collection List",
      tag: "section",
      class: "section-collection-list",
      settings: [
        { "type": "range", "id": "columns_desktop", "min": 1, "max": 5, "step": 1, "label": "Columns on desktop", "default": 4 },
        {
          "type": "select",
          "id": "columns_mobile",
          "label": "Columns on mobile",
          "options": [
            { "value": "1", "label": "1 column" },
            { "value": "2", "label": "2 columns" }
          ],
          "default": "2"
        },
        { "type": "checkbox", "id": "swipe_on_mobile", "label": "Swipe on mobile", "default": true },
        {
          "type": "select",
          "id": "image_ratio",
          "label": "Image ratio",
          "options": [
            { "value": "adapt", "label": "Adapt" },
            { "value": "portrait", "label": "Portrait" },
            { "value": "square", "label": "Square" }
          ],
          "default": "square"
        },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "default", "label": "Default Surface" },
            { "value": "dark", "label": "Dark Surface" }
          ],
          "default": "default"
        }
      ],
      blocks: [
        {
          "type": "collection_card",
          "name": "Collection Card",
          "settings": [
            { "type": "collection", "id": "collection", "label": "Collection" },
            { "type": "image_picker", "id": "image", "label": "Custom Image" },
            { "type": "text", "id": "title", "label": "Title", "default": "Brassware & Diyas" }
          ]
        }
      ],
      presets: [{ "name": "Collection List" }]
    },
    liquid: `{% comment %}
  Collection List
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-6">
  <h2 class="text-lg font-bold font-display text-slate-900 dark:text-white mb-4">Explore Guild Categories</h2>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
    {% for block in section.blocks %}
      <div class="relative group rounded-2xl overflow-hidden aspect-square border border-slate-200 dark:border-white/10 p-4 flex flex-col justify-end" {{ block.shopify_attributes }}>
        <img src="{{ block.settings.image | default: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80' }}" class="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform" alt="Category">
        <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
        <div class="relative z-10 text-white">
          <div class="font-bold text-sm">{{ block.settings.title }}</div>
          <span class="text-[10px] text-emerald-400 font-mono">Explore →</span>
        </div>
      </div>
    {% endfor %}
  </div>
</section>

{% schema %}
{
  "name": "Collection List",
  "tag": "section",
  "class": "section-collection-list",
  "settings": [
    { "type": "range", "id": "columns_desktop", "min": 1, "max": 5, "step": 1, "label": "Columns on desktop", "default": 4 },
    {
      "type": "select",
      "id": "columns_mobile",
      "label": "Columns on mobile",
      "options": [
        { "value": "1", "label": "1 column" },
        { "value": "2", "label": "2 columns" }
      ],
      "default": "2"
    },
    { "type": "checkbox", "id": "swipe_on_mobile", "label": "Swipe on mobile", "default": true },
    {
      "type": "select",
      "id": "image_ratio",
      "label": "Image ratio",
      "options": [
        { "value": "adapt", "label": "Adapt" },
        { "value": "portrait", "label": "Portrait" },
        { "value": "square", "label": "Square" }
      ],
      "default": "square"
    },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "default", "label": "Default Surface" },
        { "value": "dark", "label": "Dark Surface" }
      ],
      "default": "default"
    }
  ],
  "blocks": [
    {
      "type": "collection_card",
      "name": "Collection Card",
      "settings": [
        { "type": "collection", "id": "collection", "label": "Collection" },
        { "type": "image_picker", "id": "image", "label": "Custom Image" },
        { "type": "text", "id": "title", "label": "Title", "default": "Brassware & Diyas" }
      ]
    }
  ],
  "presets": [{ "name": "Collection List" }]
}
{% endschema %}`
  },

  "featured-product": {
    id: "featured-product",
    name: "Featured Product",
    group: "products",
    groupLabel: "B. Products & Collections",
    icon: "shopping_bag",
    description: "Deep dive product focus with media size, sticky info, gallery layouts, and all product category blocks.",
    filePath: "sections/featured-product.liquid",
    schema: {
      name: "Featured Product",
      tag: "section",
      class: "section-featured-product",
      settings: [
        { "type": "product", "id": "product", "label": "Product" },
        {
          "type": "select",
          "id": "media_size",
          "label": "Media size",
          "options": [
            { "value": "small", "label": "Small" },
            { "value": "medium", "label": "Medium" },
            { "value": "large", "label": "Large" }
          ],
          "default": "medium"
        },
        {
          "type": "select",
          "id": "media_position",
          "label": "Media position",
          "options": [
            { "value": "left", "label": "Left" },
            { "value": "right", "label": "Right" }
          ],
          "default": "left"
        },
        {
          "type": "select",
          "id": "gallery_layout",
          "label": "Gallery layout",
          "options": [
            { "value": "stacked", "label": "Stacked" },
            { "value": "thumbnail", "label": "Thumbnail" },
            { "value": "thumbnail_slider", "label": "Thumbnail slider" }
          ],
          "default": "thumbnail"
        },
        { "type": "checkbox", "id": "enable_sticky_info", "label": "Enable sticky product info", "default": true },
        { "type": "checkbox", "id": "enable_video_looping", "label": "Enable video looping", "default": true }
      ],
      blocks: [
        { "type": "title", "name": "Title", "limit": 1 },
        { "type": "price", "name": "Price", "limit": 1 },
        { "type": "variant_picker", "name": "Variant Picker", "limit": 1 },
        { "type": "buy_buttons", "name": "Buy Buttons", "limit": 1 },
        { "type": "description", "name": "Description", "limit": 1 },
        { "type": "sku", "name": "SKU", "limit": 1 },
        { "type": "inventory", "name": "Product Inventory", "limit": 1 },
        { "type": "share", "name": "Share", "limit": 1 },
        { "type": "custom_liquid", "name": "Custom Liquid" },
        { "type": "@app", "name": "App Block" }
      ],
      presets: [{ "name": "Featured Product" }]
    },
    liquid: `{% comment %}
  Featured Product Detail Spotlight
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-10">
  <div class="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
    <div class="rounded-3xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/5 aspect-square relative shadow-xl">
      <img src="https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=1000&q=80" alt="Featured Product" class="w-full h-full object-cover">
    </div>

    <div class="space-y-4 {% if section.settings.enable_sticky_info %}md:sticky md:top-24{% endif %}">
      <span class="px-2.5 py-1 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">GI PROVENANCE #RA-184</span>
      <h2 class="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white">Royal Peacock Brass Diya (Heritage Cast)</h2>
      <div class="flex items-center gap-3">
        <span class="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">₹2,499</span>
        <span class="text-xs text-slate-400 line-through">₹3,999</span>
        <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-slate-950 font-mono">35% OFF</span>
      </div>
      <p class="text-xs text-slate-600 dark:text-slate-300">Hand-cast pure virgin brass diya forged by seventh-generation metal artisans in Jaipur. Accompanied by official geographical indication certification.</p>
      
      <div class="pt-4 flex items-center gap-3">
        <button class="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg transition-all">Direct UPI Buy Now →</button>
        <button class="px-4 py-3 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 text-slate-800 dark:text-white font-bold text-xs transition-all">Add to Bag</button>
      </div>
    </div>
  </div>
</section>

{% schema %}
{
  "name": "Featured Product",
  "tag": "section",
  "class": "section-featured-product",
  "settings": [
    { "type": "product", "id": "product", "label": "Product" },
    {
      "type": "select",
      "id": "media_size",
      "label": "Media size",
      "options": [
        { "value": "small", "label": "Small" },
        { "value": "medium", "label": "Medium" },
        { "value": "large", "label": "Large" }
      ],
      "default": "medium"
    },
    {
      "type": "select",
      "id": "media_position",
      "label": "Media position",
      "options": [
        { "value": "left", "label": "Left" },
        { "value": "right", "label": "Right" }
      ],
      "default": "left"
    },
    {
      "type": "select",
      "id": "gallery_layout",
      "label": "Gallery layout",
      "options": [
        { "value": "stacked", "label": "Stacked" },
        { "value": "thumbnail", "label": "Thumbnail" },
        { "value": "thumbnail_slider", "label": "Thumbnail slider" }
      ],
      "default": "thumbnail"
    },
    { "type": "checkbox", "id": "enable_sticky_info", "label": "Enable sticky product info", "default": true },
    { "type": "checkbox", "id": "enable_video_looping", "label": "Enable video looping", "default": true }
  ],
  "blocks": [
    { "type": "title", "name": "Title", "limit": 1 },
    { "type": "price", "name": "Price", "limit": 1 },
    { "type": "variant_picker", "name": "Variant Picker", "limit": 1 },
    { "type": "buy_buttons", "name": "Buy Buttons", "limit": 1 },
    { "type": "description", "name": "Description", "limit": 1 },
    { "type": "sku", "name": "SKU", "limit": 1 },
    { "type": "inventory", "name": "Product Inventory", "limit": 1 },
    { "type": "share", "name": "Share", "limit": 1 },
    { "type": "custom_liquid", "name": "Custom Liquid" },
    { "type": "@app", "name": "App Block" }
  ],
  "presets": [{ "name": "Featured Product" }]
}
{% endschema %}`
  },

  "shop-the-look": {
    id: "shop-the-look",
    name: "Shop the Look / Hotspots",
    group: "products",
    groupLabel: "B. Products & Collections",
    icon: "adjust",
    description: "Lifestyle photo with interactive pinpoint hotspot product tags.",
    filePath: "sections/shop-the-look.liquid",
    schema: {
      name: "Shop the Look / Hotspots",
      tag: "section",
      class: "section-shop-the-look",
      settings: [
        { "type": "image_picker", "id": "main_image", "label": "Main Look Image" },
        {
          "type": "select",
          "id": "layout",
          "label": "Layout",
          "options": [
            { "value": "image_left", "label": "Image left" },
            { "value": "image_right", "label": "Image right" }
          ],
          "default": "image_left"
        }
      ],
      blocks: [
        {
          "type": "product_hotspot",
          "name": "Product Hotspot",
          "settings": [
            { "type": "product", "id": "product", "label": "Product" },
            { "type": "range", "id": "horizontal_position", "min": 0, "max": 100, "step": 1, "unit": "%", "label": "Horizontal position", "default": 45 },
            { "type": "range", "id": "vertical_position", "min": 0, "max": 100, "step": 1, "unit": "%", "label": "Vertical position", "default": 55 }
          ]
        }
      ],
      presets: [{ "name": "Shop the Look / Hotspots" }]
    },
    liquid: `{% comment %}
  Shop the Look Hotspots
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-8">
  <div class="relative rounded-3xl overflow-hidden aspect-[16/9] shadow-2xl bg-slate-900">
    <img src="{{ section.settings.main_image | default: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=80' }}" alt="Living Space Look" class="w-full h-full object-cover">
    {% for block in section.blocks %}
      <div class="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer" style="left: {{ block.settings.horizontal_position }}%; top: {{ block.settings.vertical_position }}%;" {{ block.shopify_attributes }}>
        <span class="relative flex h-5 w-5">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-5 w-5 bg-emerald-500 border-2 border-white text-slate-950 text-[10px] font-bold items-center justify-center">+</span>
        </span>
        <div class="hidden group-hover:flex flex-col absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-3 rounded-xl bg-slate-900/95 text-white backdrop-blur-md border border-white/20 shadow-2xl min-w-[160px] text-xs">
          <span class="font-bold">Kashi Pure Katan Saree</span>
          <span class="text-emerald-400 font-mono">₹14,999</span>
        </div>
      </div>
    {% endfor %}
  </div>
</section>

{% schema %}
{
  "name": "Shop the Look / Hotspots",
  "tag": "section",
  "class": "section-shop-the-look",
  "settings": [
    { "type": "image_picker", "id": "main_image", "label": "Main Look Image" },
    {
      "type": "select",
      "id": "layout",
      "label": "Layout",
      "options": [
        { "value": "image_left", "label": "Image left" },
        { "value": "image_right", "label": "Image right" }
      ],
      "default": "image_left"
    }
  ],
  "blocks": [
    {
      "type": "product_hotspot",
      "name": "Product Hotspot",
      "settings": [
        { "type": "product", "id": "product", "label": "Product" },
        { "type": "range", "id": "horizontal_position", "min": 0, "max": 100, "step": 1, "unit": "%", "label": "Horizontal position", "default": 45 },
        { "type": "range", "id": "vertical_position", "min": 0, "max": 100, "step": 1, "unit": "%", "label": "Vertical position", "default": 55 }
      ]
    }
  ],
  "presets": [{ "name": "Shop the Look / Hotspots" }]
}
{% endschema %}`
  },

  // =========================================================================
  // GROUP C: STORYTELLING, MEDIA & CONTENT SECTIONS
  // =========================================================================
  "image-with-text": {
    id: "image-with-text",
    name: "Image with Text",
    group: "storytelling",
    groupLabel: "C. Storytelling & Media",
    icon: "chrome_reader_mode",
    description: "Editorial storytelling section pairing imagery with narrative text and call to action.",
    filePath: "sections/image-with-text.liquid",
    schema: {
      name: "Image with Text",
      tag: "section",
      class: "section-image-with-text",
      settings: [
        { "type": "image_picker", "id": "image", "label": "Image" },
        {
          "type": "select",
          "id": "height",
          "label": "Height",
          "options": [
            { "value": "adapt", "label": "Adapt" },
            { "value": "small", "label": "Small" },
            { "value": "medium", "label": "Medium" },
            { "value": "large", "label": "Large" }
          ],
          "default": "medium"
        },
        {
          "type": "select",
          "id": "desktop_image_width",
          "label": "Desktop image width",
          "options": [
            { "value": "small", "label": "Small" },
            { "value": "medium", "label": "Medium" },
            { "value": "large", "label": "Large" }
          ],
          "default": "medium"
        },
        {
          "type": "select",
          "id": "layout",
          "label": "Layout",
          "options": [
            { "value": "image_first", "label": "Image first" },
            { "value": "text_first", "label": "Text first" }
          ],
          "default": "image_first"
        },
        {
          "type": "select",
          "id": "content_layout",
          "label": "Content layout",
          "options": [
            { "value": "no_overlap", "label": "No overlap" },
            { "value": "overlap", "label": "Overlap" }
          ],
          "default": "no_overlap"
        },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "default", "label": "Default" },
            { "value": "accent", "label": "Accent" }
          ],
          "default": "default"
        }
      ],
      blocks: [
        { "type": "heading", "name": "Heading", "settings": [{ "type": "text", "id": "heading", "label": "Heading", "default": "Seven Generations of Brasscraft" }] },
        { "type": "caption", "name": "Caption", "settings": [{ "type": "text", "id": "caption", "label": "Caption", "default": "GI CERTIFIED JAIPUR GUILD" }] },
        { "type": "text", "name": "Text", "settings": [{ "type": "textarea", "id": "text", "label": "Text", "default": "Every single diya is sand-cast, hammer-beaten, and hand-finished without automated stamping machines." }] },
        { "type": "button", "name": "Button", "settings": [{ "type": "text", "id": "button_label", "label": "Button Label", "default": "Read Workshop Story" }, { "type": "url", "id": "button_link", "label": "Button Link" }] }
      ],
      presets: [{ "name": "Image with Text" }]
    },
    liquid: `{% comment %}
  Image with Text
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-12">
  <div class="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 items-center">
    <div class="rounded-3xl overflow-hidden aspect-[4/3] shadow-xl bg-slate-100 dark:bg-white/5 {% if section.settings.layout == 'text_first' %}md:order-2{% endif %}">
      <img src="{{ section.settings.image | default: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1000&q=80' }}" class="w-full h-full object-cover" alt="Artisan Craftsmanship">
    </div>
    <div class="space-y-4 {% if section.settings.layout == 'text_first' %}md:order-1{% endif %}">
      {% for block in section.blocks %}
        {% case block.type %}
          {% when 'caption' %}
            <span class="text-xs font-mono font-bold tracking-wider text-emerald-600 dark:text-emerald-400 uppercase">{{ block.settings.caption }}</span>
          {% when 'heading' %}
            <h2 class="text-2xl sm:text-4xl font-black font-display text-slate-900 dark:text-white">{{ block.settings.heading }}</h2>
          {% when 'text' %}
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{{ block.settings.text }}</p>
          {% when 'button' %}
            <div class="pt-2">
              <a href="{{ block.settings.button_link | default: '#' }}" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-bold text-xs hover:opacity-90 transition-all">
                <span>{{ block.settings.button_label }}</span>
                <span class="material-symbols-outlined text-sm">arrow_forward</span>
              </a>
            </div>
        {% endcase %}
      {% endfor %}
    </div>
  </div>
</section>

{% schema %}
{
  "name": "Image with Text",
  "tag": "section",
  "class": "section-image-with-text",
  "settings": [
    { "type": "image_picker", "id": "image", "label": "Image" },
    {
      "type": "select",
      "id": "height",
      "label": "Height",
      "options": [
        { "value": "adapt", "label": "Adapt" },
        { "value": "small", "label": "Small" },
        { "value": "medium", "label": "Medium" },
        { "value": "large", "label": "Large" }
      ],
      "default": "medium"
    },
    {
      "type": "select",
      "id": "desktop_image_width",
      "label": "Desktop image width",
      "options": [
        { "value": "small", "label": "Small" },
        { "value": "medium", "label": "Medium" },
        { "value": "large", "label": "Large" }
      ],
      "default": "medium"
    },
    {
      "type": "select",
      "id": "layout",
      "label": "Layout",
      "options": [
        { "value": "image_first", "label": "Image first" },
        { "value": "text_first", "label": "Text first" }
      ],
      "default": "image_first"
    },
    {
      "type": "select",
      "id": "content_layout",
      "label": "Content layout",
      "options": [
        { "value": "no_overlap", "label": "No overlap" },
        { "value": "overlap", "label": "Overlap" }
      ],
      "default": "no_overlap"
    },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "default", "label": "Default" },
        { "value": "accent", "label": "Accent" }
      ],
      "default": "default"
    }
  ],
  "blocks": [
    { "type": "heading", "name": "Heading", "settings": [{ "type": "text", "id": "heading", "label": "Heading", "default": "Seven Generations of Brasscraft" }] },
    { "type": "caption", "name": "Caption", "settings": [{ "type": "text", "id": "caption", "label": "Caption", "default": "GI CERTIFIED JAIPUR GUILD" }] },
    { "type": "text", "name": "Text", "settings": [{ "type": "textarea", "id": "text", "label": "Text", "default": "Every single diya is sand-cast, hammer-beaten, and hand-finished without automated stamping machines." }] },
    { "type": "button", "name": "Button", "settings": [{ "type": "text", "id": "button_label", "label": "Button Label", "default": "Read Workshop Story" }, { "type": "url", "id": "button_link", "label": "Button Link" }] }
  ],
  "presets": [{ "name": "Image with Text" }]
}
{% endschema %}`
  },

  "multicolumn": {
    id: "multicolumn",
    name: "Multicolumn",
    group: "storytelling",
    groupLabel: "C. Storytelling & Media",
    icon: "view_column",
    description: "Multi-column feature showcase with configurable columns (1–6), alignment, and circular/portrait media ratios.",
    filePath: "sections/multicolumn.liquid",
    schema: {
      name: "Multicolumn",
      tag: "section",
      class: "section-multicolumn",
      settings: [
        { "type": "range", "id": "columns_desktop", "min": 1, "max": 6, "step": 1, "label": "Columns on desktop", "default": 3 },
        {
          "type": "select",
          "id": "column_alignment",
          "label": "Column alignment",
          "options": [
            { "value": "left", "label": "Left" },
            { "value": "center", "label": "Center" }
          ],
          "default": "left"
        },
        {
          "type": "select",
          "id": "image_width",
          "label": "Image width",
          "options": [
            { "value": "third", "label": "Third" },
            { "value": "half", "label": "Half" },
            { "value": "full", "label": "Full" }
          ],
          "default": "full"
        },
        {
          "type": "select",
          "id": "image_ratio",
          "label": "Image ratio",
          "options": [
            { "value": "adapt", "label": "Adapt" },
            { "value": "portrait", "label": "Portrait" },
            { "value": "square", "label": "Square" },
            { "value": "circle", "label": "Circle" }
          ],
          "default": "square"
        },
        { "type": "text", "id": "button_label", "label": "Button label", "default": "Learn More" },
        { "type": "url", "id": "button_link", "label": "Button link" },
        { "type": "checkbox", "id": "swipe_on_mobile", "label": "Swipe on mobile", "default": true }
      ],
      blocks: [
        {
          "type": "column",
          "name": "Column",
          "settings": [
            { "type": "image_picker", "id": "image", "label": "Image" },
            { "type": "text", "id": "title", "label": "Title", "default": "Pure Virgin Brass" },
            { "type": "textarea", "id": "text", "label": "Description", "default": "Zero recycled toxic fillers. 100% pure heavy bell metal alloy." },
            { "type": "text", "id": "link_label", "label": "Link label", "default": "View Metallurgical Certificate" },
            { "type": "url", "id": "link", "label": "Link" }
          ]
        }
      ],
      presets: [{ "name": "Multicolumn" }]
    },
    liquid: `{% comment %}
  Multicolumn Feature Grid
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-10">
  <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
    {% for block in section.blocks %}
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3" {{ block.shopify_attributes }}>
        <div class="aspect-video rounded-xl overflow-hidden bg-slate-100 dark:bg-white/5">
          <img src="{{ block.settings.image | default: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80' }}" class="w-full h-full object-cover" alt="{{ block.settings.title }}">
        </div>
        <h3 class="font-bold text-sm text-slate-900 dark:text-white">{{ block.settings.title }}</h3>
        <p class="text-xs text-slate-600 dark:text-slate-300">{{ block.settings.text }}</p>
        {% if block.settings.link_label != blank %}
          <a href="{{ block.settings.link | default: '#' }}" class="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold block">{{ block.settings.link_label }} →</a>
        {% endif %}
      </div>
    {% endfor %}
  </div>
</section>

{% schema %}
{
  "name": "Multicolumn",
  "tag": "section",
  "class": "section-multicolumn",
  "settings": [
    { "type": "range", "id": "columns_desktop", "min": 1, "max": 6, "step": 1, "label": "Columns on desktop", "default": 3 },
    {
      "type": "select",
      "id": "column_alignment",
      "label": "Column alignment",
      "options": [
        { "value": "left", "label": "Left" },
        { "value": "center", "label": "Center" }
      ],
      "default": "left"
    },
    {
      "type": "select",
      "id": "image_width",
      "label": "Image width",
      "options": [
        { "value": "third", "label": "Third" },
        { "value": "half", "label": "Half" },
        { "value": "full", "label": "Full" }
      ],
      "default": "full"
    },
    {
      "type": "select",
      "id": "image_ratio",
      "label": "Image ratio",
      "options": [
        { "value": "adapt", "label": "Adapt" },
        { "value": "portrait", "label": "Portrait" },
        { "value": "square", "label": "Square" },
        { "value": "circle", "label": "Circle" }
      ],
      "default": "square"
    },
    { "type": "text", "id": "button_label", "label": "Button label", "default": "Learn More" },
    { "type": "url", "id": "button_link", "label": "Button link" },
    { "type": "checkbox", "id": "swipe_on_mobile", "label": "Swipe on mobile", "default": true }
  ],
  "blocks": [
    {
      "type": "column",
      "name": "Column",
      "settings": [
        { "type": "image_picker", "id": "image", "label": "Image" },
        { "type": "text", "id": "title", "label": "Title", "default": "Pure Virgin Brass" },
        { "type": "textarea", "id": "text", "label": "Description", "default": "Zero recycled toxic fillers. 100% pure heavy bell metal alloy." },
        { "type": "text", "id": "link_label", "label": "Link label", "default": "View Metallurgical Certificate" },
        { "type": "url", "id": "link", "label": "Link" }
      ]
    }
  ],
  "presets": [{ "name": "Multicolumn" }]
}
{% endschema %}`
  },

  "multirow": {
    id: "multirow",
    name: "Multirow",
    group: "storytelling",
    groupLabel: "C. Storytelling & Media",
    icon: "table_rows",
    description: "Alternating zig-zag rows of image and rich storytelling content.",
    filePath: "sections/multirow.liquid",
    schema: {
      name: "Multirow",
      tag: "section",
      class: "section-multirow",
      settings: [
        {
          "type": "select",
          "id": "image_height",
          "label": "Image height",
          "options": [
            { "value": "adapt", "label": "Adapt" },
            { "value": "small", "label": "Small" },
            { "value": "medium", "label": "Medium" },
            { "value": "large", "label": "Large" }
          ],
          "default": "medium"
        },
        {
          "type": "select",
          "id": "desktop_image_width",
          "label": "Desktop image width",
          "options": [
            { "value": "small", "label": "Small" },
            { "value": "medium", "label": "Medium" },
            { "value": "large", "label": "Large" }
          ],
          "default": "medium"
        },
        {
          "type": "select",
          "id": "image_layout",
          "label": "Image layout",
          "options": [
            { "value": "alternate-left", "label": "Alternate from left" },
            { "value": "alternate-right", "label": "Alternate from right" },
            { "value": "aligned-left", "label": "Aligned left" },
            { "value": "aligned-right", "label": "Aligned right" }
          ],
          "default": "alternate-left"
        }
      ],
      blocks: [
        {
          "type": "row",
          "name": "Row",
          "settings": [
            { "type": "image_picker", "id": "image", "label": "Image" },
            { "type": "text", "id": "caption", "label": "Caption", "default": "STEP 01" },
            { "type": "text", "id": "heading", "label": "Heading", "default": "Lost Wax Casting (Madhuchishtavidhana)" },
            { "type": "textarea", "id": "text", "label": "Text", "default": "Ancient 3,000-year-old Vedic metallurgical technique preserves exact sacred proportions." },
            { "type": "text", "id": "button_label", "label": "Button Label", "default": "Learn Ancient Technique" },
            { "type": "url", "id": "button_link", "label": "Button Link" }
          ]
        }
      ],
      presets: [{ "name": "Multirow" }]
    },
    liquid: `{% comment %}
  Multirow Storytelling
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
  {% for block in section.blocks %}
    <div class="grid grid-cols-1 md:grid-cols-2 gap-8 items-center" {{ block.shopify_attributes }}>
      <div class="rounded-3xl overflow-hidden aspect-[4/3] bg-slate-100 dark:bg-white/5 {% cycle '', 'md:order-2' %}">
        <img src="{{ block.settings.image | default: 'https://images.unsplash.com/photo-1590736704728-f4730bb30770?auto=format&fit=crop&w=800&q=80' }}" class="w-full h-full object-cover" alt="{{ block.settings.heading }}">
      </div>
      <div class="space-y-3 {% cycle '', 'md:order-1' %}">
        <span class="text-xs font-mono font-bold text-emerald-500 uppercase">{{ block.settings.caption }}</span>
        <h3 class="text-2xl font-bold font-display text-slate-900 dark:text-white">{{ block.settings.heading }}</h3>
        <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300">{{ block.settings.text }}</p>
      </div>
    </div>
  {% endfor %}
</section>

{% schema %}
{
  "name": "Multirow",
  "tag": "section",
  "class": "section-multirow",
  "settings": [
    {
      "type": "select",
      "id": "image_height",
      "label": "Image height",
      "options": [
        { "value": "adapt", "label": "Adapt" },
        { "value": "small", "label": "Small" },
        { "value": "medium", "label": "Medium" },
        { "value": "large", "label": "Large" }
      ],
      "default": "medium"
    },
    {
      "type": "select",
      "id": "desktop_image_width",
      "label": "Desktop image width",
      "options": [
        { "value": "small", "label": "Small" },
        { "value": "medium", "label": "Medium" },
        { "value": "large", "label": "Large" }
      ],
      "default": "medium"
    },
    {
      "type": "select",
      "id": "image_layout",
      "label": "Image layout",
      "options": [
        { "value": "alternate-left", "label": "Alternate from left" },
        { "value": "alternate-right", "label": "Alternate from right" },
        { "value": "aligned-left", "label": "Aligned left" },
        { "value": "aligned-right", "label": "Aligned right" }
      ],
      "default": "alternate-left"
    }
  ],
  "blocks": [
    {
      "type": "row",
      "name": "Row",
      "settings": [
        { "type": "image_picker", "id": "image", "label": "Image" },
        { "type": "text", "id": "caption", "label": "Caption", "default": "STEP 01" },
        { "type": "text", "id": "heading", "label": "Heading", "default": "Lost Wax Casting (Madhuchishtavidhana)" },
        { "type": "textarea", "id": "text", "label": "Text", "default": "Ancient 3,000-year-old Vedic metallurgical technique preserves exact sacred proportions." },
        { "type": "text", "id": "button_label", "label": "Button Label", "default": "Learn Ancient Technique" },
        { "type": "url", "id": "button_link", "label": "Button Link" }
      ]
    }
  ],
  "presets": [{ "name": "Multirow" }]
}
{% endschema %}`
  },

  "collage": {
    id: "collage",
    name: "Collage / Bento Grid",
    group: "storytelling",
    groupLabel: "C. Storytelling & Media",
    icon: "dashboard",
    description: "Modern Bento-grid composition blending images, products, collections, and videos.",
    filePath: "sections/collage.liquid",
    schema: {
      name: "Collage / Bento Grid",
      tag: "section",
      class: "section-collage",
      settings: [
        {
          "type": "select",
          "id": "desktop_layout",
          "label": "Desktop layout",
          "options": [
            { "value": "left_large", "label": "Left large block" },
            { "value": "right_large", "label": "Right large block" }
          ],
          "default": "left_large"
        },
        {
          "type": "select",
          "id": "mobile_layout",
          "label": "Mobile layout",
          "options": [
            { "value": "collage", "label": "Collage" },
            { "value": "column", "label": "Column" }
          ],
          "default": "collage"
        },
        {
          "type": "select",
          "id": "card_styles",
          "label": "Card styles",
          "options": [
            { "value": "none", "label": "None" },
            { "value": "product_card", "label": "Product card" }
          ],
          "default": "none"
        },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "default", "label": "Default" },
            { "value": "dark", "label": "Dark" }
          ],
          "default": "default"
        }
      ],
      blocks: [
        { "type": "image", "name": "Image Block", "settings": [{ "type": "image_picker", "id": "image", "label": "Image" }] },
        { "type": "product", "name": "Product Block", "settings": [{ "type": "product", "id": "product", "label": "Product" }] },
        { "type": "collection", "name": "Collection Block", "settings": [{ "type": "collection", "id": "collection", "label": "Collection" }] },
        { "type": "video", "name": "Video Block", "settings": [{ "type": "video_url", "id": "video_url", "label": "Video URL" }] }
      ],
      presets: [{ "name": "Collage / Bento Grid" }]
    },
    liquid: `{% comment %}
  Bento Grid Collage
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-10">
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    <div class="md:col-span-2 rounded-3xl overflow-hidden aspect-[16/9] relative bg-slate-900 shadow-xl">
      <img src="https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=1200&q=80" class="w-full h-full object-cover" alt="Bento Hero">
      <div class="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent flex items-end p-6">
        <div class="text-white">
          <span class="text-xs font-mono font-bold text-amber-400">HERITAGE ATELIER</span>
          <h3 class="text-2xl font-bold font-display">Sacred Foundry Metalcraft</h3>
        </div>
      </div>
    </div>
    <div class="rounded-3xl overflow-hidden aspect-square relative bg-slate-900 shadow-xl">
      <img src="https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80" class="w-full h-full object-cover" alt="Bento Silk">
    </div>
  </div>
</section>

{% schema %}
{
  "name": "Collage / Bento Grid",
  "tag": "section",
  "class": "section-collage",
  "settings": [
    {
      "type": "select",
      "id": "desktop_layout",
      "label": "Desktop layout",
      "options": [
        { "value": "left_large", "label": "Left large block" },
        { "value": "right_large", "label": "Right large block" }
      ],
      "default": "left_large"
    },
    {
      "type": "select",
      "id": "mobile_layout",
      "label": "Mobile layout",
      "options": [
        { "value": "collage", "label": "Collage" },
        { "value": "column", "label": "Column" }
      ],
      "default": "collage"
    },
    {
      "type": "select",
      "id": "card_styles",
      "label": "Card styles",
      "options": [
        { "value": "none", "label": "None" },
        { "value": "product_card", "label": "Product card" }
      ],
      "default": "none"
    },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "default", "label": "Default" },
        { "value": "dark", "label": "Dark" }
      ],
      "default": "default"
    }
  ],
  "blocks": [
    { "type": "image", "name": "Image Block", "settings": [{ "type": "image_picker", "id": "image", "label": "Image" }] },
    { "type": "product", "name": "Product Block", "settings": [{ "type": "product", "id": "product", "label": "Product" }] },
    { "type": "collection", "name": "Collection Block", "settings": [{ "type": "collection", "id": "collection", "label": "Collection" }] },
    { "type": "video", "name": "Video Block", "settings": [{ "type": "video_url", "id": "video_url", "label": "Video URL" }] }
  ],
  "presets": [{ "name": "Collage / Bento Grid" }]
}
{% endschema %}`
  },

  "video": {
    id: "video",
    name: "Video",
    group: "storytelling",
    groupLabel: "C. Storytelling & Media",
    icon: "play_circle",
    description: "High-impact video banner supporting local disk upload or YouTube/Vimeo embed with autoplay and loop controls.",
    filePath: "sections/video.liquid",
    schema: {
      name: "Video",
      tag: "section",
      class: "section-video",
      settings: [
        { "type": "video", "id": "video", "label": "Video (Local / Hosted)" },
        { "type": "video_url", "id": "video_url", "label": "Video URL (YouTube/Vimeo)" },
        { "type": "image_picker", "id": "cover_image", "label": "Cover Image" },
        { "type": "checkbox", "id": "enable_video_looping", "label": "Enable video looping", "default": true },
        { "type": "checkbox", "id": "autoplay", "label": "Autoplay (muted)", "default": true },
        { "type": "checkbox", "id": "full_width", "label": "Full width", "default": false },
        { "type": "text", "id": "description", "label": "Description (Alt text)", "default": "Crafting brassware in Jaipur" }
      ],
      presets: [{ "name": "Video" }]
    },
    liquid: `{% comment %}
  Video Section
{% endcomment %}
<section id="section-{{ section.id }}" class="{% if section.settings.full_width %}w-full{% else %}max-w-7xl mx-auto px-4 sm:px-6{% endif %} py-8">
  <div class="relative rounded-3xl overflow-hidden aspect-[16/9] shadow-2xl bg-black">
    <video class="w-full h-full object-cover" {% if section.settings.autoplay %}autoplay{% endif %} {% if section.settings.enable_video_looping %}loop{% endif %} muted playsinline poster="{{ section.settings.cover_image }}" src="{{ section.settings.video | default: '/uploads/store_artisan_01/videos/artisan_craft_demo.mp4' }}"></video>
  </div>
</section>

{% schema %}
{
  "name": "Video",
  "tag": "section",
  "class": "section-video",
  "settings": [
    { "type": "video", "id": "video", "label": "Video (Local / Hosted)" },
    { "type": "video_url", "id": "video_url", "label": "Video URL (YouTube/Vimeo)" },
    { "type": "image_picker", "id": "cover_image", "label": "Cover Image" },
    { "type": "checkbox", "id": "enable_video_looping", "label": "Enable video looping", "default": true },
    { "type": "checkbox", "id": "autoplay", "label": "Autoplay (muted)", "default": true },
    { "type": "checkbox", "id": "full_width", "label": "Full width", "default": false },
    { "type": "text", "id": "description", "label": "Description (Alt text)", "default": "Crafting brassware in Jaipur" }
  ],
  "presets": [{ "name": "Video" }]
}
{% endschema %}`
  },

  "rich-text": {
    id: "rich-text",
    name: "Rich Text",
    group: "storytelling",
    groupLabel: "C. Storytelling & Media",
    icon: "format_align_center",
    description: "Typography block with headline, caption, body text, and button alignment controls.",
    filePath: "sections/rich-text.liquid",
    schema: {
      name: "Rich Text",
      tag: "section",
      class: "section-rich-text",
      settings: [
        {
          "type": "select",
          "id": "desktop_content_position",
          "label": "Desktop content position",
          "options": [
            { "value": "left", "label": "Left" },
            { "value": "center", "label": "Center" },
            { "value": "right", "label": "Right" }
          ],
          "default": "center"
        },
        {
          "type": "select",
          "id": "content_alignment",
          "label": "Content alignment",
          "options": [
            { "value": "left", "label": "Left" },
            { "value": "center", "label": "Center" },
            { "value": "right", "label": "Right" }
          ],
          "default": "center"
        },
        { "type": "checkbox", "id": "full_width", "label": "Full width", "default": false },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "default", "label": "Default" },
            { "value": "subtle", "label": "Subtle Surface" }
          ],
          "default": "default"
        }
      ],
      blocks: [
        { "type": "heading", "name": "Heading", "settings": [{ "type": "text", "id": "heading", "label": "Heading", "default": "Our SellerHub Manifesto" }] },
        { "type": "caption", "name": "Caption", "settings": [{ "type": "text", "id": "caption", "label": "Caption", "default": "0% INTERMEDIARY COMMISSIONS" }] },
        { "type": "text", "name": "Text", "settings": [{ "type": "textarea", "id": "text", "label": "Text", "default": "100% of your payment settles directly to master artisan bank accounts via instant sovereign UPI." }] },
        { "type": "button", "name": "Button", "settings": [{ "type": "text", "id": "button_label", "label": "Button Label", "default": "Discover Our Ethics" }, { "type": "url", "id": "button_link", "label": "Button Link" }] }
      ],
      presets: [{ "name": "Rich Text" }]
    },
    liquid: `{% comment %}
  Rich Text Section
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-4xl mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
  {% for block in section.blocks %}
    {% case block.type %}
      {% when 'caption' %}
        <span class="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">{{ block.settings.caption }}</span>
      {% when 'heading' %}
        <h2 class="text-3xl sm:text-5xl font-black font-display text-slate-900 dark:text-white">{{ block.settings.heading }}</h2>
      {% when 'text' %}
        <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">{{ block.settings.text }}</p>
      {% when 'button' %}
        <div class="pt-2">
          <a href="{{ block.settings.button_link | default: '#' }}" class="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition-all">
            <span>{{ block.settings.button_label }}</span>
          </a>
        </div>
    {% endcase %}
  {% endfor %}
</section>

{% schema %}
{
  "name": "Rich Text",
  "tag": "section",
  "class": "section-rich-text",
  "settings": [
    {
      "type": "select",
      "id": "desktop_content_position",
      "label": "Desktop content position",
      "options": [
        { "value": "left", "label": "Left" },
        { "value": "center", "label": "Center" },
        { "value": "right", "label": "Right" }
      ],
      "default": "center"
    },
    {
      "type": "select",
      "id": "content_alignment",
      "label": "Content alignment",
      "options": [
        { "value": "left", "label": "Left" },
        { "value": "center", "label": "Center" },
        { "value": "right", "label": "Right" }
      ],
      "default": "center"
    },
    { "type": "checkbox", "id": "full_width", "label": "Full width", "default": false },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "default", "label": "Default" },
        { "value": "subtle", "label": "Subtle Surface" }
      ],
      "default": "default"
    }
  ],
  "blocks": [
    { "type": "heading", "name": "Heading", "settings": [{ "type": "text", "id": "heading", "label": "Heading", "default": "Our SellerHub Manifesto" }] },
    { "type": "caption", "name": "Caption", "settings": [{ "type": "text", "id": "caption", "label": "Caption", "default": "0% INTERMEDIARY COMMISSIONS" }] },
    { "type": "text", "name": "Text", "settings": [{ "type": "textarea", "id": "text", "label": "Text", "default": "100% of your payment settles directly to master artisan bank accounts via instant sovereign UPI." }] },
    { "type": "button", "name": "Button", "settings": [{ "type": "text", "id": "button_label", "label": "Button Label", "default": "Discover Our Ethics" }, { "type": "url", "id": "button_link", "label": "Button Link" }] }
  ],
  "presets": [{ "name": "Rich Text" }]
}
{% endschema %}`
  },

  // =========================================================================
  // GROUP D: TRUST, SOCIAL PROOF & CONVERSION SECTIONS
  // =========================================================================
  "testimonials": {
    id: "testimonials",
    name: "Testimonials / Reviews",
    group: "trust",
    groupLabel: "D. Trust & Social Proof",
    icon: "reviews",
    description: "Customer social proof cards with star ratings, quotes, avatar images, and verified purchase tags.",
    filePath: "sections/testimonials.liquid",
    schema: {
      name: "Testimonials / Reviews",
      tag: "section",
      class: "section-testimonials",
      settings: [
        {
          "type": "select",
          "id": "layout",
          "label": "Layout",
          "options": [
            { "value": "grid", "label": "Grid" },
            { "value": "carousel", "label": "Carousel" }
          ],
          "default": "grid"
        },
        { "type": "range", "id": "columns_desktop", "min": 1, "max": 4, "step": 1, "label": "Columns on desktop", "default": 3 },
        { "type": "checkbox", "id": "show_stars", "label": "Show star ratings", "default": true },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "default", "label": "Default Surface" },
            { "value": "accent", "label": "Subtle Gold" }
          ],
          "default": "default"
        }
      ],
      blocks: [
        {
          "type": "testimonial",
          "name": "Testimonial",
          "settings": [
            { "type": "range", "id": "rating", "min": 1, "max": 5, "step": 1, "label": "Rating", "default": 5 },
            { "type": "richtext", "id": "quote", "label": "Quote", "default": "The solid brass peacock diya arrived in magnificent wooden presentation packing. The weight and shine exceed anything in typical department stores." },
            { "type": "text", "id": "author_name", "label": "Author name", "default": "Meera Raghuraman, Bengaluru" },
            { "type": "image_picker", "id": "author_avatar", "label": "Author Avatar" },
            { "type": "product", "id": "product_reference", "label": "Product Reference" }
          ]
        }
      ],
      presets: [{ "name": "Testimonials / Reviews" }]
    },
    liquid: `{% comment %}
  Testimonials & Social Proof
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-12">
  <div class="text-center max-w-xl mx-auto mb-8">
    <h2 class="text-2xl sm:text-3xl font-bold font-display text-slate-900 dark:text-white">Connoisseur Feedback</h2>
    <p class="text-xs text-slate-500">Over 1,400+ verified sovereign buyers across 28 Indian states.</p>
  </div>

  <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
    {% for block in section.blocks %}
      <div class="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-sm space-y-3" {{ block.shopify_attributes }}>
        {% if section.settings.show_stars %}
          <div class="flex items-center text-amber-500 text-sm">★★★★★</div>
        {% endif %}
        <p class="text-xs text-slate-700 dark:text-slate-300 italic">"{{ block.settings.quote }}"</p>
        <div class="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-white/5">
          <div class="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-600 font-bold flex items-center justify-center text-xs">M</div>
          <div>
            <div class="text-xs font-bold text-slate-900 dark:text-white">{{ block.settings.author_name }}</div>
            <div class="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">Verified Buyer</div>
          </div>
        </div>
      </div>
    {% endfor %}
  </div>
</section>

{% schema %}
{
  "name": "Testimonials / Reviews",
  "tag": "section",
  "class": "section-testimonials",
  "settings": [
    {
      "type": "select",
      "id": "layout",
      "label": "Layout",
      "options": [
        { "value": "grid", "label": "Grid" },
        { "value": "carousel", "label": "Carousel" }
      ],
      "default": "grid"
    },
    { "type": "range", "id": "columns_desktop", "min": 1, "max": 4, "step": 1, "label": "Columns on desktop", "default": 3 },
    { "type": "checkbox", "id": "show_stars", "label": "Show star ratings", "default": true },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "default", "label": "Default Surface" },
        { "value": "accent", "label": "Subtle Gold" }
      ],
      "default": "default"
    }
  ],
  "blocks": [
    {
      "type": "testimonial",
      "name": "Testimonial",
      "settings": [
        { "type": "range", "id": "rating", "min": 1, "max": 5, "step": 1, "label": "Rating", "default": 5 },
        { "type": "richtext", "id": "quote", "label": "Quote", "default": "The solid brass peacock diya arrived in magnificent wooden presentation packing. The weight and shine exceed anything in typical department stores." },
        { "type": "text", "id": "author_name", "label": "Author name", "default": "Meera Raghuraman, Bengaluru" },
        { "type": "image_picker", "id": "author_avatar", "label": "Author Avatar" },
        { "type": "product", "id": "product_reference", "label": "Product Reference" }
      ]
    }
  ],
  "presets": [{ "name": "Testimonials / Reviews" }]
}
{% endschema %}`
  },

  "logo-list": {
    id: "logo-list",
    name: "Logo List / Press Bar",
    group: "trust",
    groupLabel: "D. Trust & Social Proof",
    icon: "verified_user",
    description: "Grid or continuous marquee of brand certifications, press mentions, and guild emblems.",
    filePath: "sections/logo-list.liquid",
    schema: {
      name: "Logo List / Press Bar",
      tag: "section",
      class: "section-logo-list",
      settings: [
        { "type": "inline_richtext", "id": "heading", "label": "Heading", "default": "Honored & Featured In" },
        { "type": "range", "id": "logo_width", "min": 80, "max": 240, "step": 10, "unit": "px", "label": "Logo width", "default": 120 },
        { "type": "checkbox", "id": "grayscale_logos", "label": "Grayscale logos", "default": true },
        {
          "type": "select",
          "id": "layout",
          "label": "Layout",
          "options": [
            { "value": "grid", "label": "Grid" },
            { "value": "marquee", "label": "Marquee" }
          ],
          "default": "grid"
        }
      ],
      blocks: [
        {
          "type": "logo",
          "name": "Logo",
          "settings": [
            { "type": "image_picker", "id": "image", "label": "Logo Image" },
            { "type": "url", "id": "link", "label": "Link" },
            { "type": "text", "id": "label", "label": "Brand Label", "default": "GI Registry India" }
          ]
        }
      ],
      presets: [{ "name": "Logo List / Press Bar" }]
    },
    liquid: `{% comment %}
  Logo List / Press Bar
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-8 border-y border-slate-200 dark:border-white/10">
  <div class="text-center text-xs font-mono uppercase text-slate-500 font-bold mb-6">{{ section.settings.heading }}</div>
  <div class="flex items-center justify-center gap-8 flex-wrap {% if section.settings.grayscale_logos %}grayscale opacity-80 hover:grayscale-0 hover:opacity-100 transition-all{% endif %}">
    <div class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold text-xs">🏛️ Ministry of Textiles</div>
    <div class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold text-xs">🎖️ GI Registry #RA</div>
    <div class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold text-xs">📜 Handicrafts Development Council</div>
    <div class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold text-xs">🌐 ONDC SellerHub Network</div>
  </div>
</section>

{% schema %}
{
  "name": "Logo List / Press Bar",
  "tag": "section",
  "class": "section-logo-list",
  "settings": [
    { "type": "inline_richtext", "id": "heading", "label": "Heading", "default": "Honored & Featured In" },
    { "type": "range", "id": "logo_width", "min": 80, "max": 240, "step": 10, "unit": "px", "label": "Logo width", "default": 120 },
    { "type": "checkbox", "id": "grayscale_logos", "label": "Grayscale logos", "default": true },
    {
      "type": "select",
      "id": "layout",
      "label": "Layout",
      "options": [
        { "value": "grid", "label": "Grid" },
        { "value": "marquee", "label": "Marquee" }
      ],
      "default": "grid"
    }
  ],
  "blocks": [
    {
      "type": "logo",
      "name": "Logo",
      "settings": [
        { "type": "image_picker", "id": "image", "label": "Logo Image" },
        { "type": "url", "id": "link", "label": "Link" },
        { "type": "text", "id": "label", "label": "Brand Label", "default": "GI Registry India" }
      ]
    }
  ],
  "presets": [{ "name": "Logo List / Press Bar" }]
}
{% endschema %}`
  },

  "collapsible-content": {
    id: "collapsible-content",
    name: "Collapsible Content / FAQ",
    group: "trust",
    groupLabel: "D. Trust & Social Proof",
    icon: "help_outline",
    description: "Expandable accordion disclosure rows for frequently asked questions, shipping SLAs, and care instructions.",
    filePath: "sections/collapsible-content.liquid",
    schema: {
      name: "Collapsible Content / FAQ",
      tag: "section",
      class: "section-collapsible-content",
      settings: [
        { "type": "text", "id": "caption", "label": "Caption", "default": "FREQUENTLY ASKED QUESTIONS" },
        { "type": "inline_richtext", "id": "heading", "label": "Heading", "default": "Everything You Need to Know" },
        {
          "type": "select",
          "id": "layout",
          "label": "Layout",
          "options": [
            { "value": "none", "label": "None" },
            { "value": "row", "label": "Row" },
            { "value": "section", "label": "Section" }
          ],
          "default": "none"
        },
        { "type": "checkbox", "id": "open_first_collapsible_row", "label": "Open first collapsible row", "default": true },
        { "type": "image_picker", "id": "image", "label": "Optional side image" },
        {
          "type": "select",
          "id": "desktop_layout",
          "label": "Desktop layout",
          "options": [
            { "value": "image_first", "label": "Image first" },
            { "value": "image_second", "label": "Image second" }
          ],
          "default": "image_second"
        }
      ],
      blocks: [
        {
          "type": "collapsible_row",
          "name": "Accordion / Collapsible Row",
          "settings": [
            { "type": "text", "id": "heading", "label": "Heading", "default": "How is 0% commission guaranteed to master artisans?" },
            { "type": "text", "id": "icon", "label": "Icon", "default": "verified" },
            { "type": "richtext", "id": "row_content", "label": "Row Content", "default": "SellerHub connects payments directly to the artisan's UPI VPA without platform escrow withholdings." },
            { "type": "page", "id": "page", "label": "Page" }
          ]
        }
      ],
      presets: [{ "name": "Collapsible Content / FAQ" }]
    },
    liquid: `{% comment %}
  Collapsible FAQ Accordion
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-4xl mx-auto px-4 sm:px-6 py-12">
  <div class="text-center mb-8">
    <span class="text-xs font-mono font-bold text-emerald-500 uppercase">{{ section.settings.caption }}</span>
    <h2 class="text-2xl sm:text-3xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ section.settings.heading }}</h2>
  </div>

  <div class="space-y-3">
    {% for block in section.blocks %}
      <details class="group p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10" {% if forloop.first and section.settings.open_first_collapsible_row %}open{% endif %} {{ block.shopify_attributes }}>
        <summary class="flex items-center justify-between font-bold text-sm text-slate-900 dark:text-white cursor-pointer select-none">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-500 text-base">{{ block.settings.icon | default: 'help' }}</span>
            <span>{{ block.settings.heading }}</span>
          </div>
          <span class="material-symbols-outlined text-slate-400 group-open:rotate-180 transition-transform">expand_more</span>
        </summary>
        <div class="pt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-white/5 mt-3">
          {{ block.settings.row_content }}
        </div>
      </details>
    {% endfor %}
  </div>
</section>

{% schema %}
{
  "name": "Collapsible Content / FAQ",
  "tag": "section",
  "class": "section-collapsible-content",
  "settings": [
    { "type": "text", "id": "caption", "label": "Caption", "default": "FREQUENTLY ASKED QUESTIONS" },
    { "type": "inline_richtext", "id": "heading", "label": "Heading", "default": "Everything You Need to Know" },
    {
      "type": "select",
      "id": "layout",
      "label": "Layout",
      "options": [
        { "value": "none", "label": "None" },
        { "value": "row", "label": "Row" },
        { "value": "section", "label": "Section" }
      ],
      "default": "none"
    },
    { "type": "checkbox", "id": "open_first_collapsible_row", "label": "Open first collapsible row", "default": true },
    { "type": "image_picker", "id": "image", "label": "Optional side image" },
    {
      "type": "select",
      "id": "desktop_layout",
      "label": "Desktop layout",
      "options": [
        { "value": "image_first", "label": "Image first" },
        { "value": "image_second", "label": "Image second" }
      ],
      "default": "image_second"
    }
  ],
  "blocks": [
    {
      "type": "collapsible_row",
      "name": "Accordion / Collapsible Row",
      "settings": [
        { "type": "text", "id": "heading", "label": "Heading", "default": "How is 0% commission guaranteed to master artisans?" },
        { "type": "text", "id": "icon", "label": "Icon", "default": "verified" },
        { "type": "richtext", "id": "row_content", "label": "Row Content", "default": "SellerHub connects payments directly to the artisan's UPI VPA without platform escrow withholdings." },
        { "type": "page", "id": "page", "label": "Page" }
      ]
    }
  ],
  "presets": [{ "name": "Collapsible Content / FAQ" }]
}
{% endschema %}`
  },

  // =========================================================================
  // GROUP E: FORMS, BLOG & UTILITY SECTIONS
  // =========================================================================
  "newsletter": {
    id: "newsletter",
    name: "Email Signup / Newsletter",
    group: "utility",
    groupLabel: "E. Forms & Blog",
    icon: "mail",
    description: "Customer email acquisition banner with customizable paddings and color scheme.",
    filePath: "sections/newsletter.liquid",
    schema: {
      name: "Email Signup / Newsletter",
      tag: "section",
      class: "section-newsletter",
      settings: [
        { "type": "checkbox", "id": "full_width", "label": "Full width", "default": true },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "default", "label": "Default" },
            { "value": "emerald", "label": "Emerald" },
            { "value": "dark", "label": "Dark" }
          ],
          "default": "emerald"
        },
        { "type": "range", "id": "padding_top", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Top padding", "default": 40 },
        { "type": "range", "id": "padding_bottom", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Bottom padding", "default": 40 }
      ],
      blocks: [
        { "type": "heading", "name": "Heading", "settings": [{ "type": "text", "id": "heading", "label": "Heading", "default": "Join the SellerHub Connoisseur Circle" }] },
        { "type": "subheading", "name": "Subheading", "settings": [{ "type": "text", "id": "subheading", "label": "Subheading", "default": "Receive exclusive limited bronze drop notices and festive VIP passkeys." }] },
        { "type": "email_form", "name": "Email Form", "limit": 1 }
      ],
      presets: [{ "name": "Email Signup / Newsletter" }]
    },
    liquid: `{% comment %}
  Newsletter Signup Section
{% endcomment %}
<section id="section-{{ section.id }}" class="w-full bg-slate-900 text-white py-12 px-4 text-center">
  <div class="max-w-xl mx-auto space-y-4">
    {% for block in section.blocks %}
      {% case block.type %}
        {% when 'heading' %}
          <h2 class="text-2xl sm:text-3xl font-black font-display">{{ block.settings.heading }}</h2>
        {% when 'subheading' %}
          <p class="text-xs text-slate-300">{{ block.settings.subheading }}</p>
        {% when 'email_form' %}
          <form class="flex flex-col sm:flex-row gap-2 max-w-md mx-auto pt-2">
            <input type="email" placeholder="Enter your email" required class="flex-1 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs focus:outline-none">
            <button type="submit" class="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs">Join Circle →</button>
          </form>
      {% endcase %}
    {% endfor %}
  </div>
</section>

{% schema %}
{
  "name": "Email Signup / Newsletter",
  "tag": "section",
  "class": "section-newsletter",
  "settings": [
    { "type": "checkbox", "id": "full_width", "label": "Full width", "default": true },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "default", "label": "Default" },
        { "value": "emerald", "label": "Emerald" },
        { "value": "dark", "label": "Dark" }
      ],
      "default": "emerald"
    },
    { "type": "range", "id": "padding_top", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Top padding", "default": 40 },
    { "type": "range", "id": "padding_bottom", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Bottom padding", "default": 40 }
  ],
  "blocks": [
    { "type": "heading", "name": "Heading", "settings": [{ "type": "text", "id": "heading", "label": "Heading", "default": "Join the SellerHub Connoisseur Circle" }] },
    { "type": "subheading", "name": "Subheading", "settings": [{ "type": "text", "id": "subheading", "label": "Subheading", "default": "Receive exclusive limited bronze drop notices and festive VIP passkeys." }] },
    { "type": "email_form", "name": "Email Form", "limit": 1 }
  ],
  "presets": [{ "name": "Email Signup / Newsletter" }]
}
{% endschema %}`
  },

  "contact-form": {
    id: "contact-form",
    name: "Contact Form",
    group: "utility",
    groupLabel: "E. Forms & Blog",
    icon: "contact_mail",
    description: "Inquiry and bespoke commission consultation form with phone, WhatsApp, and message fields.",
    filePath: "sections/contact-form.liquid",
    schema: {
      name: "Contact Form",
      tag: "section",
      class: "section-contact-form",
      settings: [
        { "type": "inline_richtext", "id": "heading", "label": "Heading", "default": "Direct Artisan Guild Consultation" },
        {
          "type": "select",
          "id": "heading_size",
          "label": "Heading size",
          "options": [
            { "value": "small", "label": "Small" },
            { "value": "medium", "label": "Medium" },
            { "value": "large", "label": "Large" }
          ],
          "default": "medium"
        },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "default", "label": "Default" },
            { "value": "card", "label": "Card Surface" }
          ],
          "default": "card"
        },
        { "type": "range", "id": "padding_top", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Top padding", "default": 32 },
        { "type": "range", "id": "padding_bottom", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Bottom padding", "default": 32 }
      ],
      presets: [{ "name": "Contact Form" }]
    },
    liquid: `{% comment %}
  Contact Form Section
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-xl mx-auto px-4 sm:px-6 py-12">
  <div class="p-6 sm:p-8 rounded-3xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xl space-y-4">
    <h3 class="text-xl font-bold font-display text-slate-900 dark:text-white">{{ section.settings.heading }}</h3>
    <form class="space-y-3 text-xs">
      <div class="grid grid-cols-2 gap-3">
        <input type="text" placeholder="Full Name" required class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
        <input type="tel" placeholder="WhatsApp Number" required class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white">
      </div>
      <textarea rows="4" placeholder="Inquire about custom temple idols, architectural brassware, or corporate bulk orders..." class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"></textarea>
      <button type="submit" class="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md">Submit Guild Inquiry →</button>
    </form>
  </div>
</section>

{% schema %}
{
  "name": "Contact Form",
  "tag": "section",
  "class": "section-contact-form",
  "settings": [
    { "type": "inline_richtext", "id": "heading", "label": "Heading", "default": "Direct Artisan Guild Consultation" },
    {
      "type": "select",
      "id": "heading_size",
      "label": "Heading size",
      "options": [
        { "value": "small", "label": "Small" },
        { "value": "medium", "label": "Medium" },
        { "value": "large", "label": "Large" }
      ],
      "default": "medium"
    },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "default", "label": "Default" },
        { "value": "card", "label": "Card Surface" }
      ],
      "default": "card"
    },
    { "type": "range", "id": "padding_top", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Top padding", "default": 32 },
    { "type": "range", "id": "padding_bottom", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Bottom padding", "default": 32 }
  ],
  "presets": [{ "name": "Contact Form" }]
}
{% endschema %}`
  },

  "featured-blog": {
    id: "featured-blog",
    name: "Blog Posts",
    group: "utility",
    groupLabel: "E. Forms & Blog",
    icon: "article",
    description: "Curated editorial journal entries and craft heritage stories with dates, author, and imagery.",
    filePath: "sections/featured-blog.liquid",
    schema: {
      name: "Blog Posts",
      tag: "section",
      class: "section-featured-blog",
      settings: [
        { "type": "blog", "id": "blog", "label": "Blog" },
        { "type": "range", "id": "post_limit", "min": 2, "max": 4, "step": 1, "label": "Number of blog posts to show", "default": 3 },
        { "type": "range", "id": "columns_desktop", "min": 1, "max": 4, "step": 1, "label": "Number of columns on desktop", "default": 3 },
        { "type": "checkbox", "id": "show_image", "label": "Show featured image", "default": true },
        { "type": "checkbox", "id": "show_date", "label": "Show date", "default": true },
        { "type": "checkbox", "id": "show_author", "label": "Show author", "default": true },
        { "type": "checkbox", "id": "show_view_all", "label": "Show 'View all' button", "default": true }
      ],
      presets: [{ "name": "Blog Posts" }]
    },
    liquid: `{% comment %}
  Featured Blog Posts
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6 py-12">
  <div class="flex items-center justify-between mb-6">
    <h2 class="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">Artisanal Chronicle & Stories</h2>
    {% if section.settings.show_view_all %}
      <a href="/blogs/news" class="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">View All Dispatches →</a>
    {% endif %}
  </div>

  <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
    <article class="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3">
      <div class="aspect-video rounded-xl overflow-hidden bg-slate-100">
        <img src="https://images.unsplash.com/photo-1590736704728-f4730bb30770?auto=format&fit=crop&w=600&q=80" class="w-full h-full object-cover" alt="Article">
      </div>
      <div class="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">HERITAGE DISPATCH • OCT 2026</div>
      <h3 class="font-bold text-sm text-slate-900 dark:text-white">The Secret Crucible: How Jaipur Brass Masters Achieve Heirloom Resonance</h3>
      <p class="text-xs text-slate-500">A journey into Johari Bazaar’s subterranean furnace lanes.</p>
    </article>
  </div>
</section>

{% schema %}
{
  "name": "Blog Posts",
  "tag": "section",
  "class": "section-featured-blog",
  "settings": [
    { "type": "blog", "id": "blog", "label": "Blog" },
    { "type": "range", "id": "post_limit", "min": 2, "max": 4, "step": 1, "label": "Number of blog posts to show", "default": 3 },
    { "type": "range", "id": "columns_desktop", "min": 1, "max": 4, "step": 1, "label": "Number of columns on desktop", "default": 3 },
    { "type": "checkbox", "id": "show_image", "label": "Show featured image", "default": true },
    { "type": "checkbox", "id": "show_date", "label": "Show date", "default": true },
    { "type": "checkbox", "id": "show_author", "label": "Show author", "default": true },
    { "type": "checkbox", "id": "show_view_all", "label": "Show 'View all' button", "default": true }
  ],
  "presets": [{ "name": "Blog Posts" }]
}
{% endschema %}`
  },

  "page": {
    id: "page",
    name: "Page Content",
    group: "utility",
    groupLabel: "E. Forms & Blog",
    icon: "description",
    description: "Embeds rich content directly from any custom storefront page (About, Story, Shipping Policies).",
    filePath: "sections/page.liquid",
    schema: {
      name: "Page Content",
      tag: "section",
      class: "section-page-content",
      settings: [
        { "type": "page", "id": "page", "label": "Page" },
        {
          "type": "select",
          "id": "heading_size",
          "label": "Heading size",
          "options": [
            { "value": "small", "label": "Small" },
            { "value": "medium", "label": "Medium" },
            { "value": "large", "label": "Large" }
          ],
          "default": "medium"
        },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "default", "label": "Default" },
            { "value": "subtle", "label": "Subtle" }
          ],
          "default": "default"
        }
      ],
      presets: [{ "name": "Page Content" }]
    },
    liquid: `{% comment %}
  Dynamic Page Content Embed
{% endcomment %}
<section id="section-{{ section.id }}" class="max-w-4xl mx-auto px-4 sm:px-6 py-12">
  <h1 class="text-3xl font-black font-display text-slate-900 dark:text-white mb-6">{{ page.title | default: 'Our Heritage & SellerHub Promise' }}</h1>
  <div class="prose dark:prose-invert text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
    {{ page.content | default: '<p>Direct trade connects Indian master artisans with connoisseurs globally without middleman deductions.</p>' }}
  </div>
</section>

{% schema %}
{
  "name": "Page Content",
  "tag": "section",
  "class": "section-page-content",
  "settings": [
    { "type": "page", "id": "page", "label": "Page" },
    {
      "type": "select",
      "id": "heading_size",
      "label": "Heading size",
      "options": [
        { "value": "small", "label": "Small" },
        { "value": "medium", "label": "Medium" },
        { "value": "large", "label": "Large" }
      ],
      "default": "medium"
    },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "default", "label": "Default" },
        { "value": "subtle", "label": "Subtle" }
      ],
      "default": "default"
    }
  ],
  "presets": [{ "name": "Page Content" }]
}
{% endschema %}`
  },

  "custom-liquid": {
    id: "custom-liquid",
    name: "Custom Liquid",
    group: "utility",
    groupLabel: "E. Forms & Blog",
    icon: "code",
    description: "Insert raw, unconstrained Liquid code, HTML widgets, and third-party script integrations.",
    filePath: "sections/custom-liquid.liquid",
    schema: {
      name: "Custom Liquid",
      tag: "section",
      class: "section-custom-liquid",
      settings: [
        { "type": "liquid", "id": "custom_liquid", "label": "Custom Liquid", "default": "<!-- Custom SellerHub Liquid Widget -->\n<div class='p-4 rounded-xl bg-emerald-500/10 text-emerald-600 font-mono text-xs'>SellerHub Liquid Node Active</div>" },
        {
          "type": "select",
          "id": "color_scheme",
          "label": "Color scheme",
          "options": [
            { "value": "default", "label": "Default" },
            { "value": "inverse", "label": "Inverse" }
          ],
          "default": "default"
        },
        { "type": "range", "id": "padding_top", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Top padding", "default": 20 },
        { "type": "range", "id": "padding_bottom", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Bottom padding", "default": 20 }
      ],
      presets: [{ "name": "Custom Liquid" }]
    },
    liquid: `{% comment %}
  Custom Liquid Section
{% endcomment %}
<div id="section-{{ section.id }}" class="max-w-7xl mx-auto px-4 sm:px-6" style="padding-top: {{ section.settings.padding_top }}px; padding-bottom: {{ section.settings.padding_bottom }}px;">
  {{ section.settings.custom_liquid }}
</div>

{% schema %}
{
  "name": "Custom Liquid",
  "tag": "section",
  "class": "section-custom-liquid",
  "settings": [
    { "type": "liquid", "id": "custom_liquid", "label": "Custom Liquid", "default": "<!-- Custom SellerHub Liquid Widget -->\n<div class='p-4 rounded-xl bg-emerald-500/10 text-emerald-600 font-mono text-xs'>SellerHub Liquid Node Active</div>" },
    {
      "type": "select",
      "id": "color_scheme",
      "label": "Color scheme",
      "options": [
        { "value": "default", "label": "Default" },
        { "value": "inverse", "label": "Inverse" }
      ],
      "default": "default"
    },
    { "type": "range", "id": "padding_top", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Top padding", "default": 20 },
    { "type": "range", "id": "padding_bottom", "min": 0, "max": 100, "step": 4, "unit": "px", "label": "Bottom padding", "default": 20 }
  ],
  "presets": [{ "name": "Custom Liquid" }]
}
{% endschema %}`
  },

  "apps": {
    id: "apps",
    name: "Apps Wrapper",
    group: "utility",
    groupLabel: "E. Forms & Blog",
    icon: "extension",
    description: "App block container for third-party widgets, WhatsApp chats, and AI shopping agents.",
    filePath: "sections/apps.liquid",
    schema: {
      name: "Apps Wrapper",
      tag: "section",
      class: "section-apps-wrapper",
      settings: [
        { "type": "checkbox", "id": "include_margins", "label": "Include section margins", "default": true }
      ],
      blocks: [
        { "type": "@app" }
      ],
      presets: [{ "name": "Apps Wrapper" }]
    },
    liquid: `{% comment %}
  Apps Wrapper Container
{% endcomment %}
<div id="section-{{ section.id }}" class="{% if section.settings.include_margins %}max-w-7xl mx-auto px-4 sm:px-6 my-6{% else %}w-full{% endif %}">
  {% for block in section.blocks %}
    {% render block %}
  {% endfor %}
</div>

{% schema %}
{
  "name": "Apps Wrapper",
  "tag": "section",
  "class": "section-apps-wrapper",
  "settings": [
    { "type": "checkbox", "id": "include_margins", "label": "Include section margins", "default": true }
  ],
  "blocks": [
    { "type": "@app" }
  ],
  "presets": [{ "name": "Apps Wrapper" }]
}
{% endschema %}`
  },

  "header-announcements": {
    id: "header-announcements",
    name: "Announcement Bar",
    group: "promotional",
    groupLabel: "Header & Announcements",
    icon: "campaign",
    description: "Multi-message scrolling ticker announcement bar with auto-rotation, custom colors, and links.",
    filePath: "sections/header-announcements.liquid",
    schema: {
      name: "Announcement Bar",
      tag: "aside",
      class: "announcement-bar-section",
      settings: [
        { "type": "range", "id": "speed", "min": 2, "max": 10, "default": 5, "unit": "sec", "label": "Scroll / Slide Speed (sec)" },
        { "type": "select", "id": "section_width", "label": "Section Width", "options": [{ "value": "page-width", "label": "Page Width" }, { "value": "full-width", "label": "Full Width" }], "default": "page-width" },
        { "type": "color", "id": "background_color", "label": "Background Color", "default": "#059669" },
        { "type": "color", "id": "text_color", "label": "Text Color", "default": "#ffffff" },
        { "type": "range", "id": "divider_width", "min": 0, "max": 5, "default": 1, "unit": "px", "label": "Bottom Divider Width" },
        { "type": "color", "id": "divider_color", "label": "Divider Color", "default": "#047857" },
        { "type": "range", "id": "padding_top", "min": 4, "max": 40, "default": 12, "unit": "px", "label": "Top Padding" },
        { "type": "range", "id": "padding_bottom", "min": 4, "max": 40, "default": 12, "unit": "px", "label": "Bottom Padding" }
      ],
      blocks: [
        {
          "type": "_announcement",
          "name": "Announcement Slide",
          "settings": [
            { "type": "inline_richtext", "id": "text", "label": "Announcement Text", "default": "🪔 Festive Utsav Live • Flat 15% OFF + Free Delivery Across Bharat" },
            { "type": "url", "id": "link", "label": "Destination Link", "default": "/store/artisancrafts" },
            { "type": "select", "id": "font_size", "label": "Font Size", "options": [{ "value": "11px", "label": "11px Compact" }, { "value": "13px", "label": "13px Standard" }, { "value": "15px", "label": "15px Prominent" }], "default": "13px" },
            { "type": "color", "id": "text_color", "label": "Custom Slide Color", "default": "" }
          ]
        }
      ],
      presets: [{ "name": "Announcement Bar" }]
    },
    liquid: `{% comment %}
  Header Announcement Bar Section
{% endcomment %}
<div id="section-{{ section.id }}" class="w-full text-center py-2 px-4 select-none" style="background-color: {{ section.settings.background_color | default: '#059669' }}; color: {{ section.settings.text_color | default: '#ffffff' }}; border-bottom: {{ section.settings.divider_width | default: 1 }}px solid {{ section.settings.divider_color | default: '#047857' }};">
  <div class="max-w-7xl mx-auto flex items-center justify-center text-xs font-semibold">
    {% for block in section.blocks %}
      <div id="block-{{ block.id }}" class="announcement-slide flex items-center gap-2">
        {% if block.settings.link != blank %}
          <a href="{{ block.settings.link }}" class="hover:underline flex items-center gap-1.5">
            <span>{{ block.settings.text | default: 'Welcome to our store' }}</span>
            <span class="material-symbols-outlined text-[13px]">arrow_forward</span>
          </a>
        {% else %}
          <span>{{ block.settings.text | default: 'Welcome to our store' }}</span>
        {% endif %}
      </div>
    {% endfor %}
  </div>
</div>`
  },

  "header": {
    id: "header",
    name: "Header & Navigation",
    group: "utility",
    groupLabel: "Header & Navigation",
    icon: "menu",
    description: "Main storefront header with logo upload, multi-tier navigation, search, and customer cart actions.",
    filePath: "sections/header.liquid",
    schema: {
      name: "Header",
      tag: "header",
      class: "header-section",
      settings: [
        { "type": "image_picker", "id": "logo", "label": "Store Logo Image", "default": "" },
        { "type": "image_picker", "id": "logo_inverse", "label": "Inverse Logo (Dark/Transparent Mode)", "default": "" },
        { "type": "range", "id": "logo_height", "min": 20, "max": 120, "default": 40, "unit": "px", "label": "Desktop Logo Height" },
        { "type": "range", "id": "logo_height_mobile", "min": 16, "max": 80, "default": 32, "unit": "px", "label": "Mobile Logo Height" },
        { "type": "select", "id": "logo_position", "label": "Logo Position", "options": [{ "value": "left", "label": "Left" }, { "value": "center", "label": "Center" }, { "value": "right", "label": "Right" }], "default": "left" },
        { "type": "link_list", "id": "menu", "label": "Navigation Menu", "default": "main-menu" },
        { "type": "select", "id": "menu_position", "label": "Menu Position", "options": [{ "value": "left", "label": "Left" }, { "value": "center", "label": "Center" }, { "value": "right", "label": "Right" }], "default": "left" },
        { "type": "checkbox", "id": "show_search", "label": "Show Predictive Search Icon", "default": true },
        { "type": "checkbox", "id": "show_country", "label": "Show Country / Currency Selector", "default": true },
        { "type": "select", "id": "enable_sticky_header", "label": "Sticky Header Mode", "options": [{ "value": "always", "label": "Always Sticky" }, { "value": "on_scroll_up", "label": "Sticky on Scroll Up" }, { "value": "never", "label": "Never Sticky" }], "default": "always" },
        { "type": "color", "id": "background_color_top", "label": "Header Background Color", "default": "#ffffff" },
        { "type": "color", "id": "text_color_top", "label": "Navigation Text Color", "default": "#0f172a" },
        { "type": "checkbox", "id": "enable_transparent_header_home", "label": "Transparent Header on Homepage", "default": false },
        { "type": "select", "id": "bubble_style", "label": "Cart Bubble Style", "options": [{ "value": "default", "label": "Default Round Pill" }, { "value": "custom", "label": "Custom Accent Bubble" }], "default": "default" },
        { "type": "color", "id": "bubble_background_color", "label": "Cart Bubble Background Color", "default": "#f59e0b" },
        { "type": "color", "id": "bubble_text_color", "label": "Cart Bubble Text Color", "default": "#0f172a" }
      ],
      blocks: [
        { "type": "header-logo", "name": "Store Logo" },
        { "type": "header-menu", "name": "Menu Links" }
      ],
      presets: [{ "name": "Header" }]
    },
    liquid: `{% comment %}
  Master Storefront Header Section
{% endcomment %}
<header id="section-{{ section.id }}" class="sticky top-0 z-40 w-full transition-all duration-300 border-b border-slate-200 dark:border-white/10" style="background-color: {{ section.settings.background_color_top | default: '#ffffff' }}; color: {{ section.settings.text_color_top | default: '#0f172a' }};">
  <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
    <div class="flex items-center gap-6">
      <a href="/store/{{ shop.permanent_domain | default: 'artisancrafts' }}" class="flex items-center gap-2.5">
        {% if section.settings.logo != blank %}
          <img src="{{ section.settings.logo }}" alt="{{ shop.name }}" style="height: {{ section.settings.logo_height | default: 40 }}px;" class="object-contain" />
        {% else %}
          <span class="text-xl font-black font-display tracking-tight">{{ shop.name | default: 'SellerHub Crafts' }}</span>
        {% endif %}
      </a>
      <nav class="hidden md:flex items-center gap-5 text-xs font-semibold">
        <a href="/" class="hover:text-emerald-600 transition-colors">Home</a>
        <a href="/catalog" class="hover:text-emerald-600 transition-colors">Catalog</a>
        <a href="/about" class="hover:text-emerald-600 transition-colors">About</a>
        <a href="/contact" class="hover:text-emerald-600 transition-colors">Contact</a>
      </nav>
    </div>
    <div class="flex items-center gap-3">
      {% if section.settings.show_search %}
        <button class="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer">
          <span class="material-symbols-outlined text-lg">search</span>
        </button>
      {% endif %}
      <button onclick="window.CartDrawer && window.CartDrawer.open()" class="relative p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1.5 cursor-pointer">
        <span class="material-symbols-outlined text-lg">shopping_bag</span>
        <span id="cart-count-badge" class="px-1.5 py-0.2 rounded-full text-[10px] font-mono text-white" style="background-color: {{ section.settings.bubble_background_color | default: '#059669' }}; color: {{ section.settings.bubble_text_color | default: '#ffffff' }};">0</span>
      </button>
    </div>
  </div>
</header>`
  },


  "customer-login": {
    id: "customer-login",
    name: "Customer Sign In Form",
    group: "utility",
    groupLabel: "Customer Accounts",
    icon: "login",
    description: "Customer sign-in with email, mobile phone OTP, Google 1-Tap, and demo account access.",
    filePath: "sections/main-login.liquid",
    schema: {
      name: "Customer Login",
      tag: "section",
      class: "customer-login-section",
      settings: [
        { "type": "text", "id": "title", "label": "Headline Title", "default": "Customer Sign In" },
        { "type": "text", "id": "subtitle", "label": "Subheading Description", "default": "Access your GI tag certificates, live Bharat OS tracking & sovereign rewards" },
        { "type": "checkbox", "id": "show_phone_otp", "label": "Enable Phone OTP Login", "default": true },
        { "type": "checkbox", "id": "show_email_password", "label": "Enable Email & Password Login", "default": true },
        { "type": "select", "id": "card_style", "label": "Card Visual Architecture", "options": [{ "value": "elevated", "label": "Elevated Modern (Drop Shadow)" }, { "value": "bordered", "label": "Bordered Flat" }, { "value": "glassmorphic", "label": "Glassmorphic Frosted" }], "default": "elevated" },
        { "type": "select", "id": "button_style", "label": "Submit Button Style", "options": [{ "value": "emerald_gradient", "label": "Emerald Gradient Pill" }, { "value": "royal_gold", "label": "Royal Gold SellerHub" }, { "value": "monochrome", "label": "Clean Monochrome Black" }], "default": "emerald_gradient" },
        { "type": "checkbox", "id": "show_register_link", "label": "Show Create Account Link", "default": true },
        { "type": "text", "id": "register_link_text", "label": "Create Account Link Text", "default": "Don't have an account? Create one now" }
      ],
      presets: [{ "name": "Customer Login Form" }]
    },
    liquid: `<section class="customer-login-container max-w-md mx-auto py-12 px-4">
      <h2>{{ section.settings.title }}</h2>
      <p>{{ section.settings.subtitle }}</p>
    </section>`
  },

  "customer-register": {
    id: "customer-register",
    name: "Customer Registration Form",
    group: "utility",
    groupLabel: "Customer Accounts",
    icon: "person_add",
    description: "New buyer registration form with OTP mobile verification and terms compliance.",
    filePath: "sections/main-register.liquid",
    schema: {
      name: "Customer Registration",
      tag: "section",
      class: "customer-register-section",
      settings: [
        { "type": "text", "id": "title", "label": "Headline Title", "default": "Create Customer Account" },
        { "type": "text", "id": "subtitle", "label": "Subheading Description", "default": "Join the sovereign artisan collective for zero-markup GI authenticated crafts" },
        { "type": "checkbox", "id": "require_phone", "label": "Require Mobile Number", "default": true },
        { "type": "checkbox", "id": "require_name", "label": "Require Full Name", "default": true },
        { "type": "checkbox", "id": "terms_checkbox", "label": "Require Terms of Service Agreement", "default": true },
        { "type": "text", "id": "terms_text", "label": "Terms of Service Agreement Text", "default": "I agree to the SellerHub Bharat OS Terms of Service and Privacy Policy" },
        { "type": "select", "id": "card_style", "label": "Card Visual Architecture", "options": [{ "value": "elevated", "label": "Elevated Modern (Drop Shadow)" }, { "value": "bordered", "label": "Bordered Flat" }, { "value": "glassmorphic", "label": "Glassmorphic Frosted" }], "default": "elevated" },
        { "type": "select", "id": "button_style", "label": "Submit Button Style", "options": [{ "value": "emerald_gradient", "label": "Emerald Gradient Pill" }, { "value": "royal_gold", "label": "Royal Gold SellerHub" }, { "value": "monochrome", "label": "Clean Monochrome Black" }], "default": "emerald_gradient" }
      ],
      presets: [{ "name": "Customer Registration Form" }]
    },
    liquid: `<section class="customer-register-container max-w-md mx-auto py-12 px-4">
      <h2>{{ section.settings.title }}</h2>
      <p>{{ section.settings.subtitle }}</p>
    </section>`
  },

  "footer": {
    id: "footer",
    name: "Modern Storefront Footer",
    group: "utility",
    groupLabel: "Footer & Trust",
    icon: "vertical_align_bottom",
    description: "Multi-column footer with newsletter capture, customer protection seals, copyright, and social links.",
    filePath: "sections/footer.liquid",
    schema: {
      name: "Footer",
      tag: "footer",
      class: "footer-section",
      settings: [
        { "type": "select", "id": "section_width", "label": "Section Width", "options": [{ "value": "page-width", "label": "Page Width" }, { "value": "full-width", "label": "Full Width" }], "default": "page-width" },
        { "type": "range", "id": "gap", "min": 8, "max": 60, "default": 24, "unit": "px", "label": "Column Gap" },
        { "type": "color", "id": "background_color", "label": "Background Color", "default": "#0c101d" },
        { "type": "color", "id": "text_color", "label": "Text Color", "default": "#94a3b8" },
        { "type": "range", "id": "padding_top", "min": 20, "max": 100, "default": 48, "unit": "px", "label": "Top Padding" },
        { "type": "range", "id": "padding_bottom", "min": 20, "max": 100, "default": 48, "unit": "px", "label": "Bottom Padding" },
        { "type": "text", "id": "copyright_text", "label": "Copyright Text", "default": "© 2026 SellerHub ArtisanCrafts. All rights reserved across Bharat." },
        { "type": "checkbox", "id": "show_gstin", "label": "Show GSTIN & Tax Compliance Seal", "default": true },
        { "type": "text", "id": "gstin_number", "label": "GSTIN Identification Number", "default": "08AABCT1332L1Z9" }
      ],
      blocks: [
        {
          "type": "menu",
          "name": "Menu Links Column",
          "settings": [
            { "type": "text", "id": "title", "label": "Column Heading", "default": "Quick Links" },
            { "type": "link_list", "id": "menu", "label": "Menu List", "default": "footer" }
          ]
        },
        {
          "type": "text",
          "name": "About Guild Text",
          "settings": [
            { "type": "text", "id": "heading", "label": "Heading", "default": "About SellerHub Guild" },
            { "type": "richtext", "id": "content", "label": "Guild Bio", "default": "<p>Hand-crafted GI certified Indian masterworks delivered directly from authentic artisan guilds with 0% intermediary commission.</p>" }
          ]
        },
        {
          "type": "email-signup",
          "name": "Newsletter Signup",
          "settings": [
            { "type": "text", "id": "heading", "label": "Heading", "default": "Join the SellerHub Guild" },
            { "type": "text", "id": "subtext", "label": "Subtext", "default": "Receive exclusive festive collections and artisan dispatches." },
            { "type": "text", "id": "button_label", "label": "Button Label", "default": "Subscribe →" }
          ]
        },
        {
          "type": "social-links",
          "name": "Social Media Channels",
          "settings": [
            { "type": "url", "id": "instagram_url", "label": "Instagram URL", "default": "https://instagram.com" },
            { "type": "url", "id": "facebook_url", "label": "Facebook URL", "default": "https://facebook.com" },
            { "type": "url", "id": "youtube_url", "label": "YouTube URL", "default": "https://youtube.com" },
            { "type": "url", "id": "twitter_url", "label": "X / Twitter URL", "default": "https://x.com" },
            { "type": "url", "id": "whatsapp_url", "label": "WhatsApp Channel URL", "default": "https://wa.me/919822334455" }
          ]
        }
      ],
      presets: [{ "name": "Footer" }]
    },
    liquid: `{% comment %}
  Master Storefront Footer Section
{% endcomment %}
<footer id="section-{{ section.id }}" class="border-t border-slate-200 dark:border-white/10" style="background-color: {{ section.settings.background_color | default: '#0c101d' }}; color: {{ section.settings.text_color | default: '#94a3b8' }}; padding-top: {{ section.settings.padding_top | default: 48 }}px; padding-bottom: {{ section.settings.padding_bottom | default: 48 }}px;">
  <div class="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
    <div class="space-y-3">
      <h4 class="text-sm font-bold text-slate-900 dark:text-white font-display">{{ shop.name | default: 'SellerHub Crafts' }}</h4>
      <p class="leading-relaxed">SellerHub Bharat D2C Commerce with direct UPI 0% fees and authentic GI-certified craftsmanship.</p>
      {% if section.settings.show_gstin %}
        <div class="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">GSTIN: {{ section.settings.gstin_number | default: '08AABCT1332L1Z9' }}</div>
      {% endif %}
    </div>
    {% for block in section.blocks %}
      <div id="block-{{ block.id }}" class="space-y-3">
        {% if block.type == 'menu' %}
          <h5 class="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">{{ block.settings.title }}</h5>
          <ul class="space-y-2">
            <li><a href="/catalog" class="hover:text-emerald-500 transition-colors">All Products</a></li>
            <li><a href="/about" class="hover:text-emerald-500 transition-colors">Our Story</a></li>
            <li><a href="/contact" class="hover:text-emerald-500 transition-colors">Guild Support</a></li>
          </ul>
        {% elsif block.type == 'email-signup' %}
          <h5 class="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">{{ block.settings.heading }}</h5>
          <p class="text-[11px]">{{ block.settings.subtext }}</p>
          <div class="flex gap-2">
            <input type="email" placeholder="Your email address" class="flex-1 px-3 py-2 text-xs rounded-xl bg-white/5 border border-white/10 text-white" />
            <button class="px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">{{ block.settings.button_label }}</button>
          </div>
        {% elsif block.type == 'social-links' %}
          <h5 class="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Connect Across Bharat</h5>
          <div class="flex items-center gap-3">
            {% if block.settings.instagram_url != blank %}<a href="{{ block.settings.instagram_url }}" target="_blank" class="w-8 h-8 rounded-lg bg-white/5 hover:bg-emerald-500/20 flex items-center justify-center text-emerald-400">📷</a>{% endif %}
            {% if block.settings.whatsapp_url != blank %}<a href="{{ block.settings.whatsapp_url }}" target="_blank" class="w-8 h-8 rounded-lg bg-white/5 hover:bg-emerald-500/20 flex items-center justify-center text-emerald-400">💬</a>{% endif %}
            {% if block.settings.youtube_url != blank %}<a href="{{ block.settings.youtube_url }}" target="_blank" class="w-8 h-8 rounded-lg bg-white/5 hover:bg-emerald-500/20 flex items-center justify-center text-emerald-400">▶️</a>{% endif %}
            {% if block.settings.facebook_url != blank %}<a href="{{ block.settings.facebook_url }}" target="_blank" class="w-8 h-8 rounded-lg bg-white/5 hover:bg-emerald-500/20 flex items-center justify-center text-emerald-400">📘</a>{% endif %}
          </div>
        {% endif %}
      </div>
    {% endfor %}
  </div>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 mt-12 pt-6 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] font-mono text-slate-500">
    <div>{{ section.settings.copyright_text }}</div>
    <div class="flex items-center gap-4">
      <span class="text-emerald-500 font-bold">● UPI 0% Fees Active</span>
      <span>Shiprocket & BlueDart Air Integrated</span>
    </div>
  </div>
</footer>`
  }
};


