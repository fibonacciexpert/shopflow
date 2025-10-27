import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Upload, FileDown, AlertTriangle, Package, CheckCircle, XCircle, TruckIcon } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { DistributeStockDialog } from "@/components/DistributeStockDialog";
import { PriceDisplay } from "@/components/inventory/PriceDisplay";
import { ActionsMenu } from "@/components/inventory/ActionsMenu";
import { StatCard } from "@/components/inventory/StatCard";
import { InventoryFilters } from "@/components/inventory/InventoryFilters";
import { formatCurrency } from "@/lib/utils";

interface SimCard {
  id: string;
  barcode: string;
  iccid: string | null;
  batch_number: string | null;
  status: string;
  expiry_date: string | null;
  shop_id: string;
  master_product_id?: string | null;
  created_at: string;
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

interface MasterProduct {
  id: string;
  name: string;
  description: string | null;
  suggested_price: number | null;
}

const SimInventoryContent = () => {
  const { userRole, userShopId } = useAuth();
  const [simCards, setSimCards] = useState<SimCard[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [masterProducts, setMasterProducts] = useState<MasterProduct[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showDistributeDialog, setShowDistributeDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingSimCard, setEditingSimCard] = useState<SimCard | null>(null);
  const [formData, setFormData] = useState({ 
    iccid: "", 
    batchNumber: "", 
    expiryDate: "" 
  });
  const [csvFile, setCsvFile] = useState<File | null>(null);

  useEffect(() => {
    fetchData();
    fetchMasterProducts();
  }, [userShopId, userRole]);

  const fetchMasterProducts = async () => {
    const { data } = await supabase
      .from("product_master_catalog")
      .select("*")
      .eq("status", "active")
      .eq("product_type", "sim_card");
    setMasterProducts(data || []);
  };

  const fetchData = async () => {
    setLoading(true);
    
    // Fetch shops
    if (userRole === "admin" || userRole === "manager") {
      const { data: shopsData } = await supabase.from("shops").select("id, name").eq("status", "active");
      if (shopsData) setShops(shopsData);
    }

    // Fetch SIM cards with master product info
    let query = supabase.from("sim_cards").select(`
      *, 
      shops(name, currency_code), 
      product_master_catalog(name, cost_price, selling_price, category_id)
    `);
    
    if (userShopId && (userRole === "shop_manager" || userRole === "agent")) {
      query = query.eq("shop_id", userShopId);
    }

    const { data, error } = await query.order("created_at", { ascending: false });
    
    if (error) {
      toast.error("Failed to load SIM cards");
    } else {
      // Check for promotions
      if (data) {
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
    }
    
    setLoading(false);
  };

  const openEditDialog = (simCard: SimCard) => {
    setEditingSimCard(simCard);
    setFormData({
      iccid: simCard.iccid || "",
      batchNumber: simCard.batch_number || "",
      expiryDate: simCard.expiry_date || "",
    });
    setShowEditDialog(true);
  };

  const handleUpdateSimCard = async () => {
    if (!editingSimCard) return;

    const { error } = await supabase
      .from("sim_cards")
      .update({
        iccid: formData.iccid || null,
        batch_number: formData.batchNumber || null,
        expiry_date: formData.expiryDate || null,
      })
      .eq("id", editingSimCard.id);

    if (error) {
      toast.error("Failed to update SIM card");
    } else {
      toast.success("SIM card updated successfully");
      setShowEditDialog(false);
      setEditingSimCard(null);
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

  const handleBulkImport = async () => {
    if (!["admin", "manager", "shop_manager"].includes(userRole || "")) {
      toast.error("Access denied: You don't have permission to import SIM cards");
      return;
    }

    if (!csvFile) {
      toast.error("Please select a CSV file");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target?.result as string;
      const rows = text.split("\n").slice(1);
      
      const simData = rows
        .filter((row) => row.trim())
        .map((row) => {
          const [barcode, iccid, batch_number, expiry_date, shop_id] = row.split(",").map((s) => s.trim());
          return { barcode, iccid, batch_number, expiry_date: expiry_date || null, shop_id, status: "in_stock" };
        });

      if (userRole === "shop_manager") {
        const invalidShops = simData.filter(s => s.shop_id !== userShopId);
        if (invalidShops.length > 0) {
          toast.error("Access denied: You can only import SIM cards to your own shop");
          return;
        }
      }

      const { error } = await supabase.from("sim_cards").insert(simData);
      
      if (error) {
        toast.error("Failed to import SIM cards: " + error.message);
      } else {
        toast.success(`Successfully imported ${simData.length} SIM cards`);
        setShowBulkImport(false);
        setCsvFile(null);
        fetchData();
      }
    };
    reader.readAsText(csvFile);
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
          <>
            <Button onClick={() => setShowDistributeDialog(true)}>
              <TruckIcon className="h-4 w-4 mr-2" />
              {userRole === "shop_manager" ? "Add Stock" : "Distribute Stock"}
            </Button>
            <Dialog open={showBulkImport} onOpenChange={setShowBulkImport}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Upload className="h-4 w-4 mr-2" />
                  Bulk Import
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Bulk Import SIM Cards</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Upload a CSV file with columns: barcode, iccid, batch_number, expiry_date, shop_id, master_product_id
                  </p>
                  <Input type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] || null)} />
                  <Button onClick={handleBulkImport} className="w-full">Import SIM Cards</Button>
                </div>
              </DialogContent>
            </Dialog>
          </>
        )}
      </div>

      {/* Distribute Stock Dialog */}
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

      {/* Stats Dashboard */}
      <div className="grid gap-4 md:grid-cols-5">
        <StatCard title="Total SIMs" value={stats.total} icon={Package} />
        <StatCard title="In Stock" value={stats.in_stock} icon={CheckCircle} variant="success" />
        <StatCard title="Sold" value={stats.sold} icon={CheckCircle} variant="default" />
        <StatCard title="Expired" value={stats.expired} icon={XCircle} variant="destructive" />
        <StatCard title="Expiring Soon" value={stats.expiring_soon} icon={AlertTriangle} variant="warning" />
      </div>

      {/* Filters */}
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

      {/* SIM Cards Table */}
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

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit SIM Card - Barcode: {editingSimCard?.barcode}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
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
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowEditDialog(false)}>Cancel</Button>
              <Button onClick={handleUpdateSimCard}>Save Changes</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SimInventoryContent;
