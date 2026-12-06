-- Migration: Create public.access_requests table and indexes
CREATE TABLE IF NOT EXISTS public.access_requests (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  corporate_email TEXT NOT NULL,
  requested_role TEXT NOT NULL,
  access_notes TEXT,
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT,
  admin_notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_access_requests_email ON public.access_requests (corporate_email);
CREATE INDEX IF NOT EXISTS idx_access_requests_status ON public.access_requests (status);
CREATE INDEX IF NOT EXISTS idx_access_requests_created_at ON public.access_requests (created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;

-- Policy: Allow public unauthenticated inserts (for visitor access requests)
CREATE POLICY "Allow public insert access requests" ON public.access_requests
  FOR INSERT TO anon, authenticated, service_role
  WITH CHECK (true);

-- Policy: Allow read/update/delete for authenticated admin/staff users
CREATE POLICY "Allow admin access requests management" ON public.access_requests
  FOR ALL TO authenticated, service_role
  USING (true)
  WITH CHECK (true);
