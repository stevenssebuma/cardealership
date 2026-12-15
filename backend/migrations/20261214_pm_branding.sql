-- Rename loyalty branding and the vehicle points column in existing databases.
DO $$
DECLARE
  has_legacy_column BOOLEAN;
  has_pm_column BOOLEAN;
BEGIN
  IF to_regclass('public.vehicles') IS NULL OR to_regclass('public.promotions') IS NULL THEN
    RAISE EXCEPTION 'PM branding migration requires the export operations schema';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'vehicles' AND column_name = 'bf_points'
  ), EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'vehicles' AND column_name = 'pm_points'
  ) INTO has_legacy_column, has_pm_column;

  IF has_legacy_column AND has_pm_column THEN
    RAISE EXCEPTION 'Both bf_points and pm_points exist; manual reconciliation is required';
  ELSIF has_legacy_column THEN
    ALTER TABLE public.vehicles RENAME COLUMN bf_points TO pm_points;
  ELSIF NOT has_pm_column THEN
    RAISE EXCEPTION 'Neither bf_points nor pm_points exists on public.vehicles';
  END IF;
END $$;

ALTER TABLE public.vehicles
  DROP CONSTRAINT IF EXISTS vehicles_seller_type_check,
  DROP CONSTRAINT IF EXISTS vehicles_bf_points_check,
  DROP CONSTRAINT IF EXISTS vehicles_pm_points_check;
ALTER TABLE public.promotions
  DROP CONSTRAINT IF EXISTS promotions_promo_type_check;

UPDATE public.vehicles SET seller_type = 'PM Stock' WHERE seller_type = 'BF Stock';
UPDATE public.promotions SET promo_type = 'PM Points Campaign' WHERE promo_type = 'BF Points Campaign';

ALTER TABLE public.vehicles
  ADD CONSTRAINT vehicles_seller_type_check
    CHECK (seller_type IN ('PM Stock', '3rd Party Seller', 'Prime Seller')),
  ADD CONSTRAINT vehicles_pm_points_check CHECK (pm_points >= 0);
ALTER TABLE public.promotions
  ADD CONSTRAINT promotions_promo_type_check
    CHECK (promo_type IN ('Discount', 'PM Points Campaign', 'Clearance'));
