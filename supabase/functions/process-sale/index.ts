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
      console.error('[process-sale] Authentication failed:', authError);
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Parse and validate request
    const body = await req.json();
    const { shop_id, items, payment_method, notes, agent_mode } = body;

    // Basic validation
    if (!shop_id || !items || !Array.isArray(items) || items.length === 0) {
      return new Response(JSON.stringify({ error: 'Invalid request: missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!['cash', 'card', 'mobile'].includes(payment_method)) {
      return new Response(JSON.stringify({ error: 'Invalid payment method' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`[process-sale] Processing sale for user ${user.id}, shop ${shop_id}, ${items.length} items`);

    // Get user profile and roles
    const { data: profile } = await supabase
      .from('profiles')
      .select('shop_id')
      .eq('id', user.id)
      .single();

    const { data: userRoles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    const roles = userRoles?.map(r => r.role) || [];
    const isAdminOrManager = roles.includes('admin') || roles.includes('manager');

    // Admin/Manager can sell at any shop, others must match their assigned shop
    if (!isAdminOrManager && (!profile || profile.shop_id !== shop_id)) {
      console.error(`[process-sale] User ${user.id} not authorized for shop ${shop_id}`);
      return new Response(JSON.stringify({ error: 'Not authorized for this shop' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Validate items and calculate total
    let total = 0;
    const validatedItems = [];

    for (const item of items) {
      // Validate item structure
      if (!item.item_type || !item.item_name) {
        return new Response(JSON.stringify({ error: 'Invalid item structure' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const quantity = parseInt(item.quantity) || 1;
      if (quantity <= 0 || quantity > 10000) {
        return new Response(JSON.stringify({ error: `Invalid quantity: ${quantity}` }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // For accessories/airtime, validate against inventory
      if (item.inventory_id) {
        const { data: inventory, error: invError } = await supabase
          .from('inventory')
          .select(`
            unit_price, 
            stock_quantity, 
            shop_id, 
            master_product_id, 
            category_id, 
            product_type,
            cost_price,
            product_master_catalog(cost_price, selling_price)
          `)
          .eq('id', item.inventory_id)
          .eq('is_active', true)
          .single();

        if (invError || !inventory) {
          console.error('[process-sale] Inventory not found:', item.inventory_id);
          return new Response(JSON.stringify({ error: `Inventory item not found: ${item.item_name}` }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Verify shop ownership
        if (inventory.shop_id !== shop_id) {
          return new Response(JSON.stringify({ error: `Item ${item.item_name} does not belong to this shop` }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Verify stock availability
        if (inventory.stock_quantity < quantity) {
          return new Response(JSON.stringify({ 
            error: `Insufficient stock for ${item.item_name}: ${inventory.stock_quantity} available, ${quantity} requested` 
          }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Check for active promotion
        let effectivePrice = parseFloat(inventory.unit_price);
        let wasPromotional = false;
        
        if (inventory.master_product_id) {
          const { data: hasPromo } = await supabase.rpc('has_active_promotion', {
            p_product_id: inventory.master_product_id,
            p_shop_id: shop_id,
            p_product_type: inventory.product_type || 'accessory',
            p_category_id: inventory.category_id || null
          });

          if (hasPromo) {
            const { data: promoPrice } = await supabase.rpc('get_effective_price', {
              p_product_id: inventory.master_product_id,
              p_shop_id: shop_id,
              p_product_type: inventory.product_type || 'accessory',
              p_category_id: inventory.category_id || null,
              p_agent_mode: agent_mode || 'shop'
            });

            if (promoPrice && promoPrice < effectivePrice) {
              effectivePrice = parseFloat(promoPrice);
              wasPromotional = true;
            }
          }
        }

        // Determine cost price for profit tracking
        const cost_price = inventory.cost_price || 
                          (inventory.product_master_catalog as any)?.cost_price || 
                          0;

        // Use SERVER-SIDE effective price (with promotions)
        const itemTotal = effectivePrice * quantity;
        total += itemTotal;

        validatedItems.push({
          ...item,
          quantity,
          unit_price: effectivePrice,
          original_price: parseFloat(inventory.unit_price),
          cost_price: cost_price,
          was_promotional: wasPromotional,
          subtotal: itemTotal,
        });
      }
      // For phones, validate against phones table
      else if (item.phone_id) {
        const { data: phone, error: phoneError } = await supabase
          .from('phones')
          .select(`
            shop_id, 
            master_product_id,
            cost_price,
            selling_price,
            product_master_catalog(cost_price, selling_price)
          `)
          .eq('id', item.phone_id)
          .eq('status', 'in_stock')
          .eq('is_active', true)
          .single();

        if (phoneError || !phone) {
          return new Response(JSON.stringify({ error: `Phone not available: ${item.item_name}` }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        if (phone.shop_id !== shop_id) {
          return new Response(JSON.stringify({ error: `Phone does not belong to this shop` }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Check for promotional pricing on phones
        let effectivePrice = parseFloat(item.price) || 0;
        let wasPromotional = false;

        if (phone.master_product_id) {
          const { data: hasPromo } = await supabase.rpc('has_active_promotion', {
            p_product_id: phone.master_product_id,
            p_shop_id: shop_id,
            p_product_type: 'phone',
            p_category_id: (phone.product_master_catalog as any)?.category_id || null
          });

          if (hasPromo) {
            const { data: promoPrice } = await supabase.rpc('get_effective_price', {
              p_product_id: phone.master_product_id,
              p_shop_id: shop_id,
              p_product_type: 'phone',
              p_category_id: (phone.product_master_catalog as any)?.category_id || null,
              p_agent_mode: agent_mode || 'shop'
            });

            if (promoPrice !== null && promoPrice !== undefined) {
              effectivePrice = parseFloat(promoPrice.toString());
              wasPromotional = true;
            }
          }
        }

        if (effectivePrice <= 0 || effectivePrice > 1000000) {
          return new Response(JSON.stringify({ error: 'Invalid phone price' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Get cost price for profit tracking
        const cost_price = phone.cost_price || 
                          (phone.product_master_catalog as any)?.cost_price || 
                          0;

        total += effectivePrice;
        validatedItems.push({
          ...item,
          quantity: 1,
          unit_price: effectivePrice,
          original_price: parseFloat(item.price) || effectivePrice,
          cost_price: cost_price,
          was_promotional: wasPromotional,
          subtotal: effectivePrice,
        });
      }
      // For SIM cards
      else if (item.sim_card_id) {
        const { data: sim, error: simError } = await supabase
          .from('sim_cards')
          .select(`
            shop_id, 
            status,
            master_product_id,
            cost_price,
            selling_price,
            product_master_catalog(cost_price, selling_price)
          `)
          .eq('id', item.sim_card_id)
          .eq('is_active', true)
          .single();

        if (simError || !sim) {
          return new Response(JSON.stringify({ error: `SIM card not found: ${item.item_name}` }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        if (sim.shop_id !== shop_id) {
          return new Response(JSON.stringify({ error: `SIM card does not belong to this shop` }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        if (!['in_stock', 'allocated'].includes(sim.status)) {
          return new Response(JSON.stringify({ error: `SIM card not available: ${sim.status}` }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Get cost price for profit tracking
        const cost_price = sim.cost_price || 
                          (sim.product_master_catalog as any)?.cost_price || 
                          0;

        // Check for promotional pricing
        let effectivePrice = parseFloat(item.price) || 0;
        let wasPromotional = false;
        
        if (sim.master_product_id && effectivePrice > 0) {
          const { data: hasPromo } = await supabase.rpc('has_active_promotion', {
            p_product_id: sim.master_product_id,
            p_shop_id: shop_id,
            p_product_type: 'sim_card',
            p_category_id: null
          });

          if (hasPromo) {
            const { data: promoPrice } = await supabase.rpc('get_effective_price', {
              p_product_id: sim.master_product_id,
              p_shop_id: shop_id,
              p_product_type: 'sim_card',
              p_category_id: null,
              p_agent_mode: agent_mode || 'shop'
            });

            if (promoPrice !== null && promoPrice < effectivePrice) {
              effectivePrice = parseFloat(promoPrice);
              wasPromotional = true;
            }
          }
        }

        total += effectivePrice;
        validatedItems.push({
          ...item,
          quantity: 1,
          unit_price: effectivePrice,
          original_price: parseFloat(item.price) || 0,
          cost_price: cost_price,
          was_promotional: wasPromotional,
          subtotal: effectivePrice,
        });
      } else {
        return new Response(JSON.stringify({ error: `Invalid item: ${item.item_name}` }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    console.log(`[process-sale] Validated ${validatedItems.length} items, total: ${total}`);

    // Create sale
    const { data: sale, error: saleError } = await supabase
      .from('sales')
      .insert({
        agent_id: user.id,
        shop_id: shop_id,
        total_amount: total,
        payment_method: payment_method,
        notes: notes || null,
        status: 'completed',
      })
      .select()
      .single();

    if (saleError) {
      console.error('[process-sale] Failed to create sale:', saleError);
      return new Response(JSON.stringify({ error: 'Failed to create sale' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Insert sales items and update inventory/statuses
    for (const item of validatedItems) {
      // Insert sales item
      const { error: itemError } = await supabase
        .from('sales_items')
        .insert({
          sale_id: sale.id,
          inventory_id: item.inventory_id || null,
          quantity: item.quantity,
          unit_price: item.unit_price,
          subtotal: item.subtotal,
          sim_card_id: item.sim_card_id || null,
          item_name: item.item_name,
          barcode_scanned: item.barcode || null,
          original_price: item.original_price || null,
          was_promotional: item.was_promotional || false,
          cost_price: item.cost_price || 0,
        });

      if (itemError) {
        console.error('[process-sale] Failed to insert sales item:', itemError);
        // Rollback: mark sale as failed
        await supabase.from('sales').update({ status: 'failed' }).eq('id', sale.id);
        return new Response(JSON.stringify({ error: 'Failed to process sale items' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Update inventory for accessories (trigger will handle this, but validate for field agents)
      if (item.inventory_id && agent_mode === 'field') {
        try {
          await supabase.rpc('increment_allocation_sold', {
            p_inventory_id: item.inventory_id,
            p_agent_id: user.id,
            p_quantity: item.quantity,
          });
        } catch (allocError: any) {
          console.error('[process-sale] Allocation update failed:', allocError);
          await supabase.from('sales').update({ status: 'failed' }).eq('id', sale.id);
          return new Response(JSON.stringify({ error: 'Insufficient allocated quantity' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }

      // Update phone status
      if (item.phone_id) {
        const { error: phoneError } = await supabase
          .from('phones')
          .update({
            status: 'sold',
            sold_in_sale_id: sale.id,
          })
          .eq('id', item.phone_id);

        if (phoneError) {
          console.error('[process-sale] Failed to update phone status:', phoneError);
        }
      }

      // Update SIM card status
      if (item.sim_card_id) {
        const { error: simError } = await supabase
          .from('sim_cards')
          .update({
            status: 'sold',
            sold_in_sale_id: sale.id,
            sold_by: user.id,
            sold_at: new Date().toISOString(),
          })
          .eq('id', item.sim_card_id);

        if (simError) {
          console.error('[process-sale] Failed to update SIM status:', simError);
        }
      }
    }

    console.log(`[process-sale] Sale ${sale.id} completed successfully`);

    return new Response(JSON.stringify({ 
      success: true, 
      sale: {
        id: sale.id,
        total_amount: sale.total_amount,
        created_at: sale.created_at,
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[process-sale] Unexpected error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
