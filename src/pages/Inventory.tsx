import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { Plus, Edit, Package } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { LowStockAlerts } from "@/components/LowStockAlerts";
import { InventorySuggestions } from "@/components/InventorySuggestions";

interface Shop {
  id: string;
  name: string;
  currency_code: string;
}

interface MasterProduct {
  id: string;
  name: string;
  description: string | null;
  product_type: string;
  suggested_price: number | null;
  requires_barcode: boolean;
  category_id: string | null;
}

interface InventoryItem {
  id: string;
  item_name: string;
  stock_quantity: number;
  unit_price: number;
  barcode: string | null;
  master_product_id: string | null;
  reorder_level: number;
}

const Inventory = () => {
  const { userRole, userShopId } = useAuth();
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("");
  const [masterProducts, setMasterProducts] = useState<MasterProduct[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [showEnableDialog, setShowEnableDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [formData, setFormData] = useState({ barcode: "", stock: 0, price: 0, reorderLevel: 10 });

  useEffect(() => {
    fetchShops();
    fetchMasterProducts();
  }, []);

  useEffect(() => {
    if (selectedShop) {
      fetchInventory();
    }
  }, [selectedShop]);

  const fetchShops = async () => {
    if (userRole === "admin" || userRole === "manager") {
      const { data } = await supabase.from("shops").select("*");
      setShops(data || []);
    } else if (userRole === "shop_manager" && userShopId) {
      const { data } = await supabase.from("shops").select("*").eq("id", userShopId);
      setShops(data || []);
      if (data && data.length > 0) setSelectedShop(data[0].id);
    }
    setLoading(false);
  };

  const fetchMasterProducts = async () => {
    const { data } = await supabase.from("product_master_catalog").select("*").eq("status", "active");
    setMasterProducts(data || []);
  };

  const fetchInventory = async () => {
    if (!selectedShop) return;
    const { data } = await supabase.from("inventory").select("*").eq("shop_id", selectedShop);
    setInventory(data || []);
  };

  const handleEnableProducts = async () => {
    if (selectedProducts.size === 0) {
      toast({ title: "No products selected", variant: "destructive" });
      return;
    }

    const shop = shops.find(s => s.id === selectedShop);
    const insertData = Array.from(selectedProducts).map(productId => {
      const product = masterProducts.find(p => p.id === productId);
      return {
        shop_id: selectedShop,
        master_product_id: productId,
        item_name: product?.name || "",
        unit_price: product?.suggested_price || 0,
        stock_quantity: 0,
        product_type: (product?.product_type as "sim_card" | "accessory") || "accessory",
        has_barcode: product?.requires_barcode,
        category_id: product?.category_id,
      };
    });

    const { error } = await supabase.from("inventory").insert(insertData);
    if (error) {
      toast({ title: "Error enabling products", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Products enabled successfully" });
      setSelectedProducts(new Set());
      setShowEnableDialog(false);
      fetchInventory();
    }
  };

  const handleUpdateInventory = async () => {
    if (!editingItem) return;

    const { error } = await supabase
      .from("inventory")
      .update({
        barcode: formData.barcode || null,
        stock_quantity: formData.stock,
        unit_price: formData.price,
        reorder_level: formData.reorderLevel,
      })
      .eq("id", editingItem.id);

    if (error) {
      toast({ title: "Error updating inventory", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Inventory updated" });
      setShowEditDialog(false);
      setEditingItem(null);
      fetchInventory();
    }
  };

  const openEditDialog = (item: InventoryItem) => {
    setEditingItem(item);
    setFormData({
      barcode: item.barcode || "",
      stock: item.stock_quantity,
      price: Number(item.unit_price),
      reorderLevel: item.reorder_level,
    });
    setShowEditDialog(true);
  };

  const currentShop = shops.find(s => s.id === selectedShop);
  const enabledProductIds = new Set(inventory.map(i => i.master_product_id));
  const availableProducts = masterProducts.filter(p => !enabledProductIds.has(p.id));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Inventory</h1>
          <p className="text-muted-foreground">Manage stock levels, enable products, and review inventory suggestions</p>
        </div>
      </div>

      <LowStockAlerts />

      {loading ? (
        <div className="flex justify-center p-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <Tabs defaultValue="accessories" className="w-full">
          <TabsList>
            <TabsTrigger value="accessories">Accessories</TabsTrigger>
            <TabsTrigger value="phones">Phones</TabsTrigger>
            <TabsTrigger value="sim_cards">SIM Cards</TabsTrigger>
            <TabsTrigger value="suggestions">Suggestions</TabsTrigger>
          </TabsList>

          <TabsContent value="accessories" className="space-y-4 mt-4">
            {(userRole === "admin" || userRole === "manager") && (
              <Card>
                <CardHeader>
                  <CardTitle>Shop Selection</CardTitle>
                </CardHeader>
                <CardContent>
                  <Select value={selectedShop} onValueChange={setSelectedShop}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a shop" />
                    </SelectTrigger>
                    <SelectContent>
                      {shops.map(shop => (
                        <SelectItem key={shop.id} value={shop.id}>{shop.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            )}

            {selectedShop && (
              <>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Inventory</CardTitle>
                    <Dialog open={showEnableDialog} onOpenChange={setShowEnableDialog}>
                      <DialogTrigger asChild>
                        <Button>
                          <Plus className="h-4 w-4 mr-2" />
                          Enable Products
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle>Enable Products for {currentShop?.name}</DialogTitle>
                        </DialogHeader>
                        <div className="max-h-[400px] overflow-y-auto">
                          {availableProducts.length === 0 ? (
                            <p className="text-muted-foreground text-center py-4">All products are already enabled</p>
                          ) : (
                            availableProducts.map(product => (
                              <div key={product.id} className="flex items-center space-x-2 py-2 border-b">
                                <Checkbox
                                  checked={selectedProducts.has(product.id)}
                                  onCheckedChange={(checked) => {
                                    const newSet = new Set(selectedProducts);
                                    if (checked) newSet.add(product.id);
                                    else newSet.delete(product.id);
                                    setSelectedProducts(newSet);
                                  }}
                                />
                                <div className="flex-1">
                                  <p className="font-medium">{product.name}</p>
                                  <p className="text-sm text-muted-foreground">{product.description}</p>
                                  <p className="text-sm">Suggested: {formatCurrency(product.suggested_price || 0, currentShop?.currency_code || "KES")}</p>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                        <Button onClick={handleEnableProducts} disabled={selectedProducts.size === 0}>
                          Enable {selectedProducts.size} Product(s)
                        </Button>
                      </DialogContent>
                    </Dialog>
                  </CardHeader>
                  <CardContent>
                    {inventory.length === 0 ? (
                      <div className="flex flex-col items-center justify-center p-8 text-center">
                        <Package className="h-12 w-12 text-muted-foreground mb-2" />
                        <p className="text-muted-foreground">No products enabled yet</p>
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Product</TableHead>
                            <TableHead>Barcode</TableHead>
                            <TableHead className="text-right">Stock</TableHead>
                            <TableHead className="text-right">Price</TableHead>
                            <TableHead className="text-right">Reorder Level</TableHead>
                            <TableHead></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {inventory.map(item => (
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.item_name}</TableCell>
                              <TableCell>{item.barcode || "-"}</TableCell>
                              <TableCell className="text-right">{item.stock_quantity}</TableCell>
                              <TableCell className="text-right">{formatCurrency(Number(item.unit_price), currentShop?.currency_code || "KES")}</TableCell>
                              <TableCell className="text-right">{item.reorder_level}</TableCell>
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => openEditDialog(item)}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>

                <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Edit {editingItem?.item_name}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label>Barcode</Label>
                        <Input value={formData.barcode} onChange={(e) => setFormData({ ...formData, barcode: e.target.value })} placeholder="Enter barcode" />
                      </div>
                      <div>
                        <Label>Stock Quantity</Label>
                        <Input type="number" value={formData.stock} onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })} />
                      </div>
                      <div>
                        <Label>Unit Price ({currentShop?.currency_code})</Label>
                        <Input type="number" step="0.01" value={formData.price} onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })} />
                      </div>
                      <div>
                        <Label>Reorder Level</Label>
                        <Input type="number" value={formData.reorderLevel} onChange={(e) => setFormData({ ...formData, reorderLevel: Number(e.target.value) })} />
                      </div>
                      <Button onClick={handleUpdateInventory} className="w-full">Update Inventory</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </>
            )}
          </TabsContent>

          <TabsContent value="phones" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Phone Inventory</CardTitle>
                <p className="text-sm text-muted-foreground">
                  View and manage phones with IMEI tracking
                </p>
              </CardHeader>
              <CardContent>
                <Link to="/inventory/phones">
                  <Button className="w-full">Go to Phone Inventory</Button>
                </Link>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sim_cards" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>SIM Card Inventory</CardTitle>
                <p className="text-sm text-muted-foreground">
                  View and manage SIM cards with batch and expiry tracking
                </p>
              </CardHeader>
              <CardContent>
                <Link to="/inventory/sim-cards">
                  <Button className="w-full">Go to SIM Card Inventory</Button>
                </Link>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="suggestions" className="mt-4">
            <InventorySuggestions />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
};

export default Inventory;
