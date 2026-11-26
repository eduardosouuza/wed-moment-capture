-- Fix: backfill subscription_id for existing events that have active subscriptions
-- Run this in Supabase SQL Editor

BEGIN;

-- For each user with active cakto subscription, update their events without subscription_id
UPDATE public.events e
SET 
  subscription_id = s.id,
  plan = s.plan_type,
  payment_status = 'paid',
  max_photos = CASE s.plan_type 
    WHEN 'basico' THEN 30 
    WHEN 'standard' THEN 300 
    ELSE 9999 END,
  max_videos = CASE s.plan_type 
    WHEN 'basico' THEN 0 
    WHEN 'standard' THEN 50 
    ELSE 9999 END
FROM public.subscriptions s
JOIN public.cakto_orders o ON o.subscription_id = s.id AND o.status = 'paid'
WHERE e.user_id = s.user_id
  AND e.subscription_id IS NULL
  AND s.status = 'active'
  AND (s.expires_at IS NULL OR s.expires_at > now())
  AND e.is_active;

-- Log results
DO $$
DECLARE
  updated_count integer;
BEGIN
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RAISE NOTICE 'Updated % events with subscription_id', updated_count;
END $$;

COMMIT;