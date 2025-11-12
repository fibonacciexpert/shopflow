import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle, Package, CheckCircle, XCircle, TruckIcon } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { DistributeStockDialog } from "@/components/DistributeStockDialog";
import { PriceDisplay } from "@/components/inventory/PriceDisplay";
import { ActionsMenu } from "@/components/inventory/ActionsMenu";
import { StatCard } from "@/components/inventory/StatCard";
import { InventoryFilters } from "@/components/inventory/InventoryFilters";
import { formatCurrency } from "@/lib/utils";
import { translateDatabaseError } from "@/lib/errorHandler";

interface SimCard {
  id: string;
  barcode: string;
  iccid: string | null;
  batch_number: string | null;
  status: string;
  expiry_date: string | null;
  shop_id: string;
  master_product_id?: string | null;
  sold_in_sale_id?: string | null;
  item_name?: string;
  shops: { name: string; currency_code: string };
  product_master_catalog?: { 
    name: string;
    cost_price?: number;
    selling_price?: number;
    category_id?: string | null;
  } | null;
  has_promotion?: boolean;
  effective_price?: number;
  cost_price?: number;
  selling_price?: number;
}

interface Shop {
  id: string;
  name: string;
}

const SimInventoryContent = () => {
  const { userRole, userShopId } = useAuth();
  const [simCards, setSimCards] = useState<SimCard[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [showDistributeDialog, setShowDistributeDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [masterProducts, setMasterProducts] = useState<any[]>([]);
  const [editingSimCard, setEditingSimCard] = useState<SimCard | null>(null);
  const [formData, setFormData] = useState({
    productName: "",
    barcode: "",
    iccid: "",
    batchNumber: "",
    expiryDate: "",
    costPrice: 0,
    sellingPrice: 0,
  });

  useEffect(() => {
    fetchData();
  }, [userShopId, userRole]);

  const fetchData = async () => {
    setLoading(true);
    
    if (userRole === "admin" || userRole === "manager") {
      const { data: shopsData } = await supabase.from("shops").select("id, name").eq("status", "active");
      if (shopsData) setShops(shopsData);
    }

    // Fetch master products for SIM cards
    const { data: productsData } = await supabase
      .from("product_master_catalog")
      .select("id, name, suggested_price")
      .eq("product_type", "sim_card")
      .eq("status", "active")
      .order("name");
    if (productsData) setMasterProducts(productsData);

    let query = supabase.from("sim_cards").select(`*, shops(name, currency_code), product_master_catalog(name, cost_price, selling_price, category_id)`).eq("is_active", true);
    
    if (userShopId && (userRole === "shop_manager" || userRole === "agent")) {
      query = query.eq("shop_id", userShopId);
    }

    const { data, error } = await query.order("created_at", { ascending: false });
    
    if (error) {
      toast.error("Failed to load SIM cards");
    } else if (data) {
      const simsWithPromo = await Promise.all(
        data.map(async (sim) => {
          const { data: hasPromo } = await supabase.rpc('has_active_promotion', {
            p_product_id: sim.master_product_id,
            p_shop_id: sim.shop_id,
            p_product_type: 'sim_card',
            p_category_id: sim.product_master_catalog?.category_id
          });
          
          let effectivePrice = sim.product_master_catalog?.selling_price || 0;
          if (hasPromo) {
            const { data: price } = await supabase.rpc('get_effective_price', {
              p_product_id: sim.master_product_id,
              p_shop_id: sim.shop_id,
              p_product_type: 'sim_card',
              p_category_id: sim.product_master_catalog?.category_id,
              p_agent_mode: userRole === 'agent' ? 'field' : 'shop'
            });
            effectivePrice = price || effectivePrice;
          }
          
          return { 
            ...sim, 
            has_promotion: hasPromo, 
            effective_price: effectivePrice,
            selling_price: sim.product_master_catalog?.selling_price || 0,
            cost_price: sim.product_master_catalog?.cost_price || 0
          };
        })
      );
      setSimCards(simsWithPromo);
    }
    
    setLoading(false);
  };

  const openEditDialog = (sim: SimCard) => {
    setEditingSimCard(sim);
    setFormData({
      productName: sim.product_master_catalog?.name || sim.item_name || "",
      barcode: sim.barcode || "",
      iccid: sim.iccid || "",
      batchNumber: sim.batch_number || "",
      expiryDate: sim.expiry_date || "",
      costPrice: sim.cost_price || 0,
      sellingPrice: sim.selling_price || 0,
    });
    setShowEditDialog(true);
  };

  const handleDelete = async (sim: SimCard) => {
    if (!["admin", "manager"].includes(userRole || "")) {
      toast.error("Access denied");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to remove SIM card "${sim.product_master_catalog?.name || sim.item_name}" (Barcode: ${sim.barcode}) from inventory? This will hide it from lists but preserve historical data.`
    );

    if (!confirmed) return;

    if (sim.sold_in_sale_id) {
      toast.error("Cannot remove - this SIM card has been sold");
      return;
    }

    // Soft delete: Set is_active flag to false
    const { error } = await supabase
      .from("sim_cards")
      .update({ 
        is_active: false,
        deactivated_by: (await supabase.auth.getUser()).data.user?.id,
        deactivated_at: new Date().toISOString()
      })
      .eq("id", sim.id);

    if (error) {
      toast.error("Unable to remove this SIM card. Please try again.");
    } else {
      toast.success("SIM card removed from inventory");
      fetchData();
    }
  };

  const handleUpdateSimCard = async () => {
    if (!editingSimCard) return;

    const updates: any = {
      barcode: formData.barcode,
      iccid: formData.iccid,
      batch_number: formData.batchNumber,
      expiry_date: formData.expiryDate || null,
    };

    if (["admin", "manager"].includes(userRole || "")) {
      updates.cost_price = formData.costPrice;
      updates.selling_price = formData.sellingPrice;
    }

    const { error } = await supabase.from("sim_cards").update(updates).eq("id", editingSimCard.id);

    if (error) {
      toast.error("Failed to update SIM card");
    } else {
      toast.success("SIM card updated successfully");
      setShowEditDialog(false);
      fetchData();
    }
  };

  const filteredSimCards = simCards.filter((sim) => {
    const matchesShop = selectedShop === "all" || sim.shop_id === selectedShop;
    const matchesStatus = statusFilter === "all" || sim.status === statusFilter;
    const matchesSearch =
      sim.barcode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sim.iccid?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sim.batch_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sim.product_master_catalog?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesShop && matchesStatus && matchesSearch;
  });

  const stats = {
    total: simCards.length,
    in_stock: simCards.filter((s) => s.status === "in_stock").length,
    sold: simCards.filter((s) => s.status === "sold").length,
    expired: simCards.filter((s) => s.status === "expired").length,
    expiring_soon: simCards.filter((s) => {
      if (!s.expiry_date) return false;
      const daysUntilExpiry = Math.ceil((new Date(s.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      return daysUntilExpiry > 0 && daysUntilExpiry <= 30;
    }).length,
  };

  const getStatusBadge = (status: string) => {
    const variantMap: { [key: string]: "default" | "destructive" | "outline" | "secondary" } = {
      in_stock: "default",
      sold: "secondary",
      expired: "destructive",
      faulty: "outline",
    };
    return <Badge variant={variantMap[status] || "default"}>{status.replace("_", " ")}</Badge>;
  };

  if (loading) return <p className="text-center py-8">Loading...</p>;

  return (
    <div className="space-y-6">
      <div className="flex gap-2 justify-end">
        {["admin", "manager", "shop_manager"].includes(userRole || "") && (
          <Button onClick={() => setShowDistributeDialog(true)}>
            <TruckIcon className="h-4 w-4 mr-2" />
            {userRole === "shop_manager" ? "Add Stock" : "Distribute Stock"}
          </Button>
        )}
      </div>

      <DistributeStockDialog
        open={showDistributeDialog}
        onOpenChange={setShowDistributeDialog}
        shops={shops}
        masterProducts={masterProducts}
        productType="sim_card"
        userRole={userRole}
        userShopId={userShopId}
        onSuccess={fetchData}
      />

      <div className="grid gap-4 md:grid-cols-5">
        <StatCard title="Total SIMs" value={stats.total} icon={Package} />
        <StatCard title="In Stock" value={stats.in_stock} icon={CheckCircle} variant="success" />
        <StatCard title="Sold" value={stats.sold} icon={CheckCircle} variant="default" />
        <StatCard title="Expired" value={stats.expired} icon={XCircle} variant="destructive" />
        <StatCard title="Expiring Soon" value={stats.expiring_soon} icon={AlertTriangle} variant="warning" />
      </div>

      <InventoryFilters
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        selectedShop={selectedShop}
        onShopChange={setSelectedShop}
        shops={shops}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        userRole={userRole}
        showShopFilter={userRole === "admin" || userRole === "manager"}
      />

      <Card>
        <CardHeader>
          <CardTitle>SIM Cards ({filteredSimCards.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product Name</TableHead>
                <TableHead>Barcode</TableHead>
                <TableHead>ICCID</TableHead>
                <TableHead>Batch</TableHead>
                <TableHead>Status</TableHead>
                {(userRole === "admin" || userRole === "manager") && (
                  <TableHead className="text-right">Cost Price</TableHead>
                )}
                <TableHead className="text-right">Selling Price</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead>Shop</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSimCards.map((sim) => (
                <TableRow key={sim.id}>
                  <TableCell className="font-medium">
                    {sim.product_master_catalog?.name || "-"}
                  </TableCell>
                  <TableCell className="font-mono">{sim.barcode}</TableCell>
                  <TableCell className="font-mono">{sim.iccid || "-"}</TableCell>
                  <TableCell>{sim.batch_number || "-"}</TableCell>
                  <TableCell>{getStatusBadge(sim.status)}</TableCell>
                  {(userRole === "admin" || userRole === "manager") && (
                    <TableCell className="text-right">
                      {formatCurrency(sim.cost_price || 0, sim.shops.currency_code)}
                    </TableCell>
                  )}
                  <TableCell className="text-right">
                    <PriceDisplay
                      costPrice={sim.cost_price || 0}
                      sellingPrice={sim.effective_price || sim.selling_price || 0}
                      currencyCode={sim.shops.currency_code}
                      showProfit={false}
                      isPromotional={sim.has_promotion || (userRole === 'agent' && sim.effective_price === 0)}
                      originalPrice={sim.selling_price}
                      showCostToAdmins={false}
                      userRole={userRole}
                    />
                  </TableCell>
                  <TableCell>{sim.expiry_date ? new Date(sim.expiry_date).toLocaleDateString() : "-"}</TableCell>
                  <TableCell>{sim.shops.name}</TableCell>
                  <TableCell>
                    <ActionsMenu
                      onEdit={() => openEditDialog(sim)}
                      onDelete={() => handleDelete(sim)}
                      permissions={{
                        canEdit: ['admin', 'manager', 'shop_manager'].includes(userRole || ''),
                        canDelete: ['admin', 'manager'].includes(userRole || ''),
                        canChangeStatus: false
                      }}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit SIM Card</DialogTitle>
          </DialogHeader>
          {editingSimCard && (
            <div className="space-y-4">
              <div>
                <Label>Product Name (Read-only)</Label>
                <Input value={formData.productName} disabled className="bg-muted" />
              </div>
              <div>
                <Label>Barcode</Label>
                <Input
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                />
              </div>
              <div>
                <Label>ICCID</Label>
                <Input
                  value={formData.iccid}
                  onChange={(e) => setFormData({ ...formData, iccid: e.target.value })}
                />
              </div>
              <div>
                <Label>Batch Number</Label>
                <Input
                  value={formData.batchNumber}
                  onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
                />
              </div>
              <div>
                <Label>Expiry Date</Label>
                <Input
                  type="date"
                  value={formData.expiryDate}
                  onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                />
              </div>
              {["admin", "manager"].includes(userRole || "") && (
                <>
                  <div>
                    <Label>Cost Price</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.costPrice}
                      onChange={(e) =>
                        setFormData({ ...formData, costPrice: parseFloat(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <div>
                    <Label>Selling Price</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.sellingPrice}
                      onChange={(e) =>
                        setFormData({ ...formData, sellingPrice: parseFloat(e.target.value) || 0 })
                      }
                    />
                  </div>
                </>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowEditDialog(false)}>Cancel</Button>
                <Button onClick={handleUpdateSimCard}>Save Changes</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SimInventoryContent;
