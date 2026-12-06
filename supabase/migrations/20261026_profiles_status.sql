-- ============================================================
-- Supabase SQL Migration: Add Status Column & RBAC Enforcement to public.profiles
-- Migration: 20261026_profiles_status.sql
-- ============================================================

-- 1. Ensure nullable status column exists with a check constraint.
-- Existing accounts remain unverified (NULL) until an administrator reviews them.
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS status TEXT
  CHECK (status IS NULL OR status IN ('Active', 'Inactive'));

-- 2. Create index on role and status for performant auth & session validation
CREATE INDEX IF NOT EXISTS idx_profiles_role_status ON public.profiles (role, status);

-- 3. Update security helper to also verify active status
CREATE OR REPLACE FUNCTION public.has_active_role(VARIADIC allowed_roles TEXT[])
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.role = ANY(allowed_roles)
      AND profiles.status = 'Active'
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- 4. New Auth users remain unverified until trusted provisioning assigns a status.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'customer_support'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = COALESCE(EXCLUDED.full_name, profiles.full_name);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Strict profile update rules trigger preventing non-admins from altering role or status
CREATE OR REPLACE FUNCTION public.enforce_profile_update_rules()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'admin' AND status = 'Active'
  ) THEN
    -- Forbid modification of security-sensitive attributes
    IF NEW.role <> OLD.role THEN
      RAISE EXCEPTION 'Unauthorized: Only active Administrators may change user roles.';
    END IF;
    IF NEW.status <> OLD.status THEN
      RAISE EXCEPTION 'Unauthorized: Only active Administrators may change user account status.';
    END IF;
    IF NEW.email <> OLD.email THEN
      RAISE EXCEPTION 'Unauthorized: Users cannot change their registered primary email directly.';
    END IF;
    IF NEW.id <> OLD.id THEN
      RAISE EXCEPTION 'Unauthorized: Profile ID cannot be altered.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_enforce_profile_update_rules ON public.profiles;
CREATE TRIGGER trg_enforce_profile_update_rules
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_update_rules();
