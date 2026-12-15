# Sovereign AI Blueprint Generation & Engine Configuration Guide

The **Sovereign AI Storefront Engine** transforms natural-language conversational answers into a strictly-validated, publication-ready `StoreBlueprint` schema. It supports deterministic **Mock AI**, **OpenAI (GPT-4o)**, **Anthropic (Claude 3.5 Sonnet)**, and **Local LLMs (Ollama / vLLM)**.

---

## 1. AI Provider Modes

Configure your preferred AI provider in `.env` via `AI_PROVIDER`:

```env
# Options: 'mock' | 'openai' | 'anthropic' | 'gemini' | 'local'
AI_PROVIDER="mock"
```

### Mode 1: Mock AI (Default & Deterministic)
- **Zero API keys required**: Completely functional out-of-the-box for offline local development, CI/CD testing, and benchmarking.
- **Speed**: Generates blueprints instantly (< 50ms).
- **Intake Synthesis**: Matches user category selection against pre-engineered artisan templates and overlays customized brand names, color palettes, slogans, and page structures.

### Mode 2: OpenAI (GPT-4o / GPT-4o-mini)
Configure in `.env`:
```env
AI_PROVIDER="openai"
OPENAI_API_KEY="sk-your-openai-api-key"
OPENAI_MODEL="gpt-4o"
```
Uses OpenAI's JSON mode (`response_format: { type: "json_object" }`) ensuring 100% syntactically valid JSON responses.

### Mode 3: Anthropic (Claude 3.5 Sonnet)
Configure in `.env`:
```env
AI_PROVIDER="anthropic"
ANTHROPIC_API_KEY="sk-ant-your-anthropic-key"
ANTHROPIC_MODEL="claude-3-5-sonnet-20241022"
```
Forces system-level strict JSON instruction with system prompt boundaries and token streaming.

### Mode 4: Local LLMs (Ollama / vLLM / LM Studio)
Configure in `.env`:
```env
AI_PROVIDER="local"
LOCAL_LLM_URL="http://localhost:11434/api/generate"
LOCAL_LLM_MODEL="llama3:8b"
```
Runs fully air-gapped on your local workstation or private GPU instance.

---

## 2. Structured Output & Schema Enforcement

The AI engine enforces the `StoreBlueprintSchema` validated by **Zod**. Every generated blueprint is strictly validated against:

```typescript
export interface StoreBlueprint {
  version: number;
  store: {
    id: string;
    name: string;
    slug: string;
    category: string;
    currency: string;
    description?: string;
    logoUrl?: string;
    contactEmail?: string;
    contactPhone?: string;
  };
  theme: {
    preset: string;
    colors: ThemeColors;
    typography: ThemeTypography;
    radius: ThemeRadius;
    spacing: ThemeSpacing;
    layout: ThemeLayout;
  };
  pages: PageModel[];
}
```

---

## 3. Self-Healing AI Repair Loop

If an external LLM returns malformed JSON, truncated markdown fences, or schema constraint violations, the built-in repair pipeline executes an autonomous recovery loop:

```
[Raw AI Output]
       │
       ▼
1. Extract Clean JSON (Strip ```json fences, trailing commas, comments)
       │
       ▼
2. Zod Schema Validation (StoreBlueprintSchema.safeParse)
       ├── Valid? ────────► [Return Validated Blueprint]
       │
       ▼ (Invalid)
3. Send Validation Errors back to AI with Repair Prompt
       │
       ▼
4. Retry (Up to 3 Autonomous Repair Attempts)
       ├── Fixed? ────────► [Return Validated Blueprint]
       │
       ▼ (Still Invalid after 3 attempts)
5. Activate Safe Category Fallback Template
```

---

## 4. Fallback Category Templates

The engine includes 10 handcrafted, verified category templates located in `lib/ai/fallback-templates.ts`:

| # | Category | Default Theme Preset | Primary Accent | Included Key Sections |
|---|---|---|---|---|
| 1 | **Fashion / Handloom** | `heritage-gold` | `#D4AF37` | Announcement, Hero, Lookbook, Product Grid, Testimonials |
| 2 | **Jewelry / Heirlooms** | `royal-velvet` | `#E0A96D` | Hallmarking Badge, Luxury Carousel, Curated Grids, Concierge |
| 3 | **Beauty / Ayurveda** | `botanical-sage` | `#10B981` | Organic Certification, Ingredient Showcase, Product Grid, FAQ |
| 4 | **Electronics** | `cyber-neon` | `#3B82F6` | Spec Comparison, Warranty Banner, Category Tiles, Fast Checkout |
| 5 | **Furniture & Decor** | `earthy-terracotta` | `#C25E34` | Shilpa Shastra Dimensions, Room Mockups, Artisan Profiles |
| 6 | **Grocery / Organics** | `verdant-green` | `#059669` | Farm Provenance, Nutritional Badges, Subscription Banner |
| 7 | **Fitness / Wellness** | `dynamic-amber` | `#F59E0B` | Transformation Grid, Equipment Grid, Trainer Testimonials |
| 8 | **Books / Manuscripts** | `antique-parchment` | `#8B5CF6` | Author Spotlight, Chapter Previews, Collector Editions |
| 9 | **Toys / Heritage Games**| `playful-festive` | `#EC4899` | Non-Toxic Safety Badge, Age Group Filter, Video Walkthrough |
| 10 | **General / Marketplace**| `sovereign-slate` | `#10B981` | Universal Mega-Menu, Trending Grid, Brand Story, Policies |

Every fallback template contains 5 fully-functional pages: **Home (`/`)**, **Shop (`/shop`)**, **Product Detail (`/product/:id`)**, **Cart (`/cart`)**, and **Contact (`/contact`)**.

