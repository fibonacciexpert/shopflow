import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type InventoryItem = {
  id: string;
  item_name: string;
  unit_price: number;
  stock_quantity: number;
  barcode: string | null;
  category_id?: string;
  product_type?: string;
  master_product_id?: string;
  promotional_price?: number;
  has_promotion?: boolean;
};

export type SimCard = {
  id: string;
  barcode: string;
  iccid?: string | null;
  batch_number?: string | null;
  status: string;
  expiry_date?: string | null;
  item_name?: string | null;
  allocated_to_agent?: string | null;
  allocation_id?: string | null;
  allocated_at?: string | null;
};

export type Shop = {
  id: string;
  name: string;
  currency_code?: string;
};

export type Category = {
  id: string;
  name: string;
  icon?: string;
};

export const useSaleData = (
  selectedShopId: string,
  agentMode: string,
  userId?: string
) => {
  const { toast } = useToast();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [phones, setPhones] = useState<any[]>([]);
  const [sims, setSims] = useState<SimCard[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [shopCurrency, setShopCurrency] = useState<string>("KES");
  const [agentAllocations, setAgentAllocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch agent allocations for field mode
  const fetchAgentAllocations = useCallback(async () => {
    if (!userId || agentMode !== 'field') return;
    
    const { data } = await supabase.rpc('get_agent_allocated_items', { 
      p_agent_id: userId 
    });
    
    if (data) setAgentAllocations(data);
  }, [userId, agentMode]);

  // Fetch shop details and currency
  const fetchShopDetails = useCallback(async () => {
    if (!selectedShopId) return;
    try {
      const { data, error } = await supabase
        .from("shops")
        .select("currency_code")
        .eq("id", selectedShopId)
        .maybeSingle();
      
      if (error) throw error;
      setShopCurrency(data?.currency_code || "KES");
    } catch (err) {
      console.error("fetchShopDetails error:", err);
    }
  }, [selectedShopId]);

  // Fetch inventory with promotional pricing
  const fetchInventory = useCallback(async () => {
    if (!selectedShopId) return;
    
    try {
      let query = supabase
        .from("inventory")
        .select("id, item_name, unit_price, stock_quantity, barcode, category_id, product_type, master_product_id")
        .eq("shop_id", selectedShopId)
        .gt("stock_quantity", 0);

      // Field agents: only show allocated airtime
      if (agentMode === 'field') {
        const allocatedInventoryIds = agentAllocations
          .filter(a => a.product_type === 'airtime' && a.quantity_remaining > 0)
          .map(a => a.inventory_id);
        
        query = query
          .eq("product_type", "airtime")
          .in("id", allocatedInventoryIds.length > 0 ? allocatedInventoryIds : ['00000000-0000-0000-0000-000000000000']);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Check for promotions on each item
      const itemsWithPromotions = await Promise.all(
        (data || []).map(async (item) => {
          if (!item.master_product_id) return { ...item, has_promotion: false };

          const { data: hasPromo } = await supabase.rpc('has_active_promotion', {
            p_product_id: item.master_product_id,
            p_shop_id: selectedShopId,
            p_product_type: item.product_type || 'accessory',
            p_category_id: item.category_id || null
          });

          if (hasPromo) {
            const { data: promoPrice } = await supabase.rpc('get_effective_price', {
              p_product_id: item.master_product_id,
              p_shop_id: selectedShopId,
              p_product_type: item.product_type || 'accessory',
              p_category_id: item.category_id || null
            });

            return {
              ...item,
              has_promotion: true,
              promotional_price: promoPrice || item.unit_price
            };
          }

          return { ...item, has_promotion: false };
        })
      );

      setInventory(itemsWithPromotions);
    } catch (err) {
      console.error("fetchInventory error:", err);
      toast({ title: "Error", description: "Failed to load inventory", variant: "destructive" });
    }
  }, [selectedShopId, agentMode, agentAllocations, toast]);

  // Fetch available SIMs
  const fetchAvailableSims = useCallback(async () => {
    if (!selectedShopId) return;
    
    try {
      let query = supabase
        .from("sim_cards")
        .select("*")
        .eq("shop_id", selectedShopId)
        .eq("status", "in_stock");

      // Field agents: only show allocated SIMs
      if (agentMode === 'field') {
        query = query
          .eq("allocated_to_agent", userId)
          .not("allocation_id", "is", null);
      }

      const { data, error } = await query.order("created_at", { ascending: false });
      if (error) throw error;
      setSims(data || []);
    } catch (err) {
      console.error("fetchAvailableSims error:", err);
    }
  }, [selectedShopId, agentMode, userId]);

  // Fetch available phones
  const fetchAvailablePhones = useCallback(async () => {
    if (!selectedShopId) return;
    
    try {
      const { data, error } = await supabase
        .from("phones")
        .select("*, product_master_catalog(name, suggested_price)")
        .eq("shop_id", selectedShopId)
        .eq("status", "in_stock")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setPhones(data || []);
    } catch (err) {
      console.error("fetchAvailablePhones error:", err);
    }
  }, [selectedShopId]);

  // Fetch categories
  const fetchCategories = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("product_categories")
        .select("*")
        .eq("status", "active")
        .order("sort_order");

      if (error) throw error;
      setCategories(data || []);
    } catch (err) {
      console.error("fetchCategories error:", err);
    }
  }, []);

  // Fetch shops (for admin/manager)
  const fetchShops = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("shops")
        .select("id, name, currency_code")
        .eq("status", "active");
      
      if (error) throw error;
      if (data) setShops(data);
    } catch (err: any) {
      console.error("fetchShops error:", err);
      toast({ title: "Error", description: "Failed to load shops", variant: "destructive" });
    }
  }, [toast]);

  // Load all data
  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.allSettled([
        fetchShopDetails(),
        fetchAgentAllocations(),
        fetchInventory(),
        fetchAvailableSims(),
        fetchAvailablePhones(),
        fetchCategories(),
      ]);
    } catch (err) {
      console.error("Load all error:", err);
    } finally {
      setLoading(false);
    }
  }, [fetchShopDetails, fetchAgentAllocations, fetchInventory, fetchAvailableSims, fetchAvailablePhones, fetchCategories]);

  // Fetch data when shop changes
  useEffect(() => {
    if (selectedShopId) {
      fetchAll();
    }
  }, [selectedShopId, fetchAll]);

  return {
    inventory,
    phones,
    sims,
    shops,
    categories,
    shopCurrency,
    agentAllocations,
    loading,
    fetchShops,
    refetch: fetchAll,
  };
};
