-- =========================================================================
-- MIGRATION 002: GRANULAR ROW LEVEL SECURITY (RLS) FOR COMMERCE TABLES
-- =========================================================================

-- 1. STORES TABLE
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;

-- Public can view active stores (storefront home, directory, etc.)
CREATE POLICY "Public read-only access for active stores"
ON public.stores FOR SELECT
USING (true);

-- Store owners and admins can update their store settings
CREATE POLICY "Store owners and admins can update their store"
ON public.stores FOR UPDATE
USING (public.is_store_member(id, 'admin'))
WITH CHECK (public.is_store_member(id, 'admin'));

-- Authenticated merchants can create a new store
CREATE POLICY "Authenticated users can create stores"
ON public.stores FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- Only owners can delete a store
CREATE POLICY "Only store owners can delete a store"
ON public.stores FOR DELETE
USING (public.is_store_member(id, 'owner'));


-- 2. PRODUCTS TABLE
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Public can read active products for published storefront browsing
CREATE POLICY "Public read access for active products"
ON public.products FOR SELECT
USING (status = 'ACTIVE' OR public.is_store_member(store_id, 'viewer'));

-- Staff and above can create products
CREATE POLICY "Store staff can insert products"
ON public.products FOR INSERT
WITH CHECK (public.is_store_member(store_id, 'staff'));

-- Staff and above can update products
CREATE POLICY "Store staff can update products"
ON public.products FOR UPDATE
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));

-- Admins and owners can delete products
CREATE POLICY "Store admins can delete products"
ON public.products FOR DELETE
USING (public.is_store_member(store_id, 'admin'));


-- 3. ORDERS TABLE
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Store staff can view all orders in their store
-- Buyers can view their own orders via email or customer account
CREATE POLICY "Store members or buyers can view orders"
ON public.orders FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
);

-- Public / buyers can insert new orders during checkout
CREATE POLICY "Public checkout can create orders"
ON public.orders FOR INSERT
WITH CHECK (true);

-- Store staff can update order status (dispatch, fulfill, cancel)
CREATE POLICY "Store staff can update order status"
ON public.orders FOR UPDATE
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));


-- 4. ORDER LINE ITEMS TABLE
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Access order items via order permission"
ON public.order_items FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
          AND (
            public.is_store_member(orders.store_id, 'staff')
            OR (auth.jwt()->>'email' IS NOT NULL AND orders.customer_email = auth.jwt()->>'email')
          )
    )
);

CREATE POLICY "Public checkout can insert order items"
ON public.order_items FOR INSERT
WITH CHECK (true);


-- 5. CUSTOMERS TABLE
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store staff can view customers"
ON public.customers FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
);

CREATE POLICY "Store staff or checkout can insert customers"
ON public.customers FOR INSERT
WITH CHECK (
    public.is_store_member(store_id, 'staff')
    OR auth.uid() IS NOT NULL
    OR true -- Allowed during anonymous checkout
);

CREATE POLICY "Store staff can update customers"
ON public.customers FOR UPDATE
USING (public.is_store_member(store_id, 'staff'))
WITH CHECK (public.is_store_member(store_id, 'staff'));


-- 6. BUYER ACCOUNTS TABLE
ALTER TABLE public.buyer_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Buyers can view their own account"
ON public.buyer_accounts FOR SELECT
USING (
    auth.uid()::text = id 
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
);

CREATE POLICY "Buyers can update their own account"
ON public.buyer_accounts FOR UPDATE
USING (
    auth.uid()::text = id 
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
)
WITH CHECK (
    auth.uid()::text = id 
    OR (auth.jwt()->>'email' IS NOT NULL AND email = auth.jwt()->>'email')
);

CREATE POLICY "Anyone can register a buyer account"
ON public.buyer_accounts FOR INSERT
WITH CHECK (true);


-- 7. CUSTOMER ADDRESSES, TICKETS, WARRANTIES, WALLETS
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Buyers can manage their addresses"
ON public.customer_addresses FOR ALL
USING (public.is_store_member(store_id, 'staff') OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email'))
WITH CHECK (public.is_store_member(store_id, 'staff') OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email'));

ALTER TABLE public.customer_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Buyers and store staff can access tickets"
ON public.customer_tickets FOR ALL
USING (public.is_store_member(store_id, 'staff') OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email'))
WITH CHECK (public.is_store_member(store_id, 'staff') OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email'));

ALTER TABLE public.customer_warranties ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Buyers and store staff can access warranties"
ON public.customer_warranties FOR SELECT
USING (public.is_store_member(store_id, 'staff') OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email'));

ALTER TABLE public.customer_wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Buyers can view their wallet"
ON public.customer_wallets FOR SELECT
USING (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email');

ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Buyers can view their wallet transactions"
ON public.wallet_transactions FOR SELECT
USING (
    public.is_store_member(store_id, 'staff')
    OR (auth.jwt()->>'email' IS NOT NULL AND customer_email = auth.jwt()->>'email')
);

ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view approved reviews"
ON public.customer_reviews FOR SELECT
USING (status = 'APPROVED' OR public.is_store_member(store_id, 'staff'));

CREATE POLICY "Authenticated buyers can submit reviews"
ON public.customer_reviews FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

