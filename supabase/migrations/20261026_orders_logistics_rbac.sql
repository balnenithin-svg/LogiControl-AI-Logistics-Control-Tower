-- ============================================================
-- Supabase SQL Migration: Strict Admin-Only Writes for orders_logistics
-- Migration: 20261026_orders_logistics_rbac.sql
--
-- Security Rules:
-- 1. SELECT: All authenticated roles (admin, operations, dispatcher, customer_support)
-- 2. INSERT: Strictly restricted to 'admin' role
-- 3. UPDATE: Strictly restricted to 'admin' role
-- 4. DELETE: Strictly restricted to 'admin' role
--
-- Preserves existing table, rows, indexes, and FK relationships with monitors_logistics.
-- ============================================================

-- Ensure Row Level Security is active
ALTER TABLE public.orders_logistics ENABLE ROW LEVEL SECURITY;

-- 1. Select Policy: Authenticated users with valid enterprise roles
DROP POLICY IF EXISTS "orders_select_policy" ON public.orders_logistics;
CREATE POLICY "orders_select_policy"
  ON public.orders_logistics FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

-- 2. Insert Policy: Admin-only creation
DROP POLICY IF EXISTS "orders_insert_policy" ON public.orders_logistics;
CREATE POLICY "orders_insert_policy"
  ON public.orders_logistics FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role('admin'));

-- 3. Update Policy: Admin-only modification
DROP POLICY IF EXISTS "orders_update_policy" ON public.orders_logistics;
CREATE POLICY "orders_update_policy"
  ON public.orders_logistics FOR UPDATE
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

-- 4. Delete Policy: Admin-only removal
DROP POLICY IF EXISTS "orders_delete_policy" ON public.orders_logistics;
CREATE POLICY "orders_delete_policy"
  ON public.orders_logistics FOR DELETE
  TO authenticated
  USING (public.has_role('admin'));
