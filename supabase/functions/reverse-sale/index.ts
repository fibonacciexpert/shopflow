import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Authenticate user
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      console.error('[reverse-sale] Authentication failed:', authError);
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Parse request
    const { sale_id, reason } = await req.json();

    if (!sale_id) {
      return new Response(JSON.stringify({ error: 'sale_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`[reverse-sale] User ${user.id} reversing sale ${sale_id}`);

    // Get user role
    const { data: roles, error: roleError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    if (roleError || !roles || roles.length === 0) {
      console.error('[reverse-sale] Failed to fetch user role:', roleError);
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userRole = roles[0].role;

    // Authorization check
    if (userRole === 'shop_manager') {
      // Shop managers can only reverse sales from their shop
      const { data: sale, error: saleError } = await supabase
        .from('sales')
        .select('shop_id')
        .eq('id', sale_id)
        .single();

      if (saleError || !sale) {
        console.error('[reverse-sale] Sale not found:', saleError);
        return new Response(JSON.stringify({ error: 'Sale not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('shop_id')
        .eq('id', user.id)
        .single();

      if (profileError || !profile) {
        console.error('[reverse-sale] Profile not found:', profileError);
        return new Response(JSON.stringify({ error: 'Profile not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (sale.shop_id !== profile.shop_id) {
        console.error(`[reverse-sale] Shop manager ${user.id} attempted to reverse sale from different shop`);
        return new Response(JSON.stringify({ error: 'Unauthorized: Sale belongs to different shop' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    } else if (!['admin', 'manager'].includes(userRole)) {
      console.error(`[reverse-sale] User ${user.id} with role ${userRole} not authorized`);
      return new Response(JSON.stringify({ error: 'Unauthorized: Insufficient permissions' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Call database function for atomic reversal
    const { error: reversalError } = await supabase.rpc('reverse_sale_transaction', {
      p_sale_id: sale_id,
      p_reversed_by: user.id,
      p_reason: reason || null,
    });

    if (reversalError) {
      console.error('[reverse-sale] Reversal failed:', reversalError);
      return new Response(JSON.stringify({ error: reversalError.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`[reverse-sale] Sale ${sale_id} reversed successfully by ${user.id}`);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[reverse-sale] Unexpected error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
