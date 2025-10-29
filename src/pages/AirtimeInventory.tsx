import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { FileDown, DollarSign, CheckCircle, AlertTriangle, XCircle, TruckIcon, Smartphone } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { DistributeStockDialog } from "@/components/DistributeStockDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PriceDisplay } from "@/components/inventory/PriceDisplay";
import { ActionsMenu } from "@/components/inventory/ActionsMenu";
import { StockIndicator } from "@/components/inventory/StockIndicator";
import { InventoryFilters } from "@/components/inventory/InventoryFilters";
import { StatCard } from "@/components/inventory/StatCard";

interface Shop {
  id: string;
  name: string;
  currency_code: string;
}

interface InventoryItem {
  id: string;
  item_name: string;
  stock_quantity: number;
  unit_price: number;
  reorder_level: number;
  shop_id: string;
  master_product_id: string | null;
  product_master_catalog?: {
    network_provider: string | null;
    denomination: number | null;
    cost_price?: number;
    selling_price?: number;
    category_id?: string | null;
  };
  has_promotion?: boolean;
  effective_price?: number;
  cost_price?: number;
  selling_price?: number;
}

const AirtimeInventoryContent = () => {
  const { userRole, userShopId } = useAuth();
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [networkFilter, setNetworkFilter] = useState<string>("all");
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [showDistributeDialog, setShowDistributeDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [masterProducts, setMasterProducts] = useState<any[]>([]);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [formData, setFormData] = useState({
    stock: 0,
    costPrice: 0,
    unitPrice: 0,
    reorderLevel: 10,
  });

  useEffect(() => {
    fetchShops();
  }, [userRole, userShopId]);

  useEffect(() => {
    fetchInventory();
  }, [selectedShop, userRole, userShopId]);

  const fetchShops = async () => {
    if (userRole === "admin" || userRole === "manager") {
      const { data } = await supabase.from("shops").select("*");
      setShops(data || []);
    } else if ((userRole === "shop_manager" || userRole === "agent") && userShopId) {
      const { data } = await supabase.from("shops").select("*").eq("id", userShopId);
      setShops(data || []);
      setSelectedShop(userShopId);
    }

    // Fetch master products for airtime
    const { data: productsData } = await supabase
      .from("product_master_catalog")
      .select("id, name, suggested_price")
      .eq("product_type", "airtime")
      .eq("status", "active")
      .order("name");
    if (productsData) setMasterProducts(productsData);

    setLoading(false);
  };

  const fetchInventory = async () => {
    try {
      setLoading(true);
      let query = supabase.from("inventory").select(`*, product_master_catalog(network_provider, denomination, cost_price, selling_price, category_id)`).eq("product_type", "airtime");

      if (userRole === 'shop_manager' || userRole === 'agent') {
        if (userShopId) query = query.eq("shop_id", userShopId);
      } else if (selectedShop !== "all") {
        query = query.eq("shop_id", selectedShop);
      }

      const { data, error } = await query.order("item_name");
      if (error) throw error;
      
      if (data) {
        const itemsWithPromo = await Promise.all(data.map(async (item) => {
          const { data: hasPromo } = await supabase.rpc('has_active_promotion', {
            p_product_id: item.master_product_id, p_shop_id: item.shop_id, p_product_type: 'airtime', p_category_id: item.product_master_catalog?.category_id
          });
          let effectivePrice = item.product_master_catalog?.selling_price || item.unit_price;
          if (hasPromo) {
            const { data: price } = await supabase.rpc('get_effective_price', {
              p_product_id: item.master_product_id, p_shop_id: item.shop_id, p_product_type: 'airtime', p_category_id: item.product_master_catalog?.category_id
            });
            effectivePrice = price || effectivePrice;
          }
          return { ...item, has_promotion: hasPromo, effective_price: effectivePrice, selling_price: item.product_master_catalog?.selling_price || item.unit_price, cost_price: item.product_master_catalog?.cost_price || 0 };
        }));
        setInventory(itemsWithPromo);
      }
    } catch (error) {
      toast({ title: "Failed to load airtime inventory", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const openEditDialog = (item: InventoryItem) => {
    setEditingItem(item);
    setFormData({
      stock: item.stock_quantity,
      costPrice: item.cost_price || 0,
      unitPrice: item.unit_price || item.selling_price || 0,
      reorderLevel: item.reorder_level || 10,
    });
    setShowEditDialog(true);
  };

  const handleDelete = async (item: InventoryItem) => {
    if (!["admin", "manager"].includes(userRole || "")) {
      toast({ title: "Access denied", variant: "destructive" });
      return;
    }
    const confirmed = window.confirm(`Are you sure you want to permanently delete "${item.item_name}"? This action cannot be undone.`);
    if (!confirmed) return;
    const { data: hasSales } = await supabase.from("sales_items").select("id").eq("inventory_id", item.id).limit(1);
    if (hasSales && hasSales.length > 0) {
      toast({ title: "Cannot delete", description: "This item has sales history and cannot be deleted.", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("inventory").delete().eq("id", item.id);
    if (error) {
      toast({ title: "Error deleting item", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Item deleted successfully" });
      fetchInventory();
    }
  };

  const handleUpdateInventory = async () => {
    if (!editingItem) return;
    const updates: any = {
      stock_quantity: formData.stock,
      unit_price: formData.unitPrice,
      selling_price: formData.unitPrice,
      reorder_level: formData.reorderLevel,
    };
    if (["admin", "manager"].includes(userRole || "")) {
      updates.cost_price = formData.costPrice;
    }
    const { error } = await supabase.from("inventory").update(updates).eq("id", editingItem.id);
    if (error) {
      toast({ title: "Error updating inventory", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Inventory updated successfully" });
      setShowEditDialog(false);
      fetchInventory();
    }
  };

  const currentShop = shops.find(s => s.id === selectedShop);
  const networks = Array.from(new Set(inventory.map(i => i.product_master_catalog?.network_provider).filter(Boolean)));

  const filteredInventory = inventory.filter(item => {
    const matchesShop = selectedShop === "all" || item.shop_id === selectedShop;
    const matchesSearch = item.item_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || (statusFilter === "out_of_stock" && item.stock_quantity === 0) || (statusFilter === "low_stock" && item.stock_quantity <= item.reorder_level && item.stock_quantity > 0) || (statusFilter === "in_stock" && item.stock_quantity > item.reorder_level);
    const matchesNetwork = networkFilter === "all" || item.product_master_catalog?.network_provider === networkFilter;
    return matchesShop && matchesSearch && matchesStatus && matchesNetwork;
  });

  const stats = {
    total: inventory.length,
    totalValue: inventory.reduce((sum, item) => sum + (item.stock_quantity * Number(item.unit_price)), 0),
    inStock: inventory.filter(a => a.stock_quantity > a.reorder_level).length,
    lowStock: inventory.filter(a => a.stock_quantity <= a.reorder_level && a.stock_quantity > 0).length,
    outOfStock: inventory.filter(a => a.stock_quantity === 0).length,
  };

  if (loading) return <div className="space-y-4"><Skeleton className="h-32 w-full" /><div className="grid gap-4 md:grid-cols-5">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-24" />)}</div></div>;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-5">
        <StatCard title="Total Items" value={stats.total} icon={Smartphone} />
        <StatCard title="Total Value" value={formatCurrency(stats.totalValue, currentShop?.currency_code)} icon={DollarSign} />
        <StatCard title="In Stock" value={stats.inStock} icon={CheckCircle} variant="success" />
        <StatCard title="Low Stock" value={stats.lowStock} icon={AlertTriangle} variant="warning" />
        <StatCard title="Out of Stock" value={stats.outOfStock} icon={XCircle} variant="destructive" />
      </div>

      <InventoryFilters searchTerm={searchTerm} onSearchChange={setSearchTerm} selectedShop={selectedShop} onShopChange={setSelectedShop} shops={shops} statusFilter={statusFilter} onStatusChange={setStatusFilter} userRole={userRole} showShopFilter={userRole === "admin" || userRole === "manager"} additionalFilters={<Select value={networkFilter} onValueChange={setNetworkFilter}><SelectTrigger><SelectValue placeholder="All Networks" /></SelectTrigger><SelectContent><SelectItem value="all">All Networks</SelectItem>{networks.map((network) => (<SelectItem key={network} value={network!}>{network}</SelectItem>))}</SelectContent></Select>} />

      <Card><CardContent className="pt-6"><div className="flex flex-wrap gap-2">{["admin", "manager", "shop_manager"].includes(userRole || "") && <Button onClick={() => setShowDistributeDialog(true)}><TruckIcon className="h-4 w-4 mr-2" />{userRole === "shop_manager" ? "Add Stock" : "Distribute Stock"}</Button>}</div></CardContent></Card>

      <Card><CardHeader><CardTitle>Airtime Inventory</CardTitle></CardHeader><CardContent>{filteredInventory.length === 0 ? (<div className="flex flex-col items-center justify-center p-8 text-center"><Smartphone className="h-12 w-12 text-muted-foreground mb-2" /><p className="text-muted-foreground">{inventory.length === 0 ? "No airtime products enabled yet" : "No items match your search"}</p></div>) : (<Table><TableHeader><TableRow><TableHead>Product</TableHead>{(userRole === "admin" || userRole === "manager") && <TableHead>Shop</TableHead>}<TableHead>Network</TableHead><TableHead>Denomination</TableHead><TableHead>Stock Status</TableHead><TableHead className="text-right">Cost Price</TableHead><TableHead className="text-right">Selling Price</TableHead><TableHead className="text-right">Reorder</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{filteredInventory.map(item => (<TableRow key={item.id}><TableCell className="font-medium">{item.item_name}</TableCell>{(userRole === "admin" || userRole === "manager") && <TableCell>{shops.find(s => s.id === item.shop_id)?.name || "-"}</TableCell>}<TableCell>{item.product_master_catalog?.network_provider || "-"}</TableCell><TableCell>{item.product_master_catalog?.denomination ? formatCurrency(item.product_master_catalog.denomination, currentShop?.currency_code) : "-"}</TableCell><TableCell><StockIndicator current={item.stock_quantity} reorderLevel={item.reorder_level} productType="inventory" /></TableCell><TableCell className="text-right">{userRole === "admin" || userRole === "manager" ? formatCurrency(item.cost_price || 0, currentShop?.currency_code) : "—"}</TableCell><TableCell className="text-right"><PriceDisplay costPrice={item.cost_price || 0} sellingPrice={item.effective_price || item.selling_price || item.unit_price} currencyCode={currentShop?.currency_code || "KES"} showProfit={false} isPromotional={item.has_promotion} originalPrice={item.selling_price || item.unit_price} showCostToAdmins={false} userRole={userRole} /></TableCell><TableCell className="text-right">{item.reorder_level}</TableCell><TableCell><ActionsMenu onEdit={() => openEditDialog(item)} onDelete={() => handleDelete(item)} permissions={{canEdit: ["admin", "manager", "shop_manager"].includes(userRole || ""), canDelete: ["admin", "manager"].includes(userRole || ""), canChangeStatus: false}} /></TableCell></TableRow>))}</TableBody></Table>)}</CardContent></Card>

      <DistributeStockDialog open={showDistributeDialog} onOpenChange={setShowDistributeDialog} shops={shops} masterProducts={masterProducts} productType="airtime" userRole={userRole} userShopId={userShopId} onSuccess={fetchInventory} />

      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}><DialogContent><DialogHeader><DialogTitle>Edit Airtime Inventory</DialogTitle></DialogHeader>{editingItem && (<div className="space-y-4"><div><Label>Item Name</Label><Input value={editingItem.item_name} disabled /></div><div><Label>Stock Quantity</Label><Input type="number" value={formData.stock} onChange={(e) => setFormData({ ...formData, stock: parseInt(e.target.value) || 0 })} /></div>{["admin", "manager"].includes(userRole || "") && (<div><Label>Cost Price</Label><Input type="number" step="0.01" value={formData.costPrice} onChange={(e) => setFormData({ ...formData, costPrice: parseFloat(e.target.value) || 0 })} /></div>)}<div><Label>Unit Price (Selling Price)</Label><Input type="number" step="0.01" value={formData.unitPrice} onChange={(e) => setFormData({ ...formData, unitPrice: parseFloat(e.target.value) || 0 })} /></div><div><Label>Reorder Level</Label><Input type="number" value={formData.reorderLevel} onChange={(e) => setFormData({ ...formData, reorderLevel: parseInt(e.target.value) || 0 })} /></div><div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setShowEditDialog(false)}>Cancel</Button><Button onClick={handleUpdateInventory}>Save Changes</Button></div></div>)}</DialogContent></Dialog>
    </div>
  );
};

export default AirtimeInventoryContent;
