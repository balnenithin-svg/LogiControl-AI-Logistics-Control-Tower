-- ============================================================
-- Supabase SQL Migration: Customer Notifications & Exception History
-- Migration: 20261029_customer_notifications.sql
--
-- Security Rules:
-- 1. SELECT: All authenticated logistics roles (admin, operations, dispatcher, customer_support)
-- 2. INSERT: admin and operations roles (controlled dispatch creation)
-- 3. UPDATE: admin and operations roles (status progression / simulation dispatch)
-- 4. DELETE: Strictly restricted to 'admin' role
--
-- Preserves existing tables, rows, indexes, and FK relationships with orders_logistics.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.customer_notifications (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_contact TEXT,
  exception_type TEXT NOT NULL,
  risk_level TEXT NOT NULL DEFAULT 'Medium',
  status TEXT NOT NULL DEFAULT 'Ready to Send' CHECK (status IN ('Draft', 'Ready to Send', 'Sent (Simulated)', 'Sent', 'Failed')),
  channel TEXT NOT NULL DEFAULT 'Email' CHECK (channel IN ('Email', 'SMS')),
  subject TEXT NOT NULL,
  message_body TEXT NOT NULL,
  sms_body TEXT,
  shipment_status TEXT NOT NULL,
  expected_delivery TEXT,
  carrier_or_mode TEXT,
  details TEXT,
  is_simulated BOOLEAN NOT NULL DEFAULT true,
  simulation_provider_info TEXT DEFAULT 'Simulated Gateway (LogiControl Internal Telemetry Dispatcher - No external provider connected)',
  source_module TEXT NOT NULL,
  grounding_data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  sent_at TIMESTAMPTZ,
  failure_reason TEXT
);

-- Performance & Lookup Indexes
CREATE INDEX IF NOT EXISTS idx_customer_notifications_order_id ON public.customer_notifications (order_id);
CREATE INDEX IF NOT EXISTS idx_customer_notifications_status ON public.customer_notifications (status);
CREATE INDEX IF NOT EXISTS idx_customer_notifications_exception_type ON public.customer_notifications (exception_type);
CREATE INDEX IF NOT EXISTS idx_customer_notifications_created_at ON public.customer_notifications (created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;

-- 1. SELECT Policy: Authenticated users with verified roles
DROP POLICY IF EXISTS "notifications_select_policy" ON public.customer_notifications;
CREATE POLICY "notifications_select_policy"
  ON public.customer_notifications FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

-- 2. INSERT Policy: Admin and Operations only
DROP POLICY IF EXISTS "notifications_insert_policy" ON public.customer_notifications;
CREATE POLICY "notifications_insert_policy"
  ON public.customer_notifications FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role('admin', 'operations'));

-- 3. UPDATE Policy: Admin and Operations only
DROP POLICY IF EXISTS "notifications_update_policy" ON public.customer_notifications;
CREATE POLICY "notifications_update_policy"
  ON public.customer_notifications FOR UPDATE
  TO authenticated
  USING (public.has_role('admin', 'operations'))
  WITH CHECK (public.has_role('admin', 'operations'));

-- 4. DELETE Policy: Admin only
DROP POLICY IF EXISTS "notifications_delete_policy" ON public.customer_notifications;
CREATE POLICY "notifications_delete_policy"
  ON public.customer_notifications FOR DELETE
  TO authenticated
  USING (public.has_role('admin'));
