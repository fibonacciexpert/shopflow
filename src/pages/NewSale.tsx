import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft, Camera, Search, Plus, Minus, X, Check } from "lucide-react";
import BarcodeScanner from "@/components/BarcodeScanner";

interface InventoryItem {
  id: string;
  item_name: string;
  unit_price: number;
  stock_quantity: number;
  barcode: string | null;
}

interface SaleItem {
  inventory_id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  barcode?: string;
}

const NewSale = () => {
  const navigate = useNavigate();
  const { user, userShopId } = useAuth();
  const [loading, setLoading] = useState(false);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [showScanner, setShowScanner] = useState(false);

  useEffect(() => {
    fetchInventory();
  }, [userShopId]);

  const fetchInventory = async () => {
    if (!userShopId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("inventory")
      .select("*")
      .eq("shop_id", userShopId)
      .gt("stock_quantity", 0)
      .order("item_name");

    if (error) {
      toast.error("Failed to load inventory");
    } else {
      setInventory(data || []);
    }
    setLoading(false);
  };

  const handleBarcodeScanned = async (barcode: string) => {
    setShowScanner(false);
    const item = inventory.find((i) => i.barcode === barcode);
    if (item) {
      addItemToCart(item, barcode);
      toast.success(`Added ${item.item_name}`);
    } else {
      toast.error("Product not found");
    }
  };

  const addItemToCart = (item: InventoryItem, barcode?: string) => {
    const existingItem = saleItems.find((si) => si.inventory_id === item.id);
    if (existingItem) {
      updateQuantity(item.id, existingItem.quantity + 1);
    } else {
      setSaleItems([...saleItems, {
        inventory_id: item.id,
        item_name: item.item_name,
        quantity: 1,
        unit_price: item.unit_price,
        subtotal: item.unit_price,
        barcode,
      }]);
    }
  };

  const updateQuantity = (inventoryId: string, newQuantity: number) => {
    const item = inventory.find((i) => i.id === inventoryId);
    if (!item) return;
    if (newQuantity > item.stock_quantity) {
      toast.error(`Only ${item.stock_quantity} items in stock`);
      return;
    }
    if (newQuantity < 1) {
      removeItem(inventoryId);
      return;
    }
    setSaleItems(saleItems.map((si) =>
      si.inventory_id === inventoryId
        ? { ...si, quantity: newQuantity, subtotal: si.unit_price * newQuantity }
        : si
    ));
  };

  const removeItem = (inventoryId: string) => {
    setSaleItems(saleItems.filter((si) => si.inventory_id !== inventoryId));
  };

  const calculateTotal = () => saleItems.reduce((sum, item) => sum + item.subtotal, 0);

  const handleSubmit = async () => {
    if (saleItems.length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    setLoading(true);
    try {
      const { data: sale, error: saleError } = await supabase
        .from("sales")
        .insert({
          agent_id: user!.id,
          shop_id: userShopId!,
          total_amount: calculateTotal(),
          payment_method: paymentMethod,
          notes: notes || null,
          status: "completed",
        })
        .select()
        .single();

      if (saleError) throw saleError;

      await supabase.from("sales_items").insert(
        saleItems.map((item) => ({
          sale_id: sale.id,
          inventory_id: item.inventory_id,
          item_name: item.item_name,
          quantity: item.quantity,
          unit_price: item.unit_price,
          subtotal: item.subtotal,
          barcode_scanned: item.barcode || null,
        }))
      );

      for (const item of saleItems) {
        const inventoryItem = inventory.find((i) => i.id === item.inventory_id);
        if (inventoryItem) {
          await supabase
            .from("inventory")
            .update({ stock_quantity: inventoryItem.stock_quantity - item.quantity })
            .eq("id", item.inventory_id);
        }
      }

      toast.success("Sale completed!");
      navigate("/sales");
    } catch (error: any) {
      toast.error(error.message || "Failed to complete sale");
    } finally {
      setLoading(false);
    }
  };

  const filteredInventory = inventory.filter((item) =>
    item.item_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)]">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-xl font-semibold">New Sale</h1>
        </div>
        <Button onClick={handleSubmit} disabled={loading || saleItems.length === 0}>
          <Check className="h-4 w-4 mr-2" />
          Complete
        </Button>
      </div>

      <Button size="lg" onClick={() => setShowScanner(true)} className="w-full mb-4 h-14">
        <Camera className="h-5 w-5 mr-2" />
        Scan Barcode
      </Button>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search products..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {saleItems.length > 0 && (
        <div className="mb-4">
          <h3 className="font-semibold mb-2 flex items-center justify-between">
            <span>Cart ({saleItems.length})</span>
            <span className="text-primary">${calculateTotal().toFixed(2)}</span>
          </h3>
          <div className="space-y-2">
            {saleItems.map((item) => (
              <div key={item.inventory_id} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex-1">
                  <p className="font-medium">{item.item_name}</p>
                  <p className="text-sm text-muted-foreground">${item.unit_price.toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="icon" variant="outline" onClick={() => updateQuantity(item.inventory_id, item.quantity - 1)} className="h-8 w-8">
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="w-8 text-center">{item.quantity}</span>
                  <Button size="icon" variant="outline" onClick={() => updateQuantity(item.inventory_id, item.quantity + 1)} className="h-8 w-8">
                    <Plus className="h-3 w-3" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => removeItem(item.inventory_id)} className="h-8 w-8 text-destructive">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <Label>Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="mobile">Mobile Money</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes..." rows={2} />
            </div>
          </div>
        </div>
      )}

      {saleItems.length === 0 && (
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <p className="text-center py-8">Loading...</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredInventory.map((item) => (
                <button key={item.id} onClick={() => addItemToCart(item)} className="p-4 border rounded-lg text-left hover:bg-accent">
                  <p className="font-medium text-sm mb-1">{item.item_name}</p>
                  <p className="text-primary font-semibold">${item.unit_price.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground">Stock: {item.stock_quantity}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {showScanner && <BarcodeScanner onScan={handleBarcodeScanned} onClose={() => setShowScanner(false)} />}
    </div>
  );
};

export default NewSale;
