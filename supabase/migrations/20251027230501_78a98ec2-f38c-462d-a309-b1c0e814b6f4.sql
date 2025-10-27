-- Fix security definer view warning by enabling SECURITY INVOKER mode
-- This ensures the view respects RLS policies of the querying user

ALTER VIEW sales_profit_view SET (security_invoker = on);