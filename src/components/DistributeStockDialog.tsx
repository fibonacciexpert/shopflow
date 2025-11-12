import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

interface Shop {
  id: string;
  name: string;
}

interface MasterProduct {
  id: string;
  name: string;
  suggested_price: number | null;
}

interface DistributeStockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shops: Shop[];
  masterProducts: MasterProduct[];
  productType: "accessory" | "phone" | "sim_card" | "airtime";
  userRole: string | null;
  userShopId: string | null;
  onSuccess: () => void;
}

export const DistributeStockDialog = ({
  open,
  onOpenChange,
  shops,
  masterProducts,
  productType,
  userRole,
  userShopId,
  onSuccess,
}: DistributeStockDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [selectedShop, setSelectedShop] = useState("");
  const [quantity, setQuantity] = useState<number>(1);
  const [unitPrice, setUnitPrice] = useState<number>(0);
  
  // For phones/SIMs manual entry
  const [serialNumbers, setSerialNumbers] = useState<string>("");

  const handleDistribute = async () => {
    if (!selectedProduct || !selectedShop) {
      toast({ title: "Please select product and shop", variant: "destructive" });
      return;
    }

    // Role validation for shop managers
    if (userRole === "shop_manager" && selectedShop !== userShopId) {
      toast({ title: "You can only distribute to your own shop", variant: "destructive" });
      return;
    }

    try {
      setLoading(true);
      const product = masterProducts.find(p => p.id === selectedProduct);
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id;

      // Create distribution record
      const { data: distribution, error: distError } = await supabase
        .from("stock_distributions")
        .insert({
          product_id: selectedProduct,
          product_type: productType,
          distributor_id: userId,
          method: "manual",
        })
        .select()
        .single();

      if (distError) throw distError;

      if (productType === "accessory" || productType === "airtime") {
        // Fetch pricing from master catalog
        const { data: masterProduct } = await supabase
          .from("product_master_catalog")
          .select("cost_price, selling_price")
          .eq("id", selectedProduct)
          .maybeSingle();

        // Quantity-based distribution for accessories
        const { data: existing } = await supabase
          .from("inventory")
          .select("id, stock_quantity")
          .eq("master_product_id", selectedProduct)
          .eq("shop_id", selectedShop)
          .maybeSingle();

        if (existing) {
          // Update existing record
          await supabase
            .from("inventory")
            .update({
              stock_quantity: existing.stock_quantity + quantity,
              unit_price: unitPrice,
              selling_price: masterProduct?.selling_price || unitPrice,
              cost_price: masterProduct?.cost_price || 0,
              distributed_by: userId,
              last_distribution_date: new Date().toISOString(),
            })
            .eq("id", existing.id);
        } else {
          // Insert new record
          await supabase.from("inventory").insert({
            master_product_id: selectedProduct,
            shop_id: selectedShop,
            item_name: product?.name || "",
            stock_quantity: quantity,
            unit_price: unitPrice,
            selling_price: masterProduct?.selling_price || unitPrice,
            cost_price: masterProduct?.cost_price || 0,
            product_type: productType,
            distributed_by: userId,
            last_distribution_date: new Date().toISOString(),
          });
        }

        // Log distribution item
        await supabase.from("stock_distribution_items").insert({
          distribution_id: distribution.id,
          shop_id: selectedShop,
          quantity,
          unit_price: unitPrice,
        });

        toast({ title: `Distributed ${quantity} units successfully` });
      } else {
        // Fetch pricing from master catalog for phones/SIMs
        const { data: masterProduct } = await supabase
          .from("product_master_catalog")
          .select("cost_price, selling_price")
          .eq("id", selectedProduct)
          .maybeSingle();

        // Unit-based distribution for phones/SIMs
        const serials = serialNumbers
          .split("\n")
          .map(s => s.trim())
          .filter(s => s.length > 0);

        if (serials.length === 0) {
          toast({ title: "Please enter at least one serial number", variant: "destructive" });
          return;
        }

        const table = productType === "phone" ? "phones" : "sim_cards";
        const serialField = productType === "phone" ? "imei" : "barcode";

        const insertData = serials.map(serial => ({
          [serialField]: serial,
          shop_id: selectedShop,
          master_product_id: selectedProduct,
          status: "in_stock",
          distributed_by: userId,
          distribution_date: new Date().toISOString(),
          cost_price: masterProduct?.cost_price || 0,
          selling_price: masterProduct?.selling_price || 0,
          ...(productType === "phone" && { 
            model: product?.name,
            serial_number: null,
            barcode: null,
            batch_number: null,
            warranty_expires_at: null
          }),
        }));

        const { data: inserted, error: insertError } = await supabase
          .from(table)
          .insert(insertData)
          .select();

        if (insertError) throw insertError;

        // Log distribution items
        const itemsToLog = (inserted || []).map((item: any) => ({
          distribution_id: distribution.id,
          shop_id: selectedShop,
          [productType === "phone" ? "phone_id" : "sim_card_id"]: item.id,
          serial_number: item[serialField],
        }));

        await supabase.from("stock_distribution_items").insert(itemsToLog);

        toast({ title: `Distributed ${serials.length} ${productType === "phone" ? "phones" : "SIM cards"} successfully` });
      }

      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (error: any) {
      console.error("Distribution error:", error);
      toast({ title: "Distribution failed", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedProduct("");
    setSelectedShop("");
    setQuantity(1);
    setUnitPrice(0);
    setSerialNumbers("");
  };

  const handleProductChange = (productId: string) => {
    setSelectedProduct(productId);
    const product = masterProducts.find(p => p.id === productId);
    if (product?.suggested_price) {
      setUnitPrice(Number(product.suggested_price));
    }
  };

  // Filter shops for shop managers
  const availableShops = userRole === "shop_manager" 
    ? shops.filter(s => s.id === userShopId)
    : shops;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {userRole === "shop_manager" ? "Add Stock" : "Distribute Stock"} - {
              productType === "accessory" ? "Accessories" : 
              productType === "phone" ? "Phones" : 
              productType === "sim_card" ? "SIM Cards" :
              "Airtime"
            }
          </DialogTitle>
        </DialogHeader>

        {masterProducts.length === 0 && (
          <div className="bg-orange-50 border border-orange-200 rounded-md p-4 mb-4">
            <p className="text-sm text-orange-800">
              <strong>No master products found.</strong> You need to create master products first before distributing stock.
              Go to <strong>Admin → Products</strong> to add products to the catalog.
            </p>
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Select Product</Label>
            <Select value={selectedProduct} onValueChange={handleProductChange}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a product" />
              </SelectTrigger>
              <SelectContent>
                {masterProducts.length === 0 ? (
                  <div className="p-2 text-sm text-muted-foreground text-center">
                    No products available. Create master products first.
                  </div>
                ) : (
                  masterProducts.map(product => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name}
                      {product.suggested_price && ` - ${product.suggested_price}`}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {masterProducts.length === 0 && (
              <p className="text-xs text-orange-600 mt-1">
                ⚠️ Go to Admin → Products to create master products first
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Select Shop</Label>
            <Select value={selectedShop} onValueChange={setSelectedShop}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a shop" />
              </SelectTrigger>
              <SelectContent>
                {availableShops.length === 0 ? (
                  <div className="p-2 text-sm text-muted-foreground text-center">
                    No shops available
                  </div>
                ) : (
                  availableShops.map(shop => (
                    <SelectItem key={shop.id} value={shop.id}>
                      {shop.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {(productType === "accessory" || productType === "airtime") ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Unit Price</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label>
                  {productType === "phone" ? "IMEI Numbers" : "Barcodes / ICCID"} (one per line)
                </Label>
                <textarea
                  className="flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder={`Enter ${productType === "phone" ? "IMEI" : "barcode"} numbers, one per line`}
                  value={serialNumbers}
                  onChange={(e) => setSerialNumbers(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {serialNumbers.split("\n").filter(s => s.trim()).length} items entered
                </p>
              </div>
            </>
          )}

          <Button onClick={handleDistribute} className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Distributing...
              </>
            ) : (
              "Distribute Stock"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
