import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, Minus, Trash2 } from "lucide-react";

interface InventoryItem {
  id: string;
  item_name: string;
  stock_quantity: number;
  unit_price: number;
}

interface SaleItem {
  inventory_id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

const NewSale = () => {
  const { user, userShopId } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (userShopId) {
      fetchInventory();
    }
  }, [userShopId]);

  const fetchInventory = async () => {
    try {
      const { data, error } = await supabase
        .from("inventory")
        .select("*")
        .eq("shop_id", userShopId)
        .gt("stock_quantity", 0)
        .order("item_name");

      if (error) throw error;
      setInventory(data || []);
    } catch (error) {
      console.error("Error fetching inventory:", error);
      toast.error("Failed to load inventory");
    }
  };

  const addSaleItem = () => {
    if (inventory.length === 0) {
      toast.error("No items available in inventory");
      return;
    }

    const firstItem = inventory[0];
    setSaleItems([
      ...saleItems,
      {
        inventory_id: firstItem.id,
        item_name: firstItem.item_name,
        quantity: 1,
        unit_price: Number(firstItem.unit_price),
        subtotal: Number(firstItem.unit_price),
      },
    ]);
  };

  const updateSaleItem = (index: number, field: string, value: any) => {
    const newItems = [...saleItems];
    
    if (field === "inventory_id") {
      const item = inventory.find((i) => i.id === value);
      if (item) {
        newItems[index] = {
          ...newItems[index],
          inventory_id: value,
          item_name: item.item_name,
          unit_price: Number(item.unit_price),
          subtotal: Number(item.unit_price) * newItems[index].quantity,
        };
      }
    } else if (field === "quantity") {
      const qty = Math.max(1, parseInt(value) || 1);
      newItems[index] = {
        ...newItems[index],
        quantity: qty,
        subtotal: newItems[index].unit_price * qty,
      };
    }
    
    setSaleItems(newItems);
  };

  const removeSaleItem = (index: number) => {
    setSaleItems(saleItems.filter((_, i) => i !== index));
  };

  const calculateTotal = () => {
    return saleItems.reduce((sum, item) => sum + item.subtotal, 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (saleItems.length === 0) {
      toast.error("Please add at least one item");
      return;
    }

    if (!userShopId) {
      toast.error("No shop assigned to your account");
      return;
    }

    setLoading(true);

    try {
      // Create sale
      const { data: saleData, error: saleError } = await supabase
        .from("sales")
        .insert({
          agent_id: user?.id,
          shop_id: userShopId,
          total_amount: calculateTotal(),
          payment_method: paymentMethod,
          notes: notes,
          status: "completed",
        })
        .select()
        .single();

      if (saleError) throw saleError;

      // Create sale items
      const { error: itemsError } = await supabase.from("sales_items").insert(
        saleItems.map((item) => ({
          sale_id: saleData.id,
          inventory_id: item.inventory_id,
          item_name: item.item_name,
          quantity: item.quantity,
          unit_price: item.unit_price,
          subtotal: item.subtotal,
        }))
      );

      if (itemsError) throw itemsError;

      toast.success("Sale recorded successfully!");
      navigate("/sales");
    } catch (error: any) {
      console.error("Error creating sale:", error);
      toast.error(error.message || "Failed to create sale");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">New Sale</h1>
        <p className="text-muted-foreground">Record a new sales transaction</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Sale Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {saleItems.map((item, index) => (
              <div key={index} className="flex gap-4 items-end">
                <div className="flex-1">
                  <Label>Item</Label>
                  <Select
                    value={item.inventory_id}
                    onValueChange={(value) => updateSaleItem(index, "inventory_id", value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {inventory.map((inv) => (
                        <SelectItem key={inv.id} value={inv.id}>
                          {inv.item_name} (Stock: {inv.stock_quantity})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="w-32">
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => updateSaleItem(index, "quantity", e.target.value)}
                  />
                </div>
                <div className="w-32">
                  <Label>Price</Label>
                  <Input
                    type="text"
                    value={`$${item.unit_price.toFixed(2)}`}
                    disabled
                  />
                </div>
                <div className="w-32">
                  <Label>Subtotal</Label>
                  <Input
                    type="text"
                    value={`$${item.subtotal.toFixed(2)}`}
                    disabled
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeSaleItem(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              onClick={addSaleItem}
              className="w-full"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Item
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="mobile">Mobile Payment</SelectItem>
                  <SelectItem value="credit">Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Notes (Optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any notes about this sale..."
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <span className="text-lg font-semibold">Total Amount:</span>
              <span className="text-2xl font-bold text-primary">
                ${calculateTotal().toFixed(2)}
              </span>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/sales")}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button type="submit" disabled={loading || saleItems.length === 0} className="flex-1">
            {loading ? "Processing..." : "Complete Sale"}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default NewSale;
