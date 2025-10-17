import { useState, useEffect, useRef } from "react";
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
import { ArrowLeft, Search, Plus, Minus, Trash2, ShoppingCart, ScanBarcode, ShoppingBag, Package, Smartphone, CheckCircle, AlertCircle } from "lucide-react";

interface InventoryItem {
  id: string;
  item_name: string;
  unit_price: number;
  stock_quantity: number;
  barcode: string | null;
}

interface SaleItem {
  inventoryId: string;
  name: string;
  quantity: number;
  price: number;
  subtotal: number;
}

interface SimCard {
  id: string;
  barcode: string;
  iccid: string | null;
  batch_number: string | null;
  status: string;
  expiry_date: string | null;
  item_name: string | null;
}

const NewSale = () => {
  const navigate = useNavigate();
  const { user, userShopId, userRole } = useAuth();
  const { toast } = useToast();
  const [saleMode, setSaleMode] = useState<"accessory" | "sim" | "phone">("accessory");
  const [shops, setShops] = useState<{ id: string; name: string }[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>(userShopId || "");
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [filteredInventory, setFilteredInventory] = useState<InventoryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [shopCurrency, setShopCurrency] = useState("KES");
  const [lookingUp, setLookingUp] = useState(false);
  const lastScannedRef = useRef<{ barcode: string; time: number } | null>(null);
  
  // SIM sale states
  const [scannedBarcode, setScannedBarcode] = useState("");
  const [simCard, setSimCard] = useState<SimCard | null>(null);
  const [isNewSim, setIsNewSim] = useState(false);
  const [simInventoryId, setSimInventoryId] = useState<string | null>(null);
  const [newSim, setNewSim] = useState({
    barcode: "",
    item_name: "",
    iccid: "",
    batch_number: "",
    expiry_date: "",
  });
  const [showSimBrowser, setShowSimBrowser] = useState(false);
  const [availableSims, setAvailableSims] = useState<SimCard[]>([]);
  const [availablePhones, setAvailablePhones] = useState<any[]>([]);
  const [selectedPhone, setSelectedPhone] = useState<any>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [categories, setCategories] = useState<any[]>([]);

  useEffect(() => {
    // Fetch shops for admins/managers
    if (userRole === "admin" || userRole === "manager") {
      fetchShops();
    }
    // Set default shop
    if (userShopId) {
      setSelectedShopId(userShopId);
    }
  }, [userShopId, userRole]);

  useEffect(() => {
    if (selectedShopId) {
      fetchInventory();
      fetchShopDetails();
      fetchSimInventory();
      fetchAvailableSims();
      fetchAvailablePhones();
      fetchCategories();
    }
  }, [selectedShopId]);

  useEffect(() => {
    let filtered = inventory.filter(
      (item) =>
        item.stock_quantity > 0 &&
        (item.item_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.barcode?.includes(searchQuery))
    );
    
    // Apply category filter
    if (categoryFilter !== "all") {
      filtered = filtered.filter((item: any) => item.category_id === categoryFilter);
    }
    
    setFilteredInventory(filtered);
  }, [searchQuery, inventory, categoryFilter]);

  const fetchShops = async () => {
    const { data } = await supabase.from("shops").select("id, name").eq("status", "active");
    if (data) setShops(data);
  };

  const fetchShopDetails = async () => {
    if (!selectedShopId) return;
    const { data } = await supabase.from("shops").select("currency_code").eq("id", selectedShopId).maybeSingle();
    if (data) setShopCurrency(data.currency_code || "KES");
  };

  const fetchSimInventory = async () => {
    if (!selectedShopId) return;
    const { data } = await supabase
      .from("inventory")
      .select("id")
      .eq("shop_id", selectedShopId)
      .eq("product_type", "sim_card")
      .maybeSingle();
    
    if (data) {
      setSimInventoryId(data.id);
    } else {
      // Auto-create SIM inventory record if it doesn't exist
      const { data: newInventory, error } = await supabase
        .from("inventory")
        .insert({
          shop_id: selectedShopId,
          item_name: "SIM Cards",
          product_type: "sim_card",
          stock_quantity: 0,
          unit_price: 0,
          category: "SIM",
        })
        .select()
        .single();
      
      if (newInventory && !error) {
        setSimInventoryId(newInventory.id);
      }
    }
  };

  const fetchInventory = async () => {
    if (!selectedShopId) return;
    const { data, error } = await supabase
      .from("inventory")
      .select("id, item_name, unit_price, stock_quantity, barcode")
      .eq("shop_id", selectedShopId)
      .gt("stock_quantity", 0);

    if (error) {
      toast({ title: "Error", description: "Failed to load inventory", variant: "destructive" });
    } else if (data) {
      setInventory(data);
    }
  };

  const fetchAvailableSims = async () => {
    if (!selectedShopId) return;
    const { data } = await supabase
      .from("sim_cards")
      .select("*")
      .eq("shop_id", selectedShopId)
      .eq("status", "in_stock")
      .order("created_at", { ascending: false });
    
    if (data) {
      setAvailableSims(data);
    }
  };

  const fetchAvailablePhones = async () => {
    if (!selectedShopId) return;
    const { data } = await supabase
      .from("phones")
      .select("*, product_master_catalog(name, suggested_price)")
      .eq("shop_id", selectedShopId)
      .eq("status", "in_stock")
      .order("created_at", { ascending: false });
    
    if (data) {
      setAvailablePhones(data);
    }
  };

  const fetchCategories = async () => {
    const { data } = await supabase
      .from("product_categories")
      .select("*")
      .eq("status", "active")
      .order("sort_order");
    
    if (data) {
      setCategories(data);
    }
  };

  const handleBarcodeScanned = async (barcode: string) => {
    // Prevent duplicate scans within 2 seconds
    const now = Date.now();
    if (lastScannedRef.current?.barcode === barcode && 
        now - lastScannedRef.current.time < 2000) {
      return; // Ignore duplicate within 2 seconds
    }
    lastScannedRef.current = { barcode, time: now };

    if (saleMode === "sim") {
      setScannedBarcode(barcode);
      setShowScanner(false);
      await lookupSim(barcode);
    } else {
      const item = inventory.find((i) => i.barcode === barcode);
      if (item) {
        addItemToCart(item);
        setShowScanner(false);
        toast({ title: "Item added", description: item.item_name });
      } else {
        toast({ title: "Not found", description: "Barcode not in inventory", variant: "destructive" });
      }
    }
  };

  const lookupSim = async (barcode: string) => {
    if (!selectedShopId) return;

    setLookingUp(true);
    const { data, error } = await supabase
      .from("sim_cards")
      .select("*")
      .eq("barcode", barcode)
      .eq("shop_id", selectedShopId)
      .maybeSingle();

    setLookingUp(false);

    if (error) {
      toast({ title: "Error", description: "Failed to lookup SIM", variant: "destructive" });
      return;
    }

    if (data) {
      setSimCard(data);
      setIsNewSim(false);
      
      if (data.status === "sold") {
        toast({ title: "Already Sold", description: "This SIM has already been sold", variant: "destructive" });
      }
    } else {
      setIsNewSim(true);
      setSimCard(null);
      setNewSim({ ...newSim, barcode });
      toast({ title: "New SIM", description: "Register this SIM to continue" });
    }
  };

  const handleRegisterSim = async () => {
    if (!selectedShopId || !newSim.barcode) {
      toast({ title: "Error", description: "Barcode is required", variant: "destructive" });
      return;
    }

    // Check if barcode already exists
    const { data: existingSim } = await supabase
      .from("sim_cards")
      .select("id, status, item_name")
      .eq("barcode", newSim.barcode)
      .maybeSingle();

    if (existingSim) {
      toast({ 
        title: "Duplicate Barcode", 
        description: `This barcode is already registered${existingSim.item_name ? ` as "${existingSim.item_name}"` : ''} with status: ${existingSim.status}`, 
        variant: "destructive" 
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
      console.error("Failed to register SIM:", simError);
      
      // Enhanced error handling
      let errorMessage = "Failed to register SIM";
      if (simError.message.includes("row-level security") || simError.message.includes("policy")) {
        errorMessage = "You don't have permission to register SIMs. Contact your manager.";
      } else if (simError.message.includes("duplicate") || simError.code === "23505") {
        errorMessage = "This barcode already exists in the system.";
      } else if (simError.message) {
        errorMessage = `Failed to register SIM: ${simError.message}`;
      }
      
      toast({ title: "Error", description: errorMessage, variant: "destructive" });
      return;
    }

    if (simData) {
      setSimCard(simData);
      setIsNewSim(false);
      toast({ title: "Success", description: `SIM registered successfully` });
    }
  };

  const addItemToCart = (item: InventoryItem) => {
    const existing = saleItems.find((s) => s.inventoryId === item.id);
    if (existing) {
      if (existing.quantity < item.stock_quantity) {
        updateQuantity(item.id, existing.quantity + 1);
      } else {
        toast({ title: "Out of stock", variant: "destructive" });
      }
    } else {
      setSaleItems([...saleItems, {
        inventoryId: item.id,
        name: item.item_name,
        quantity: 1,
        price: item.unit_price,
        subtotal: item.unit_price,
      }]);
    }
  };

  const updateQuantity = (inventoryId: string, newQty: number) => {
    const item = inventory.find((i) => i.id === inventoryId);
    if (!item) return;
    if (newQty < 1) {
      removeItem(inventoryId);
      return;
    }
    if (newQty > item.stock_quantity) {
      toast({ title: "Insufficient stock", variant: "destructive" });
      return;
    }
    setSaleItems(saleItems.map((s) => s.inventoryId === inventoryId ? { ...s, quantity: newQty, subtotal: s.price * newQty } : s));
  };

  const removeItem = (inventoryId: string) => {
    setSaleItems(saleItems.filter((s) => s.inventoryId !== inventoryId));
  };

  const calculateTotal = () => saleItems.reduce((sum, item) => sum + item.subtotal, 0);

  const handleSubmit = async () => {
    if (saleItems.length === 0 || !user || !selectedShopId) return;

    const { data: saleData, error: saleError } = await supabase
      .from("sales")
      .insert({ agent_id: user.id, shop_id: selectedShopId, total_amount: calculateTotal(), payment_method: paymentMethod, notes: notes || null, status: "completed" })
      .select()
      .single();

    if (saleError || !saleData) {
      toast({ title: "Error", description: "Failed to create sale", variant: "destructive" });
      return;
    }

    const salesItemsData = saleItems.map((item) => ({
      sale_id: saleData.id,
      inventory_id: item.inventoryId,
      item_name: item.name,
      quantity: item.quantity,
      unit_price: item.price,
      subtotal: item.subtotal,
    }));

    const { error: itemsError } = await supabase.from("sales_items").insert(salesItemsData);
    if (itemsError) {
      toast({ title: "Error", variant: "destructive" });
      return;
    }

    toast({ title: "Success", description: `Sale completed: ${shopCurrency} ${calculateTotal().toFixed(2)}` });
    navigate("/sales");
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

    const { data: saleData, error: saleError } = await supabase
      .from("sales")
      .insert({
        agent_id: user.id,
        shop_id: selectedShopId,
        total_amount: 0,
        payment_method: "tracking",
        notes: `SIM Card Sale - Barcode: ${simCard.barcode}`,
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
      inventory_id: simInventoryId,
      item_name: `SIM Card - ${simCard.barcode}`,
      quantity: 1,
      unit_price: 0,
      subtotal: 0,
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

    toast({ title: "Success", description: "SIM sale recorded successfully", duration: 3000 });
    
    setScannedBarcode("");
    setSimCard(null);
    setIsNewSim(false);
    setNewSim({ barcode: "", item_name: "", iccid: "", batch_number: "", expiry_date: "" });
    fetchAvailableSims(); // Refresh available SIMs
  };

  const totalItems = saleItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <div className="sticky top-0 z-20 bg-primary text-primary-foreground shadow-md">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/sales")} className="text-primary-foreground"><ArrowLeft className="h-5 w-5" /></Button>
            <h1 className="text-xl font-bold">New Sale</h1>
          </div>
          {saleMode === "accessory" && (
          <Sheet open={cartOpen} onOpenChange={setCartOpen}>
            <SheetTrigger asChild>
              <Button variant="secondary" size="sm" className="relative">
                <ShoppingCart className="h-5 w-5" />
                {totalItems > 0 && <Badge className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center bg-accent">{totalItems}</Badge>}
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-full sm:max-w-md">
              <SheetHeader><SheetTitle>Cart</SheetTitle></SheetHeader>
              <div className="mt-6 space-y-4">
                {saleItems.length === 0 ? (
                  <div className="text-center py-8"><ShoppingBag className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>Cart is empty</p></div>
                ) : (
                  <>
                    <div className="space-y-3 max-h-[40vh] overflow-y-auto">
                      {saleItems.map((item) => (
                        <Card key={item.inventoryId} className="p-3">
                          <div className="flex items-start justify-between mb-2">
                            <div><p className="font-medium">{item.name}</p><p className="text-sm text-muted-foreground">{shopCurrency} {item.price.toFixed(2)}</p></div>
                            <Button variant="ghost" size="icon" onClick={() => removeItem(item.inventoryId)} className="h-8 w-8"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Button variant="outline" size="icon" onClick={() => updateQuantity(item.inventoryId, item.quantity - 1)} className="h-8 w-8"><Minus className="h-4 w-4" /></Button>
                              <span className="w-10 text-center font-medium">{item.quantity}</span>
                              <Button variant="outline" size="icon" onClick={() => updateQuantity(item.inventoryId, item.quantity + 1)} className="h-8 w-8"><Plus className="h-4 w-4" /></Button>
                            </div>
                            <p className="font-bold">{shopCurrency} {item.subtotal.toFixed(2)}</p>
                          </div>
                        </Card>
                      ))}
                    </div>
                    <div className="space-y-3 pt-4 border-t">
                      <div><Label>Payment</Label><Select value={paymentMethod} onValueChange={setPaymentMethod}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="cash">Cash</SelectItem><SelectItem value="mpesa">M-Pesa</SelectItem><SelectItem value="card">Card</SelectItem></SelectContent></Select></div>
                      <div><Label>Notes</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} /></div>
                      <div className="flex items-center justify-between py-3 text-lg font-bold border-t"><span>Total</span><span className="text-primary">{shopCurrency} {calculateTotal().toFixed(2)}</span></div>
                      <Button onClick={handleSubmit} className="w-full" size="lg">Complete Sale</Button>
                    </div>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
          )}
        </div>
        <div className="px-4 pb-4 space-y-3">
          {/* Shop selector for admins/managers */}
          {(userRole === "admin" || userRole === "manager") && (
            <div>
              <Label className="text-primary-foreground/80 text-xs">Select Shop</Label>
              <Select value={selectedShopId} onValueChange={setSelectedShopId}>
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
            <TabsList className="grid w-full grid-cols-3 bg-primary-foreground/10">
              <TabsTrigger value="accessory" className="data-[state=active]:bg-primary-foreground data-[state=active]:text-primary">
                <Package className="h-4 w-4 mr-1" />
                Items
              </TabsTrigger>
              <TabsTrigger value="phone" className="data-[state=active]:bg-primary-foreground data-[state=active]:text-primary">
                <Smartphone className="h-4 w-4 mr-1" />
                Phones
              </TabsTrigger>
              <TabsTrigger value="sim" className="data-[state=active]:bg-primary-foreground data-[state=active]:text-primary">
                <Smartphone className="h-4 w-4 mr-1" />
                SIMs
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {saleMode === "accessory" && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-primary-foreground/60" />
                <Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground placeholder:text-primary-foreground/60" />
              </div>
              {categories.length > 0 && (
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="p-4">
        {saleMode === "accessory" ? (
          <>
            {filteredInventory.length === 0 ? (
              <div className="text-center py-12"><Package className="h-16 w-16 mx-auto mb-3 opacity-50" /><p>No products</p></div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {filteredInventory.map((item) => (
                  <Card key={item.id} className="p-2 cursor-pointer hover:shadow-md transition-shadow" onClick={() => addItemToCart(item)}>
                    <div className="aspect-square bg-muted rounded-md mb-1 flex items-center justify-center">
                      <Package className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium text-xs mb-0.5 line-clamp-2">{item.item_name}</h3>
                    <p className="text-primary font-bold text-sm">{shopCurrency} {item.unit_price.toFixed(2)}</p>
                    <Badge variant="secondary" className="text-xs">{item.stock_quantity}</Badge>
                  </Card>
                ))}
              </div>
            )}
          </>
        ) : saleMode === "phone" ? (
          <div className="max-w-2xl mx-auto">
            {availablePhones.length === 0 ? (
              <Card className="p-8 text-center">
                <Smartphone className="h-16 w-16 mx-auto mb-3 opacity-50" />
                <p className="text-muted-foreground">No phones available in stock</p>
              </Card>
            ) : (
              <div className="space-y-3">
                <h3 className="font-bold text-lg">Select Phone to Sell</h3>
                <div className="grid gap-2">
                  {availablePhones.map((phone) => (
                    <Card 
                      key={phone.id} 
                      className="p-3 cursor-pointer hover:shadow-md transition-shadow"
                      onClick={() => setSelectedPhone(phone)}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <p className="font-bold text-sm">
                            {phone.product_master_catalog?.name || phone.model || "Phone"}
                          </p>
                          <p className="text-xs text-muted-foreground font-mono">IMEI: {phone.imei}</p>
                          {phone.serial_number && (
                            <p className="text-xs text-muted-foreground">SN: {phone.serial_number}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <Badge variant="secondary" className="text-xs">Available</Badge>
                          {phone.product_master_catalog?.suggested_price && (
                            <p className="text-xs text-primary font-bold mt-1">
                              {shopCurrency} {phone.product_master_catalog.suggested_price}
                            </p>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}
            
            {selectedPhone && (
              <Card className="mt-4 p-6 border-green-300 bg-green-50">
                <h3 className="font-bold text-lg mb-4">Confirm Phone Sale</h3>
                <div className="space-y-2 bg-white p-4 rounded-lg mb-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Model:</span>
                    <span className="font-medium">
                      {selectedPhone.product_master_catalog?.name || selectedPhone.model || "N/A"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">IMEI:</span>
                    <span className="font-mono">{selectedPhone.imei}</span>
                  </div>
                  {selectedPhone.serial_number && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Serial:</span>
                      <span className="font-mono">{selectedPhone.serial_number}</span>
                    </div>
                  )}
                </div>
                <Button 
                  onClick={async () => {
                    // Handle phone sale similar to SIM
                    if (!user || !selectedShopId) return;
                    
                    const { data: saleData, error: saleError } = await supabase
                      .from("sales")
                      .insert({
                        agent_id: user.id,
                        shop_id: selectedShopId,
                        total_amount: selectedPhone.product_master_catalog?.suggested_price || 0,
                        payment_method: "cash",
                        notes: `Phone Sale - IMEI: ${selectedPhone.imei}`,
                        status: "completed",
                      })
                      .select()
                      .single();

                    if (saleError || !saleData) {
                      toast({ title: "Error", description: "Failed to create sale", variant: "destructive" });
                      return;
                    }

                    const { error: updateError } = await supabase
                      .from("phones")
                      .update({
                        status: "sold",
                        sold_in_sale_id: saleData.id,
                      })
                      .eq("id", selectedPhone.id);

                    if (updateError) {
                      toast({ title: "Error", description: "Failed to update phone status", variant: "destructive" });
                      return;
                    }

                    toast({ title: "Success", description: "Phone sold successfully" });
                    setSelectedPhone(null);
                    fetchAvailablePhones();
                  }}
                  className="w-full bg-green-600 hover:bg-green-700 text-lg h-12"
                >
                  <CheckCircle className="h-5 w-5 mr-2" />
                  Complete Sale
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setSelectedPhone(null)}
                  className="w-full mt-2"
                >
                  Cancel
                </Button>
              </Card>
            )}
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-6">
            {!simCard && !isNewSim && !showSimBrowser && (
              <Card className="p-8 text-center bg-gradient-to-br from-green-50 to-white border-green-200">
                <Smartphone className="h-20 w-20 mx-auto mb-4 text-green-600" />
                <h2 className="text-2xl font-bold mb-2">Scan SIM Barcode</h2>
                <p className="text-muted-foreground mb-6">Use the scanner to track SIM card sales</p>
                <div className="space-y-3">
                  <Button 
                    onClick={() => setShowScanner(true)} 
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
                        if (e.key === 'Enter' && scannedBarcode) {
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
                      <Button 
                        onClick={() => setScannedBarcode("")}
                        size="lg"
                        variant="ghost"
                      >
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
                    <p className="text-sm text-muted-foreground">This barcode is not in the system. Register it below.</p>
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
                      onChange={(e) => setNewSim({ ...newSim, item_name: e.target.value })}
                      placeholder="e.g., Safaricom SIM, Airtel SIM"
                      className="bg-white"
                    />
                  </div>
                  <div>
                    <Label>ICCID (Optional)</Label>
                    <Input
                      value={newSim.iccid}
                      onChange={(e) => setNewSim({ ...newSim, iccid: e.target.value })}
                      placeholder="19-20 digit number"
                      className="bg-white"
                    />
                  </div>
                  <div>
                    <Label>Batch Number (Optional)</Label>
                    <Input
                      value={newSim.batch_number}
                      onChange={(e) => setNewSim({ ...newSim, batch_number: e.target.value })}
                      placeholder="Batch/Lot number"
                      className="bg-white"
                    />
                  </div>
                  <div>
                    <Label>Expiry Date (Optional)</Label>
                    <Input
                      type="date"
                      value={newSim.expiry_date}
                      onChange={(e) => setNewSim({ ...newSim, expiry_date: e.target.value })}
                      className="bg-white"
                    />
                  </div>
                  <Button onClick={handleRegisterSim} className="w-full bg-green-600 hover:bg-green-700" size="lg">
                    Register SIM
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setScannedBarcode("");
                      setIsNewSim(false);
                      setNewSim({ barcode: "", item_name: "", iccid: "", batch_number: "", expiry_date: "" });
                    }}
                    className="w-full"
                  >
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
                </div>
                
                {simCard.status !== "sold" ? (
                  <>
                    <Button 
                      onClick={handleCompleteSim} 
                      className="w-full bg-green-600 hover:bg-green-700 text-lg h-14 mb-3" 
                      size="lg"
                    >
                      <CheckCircle className="h-5 w-5 mr-2" />
                      Complete Sale
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setScannedBarcode("");
                        setSimCard(null);
                      }}
                      className="w-full"
                    >
                      Scan Another
                    </Button>
                  </>
                ) : (
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setScannedBarcode("");
                      setSimCard(null);
                    }}
                    className="w-full"
                  >
                    Scan Another SIM
                  </Button>
                )}
              </Card>
            )}
          </div>
        )}
      </div>
      <Button onClick={() => setShowScanner(true)} size="lg" className="fixed bottom-20 md:bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-30"><ScanBarcode className="h-6 w-6" /></Button>
      {showScanner && <BarcodeScanner onScan={handleBarcodeScanned} onClose={() => setShowScanner(false)} />}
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
