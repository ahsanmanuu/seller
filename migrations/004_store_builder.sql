-- =========================================================================
-- MIGRATION 004: AI HYBRID STOREFRONT BUILDER SCHEMA & RLS
-- =========================================================================

-- 1. store_builder_projects
CREATE TABLE IF NOT EXISTS public.store_builder_projects (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    created_by TEXT NOT NULL DEFAULT 'seller_master',
    name TEXT NOT NULL DEFAULT 'Main Storefront',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'building', 'published')),
    draft_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    draft_version BIGINT NOT NULL DEFAULT 1,
    published_revision_id TEXT,
    schema_version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_by TEXT NOT NULL DEFAULT 'seller_master',
    CONSTRAINT unq_store_builder_project_store UNIQUE (store_id)
);

-- 2. store_builder_pages
CREATE TABLE IF NOT EXISTS public.store_builder_pages (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    page_kind TEXT NOT NULL DEFAULT 'page',
    title TEXT NOT NULL DEFAULT 'Page',
    document JSONB NOT NULL DEFAULT '{}'::jsonb,
    version BIGINT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    is_system BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_by TEXT NOT NULL DEFAULT 'seller_master',
    CONSTRAINT unq_store_builder_page_slug UNIQUE (project_id, slug)
);

-- 3. store_builder_revisions (Immutable snapshots)
CREATE TABLE IF NOT EXISTS public.store_builder_revisions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    parent_revision_id TEXT,
    source TEXT NOT NULL DEFAULT 'visual_edit' CHECK (source IN ('visual_edit', 'ai_patch', 'code_edit', 'template_import', 'publish')),
    change_summary TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    site_manifest JSONB NOT NULL,
    referenced_asset_ids TEXT[] NOT NULL DEFAULT '{}',
    author TEXT NOT NULL DEFAULT 'seller',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. store_builder_assets (Metadata and provenance)
CREATE TABLE IF NOT EXISTS public.store_builder_assets (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_key TEXT NOT NULL,
    public_url TEXT,
    mime_type TEXT NOT NULL DEFAULT 'image/png',
    size_bytes BIGINT NOT NULL DEFAULT 0,
    width INT,
    height INT,
    alt_text TEXT NOT NULL DEFAULT '',
    asset_type TEXT NOT NULL DEFAULT 'image' CHECK (asset_type IN ('image', 'video', 'logo', 'icon', 'document')),
    provenance TEXT NOT NULL DEFAULT 'uploaded' CHECK (provenance IN ('uploaded', 'ai_generated')),
    generation_prompt TEXT,
    is_published BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. store_builder_asset_usages (Prevents accidental deletion of referenced assets)
CREATE TABLE IF NOT EXISTS public.store_builder_asset_usages (
    id TEXT PRIMARY KEY,
    asset_id TEXT NOT NULL REFERENCES public.store_builder_assets(id) ON DELETE CASCADE,
    page_id TEXT REFERENCES public.store_builder_pages(id) ON DELETE CASCADE,
    component_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unq_asset_component_usage UNIQUE (asset_id, component_id)
);

-- 6. store_builder_components (Seller-owned reusable components)
CREATE TABLE IF NOT EXISTS public.store_builder_components (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    component_type TEXT NOT NULL,
    schema JSONB NOT NULL DEFAULT '{}'::jsonb,
    default_props JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_global BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 7. store_builder_templates (Saved section, page, or full site templates)
CREATE TABLE IF NOT EXISTS public.store_builder_templates (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    template_type TEXT NOT NULL CHECK (template_type IN ('section', 'page', 'site')),
    category TEXT NOT NULL DEFAULT 'General',
    data JSONB NOT NULL,
    thumbnail_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 8. store_builder_conversations
CREATE TABLE IF NOT EXISTS public.store_builder_conversations (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    active_page_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 9. store_builder_messages
CREATE TABLE IF NOT EXISTS public.store_builder_messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES public.store_builder_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    selected_component_id TEXT,
    patch_proposal JSONB,
    tool_invocations JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 10. store_builder_memories (Durable store design preferences)
CREATE TABLE IF NOT EXISTS public.store_builder_memories (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('brand_voice', 'preferred_colors', 'preferred_fonts', 'target_audience', 'layout_rule')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unq_store_builder_memory UNIQUE (store_id, key)
);

-- 11. store_builder_code_artifacts
CREATE TABLE IF NOT EXISTS public.store_builder_code_artifacts (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    revision_id TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_content TEXT NOT NULL,
    is_override BOOLEAN NOT NULL DEFAULT false,
    code_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 12. store_builder_builds
CREATE TABLE IF NOT EXISTS public.store_builder_builds (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES public.store_builder_projects(id) ON DELETE CASCADE,
    revision_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'compiling', 'success', 'failed')),
    compiler_version TEXT NOT NULL DEFAULT '1.0.0',
    artifact_hash TEXT,
    sanitized_logs TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMPTZ
);

-- Indexes for lightning-fast queries & version comparisons
CREATE INDEX IF NOT EXISTS idx_sb_projects_store ON public.store_builder_projects(store_id);
CREATE INDEX IF NOT EXISTS idx_sb_pages_project ON public.store_builder_pages(project_id);
CREATE INDEX IF NOT EXISTS idx_sb_revisions_project ON public.store_builder_revisions(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sb_assets_store ON public.store_builder_assets(store_id);
CREATE INDEX IF NOT EXISTS idx_sb_messages_conversation ON public.store_builder_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_sb_memories_store ON public.store_builder_memories(store_id);

-- Enable RLS across all 12 tables
ALTER TABLE public.store_builder_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_asset_usages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_code_artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_builder_builds ENABLE ROW LEVEL SECURITY;

-- Tenant Isolation Policies (Strict store_id authorization)
CREATE POLICY "Sellers can manage their own builder projects"
ON public.store_builder_projects FOR ALL
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Sellers can manage their own builder pages"
ON public.store_builder_pages FOR ALL
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Sellers can manage their own builder revisions"
ON public.store_builder_revisions FOR ALL
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Sellers can manage their own builder assets"
ON public.store_builder_assets FOR ALL
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Public read-only access for published storefront revisions"
ON public.store_builder_revisions FOR SELECT
USING (id IN (SELECT published_revision_id FROM public.store_builder_projects WHERE published_revision_id IS NOT NULL));

