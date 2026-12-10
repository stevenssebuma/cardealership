BEGIN;

ALTER TABLE public.cars
  ADD COLUMN IF NOT EXISTS vehicle_details JSONB NOT NULL DEFAULT '{}'::jsonb;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cars_vehicle_details_object_check'
      AND conrelid = 'public.cars'::regclass
  ) THEN
    ALTER TABLE public.cars
      ADD CONSTRAINT cars_vehicle_details_object_check
      CHECK (jsonb_typeof(vehicle_details) = 'object');
  END IF;
END $$;

COMMIT;
