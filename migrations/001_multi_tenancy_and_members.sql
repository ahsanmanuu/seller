-- =========================================================================
-- MIGRATION 001: MULTI-TENANCY FOUNDATION & STORE MEMBERSHIPS
-- =========================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. STORE MEMBERS TABLE (Role-Based Access Control)
CREATE TABLE IF NOT EXISTS public.store_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id TEXT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('owner', 'admin', 'staff', 'viewer')),
    permissions JSONB NOT NULL DEFAULT '{"catalog": true, "orders": true, "customers": false, "settings": false}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unq_store_user_membership UNIQUE (store_id, user_id)
);

-- Indexes for lightning-fast membership lookups
CREATE INDEX IF NOT EXISTS idx_store_members_store_id ON public.store_members(store_id);
CREATE INDEX IF NOT EXISTS idx_store_members_user_id ON public.store_members(user_id);
CREATE INDEX IF NOT EXISTS idx_store_members_active ON public.store_members(store_id, user_id, is_active);

-- Enable RLS on store_members
ALTER TABLE public.store_members ENABLE ROW LEVEL SECURITY;

-- 2. HELPER FUNCTIONS FOR SECURITY DEFINER RLS EVALUATION
-- Check if the current authenticated user belongs to a store with sufficient role
CREATE OR REPLACE FUNCTION public.is_store_member(check_store_id TEXT, minimum_role TEXT DEFAULT 'viewer')
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
    user_role TEXT;
    role_weight INT := 0;
    required_weight INT := 0;
BEGIN
    -- Unauthenticated users have no membership
    IF auth.uid() IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Map minimum role weight
    CASE minimum_role
        WHEN 'viewer' THEN required_weight := 1;
        WHEN 'staff'  THEN required_weight := 2;
        WHEN 'admin'  THEN required_weight := 3;
        WHEN 'owner'  THEN required_weight := 4;
        ELSE required_weight := 1;
    END CASE;

    -- Check direct store ownership first (super-owner)
    IF EXISTS (
        SELECT 1 FROM public.stores
        WHERE id = check_store_id AND owner_id = auth.uid()
    ) THEN
        RETURN TRUE;
    END IF;

    -- Check store_members table
    SELECT role INTO user_role
    FROM public.store_members
    WHERE store_id = check_store_id 
      AND user_id = auth.uid() 
      AND is_active = true;

    IF user_role IS NULL THEN
        RETURN FALSE;
    END IF;

    CASE user_role
        WHEN 'viewer' THEN role_weight := 1;
        WHEN 'staff'  THEN role_weight := 2;
        WHEN 'admin'  THEN role_weight := 3;
        WHEN 'owner'  THEN role_weight := 4;
        ELSE role_weight := 0;
    END CASE;

    RETURN role_weight >= required_weight;
END;
$$;

-- Helper to retrieve all store IDs the current user belongs to
CREATE OR REPLACE FUNCTION public.get_current_user_store_ids()
RETURNS TABLE (store_id TEXT)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT id AS store_id FROM public.stores WHERE owner_id = auth.uid()
    UNION
    SELECT store_id FROM public.store_members WHERE user_id = auth.uid() AND is_active = true;
$$;

-- 3. RLS POLICIES FOR STORE MEMBERS TABLE
CREATE POLICY "Store members can view their store team"
ON public.store_members FOR SELECT
USING (
    user_id = auth.uid() OR public.is_store_member(store_id, 'staff')
);

CREATE POLICY "Store owners and admins can invite or update members"
ON public.store_members FOR INSERT
WITH CHECK (
    public.is_store_member(store_id, 'admin')
);

CREATE POLICY "Store owners and admins can update members"
ON public.store_members FOR UPDATE
USING (
    public.is_store_member(store_id, 'admin')
)
WITH CHECK (
    public.is_store_member(store_id, 'admin')
);

CREATE POLICY "Only store owners can remove members"
ON public.store_members FOR DELETE
USING (
    public.is_store_member(store_id, 'owner')
);

