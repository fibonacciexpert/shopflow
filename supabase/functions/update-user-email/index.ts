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
      console.error('Auth error:', authError);
      throw new Error('Unauthorized');
    }

    // Get caller's role
    const { data: callerRoles } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', caller.id);

    const callerRole = callerRoles?.[0]?.role;

    console.log('Caller role:', callerRole);

    // Parse request body
    const { user_id, new_email } = await req.json();

    // Validate shop scope for managers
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
        throw new Error('You can only update emails for users in your assigned shops');
      }
    } else if (!['admin'].includes(callerRole)) {
      throw new Error('Insufficient permissions - only admin and manager can update emails');
    }

    // Validation
    if (!user_id || !new_email) {
      throw new Error('Missing required fields: user_id, new_email');
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(new_email)) {
      throw new Error('Invalid email format');
    }

    // Update user email using admin API
    console.log('Updating user email:', user_id, 'to:', new_email);
    const { data: authData, error: updateError } = await supabaseClient.auth.admin.updateUserById(
      user_id,
      {
        email: new_email,
        email_confirm: true, // Auto-confirm the new email
      }
    );

    if (updateError) {
      console.error('Error updating email:', updateError);
      throw updateError;
    }

    if (!authData.user) {
      throw new Error('Email update failed - no user returned');
    }

    console.log('Email updated successfully');

    return new Response(
      JSON.stringify({ 
        success: true, 
        user: authData.user,
        message: 'Email updated successfully'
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
