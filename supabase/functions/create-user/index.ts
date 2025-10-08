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

    // Get caller's role and shop
    const { data: callerRoles } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', caller.id);

    const { data: callerProfile } = await supabaseClient
      .from('profiles')
      .select('shop_id')
      .eq('id', caller.id)
      .single();

    const callerRole = callerRoles?.[0]?.role;
    const callerShopId = callerProfile?.shop_id;

    console.log('Caller role:', callerRole, 'Caller shop:', callerShopId);

    // Check if caller has permission to create users
    if (!['admin', 'manager', 'shop_manager'].includes(callerRole)) {
      throw new Error('Insufficient permissions');
    }

    // Parse request body
    const { email, password, full_name, phone, role, shop_id } = await req.json();

    // Validation
    if (!email || !password || !full_name) {
      throw new Error('Missing required fields: email, password, full_name');
    }

    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters');
    }

    // Role-based restrictions
    if (callerRole === 'shop_manager') {
      // Shop managers can only create users for their own shop
      if (shop_id !== callerShopId) {
        throw new Error('Shop managers can only create users for their assigned shop');
      }
      
      // Shop managers cannot create admins or managers
      if (['admin', 'manager'].includes(role)) {
        throw new Error('Shop managers cannot create admin or manager roles');
      }
    }

    // Create user with admin API
    console.log('Creating user:', email);
    const { data: authData, error: createError } = await supabaseClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name,
        phone,
      },
    });

    if (createError) {
      console.error('Error creating user:', createError);
      throw createError;
    }

    if (!authData.user) {
      throw new Error('User creation failed - no user returned');
    }

    console.log('User created:', authData.user.id);

    // Update profile with shop_id
    const { error: profileError } = await supabaseClient
      .from('profiles')
      .update({ shop_id: shop_id === 'none' ? null : shop_id })
      .eq('id', authData.user.id);

    if (profileError) {
      console.error('Error updating profile:', profileError);
    }

    // Update user role
    const { error: roleError } = await supabaseClient
      .from('user_roles')
      .update({ role })
      .eq('user_id', authData.user.id);

    if (roleError) {
      console.error('Error updating role:', roleError);
    }

    console.log('User setup complete');

    return new Response(
      JSON.stringify({ 
        success: true, 
        user: authData.user,
        message: 'User created successfully'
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
