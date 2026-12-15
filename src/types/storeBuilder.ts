/**
 * AI Hybrid Storefront Builder: Types and Domain Contracts
 */

export type StorefrontTarget =
  | { kind: "home" }
  | { kind: "product"; productId: string }
  | { kind: "collection"; collectionId: string }
  | { kind: "page"; pageId: string; slug?: string }
  | { kind: "policy"; policyKey: "privacy" | "terms" | "refund" | "shipping" }
  | { kind: "cart" }
  | { kind: "checkout" }
  | { kind: "tracking"; orderId?: string }
  | { kind: "external"; href: string };

export interface BuilderReadinessItem {
  key: string;
  category: "catalog" | "payment" | "logistics" | "policy" | "domain";
  title: string;
  description: string;
  ready: boolean;
  isBlocking: boolean;
  actionLabel: string;
  actionRoute: string; // Deep link to existing seller dashboard settings page
}

export interface BuilderReadiness {
  isReadyToPublish: boolean;
  totalChecks: number;
  passedChecks: number;
  blockingIssuesCount: number;
  items: BuilderReadinessItem[];
}

export interface ProductBindingQuery {
  kind: "product" | "collection" | "asset";
  id?: string;
  limit?: number;
  sort?: "newest" | "bestseller" | "price_asc" | "price_desc";
  filterCategory?: string;
}

export interface SectionNode {
  id: string;
  component: string;
  componentVersion: number;
  title?: string;
  props: Record<string, any>;
  bindings?: Record<string, ProductBindingQuery>;
  styles?: {
    backgroundToken?: string;
    textAlignment?: "left" | "center" | "right";
    spacingToken?: "sectionSmall" | "sectionMedium" | "sectionLarge";
    colorScheme?: "light" | "dark" | "festive_gold" | "emerald";
    borderRadiusToken?: "none" | "small" | "medium" | "large" | "full";
  };
  responsive?: {
    mobile?: Record<string, any>;
    tablet?: Record<string, any>;
  };
  metadata?: {
    locked?: boolean;
    hidden?: boolean;
    isSystem?: boolean;
    generatedByAi?: boolean;
    lastModifiedBy?: string;
  };
}

export interface PageDocument {
  schemaVersion: number;
  page: {
    kind: "home" | "product" | "collection" | "page" | "contact" | "customers/login" | "customers/register" | "customers/account";
    slug: string;
    title: string;
  };
  seo: {
    title: string;
    description: string;
    socialImageAssetId?: string | null;
  };
  themeTokens?: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    surfaceColor: string;
    fontFamily: string;
  };
  sections: SectionNode[];
}

export interface SiteDocument {
  schemaVersion: number;
  storeId: string;
  siteName: string;
  themeTokens: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    surfaceColor: string;
    fontFamily: string;
    borderRadius: string;
  };
  navigation: Array<{
    id: string;
    label: string;
    target: StorefrontTarget;
  }>;
  pages: PageDocument[];
}

export interface PatchOperation {
  type:
    | "updateComponent"
    | "addSection"
    | "removeSection"
    | "reorderSections"
    | "updateThemeTokens"
    | "bindProduct"
    | "bindCollection"
    | "setNavigationTarget"
    | "createStaticPage";
  targetId?: string;
  changes?: Record<string, any>;
  sectionData?: SectionNode;
  newOrder?: string[];
  pageData?: Partial<PageDocument>;
}

export interface PatchProposal {
  id: string;
  baseVersion: number;
  summary: string;
  targetComponentId?: string;
  targetComponentName?: string;
  operations: PatchOperation[];
  beforePreview?: any;
  afterPreview?: any;
  status: "pending" | "applied" | "discarded";
  createdAt: string;
}

export interface BuilderProject {
  id: string;
  storeId: string;
  createdBy: string;
  name: string;
  status: "draft" | "building" | "published";
  draftSettings: {
    activeThemeId?: string;
    themeTokens?: Record<string, string>;
  };
  draftVersion: number;
  publishedRevisionId?: string | null;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
}

export interface BuilderPage {
  id: string;
  projectId: string;
  slug: string;
  pageKind: string;
  title: string;
  document: PageDocument;
  version: number;
  sortOrder: number;
  isSystem: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface BuilderRevision {
  id: string;
  projectId: string;
  storeId: string;
  parentRevisionId?: string | null;
  source: "visual_edit" | "ai_patch" | "code_edit" | "template_import" | "publish";
  changeSummary: string;
  contentHash: string;
  siteManifest: SiteDocument;
  referencedAssetIds: string[];
  author: string;
  createdAt: string;
}

export interface BuilderAsset {
  id: string;
  storeId: string;
  projectId: string;
  fileName: string;
  fileKey: string;
  publicUrl?: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  altText: string;
  assetType: "image" | "video" | "logo" | "icon" | "document";
  provenance: "uploaded" | "ai_generated";
  generationPrompt?: string;
  isPublished: boolean;
  createdAt: string;
}

export interface BuilderTemplate {
  id: string;
  storeId: string;
  name: string;
  templateType: "section" | "page" | "site";
  category: string;
  data: any;
  thumbnailUrl?: string;
  createdAt: string;
}

export interface BuilderMemory {
  id: string;
  storeId: string;
  key: string;
  value: string;
  category: "brand_voice" | "preferred_colors" | "preferred_fonts" | "target_audience" | "layout_rule";
  createdAt: string;
}

export interface BuilderConversation {
  id: string;
  projectId: string;
  storeId: string;
  activePageId?: string;
  createdAt: string;
}

export interface BuilderMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  content: string;
  selectedComponentId?: string;
  patchProposal?: PatchProposal;
  toolInvocations?: any[];
  createdAt: string;
}

export interface BuilderCodeArtifact {
  id: string;
  projectId: string;
  revisionId: string;
  filePath: string;
  fileContent: string;
  isOverride: boolean;
  codeHash: string;
  createdAt: string;
}

export interface BuilderBuild {
  id: string;
  projectId: string;
  revisionId: string;
  status: "pending" | "compiling" | "success" | "failed";
  compilerVersion: string;
  artifactHash?: string;
  sanitizedLogs: string;
  createdAt: string;
  completedAt?: string;
}

export interface ComponentDefinition {
  type: string;
  version: number;
  name: string;
  category: "layout" | "content" | "commerce" | "social" | "trust";
  icon: string;
  description: string;
  isProtectedCommerce?: boolean;
  defaultProps: Record<string, any>;
  propsSchema: Array<{
    id: string;
    label: string;
    type: "text" | "textarea" | "select" | "checkbox" | "color" | "range" | "image_picker" | "link";
    options?: Array<{ value: string; label: string }>;
    default?: any;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
  }>;
  supportedBindings: Array<"product" | "collection" | "asset">;
  renderLiquid: (node: SectionNode, storeContext: any) => string;
}

export type AIProvider =
  | 'gemini'
  | 'nvidia'
  | 'openrouter'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'deepseek'
  | 'mistral'
  | 'ollama';

export interface StoreBuilderAIConfig {
  id: string;
  storeId: string;
  provider: AIProvider;
  apiKey: string;
  selectedModel: string;
  temperature?: number;
  customEndpoint?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}


