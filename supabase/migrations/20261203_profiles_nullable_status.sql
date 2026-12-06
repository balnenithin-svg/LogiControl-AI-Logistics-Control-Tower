-- Add explicit profile account status without activating existing accounts.
-- Existing rows receive NULL and remain unverified until reviewed and assigned.
BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS status TEXT;

ALTER TABLE public.profiles
  ALTER COLUMN status DROP DEFAULT,
  ALTER COLUMN status DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_status_allowed_values'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_status_allowed_values
      CHECK (status IS NULL OR status IN ('Active', 'Inactive'))
      NOT VALID;
  END IF;
END
$$;

ALTER TABLE public.profiles
  VALIDATE CONSTRAINT profiles_status_allowed_values;

-- New Auth users start with a NULL profile status. Provisioning must explicitly
-- assign Active or Inactive after the Admin has chosen the status.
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

COMMIT;
