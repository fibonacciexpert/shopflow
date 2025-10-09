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
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Plus, Edit, Package, Upload, FileDown, DollarSign, CheckCircle, AlertTriangle, XCircle, Search } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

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
  shop_id: string;
}

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ElementType;
  variant?: "default" | "success" | "warning" | "destructive";
}

const StatCard = ({ title, value, icon: Icon, variant = "default" }: StatCardProps) => {
  const variantStyles = {
    default: "text-primary",
    success: "text-green-600",
    warning: "text-yellow-600",
    destructive: "text-red-600"
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
          </div>
          <Icon className={`h-8 w-8 ${variantStyles[variant]}`} />
        </div>
      </CardContent>
    </Card>
  );
};

const AccessoryInventoryContent = () => {
  const { userRole, userShopId } = useAuth();
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [masterProducts, setMasterProducts] = useState<MasterProduct[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [selectedShopsForEnable, setSelectedShopsForEnable] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [showEnableDialog, setShowEnableDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [formData, setFormData] = useState({ barcode: "", stock: 0, price: 0, reorderLevel: 10 });

  useEffect(() => {
    fetchShops();
    fetchMasterProducts();
  }, [userRole, userShopId]);

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchShops = async () => {
    if (userRole === "admin" || userRole === "manager") {
      const { data } = await supabase.from("shops").select("*");
      setShops(data || []);
    } else if ((userRole === "shop_manager" || userRole === "agent") && userShopId) {
      const { data } = await supabase.from("shops").select("*").eq("id", userShopId);
      setShops(data || []);
    }
    setLoading(false);
  };

  const fetchMasterProducts = async () => {
    const { data } = await supabase
      .from("product_master_catalog")
      .select("*")
      .eq("status", "active")
      .eq("product_type", "accessory");
    setMasterProducts(data || []);
  };

  const fetchInventory = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from("inventory")
        .select("*")
        .eq("product_type", "accessory");

      // For shop managers/agents, always filter by their shop
      if (userRole === 'shop_manager' || userRole === 'agent') {
        if (userShopId) {
          query = query.eq("shop_id", userShopId);
        }
      }

      const { data, error } = await query.order("item_name");

      if (error) throw error;
      setInventory(data || []);
    } catch (error) {
      console.error("Error fetching inventory:", error);
      toast({ title: "Failed to load accessories", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleEnableProducts = async () => {
    // Role check
    if (!["admin", "manager", "shop_manager"].includes(userRole || "")) {
      toast({ title: "Access denied", description: "You don't have permission to enable products", variant: "destructive" });
      return;
    }

    if (selectedProducts.size === 0) {
      toast({ title: "No products selected", variant: "destructive" });
      return;
    }

    // For shop managers, they can only enable for their shop
    const shopsToEnable = userRole === "shop_manager" 
      ? [userShopId!]
      : Array.from(selectedShopsForEnable);

    if (shopsToEnable.length === 0) {
      toast({ title: "No shops selected", description: "Please select at least one shop", variant: "destructive" });
      return;
    }

    // Create insert data for all selected products and shops
    const insertData = shopsToEnable.flatMap(shopId => 
      Array.from(selectedProducts).map(productId => {
        const product = masterProducts.find(p => p.id === productId);
        return {
          shop_id: shopId,
          master_product_id: productId,
          item_name: product?.name || "",
          unit_price: product?.suggested_price || 0,
          stock_quantity: 0,
          product_type: "accessory" as const,
          has_barcode: product?.requires_barcode,
          category_id: product?.category_id,
        };
      })
    );

    const { error } = await supabase.from("inventory").insert(insertData);
    if (error) {
      toast({ title: "Error enabling products", description: error.message, variant: "destructive" });
    } else {
      toast({ 
        title: "Products enabled successfully", 
        description: `Enabled ${selectedProducts.size} product(s) for ${shopsToEnable.length} shop(s)` 
      });
      setSelectedProducts(new Set());
      setSelectedShopsForEnable(new Set());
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

  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    // Role check
    if (!["admin", "manager", "shop_manager"].includes(userRole || "")) {
      toast({ title: "Access denied", description: "You don't have permission to import inventory", variant: "destructive" });
      return;
    }

    const file = e.target.files?.[0];
    if (!file || !selectedShop) return;

    // Shop validation for shop managers
    if (userRole === "shop_manager" && selectedShop !== userShopId) {
      toast({ title: "Access denied", description: "You can only import to your own shop", variant: "destructive" });
      return;
    }

    const text = await file.text();
    const lines = text.split('\n').filter(line => line.trim());
    const headers = lines[0].split(',').map(h => h.trim());
    
    const imports = lines.slice(1).map(line => {
      const values = line.split(',').map(v => v.trim());
      const item: any = { shop_id: selectedShop, product_type: "accessory" };
      headers.forEach((header, i) => {
        if (header === 'item_name') item.item_name = values[i];
        if (header === 'barcode') item.barcode = values[i];
        if (header === 'stock_quantity') item.stock_quantity = parseInt(values[i]) || 0;
        if (header === 'unit_price') item.unit_price = parseFloat(values[i]) || 0;
        if (header === 'reorder_level') item.reorder_level = parseInt(values[i]) || 10;
      });
      return item;
    });

    const { error } = await supabase.from("inventory").insert(imports);
    if (error) {
      toast({ title: "Import failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `Successfully imported ${imports.length} items` });
      setShowBulkImport(false);
      fetchInventory();
    }
  };

  const handleExportCSV = () => {
    if (filteredInventory.length === 0) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }

    const headers = ['item_name', 'barcode', 'stock_quantity', 'unit_price', 'reorder_level'];
    const csv = [
      headers.join(','),
      ...filteredInventory.map(item => 
        `${item.item_name},${item.barcode || ''},${item.stock_quantity},${item.unit_price},${item.reorder_level}`
      )
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accessories-inventory-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Inventory exported successfully" });
  };

  const getStockStatus = (current: number, reorder: number) => {
    if (current === 0) return "Out of Stock";
    if (current <= reorder * 0.5) return "Critical";
    if (current <= reorder) return "Low Stock";
    return "In Stock";
  };

  const getStockBadgeVariant = (current: number, reorder: number): "default" | "secondary" | "destructive" | "outline" => {
    if (current === 0) return "destructive";
    if (current <= reorder * 0.5) return "destructive";
    if (current <= reorder) return "secondary";
    return "default";
  };

  const currentShop = shops.find(s => s.id === selectedShop);
  
  // Get enabled products per shop for the dialog
  const getEnabledProductsForShops = (shopIds: string[]) => {
    return new Set(
      inventory
        .filter(i => shopIds.includes(i.shop_id))
        .map(i => i.master_product_id)
    );
  };

  const enabledProductIds = new Set(inventory.map(i => i.master_product_id));
  const availableProducts = masterProducts.filter(p => !enabledProductIds.has(p.id));

  const filteredInventory = inventory.filter(item => {
    const matchesShop = selectedShop === "all" || item.shop_id === selectedShop;
    const matchesSearch = 
      item.item_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.barcode?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = 
      statusFilter === "all" || 
      (statusFilter === "out_of_stock" && item.stock_quantity === 0) ||
      (statusFilter === "low_stock" && item.stock_quantity <= item.reorder_level && item.stock_quantity > 0) ||
      (statusFilter === "in_stock" && item.stock_quantity > item.reorder_level);
    return matchesShop && matchesSearch && matchesStatus;
  });

  const stats = {
    total: inventory.length,
    totalValue: inventory.reduce((sum, item) => sum + (item.stock_quantity * Number(item.unit_price)), 0),
    inStock: inventory.filter(a => a.stock_quantity > a.reorder_level).length,
    lowStock: inventory.filter(a => a.stock_quantity <= a.reorder_level && a.stock_quantity > 0).length,
    outOfStock: inventory.filter(a => a.stock_quantity === 0).length,
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-4 md:grid-cols-5">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats Dashboard */}
      <div className="grid gap-4 md:grid-cols-5">
            <StatCard title="Total Items" value={stats.total} icon={Package} />
            <StatCard 
              title="Total Value" 
              value={formatCurrency(stats.totalValue, currentShop?.currency_code)} 
              icon={DollarSign} 
            />
            <StatCard title="In Stock" value={stats.inStock} icon={CheckCircle} variant="success" />
            <StatCard title="Low Stock" value={stats.lowStock} icon={AlertTriangle} variant="warning" />
          <StatCard title="Out of Stock" value={stats.outOfStock} icon={XCircle} variant="destructive" />
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle>Filters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name or barcode..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              {(userRole === "admin" || userRole === "manager") && (
                <Select value={selectedShop} onValueChange={setSelectedShop}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Shops" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Shops</SelectItem>
                    {shops.map((shop) => (
                      <SelectItem key={shop.id} value={shop.id}>
                        {shop.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="in_stock">In Stock</SelectItem>
                  <SelectItem value="low_stock">Low Stock</SelectItem>
                  <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-wrap gap-2">
              {["admin", "manager", "shop_manager"].includes(userRole || "") && (
                <>
                  <Dialog open={showEnableDialog} onOpenChange={setShowEnableDialog}>
                    <DialogTrigger asChild>
                      <Button>
                        <Plus className="h-4 w-4 mr-2" />
                        Enable Products
                      </Button>
                    </DialogTrigger>
                  </Dialog>
                  <Dialog open={showBulkImport} onOpenChange={setShowBulkImport}>
                    <DialogTrigger asChild>
                      <Button variant="outline">
                        <Upload className="h-4 w-4 mr-2" />
                        Bulk Import
                      </Button>
                    </DialogTrigger>
                  </Dialog>
                </>
              )}
              {["admin", "manager"].includes(userRole || "") && (
                <Button variant="outline" onClick={handleExportCSV}>
                  <FileDown className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

          {/* Inventory Table */}
          <Card>
            <CardHeader>
              <CardTitle>Accessory Inventory</CardTitle>
            </CardHeader>
            <CardContent>
              {filteredInventory.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-8 text-center">
                  <Package className="h-12 w-12 text-muted-foreground mb-2" />
                  <p className="text-muted-foreground">
                    {inventory.length === 0 ? "No products enabled yet" : "No items match your search"}
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Barcode</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Reorder Level</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredInventory.map(item => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.item_name}</TableCell>
                        <TableCell>{item.barcode || "-"}</TableCell>
                        <TableCell>
                          <Badge variant={getStockBadgeVariant(item.stock_quantity, item.reorder_level)}>
                            {getStockStatus(item.stock_quantity, item.reorder_level)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{item.stock_quantity}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(Number(item.unit_price), currentShop?.currency_code)}
                        </TableCell>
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

          {/* Enable Products Dialog */}
          <Dialog open={showEnableDialog} onOpenChange={setShowEnableDialog}>
            <DialogContent className="max-w-3xl">
              <DialogHeader>
                <DialogTitle>Enable Products from Master Catalog</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {/* Shop Selection - Only for admins/managers */}
                {(userRole === "admin" || userRole === "manager") && (
                  <div>
                    <Label>Select Shops</Label>
                    <div className="border rounded-md p-4 max-h-[150px] overflow-y-auto space-y-2">
                      {shops.map(shop => {
                        const shopEnabledProducts = getEnabledProductsForShops([shop.id]);
                        const availableCount = masterProducts.filter(p => !shopEnabledProducts.has(p.id)).length;
                        
                        return (
                          <div key={shop.id} className="flex items-center space-x-2">
                            <Checkbox
                              checked={selectedShopsForEnable.has(shop.id)}
                              onCheckedChange={(checked) => {
                                const newSet = new Set(selectedShopsForEnable);
                                if (checked) newSet.add(shop.id);
                                else newSet.delete(shop.id);
                                setSelectedShopsForEnable(newSet);
                              }}
                            />
                            <Label className="flex-1 cursor-pointer">
                              {shop.name} 
                              <span className="text-sm text-muted-foreground ml-2">
                                ({availableCount} products available)
                              </span>
                            </Label>
                          </div>
                        );
                      })}
                    </div>
                    {selectedShopsForEnable.size === 0 && (
                      <p className="text-sm text-muted-foreground mt-2">
                        Please select at least one shop
                      </p>
                    )}
                  </div>
                )}

                {/* Shop manager auto-selected shop info */}
                {userRole === "shop_manager" && userShopId && (
                  <div className="bg-muted p-3 rounded-md">
                    <p className="text-sm">
                      Enabling products for: <span className="font-medium">{shops.find(s => s.id === userShopId)?.name}</span>
                    </p>
                  </div>
                )}

                {/* Products Selection */}
                <div>
                  <Label>Select Products to Enable</Label>
                  <div className="border rounded-md p-4 max-h-[300px] overflow-y-auto space-y-2">
                    {masterProducts.length === 0 ? (
                      <p className="text-muted-foreground text-center py-4">No products in master catalog</p>
                    ) : (
                      masterProducts.map(product => {
                        // Show which shops already have this product enabled
                        const shopsWithProduct = shops.filter(shop => 
                          getEnabledProductsForShops([shop.id]).has(product.id)
                        );
                        
                        return (
                          <div key={product.id} className="flex items-start space-x-2 py-2 border-b last:border-0">
                            <Checkbox
                              checked={selectedProducts.has(product.id)}
                              onCheckedChange={(checked) => {
                                const newSet = new Set(selectedProducts);
                                if (checked) newSet.add(product.id);
                                else newSet.delete(product.id);
                                setSelectedProducts(newSet);
                              }}
                              className="mt-1"
                            />
                            <div className="flex-1">
                              <p className="font-medium">{product.name}</p>
                              {product.description && (
                                <p className="text-sm text-muted-foreground">{product.description}</p>
                              )}
                              <div className="flex items-center gap-2 mt-1">
                                <p className="text-sm">
                                  Suggested: {formatCurrency(product.suggested_price || 0, shops[0]?.currency_code)}
                                </p>
                                {shopsWithProduct.length > 0 && (
                                  <Badge variant="secondary" className="text-xs">
                                    Already in {shopsWithProduct.length} shop(s)
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t">
                  <div className="text-sm text-muted-foreground">
                    {selectedProducts.size} product(s) selected
                    {(userRole === "admin" || userRole === "manager") && selectedShopsForEnable.size > 0 && (
                      <> • {selectedShopsForEnable.size} shop(s) selected</>
                    )}
                  </div>
                  <Button 
                    onClick={handleEnableProducts} 
                    disabled={
                      selectedProducts.size === 0 || 
                      ((userRole === "admin" || userRole === "manager") && selectedShopsForEnable.size === 0)
                    }
                  >
                    Enable Products
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Edit Dialog */}
          <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit {editingItem?.item_name}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Barcode</Label>
                  <Input 
                    value={formData.barcode} 
                    onChange={(e) => setFormData({ ...formData, barcode: e.target.value })} 
                    placeholder="Enter barcode" 
                  />
                </div>
                <div>
                  <Label>Stock Quantity</Label>
                  <Input 
                    type="number" 
                    value={formData.stock} 
                    onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })} 
                  />
                </div>
                <div>
                  <Label>Unit Price ({currentShop?.currency_code})</Label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    value={formData.price} 
                    onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })} 
                  />
                </div>
                <div>
                  <Label>Reorder Level</Label>
                  <Input 
                    type="number" 
                    value={formData.reorderLevel} 
                    onChange={(e) => setFormData({ ...formData, reorderLevel: Number(e.target.value) })} 
                  />
                </div>
                <Button onClick={handleUpdateInventory} className="w-full">Update Inventory</Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Bulk Import Dialog */}
          <Dialog open={showBulkImport} onOpenChange={setShowBulkImport}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Bulk Import Accessories</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Upload a CSV file with columns: item_name, barcode, stock_quantity, unit_price, reorder_level
                </p>
                <Input type="file" accept=".csv" onChange={handleBulkImport} />
              </div>
            </DialogContent>
          </Dialog>
        </div>
      );
    };

export default AccessoryInventoryContent;
