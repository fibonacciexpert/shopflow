import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Get the caller's auth token
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    // Verify caller's identity
    const token = authHeader.replace('Bearer ', '');
    const { data: { user: caller }, error: authError } = await supabaseClient.auth.getUser(token);
    
    if (authError || !caller) {
      throw new Error('Unauthorized');
    }

    // Get caller's role
    const { data: callerRoles } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', caller.id);

    const callerRole = callerRoles?.[0]?.role;

    // Parse request body
    const { user_id } = await req.json();

    if (!user_id) {
      throw new Error('Missing required field: user_id');
    }

    // Validate shop scope for managers and shop_managers
    if (callerRole === 'manager') {
      // Get manager's assigned shops
      const { data: managerShops } = await supabaseClient
        .from('shop_managers')
        .select('shop_id')
        .eq('manager_id', caller.id);
      
      // Get target user's shop
      const { data: targetUser } = await supabaseClient
        .from('profiles')
        .select('shop_id')
        .eq('id', user_id)
        .single();
      
      // Verify manager has access to this shop
      const hasAccess = managerShops?.some(s => s.shop_id === targetUser?.shop_id);
      
      if (!hasAccess) {
        throw new Error('You can only view emails for users in your assigned shops');
      }
    } else if (callerRole === 'shop_manager') {
      // Get caller's shop
      const { data: callerProfile } = await supabaseClient
        .from('profiles')
        .select('shop_id')
        .eq('id', caller.id)
        .single();
      
      // Get target user's shop
      const { data: targetUser } = await supabaseClient
        .from('profiles')
        .select('shop_id')
        .eq('id', user_id)
        .single();
      
      // Verify same shop
      if (callerProfile?.shop_id !== targetUser?.shop_id) {
        throw new Error('You can only view emails for users in your shop');
      }
    } else if (!['admin'].includes(callerRole)) {
      throw new Error('Insufficient permissions');
    }

    // Get user email using admin API
    const { data: { user }, error: getUserError } = await supabaseClient.auth.admin.getUserById(user_id);

    if (getUserError) {
      throw getUserError;
    }

    if (!user) {
      throw new Error('User not found');
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        email: user.email
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Edge function error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: errorMessage 
      }),
      { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
