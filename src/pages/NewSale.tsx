// NewSale.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import BarcodeScanner from "@/components/BarcodeScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  ScanBarcode,
  ShoppingBag,
  Package,
  Smartphone,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

type InventoryItem = {
  id: string;
  item_name: string;
  unit_price: number;
  stock_quantity: number;
  barcode: string | null;
  category_id?: string;
};

type SaleItem = {
  uid?: string; // unified id for react keys
  inventoryId?: string;
  phoneId?: string;
  itemType: "accessory" | "phone";
  name: string;
  quantity: number;
  price: number;
  subtotal: number;
  imei?: string;
};

type SimCard = {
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

const NewSale: React.FC = () => {
  const navigate = useNavigate();
  const { user, userShopId, userRole, agentMode } = useAuth();
  const { toast } = useToast();

  // UI mode & selection
  const [saleMode, setSaleMode] = useState<"accessory" | "sim" | "phone" | "airtime">(
    agentMode === 'field' ? 'sim' : 'accessory'
  );
  const [shops, setShops] = useState<{ id: string; name: string }[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>(userShopId || "");
  const [shopCurrency, setShopCurrency] = useState<string>("KES");

  // Inventory lists
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [filteredInventory, setFilteredInventory] = useState<InventoryItem[]>([]);
  const [availableSims, setAvailableSims] = useState<SimCard[]>([]);
  const [availablePhones, setAvailablePhones] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  
  // Agent allocations for field mode
  const [agentAllocations, setAgentAllocations] = useState<any[]>([]);

  // UI / query state
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Cart & sale
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [notes, setNotes] = useState<string>("");

  // Scanner & SIM flow
  const [showScanner, setShowScanner] = useState(false);
  const [scannerKey, setScannerKey] = useState(0);
  const lastScannedRef = useRef<{ barcode: string; time: number } | null>(null);

  // SIM specifics
  const [scannedBarcode, setScannedBarcode] = useState<string>("");
  const [simCard, setSimCard] = useState<SimCard | null>(null);
  const [isNewSim, setIsNewSim] = useState<boolean>(false);
  const [simInventoryId, setSimInventoryId] = useState<string | null>(null);
  const [newSim, setNewSim] = useState({
    barcode: "",
    item_name: "",
    iccid: "",
    batch_number: "",
    expiry_date: "",
  });
  const [showSimBrowser, setShowSimBrowser] = useState(false);
  const [simPrice, setSimPrice] = useState(0);

  // UI panels
  const [cartOpen, setCartOpen] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);

  // Loading flags
  const [isFetchingShopData, setIsFetchingShopData] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Derived values
  const totalItems = useMemo(() => saleItems.reduce((s, it) => s + it.quantity, 0), [saleItems]);
  const calculateTotal = () => saleItems.reduce((sum, item) => sum + item.subtotal, 0);

  // ---------- Effects: fetch initial data ----------
  useEffect(() => {
    // If user is admin/manager, fetch shops; otherwise set shop id from userShopId
    if (userRole === "admin" || userRole === "manager") {
      fetchShops();
    }
    if (userShopId) {
      setSelectedShopId(userShopId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userShopId, userRole]);

  // Consolidated fetch when selectedShopId changes
  useEffect(() => {
    if (!selectedShopId) return;

    let cancelled = false;
    const loadAll = async () => {
      setIsFetchingShopData(true);
      try {
        await Promise.allSettled([
          fetchInventory(selectedShopId),
          fetchShopDetails(selectedShopId),
          fetchSimInventory(selectedShopId),
          fetchAvailableSims(selectedShopId),
          fetchAvailablePhones(selectedShopId),
          fetchCategories(),
          fetchAgentAllocations(),
        ]);
      } catch (err) {
        console.error("Load all error:", err);
      } finally {
        if (!cancelled) setIsFetchingShopData(false);
      }
    };

    loadAll();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShopId, agentMode]);

  // Filter inventory when searchQuery, inventory or categoryFilter changes
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    let filtered = inventory.filter((item) => item.stock_quantity > 0);

    // Filter by product type based on sale mode
    if (saleMode === "accessory") {
      filtered = filtered.filter(item => (item as any).product_type === "accessory");
    } else if (saleMode === "airtime") {
      filtered = filtered.filter(item => (item as any).product_type === "airtime");
    }

    if (q) {
      filtered = filtered.filter(
        (item) => item.item_name.toLowerCase().includes(q) || (item.barcode && item.barcode.includes(q)),
      );
    }

    if (categoryFilter !== "all") {
      filtered = filtered.filter((item: any) => item.category_id === categoryFilter);
    }

    setFilteredInventory(filtered);
  }, [searchQuery, inventory, categoryFilter, saleMode]);

  // ---------- Data fetching helpers ----------
  async function fetchAgentAllocations() {
    if (!user || agentMode !== 'field') return;
    
    const { data } = await supabase.rpc('get_agent_allocated_items', { 
      p_agent_id: user.id 
    });
    
    if (data) setAgentAllocations(data);
  }

  async function fetchShops() {
    try {
      const { data, error } = await supabase.from("shops").select("id, name").eq("status", "active");
      if (error) throw error;
      if (data) setShops(data);
    } catch (err: any) {
      console.error("fetchShops error:", err);
      toast({ title: "Error", description: "Failed to load shops", variant: "destructive" });
    }
  }

  async function fetchShopDetails(shopId?: string) {
    if (!shopId) shopId = selectedShopId;
    if (!shopId) return;
    try {
      const { data, error } = await supabase.from("shops").select("currency_code").eq("id", shopId).maybeSingle();
      if (error) throw error;
      setShopCurrency(data?.currency_code || "KES");
    } catch (err) {
      console.error("fetchShopDetails error:", err);
    }
  }

  async function fetchSimInventory(shopId?: string) {
    if (!shopId) shopId = selectedShopId;
    if (!shopId) return;
    try {
      const { data, error } = await supabase
        .from("inventory")
        .select("id, product_type")
        .eq("shop_id", shopId)
        .eq("product_type", "sim_card")
        .maybeSingle();

      if (error) throw error;

      if (data?.id) {
        setSimInventoryId(data.id);
      } else {
        // try create; handle potential RLS/permission errors gracefully
        const { data: newInventory, error: createError } = await supabase
          .from("inventory")
          .insert({
            shop_id: shopId,
            item_name: "SIM Cards",
            product_type: "sim_card",
            stock_quantity: 0,
            unit_price: 0,
            category: "SIM",
          })
          .select()
          .single();

        if (createError) {
          console.warn("Could not auto-create sim inventory:", createError.message || createError);
          // if permission error, surface to user
          if (createError.message?.includes("policy") || createError.message?.includes("row-level")) {
            toast({
              title: "Permission",
              description: "Cannot create SIM inventory. Ask admin to create it.",
              variant: "destructive",
            });
          }
        } else if (newInventory?.id) {
          setSimInventoryId(newInventory.id);
        }
      }
    } catch (err) {
      console.error("fetchSimInventory error:", err);
    }
  }

  async function fetchInventory(shopId?: string) {
    if (!shopId) shopId = selectedShopId;
    if (!shopId) return;
    try {
    let query = supabase
      .from("inventory")
      .select("id, item_name, unit_price, stock_quantity, barcode, category_id, product_type")
      .eq("shop_id", shopId)
      .gt("stock_quantity", 0);

    // Field agents: only show allocated airtime
    if (agentMode === 'field') {
      const allocatedInventoryIds = agentAllocations
        .filter(a => a.product_type === 'airtime' && a.quantity_remaining > 0)
        .map(a => a.inventory_id);
      
      query = query
        .eq("product_type", "airtime")
        .in("id", allocatedInventoryIds.length > 0 ? allocatedInventoryIds : ['00000000-0000-0000-0000-000000000000']); // dummy if empty
    }

      const { data, error } = await query;
      if (error) throw error;
      setInventory(data || []);
    } catch (err) {
      console.error("fetchInventory error:", err);
      toast({ title: "Error", description: "Failed to load inventory", variant: "destructive" });
    }
  }

  async function fetchAvailableSims(shopId?: string) {
    if (!shopId) shopId = selectedShopId;
    if (!shopId) return;
    try {
      let query = supabase
        .from("sim_cards")
        .select("*")
        .eq("shop_id", shopId)
        .eq("status", "in_stock");

      // Field agents: only show allocated SIMs
      if (agentMode === 'field') {
        query = query
          .eq("allocated_to_agent", user?.id)
          .not("allocation_id", "is", null);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) throw error;
      setAvailableSims(data || []);
    } catch (err) {
      console.error("fetchAvailableSims error:", err);
    }
  }

  async function fetchAvailablePhones(shopId?: string) {
    if (!shopId) shopId = selectedShopId;
    if (!shopId) return;
    try {
      const { data, error } = await supabase
        .from("phones")
        .select("*, product_master_catalog(name, suggested_price)")
        .eq("shop_id", shopId)
        .eq("status", "in_stock")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAvailablePhones(data || []);
    } catch (err) {
      console.error("fetchAvailablePhones error:", err);
    }
  }

  async function fetchCategories() {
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
  }

  // ---------- Scanner & barcode flow ----------
  const handleBarcodeScanned = async (barcode: string) => {
    // throttle duplicates within 2s
    const now = Date.now();
    if (lastScannedRef.current?.barcode === barcode && now - lastScannedRef.current.time < 2000) {
      return;
    }
    lastScannedRef.current = { barcode, time: now };

    if (saleMode === "sim") {
      setScannedBarcode(barcode);
      // hide scanner immediately and look up
      setShowScanner(false);
      await lookupSim(barcode);
      return;
    }

    // accessory / phone scanning (we only handle accessories by barcode)
    const item = inventory.find((i) => i.barcode === barcode);
    if (item) {
      addItemToCart(item);
      setShowScanner(false);
      toast({ title: "Item added", description: item.item_name });
    } else {
      toast({ title: "Not found", description: "Barcode not in inventory", variant: "destructive" });
    }
  };

  const lookupSim = async (barcode: string) => {
    if (!selectedShopId) {
      toast({ title: "Error", description: "No shop selected", variant: "destructive" });
      return;
    }

    setLookingUp(true);
    try {
      const { data, error } = await supabase
        .from("sim_cards")
        .select("*")
        .eq("barcode", barcode)
        .eq("shop_id", selectedShopId)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSimCard(data);
        setIsNewSim(false);
        
        // Fetch SIM price from inventory or master catalog
        const { data: invData } = await supabase
          .from("inventory")
          .select("unit_price, master_product_id, product_master_catalog(suggested_price)")
          .eq("shop_id", selectedShopId)
          .eq("product_type", "sim_card")
          .maybeSingle();
        
        const price = invData?.product_master_catalog?.suggested_price || invData?.unit_price || 0;
        setSimPrice(price);
        
        if (data.status === "sold") {
          toast({ title: "Already Sold", description: "This SIM has already been sold", variant: "destructive" });
        }
      } else {
        setIsNewSim(true);
        setSimCard(null);
        setNewSim((prev) => ({ ...prev, barcode }));
        toast({ title: "New SIM", description: "Register this SIM to continue" });
      }
    } catch (err) {
      console.error("lookupSim error:", err);
      toast({ title: "Error", description: "Failed to lookup SIM", variant: "destructive" });
    } finally {
      setLookingUp(false);
    }
  };

  const handleRegisterSim = async () => {
    if (!selectedShopId || !newSim.barcode) {
      toast({ title: "Error", description: "Barcode is required", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      // Check duplicate
      const { data: existing, error: duplicateCheckError } = await supabase
        .from("sim_cards")
        .select("id, status, item_name")
        .eq("barcode", newSim.barcode)
        .maybeSingle();

      if (duplicateCheckError) throw duplicateCheckError;
      if (existing) {
        toast({
          title: "Duplicate Barcode",
          description: `This barcode is already registered${existing.item_name ? ` as "${existing.item_name}"` : ""} with status: ${existing.status}`,
          variant: "destructive",
        });
        return;
      }

      const { data: simData, error: simError } = await supabase
        .from("sim_cards")
        .insert({
          barcode: newSim.barcode,
          item_name: newSim.item_name || null,
          iccid: newSim.iccid || null,
          batch_number: newSim.batch_number || null,
          expiry_date: newSim.expiry_date || null,
          shop_id: selectedShopId,
          status: "in_stock",
          registered_by: user?.id,
          registered_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (simError) {
        // friendly message for common errors
        let msg = "Failed to register SIM";
        if (simError.message?.includes("policy") || simError.message?.includes("row-level")) {
          msg = "You don't have permission to register SIMs. Contact your manager.";
        } else if (simError.message?.includes("duplicate") || simError.code === "23505") {
          msg = "This barcode already exists in the system.";
        } else if (simError.message) {
          msg = `Failed to register SIM: ${simError.message}`;
        }
        toast({ title: "Error", description: msg, variant: "destructive" });
        return;
      }

      if (simData) {
        setSimCard(simData);
        setIsNewSim(false);
        toast({ title: "Success", description: "SIM registered successfully" });
        // refresh list of available sims
        fetchAvailableSims();
      }
    } catch (err) {
      console.error("handleRegisterSim error:", err);
      toast({ title: "Error", description: "Failed to register SIM", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------- Cart helpers ----------
  const addItemToCart = (item: InventoryItem) => {
    setSaleItems((prev) => {
      const existing = prev.find((s) => s.inventoryId === item.id);
      if (existing) {
        if (existing.quantity < item.stock_quantity) {
          return prev.map((s) =>
            s.inventoryId === item.id ? { ...s, quantity: s.quantity + 1, subtotal: (s.quantity + 1) * s.price } : s,
          );
        } else {
          toast({ title: "Out of stock", variant: "destructive" });
          return prev;
        }
      } else {
        const newItem: SaleItem = {
          uid: item.id,
          inventoryId: item.id,
          itemType: "accessory",
          name: item.item_name,
          quantity: 1,
          price: item.unit_price,
          subtotal: item.unit_price,
        };
        return [...prev, newItem];
      }
    });
  };

  const addPhoneToCart = (phone: any) => {
    setSaleItems((prev) => {
      const exists = prev.find((s) => s.phoneId === phone.id);
      if (exists) {
        toast({ title: "Already in cart", description: "This phone is already added", variant: "destructive" });
        return prev;
      }
      const price = phone.product_master_catalog?.suggested_price || 0;
      const item: SaleItem = {
        uid: phone.id,
        phoneId: phone.id,
        itemType: "phone",
        name: phone.product_master_catalog?.name || phone.model || "Phone",
        quantity: 1,
        price,
        subtotal: price,
        imei: phone.imei,
      };
      toast({ title: "Added to cart", description: phone.product_master_catalog?.name || "Phone" });
      return [...prev, item];
    });
  };

  const updateQuantity = (inventoryId: string, newQty: number) => {
    setSaleItems((prev) => {
      const target = prev.find((s) => s.inventoryId === inventoryId);
      if (!target) return prev;
      if (newQty < 1) {
        return prev.filter((s) => s.inventoryId !== inventoryId);
      }
      const storeItem = inventory.find((i) => i.id === inventoryId);
      if (!storeItem) return prev;
      if (newQty > storeItem.stock_quantity) {
        toast({ title: "Insufficient stock", variant: "destructive" });
        return prev;
      }
      return prev.map((s) =>
        s.inventoryId === inventoryId ? { ...s, quantity: newQty, subtotal: newQty * s.price } : s,
      );
    });
  };

  const removeItem = (id: string) => {
    setSaleItems((prev) => prev.filter((s) => s.inventoryId !== id && s.phoneId !== id));
  };

  // ---------- Submissions ----------
  const handleSubmit = async () => {
    if (!user || !selectedShopId) {
      toast({ title: "Error", description: "Missing user or shop information", variant: "destructive" });
      return;
    }
    if (saleItems.length === 0) {
      toast({ title: "Cart empty", description: "Add items to cart before completing sale", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const total = calculateTotal();
      const { data: saleData, error: saleError } = await supabase
        .from("sales")
        .insert({
          agent_id: user.id,
          shop_id: selectedShopId,
          total_amount: total,
          payment_method: paymentMethod,
          notes: notes || null,
          status: "completed",
        })
        .select()
        .single();

      if (saleError || !saleData) {
        toast({ title: "Error", description: "Failed to create sale", variant: "destructive" });
        return;
      }

      // Accessory items batch insert
      const accessoryItems = saleItems.filter((i) => i.itemType === "accessory");
      if (accessoryItems.length > 0) {
        const salesItemsData = accessoryItems.map((item) => ({
          sale_id: saleData.id,
          inventory_id: item.inventoryId,
          item_name: item.name,
          quantity: item.quantity,
          unit_price: item.price,
          subtotal: item.subtotal,
        }));
        const { error: itemsError } = await supabase.from("sales_items").insert(salesItemsData);
        if (itemsError) {
          toast({ title: "Error", description: "Failed to add accessory items", variant: "destructive" });
          return;
        }

        // Update allocation quantities for field agents selling airtime
        if (agentMode === 'field') {
          for (const item of accessoryItems) {
            if (item.inventoryId) {
              try {
                await supabase.rpc('increment_allocation_sold', {
                  p_inventory_id: item.inventoryId,
                  p_agent_id: user.id,
                  p_quantity: item.quantity
                });
              } catch (error) {
                console.error('Failed to update allocation quantity:', error);
              }
            }
          }
        }
      }

      // Phone items: create entry and mark phone sold
      const phoneItems = saleItems.filter((i) => i.itemType === "phone");
      for (const phoneItem of phoneItems) {
        const { error: itemError } = await supabase.from("sales_items").insert({
          sale_id: saleData.id,
          inventory_id: phoneItem.phoneId || null, // keep inventory link if available
          item_name: `${phoneItem.name}${phoneItem.imei ? ` - IMEI: ${phoneItem.imei}` : ""}`,
          quantity: 1,
          unit_price: phoneItem.price,
          subtotal: phoneItem.subtotal,
        });

        if (itemError) {
          toast({ title: "Error", description: "Failed to add phone item", variant: "destructive" });
        } else {
          // mark phone as sold
          const { error: updateError } = await supabase
            .from("phones")
            .update({ status: "sold", sold_in_sale_id: saleData.id })
            .eq("id", phoneItem.phoneId);
          if (updateError) console.error("Failed to update phone status:", updateError);
        }
      }

      toast({ title: "Success", description: `Sale completed: ${shopCurrency} ${total.toFixed(2)}` });
      // reset cart & refresh limited data
      setSaleItems([]);
      setNotes("");
      fetchInventory();
      fetchAvailablePhones();
      fetchAgentAllocations(); // Refresh allocations for field agents
      navigate("/sales");
    } catch (err) {
      console.error("handleSubmit error:", err);
      toast({ title: "Error", description: "Failed to complete sale", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteSim = async () => {
    if (!simCard || !user || !selectedShopId || !simInventoryId) {
      toast({ title: "Error", description: "Missing required data", variant: "destructive" });
      return;
    }
    if (simCard.status === "sold") {
      toast({ title: "Error", description: "This SIM has already been sold", variant: "destructive" });
      return;
    }

    // Field agent validation
    if (agentMode === 'field') {
      if (simCard.allocated_to_agent !== user.id) {
        toast({ 
          title: "Error", 
          description: "This SIM is not allocated to you",
          variant: "destructive" 
        });
        return;
      }
      
      // Force price to 0 for field agents
      if (simPrice !== 0) {
        setSimPrice(0);
        toast({ 
          title: "Price adjusted", 
          description: "Promotional SIMs are free (price = 0)",
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const { data: saleData, error: saleError } = await supabase
        .from("sales")
        .insert({
          agent_id: user.id,
          shop_id: selectedShopId,
          total_amount: simPrice,
          payment_method: paymentMethod,
          notes: `SIM Card Sale - ${simCard.barcode}${simCard.iccid ? ' (ICCID: ' + simCard.iccid + ')' : ''}`,
          status: "completed",
        })
        .select()
        .single();

      if (saleError || !saleData) {
        toast({ title: "Error", description: "Failed to create sale record", variant: "destructive" });
        return;
      }

      const { error: itemError } = await supabase.from("sales_items").insert({
        sale_id: saleData.id,
        sim_card_id: simCard.id,
        inventory_id: simInventoryId,
        item_name: `${simCard.item_name || 'SIM Card'} - ${simCard.barcode}`,
        quantity: 1,
        unit_price: simPrice,
        subtotal: simPrice,
      });

      if (itemError) {
        toast({ title: "Error", description: "Failed to create sale item", variant: "destructive" });
        return;
      }

      const { error: updateError } = await supabase
        .from("sim_cards")
        .update({
          status: "sold",
          sold_in_sale_id: saleData.id,
          sold_by: user.id,
          sold_at: new Date().toISOString(),
        })
        .eq("id", simCard.id);

      if (updateError) {
        toast({ title: "Error", description: "Failed to update SIM status", variant: "destructive" });
        return;
      }

      toast({ title: "Success", description: `SIM sale completed: ${shopCurrency} ${simPrice.toFixed(2)}`, duration: 3000 });

      // Reset scanner & states, refresh SIM list
      reopenScanner();
      fetchAvailableSims();
      fetchAgentAllocations(); // Refresh allocations for field agents
    } catch (err) {
      console.error("handleCompleteSim error:", err);
      toast({ title: "Error", description: "Failed to complete SIM sale", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Reopen scanner helper - forces remount and clears refs to prevent duplicate scans
  const reopenScanner = () => {
    // reset sim states
    setScannedBarcode("");
    setSimCard(null);
    setIsNewSim(false);
    setSimPrice(0);
    setNewSim({ barcode: "", item_name: "", iccid: "", batch_number: "", expiry_date: "" });
    // close scanner
    setShowScanner(false);
    // reset duplicate detection
    lastScannedRef.current = null;
    // small delay to allow camera to release
    setTimeout(() => {
      setScannerKey((k) => k + 1);
      setShowScanner(true);
    }, 500); // 400-800ms recommended on mobile; 500ms is a safe default
  };

  // ---------- Small UI helpers ----------
  const openScanner = () => {
    lastScannedRef.current = null;
    setScannerKey((k) => k + 1);
    setShowScanner(true);
  };

  // ---------- Render ----------
  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <div className="sticky top-0 z-20 bg-primary text-primary-foreground shadow-md">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/sales")} className="text-primary-foreground">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-xl font-bold">New Sale</h1>
          </div>

          {(saleMode === "accessory" || saleMode === "phone" || saleMode === "airtime") && (
            <Sheet open={cartOpen} onOpenChange={setCartOpen}>
              <SheetTrigger asChild>
                <Button variant="secondary" size="sm" className="relative">
                  <ShoppingCart className="h-5 w-5" />
                  {totalItems > 0 && (
                    <Badge className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center bg-accent">
                      {totalItems}
                    </Badge>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full sm:max-w-md">
                <SheetHeader>
                  <SheetTitle>Cart</SheetTitle>
                </SheetHeader>
                <div className="mt-6 space-y-4">
                  {saleItems.length === 0 ? (
                    <div className="text-center py-8">
                      <ShoppingBag className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>Cart is empty</p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3 max-h-[40vh] overflow-y-auto">
                        {saleItems.map((item) => (
                          <Card key={item.uid} className="p-3">
                            <div className="flex items-start justify-between mb-2">
                              <div>
                                <p className="font-medium">{item.name}</p>
                                {item.imei && (
                                  <p className="text-xs text-muted-foreground font-mono">IMEI: {item.imei}</p>
                                )}
                                <p className="text-sm text-muted-foreground">
                                  {shopCurrency} {item.price.toFixed(2)}
                                </p>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => removeItem(item.inventoryId || item.phoneId || "")}
                                className="h-8 w-8"
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                            <div className="flex items-center justify-between">
                              {item.itemType === "accessory" ? (
                                <div className="flex items-center gap-2">
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => updateQuantity(item.inventoryId || "", item.quantity - 1)}
                                    className="h-8 w-8"
                                  >
                                    <Minus className="h-4 w-4" />
                                  </Button>
                                  <span className="w-10 text-center font-medium">{item.quantity}</span>
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => updateQuantity(item.inventoryId || "", item.quantity + 1)}
                                    className="h-8 w-8"
                                  >
                                    <Plus className="h-4 w-4" />
                                  </Button>
                                </div>
                              ) : (
                                <Badge variant="secondary">Qty: {item.quantity}</Badge>
                              )}
                              <p className="font-bold">
                                {shopCurrency} {item.subtotal.toFixed(2)}
                              </p>
                            </div>
                          </Card>
                        ))}
                      </div>
                      <div className="space-y-3 pt-4 border-t">
                        <div>
                          <Label>Payment</Label>
                          <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cash">Cash</SelectItem>
                              <SelectItem value="mpesa">M-Pesa</SelectItem>
                              <SelectItem value="card">Card</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label>Notes</Label>
                          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
                        </div>
                        <div className="flex items-center justify-between py-3 text-lg font-bold border-t">
                          <span>Total</span>
                          <span className="text-primary">
                            {shopCurrency} {calculateTotal().toFixed(2)}
                          </span>
                        </div>
                        <Button onClick={handleSubmit} className="w-full" size="lg" disabled={isSubmitting}>
                          {isSubmitting ? "Processing..." : "Complete Sale"}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          )}
        </div>

        <div className="px-4 pb-4 space-y-3">
          {(userRole === "admin" || userRole === "manager") && (
            <div>
              <Label className="text-primary-foreground/80 text-xs">Select Shop</Label>
              <Select value={selectedShopId} onValueChange={(v) => setSelectedShopId(v)}>
                <SelectTrigger className="bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground">
                  <SelectValue placeholder="Select shop..." />
                </SelectTrigger>
                <SelectContent>
                  {shops.map((shop) => (
                    <SelectItem key={shop.id} value={shop.id}>
                      {shop.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Tabs value={saleMode} onValueChange={(v: any) => setSaleMode(v)} className="w-full">
            <TabsList className="grid w-full grid-cols-4 bg-primary-foreground/10">
              <TabsTrigger
                value="accessory"
                disabled={agentMode === 'field'}
                className="data-[state=active]:bg-primary-foreground data-[state=active]:text-primary"
              >
                <Package className="h-4 w-4 mr-1" />
                Items
              </TabsTrigger>
              <TabsTrigger
                value="airtime"
                className="data-[state=active]:bg-primary-foreground data-[state=active]:text-primary"
              >
                <Smartphone className="h-4 w-4 mr-1" />
                Airtime
              </TabsTrigger>
              <TabsTrigger
                value="phone"
                disabled={agentMode === 'field'}
                className="data-[state=active]:bg-primary-foreground data-[state=active]:text-primary"
              >
                <Smartphone className="h-4 w-4 mr-1" />
                Phones
              </TabsTrigger>
              <TabsTrigger
                value="sim"
                className="data-[state=active]:bg-primary-foreground data-[state=active]:text-primary"
              >
                <Smartphone className="h-4 w-4 mr-1" />
                SIMs
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {(saleMode === "accessory" || saleMode === "airtime") && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-primary-foreground/60" />
                <Input
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground placeholder:text-primary-foreground/60"
                />
              </div>

              {categories.length > 0 && (
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="p-4">
        {(saleMode === "accessory" || saleMode === "airtime") ? (
          <>
            {filteredInventory.length === 0 ? (
              <div className="text-center py-12">
                <Package className="h-16 w-16 mx-auto mb-3 opacity-50" />
                <p>No products</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {filteredInventory.map((item) => (
                  <Card
                    key={item.id}
                    className="p-2 cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => addItemToCart(item)}
                  >
                    <div className="aspect-square bg-muted rounded-md mb-1 flex items-center justify-center">
                      <Package className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium text-xs mb-0.5 line-clamp-2">{item.item_name}</h3>
                    <p className="text-primary font-bold text-sm">
                      {shopCurrency} {item.unit_price.toFixed(2)}
                    </p>
                    <Badge variant="secondary" className="text-xs">
                      {item.stock_quantity}
                    </Badge>
                  </Card>
                ))}
              </div>
            )}
          </>
        ) : saleMode === "phone" ? (
          <>
            {availablePhones.length === 0 ? (
              <div className="text-center py-12">
                <Smartphone className="h-16 w-16 mx-auto mb-3 opacity-50" />
                <p>No phones available</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {availablePhones.map((phone) => (
                  <Card
                    key={phone.id}
                    className="p-3 cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => addPhoneToCart(phone)}
                  >
                    <div className="aspect-square bg-muted rounded-md mb-2 flex items-center justify-center">
                      <Smartphone className="h-12 w-12 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium text-sm mb-1 line-clamp-2">
                      {phone.product_master_catalog?.name || phone.model || "Phone"}
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono mb-1">IMEI: {phone.imei}</p>
                    {phone.product_master_catalog?.suggested_price && (
                      <p className="text-primary font-bold text-sm">
                        {shopCurrency} {phone.product_master_catalog.suggested_price}
                      </p>
                    )}
                    <Badge variant="secondary" className="text-xs mt-1">
                      Available
                    </Badge>
                  </Card>
                ))}
              </div>
            )}
          </>
        ) : (
          // SIM flow
          <div className="max-w-2xl mx-auto space-y-6">
            {!simCard && !isNewSim && !showSimBrowser && (
              <Card className="p-8 text-center bg-gradient-to-br from-green-50 to-white border-green-200">
                <Smartphone className="h-20 w-20 mx-auto mb-4 text-green-600" />
                <h2 className="text-2xl font-bold mb-2">Scan SIM Barcode</h2>
                <p className="text-muted-foreground mb-6">Use the scanner to track SIM card sales</p>
                <div className="space-y-3">
                  <Button
                    onClick={openScanner}
                    size="lg"
                    className="w-full max-w-xs bg-green-600 hover:bg-green-700 text-lg h-14"
                  >
                    <ScanBarcode className="h-6 w-6 mr-2" />
                    Start Scanning
                  </Button>
                  <Button
                    onClick={() => setShowSimBrowser(true)}
                    size="lg"
                    variant="outline"
                    className="w-full max-w-xs text-lg h-14"
                  >
                    <Package className="h-6 w-6 mr-2" />
                    Browse SIM Cards ({availableSims.length})
                  </Button>
                </div>

                <div className="mt-6 pt-6 border-t">
                  <Label className="text-sm font-medium">Or enter barcode manually</Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      value={scannedBarcode}
                      onChange={(e) => setScannedBarcode(e.target.value)}
                      placeholder="Enter barcode..."
                      className="text-lg h-12"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && scannedBarcode) {
                          lookupSim(scannedBarcode);
                        }
                      }}
                    />
                    <Button
                      onClick={() => scannedBarcode && lookupSim(scannedBarcode)}
                      size="lg"
                      disabled={!scannedBarcode || lookingUp}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      {lookingUp ? "..." : "Lookup"}
                    </Button>
                    {scannedBarcode && (
                      <Button onClick={() => setScannedBarcode("")} size="lg" variant="ghost">
                        ×
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            )}

            {showSimBrowser && !simCard && !isNewSim && (
              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-lg">Available SIM Cards</h3>
                    <p className="text-sm text-muted-foreground">Select a SIM to sell</p>
                  </div>
                  <Button variant="outline" onClick={() => setShowSimBrowser(false)}>
                    Back
                  </Button>
                </div>

                {availableSims.length === 0 ? (
                  <div className="text-center py-8">
                    <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p className="text-muted-foreground">No SIM cards in stock</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {availableSims.map((sim) => (
                      <Card
                        key={sim.id}
                        className="p-4 cursor-pointer hover:shadow-md transition-shadow"
                        onClick={() => {
                          setSimCard(sim);
                          setShowSimBrowser(false);
                        }}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-bold">{sim.item_name || "SIM Card"}</p>
                            <p className="text-sm text-muted-foreground font-mono">{sim.barcode}</p>
                            {sim.iccid && <p className="text-xs text-muted-foreground">ICCID: {sim.iccid}</p>}
                          </div>
                          <Badge variant="secondary">In Stock</Badge>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {isNewSim && (
              <Card className="p-6 border-orange-300 bg-orange-50">
                <div className="flex items-start gap-3 mb-4">
                  <AlertCircle className="h-6 w-6 text-orange-600 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-bold text-lg">New SIM Card</h3>
                    <p className="text-sm text-muted-foreground">
                      This barcode is not in the system. Register it below.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label>Barcode *</Label>
                    <Input value={newSim.barcode} disabled className="bg-white" />
                  </div>
                  <div>
                    <Label>Product Name *</Label>
                    <Input
                      value={newSim.item_name}
                      onChange={(e) => setNewSim((p) => ({ ...p, item_name: e.target.value }))}
                      placeholder="e.g., Safaricom SIM, Airtel SIM"
                      className="bg-white"
                    />
                  </div>

                  <div>
                    <Label>ICCID (Optional)</Label>
                    <Input
                      value={newSim.iccid}
                      onChange={(e) => setNewSim((p) => ({ ...p, iccid: e.target.value }))}
                      placeholder="19-20 digit number"
                      className="bg-white"
                    />
                  </div>

                  <div>
                    <Label>Batch Number (Optional)</Label>
                    <Input
                      value={newSim.batch_number}
                      onChange={(e) => setNewSim((p) => ({ ...p, batch_number: e.target.value }))}
                      placeholder="Batch/Lot number"
                      className="bg-white"
                    />
                  </div>

                  <div>
                    <Label>Expiry Date (Optional)</Label>
                    <Input
                      type="date"
                      value={newSim.expiry_date}
                      onChange={(e) => setNewSim((p) => ({ ...p, expiry_date: e.target.value }))}
                      className="bg-white"
                    />
                  </div>

                  <Button
                    onClick={handleRegisterSim}
                    className="w-full bg-green-600 hover:bg-green-700"
                    size="lg"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Registering..." : "Register SIM"}
                  </Button>

                  <Button variant="outline" onClick={reopenScanner} className="w-full">
                    Cancel
                  </Button>
                </div>
              </Card>
            )}

            {simCard && !isNewSim && (
              <Card className="p-6 border-green-300 bg-green-50">
                <div className="flex items-start gap-3 mb-4">
                  <CheckCircle className="h-6 w-6 text-green-600 flex-shrink-0 mt-1" />
                  <div className="flex-1">
                    <h3 className="font-bold text-lg">SIM Card Found</h3>
                    <p className="text-sm text-muted-foreground">Review details and complete sale</p>
                  </div>
                </div>

                <div className="space-y-3 mb-6 bg-white p-4 rounded-lg">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Barcode:</span>
                    <span className="font-bold">{simCard.barcode}</span>
                  </div>
                  {simCard.iccid && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">ICCID:</span>
                      <span className="font-mono text-sm">{simCard.iccid}</span>
                    </div>
                  )}
                  {simCard.batch_number && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Batch:</span>
                      <span>{simCard.batch_number}</span>
                    </div>
                  )}
                  {simCard.expiry_date && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Expiry:</span>
                      <span>{new Date(simCard.expiry_date).toLocaleDateString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t">
                    <span className="text-muted-foreground">Status:</span>
                    <span className={`font-bold ${simCard.status === "sold" ? "text-red-600" : "text-green-600"}`}>
                      {simCard.status === "sold" ? "SOLD" : "AVAILABLE"}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t">
                    <span className="text-muted-foreground">Price:</span>
                    <span className="font-bold text-lg text-green-600">
                      {shopCurrency} {simPrice.toFixed(2)}
                    </span>
                  </div>
                </div>

                {simCard.status !== "sold" ? (
                  <>
                    <Button
                      onClick={handleCompleteSim}
                      className="w-full bg-green-600 hover:bg-green-700 text-lg h-14 mb-3"
                      size="lg"
                      disabled={isSubmitting}
                    >
                      <CheckCircle className="h-5 w-5 mr-2" />
                      {isSubmitting ? "Processing..." : `Complete Sale - ${shopCurrency} ${simPrice.toFixed(2)}`}
                    </Button>

                    <Button variant="outline" onClick={reopenScanner} className="w-full">
                      Scan Another
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" onClick={reopenScanner} className="w-full">
                    Scan Another
                  </Button>
                )}
              </Card>
            )}
          </div>
        )}
      </div>

      <Button
        onClick={openScanner}
        size="lg"
        className="fixed bottom-20 md:bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-30"
      >
        <ScanBarcode className="h-6 w-6" />
      </Button>

      {/* Scanner modal (external component) */}
      {showScanner && (
        <BarcodeScanner key={scannerKey} onScan={handleBarcodeScanned} onClose={() => setShowScanner(false)} />
      )}

      {/* Lookup overlay */}
      {lookingUp && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4" />
            <p className="text-center">Looking up barcode...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewSale;
