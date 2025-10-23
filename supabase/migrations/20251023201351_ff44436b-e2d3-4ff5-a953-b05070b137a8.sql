-- Fix get_recent_login_history function with explicit type cast
DROP FUNCTION IF EXISTS public.get_recent_login_history(int);

CREATE OR REPLACE FUNCTION public.get_recent_login_history(limit_count int DEFAULT 50)
RETURNS TABLE (
  user_id uuid,
  user_email character varying(255),
  user_name character varying(255),
  login_time timestamptz,
  login_method text
) 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id as user_id,
    au.email as user_email,
    p.full_name::character varying(255) as user_name,
    au.last_sign_in_at as login_time,
    COALESCE(au.raw_app_meta_data->>'provider', 'email')::text as login_method
  FROM auth.users au
  JOIN public.profiles p ON p.id = au.id
  WHERE au.last_sign_in_at IS NOT NULL
  ORDER BY au.last_sign_in_at DESC
  LIMIT limit_count;
END;
$$;