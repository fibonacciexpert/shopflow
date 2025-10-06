import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import BarcodeScanner from "@/components/BarcodeScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Search, Plus, Minus, Trash2, ShoppingCart, ScanBarcode, ShoppingBag, Package } from "lucide-react";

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

const NewSale = () => {
  const navigate = useNavigate();
  const { user, userShopId } = useAuth();
  const { toast } = useToast();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [filteredInventory, setFilteredInventory] = useState<InventoryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [shopCurrency, setShopCurrency] = useState("KES");

  useEffect(() => {
    if (userShopId) {
      fetchInventory();
      fetchShopDetails();
    }
  }, [userShopId]);

  useEffect(() => {
    const filtered = inventory.filter(
      (item) =>
        item.stock_quantity > 0 &&
        (item.item_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.barcode?.includes(searchQuery))
    );
    setFilteredInventory(filtered);
  }, [searchQuery, inventory]);

  const fetchShopDetails = async () => {
    if (!userShopId) return;
    const { data } = await supabase.from("shops").select("currency_code").eq("id", userShopId).maybeSingle();
    if (data) setShopCurrency(data.currency_code || "KES");
  };

  const fetchInventory = async () => {
    if (!userShopId) return;
    const { data, error } = await supabase
      .from("inventory")
      .select("id, item_name, unit_price, stock_quantity, barcode")
      .eq("shop_id", userShopId)
      .gt("stock_quantity", 0);

    if (error) {
      toast({ title: "Error", description: "Failed to load inventory", variant: "destructive" });
    } else if (data) {
      setInventory(data);
    }
  };

  const handleBarcodeScanned = (barcode: string) => {
    const item = inventory.find((i) => i.barcode === barcode);
    if (item) {
      addItemToCart(item);
      setShowScanner(false);
      toast({ title: "Item added", description: item.item_name });
    } else {
      toast({ title: "Not found", description: "Barcode not in inventory", variant: "destructive" });
    }
  };

  useBarcodeScanner(handleBarcodeScanned, showScanner);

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
    if (saleItems.length === 0 || !user || !userShopId) return;

    const { data: saleData, error: saleError } = await supabase
      .from("sales")
      .insert({ agent_id: user.id, shop_id: userShopId, total_amount: calculateTotal(), payment_method: paymentMethod, notes: notes || null, status: "completed" })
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

  const totalItems = saleItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <div className="sticky top-0 z-20 bg-primary text-primary-foreground shadow-md">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/sales")} className="text-primary-foreground"><ArrowLeft className="h-5 w-5" /></Button>
            <h1 className="text-xl font-bold">New Sale</h1>
          </div>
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
        </div>
        <div className="px-4 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-primary-foreground/60" />
            <Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground placeholder:text-primary-foreground/60" />
          </div>
        </div>
      </div>
      <div className="p-4">
        {filteredInventory.length === 0 ? (
          <div className="text-center py-12"><Package className="h-16 w-16 mx-auto mb-3 opacity-50" /><p>No products</p></div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {filteredInventory.map((item) => (
              <Card key={item.id} className="p-3 cursor-pointer hover:shadow-lg" onClick={() => addItemToCart(item)}>
                <div className="aspect-square bg-muted rounded-md mb-2 flex items-center justify-center"><Package className="h-12 w-12 text-muted-foreground" /></div>
                <h3 className="font-medium text-sm mb-1 line-clamp-2">{item.item_name}</h3>
                <p className="text-primary font-bold">{shopCurrency} {item.unit_price.toFixed(2)}</p>
                <Badge variant="secondary" className="mt-1 text-xs">{item.stock_quantity} in stock</Badge>
              </Card>
            ))}
          </div>
        )}
      </div>
      <Button onClick={() => setShowScanner(true)} size="lg" className="fixed bottom-20 md:bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-30"><ScanBarcode className="h-6 w-6" /></Button>
      {showScanner && <BarcodeScanner onScanComplete={handleBarcodeScanned} onClose={() => setShowScanner(false)} />}
    </div>
  );
};

export default NewSale;
