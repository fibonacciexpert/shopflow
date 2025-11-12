import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Smartphone, CheckCircle, XCircle, AlertTriangle, TruckIcon } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { DistributeStockDialog } from "@/components/DistributeStockDialog";
import { PriceDisplay } from "@/components/inventory/PriceDisplay";
import { ActionsMenu } from "@/components/inventory/ActionsMenu";
import { StatCard } from "@/components/inventory/StatCard";
import { InventoryFilters } from "@/components/inventory/InventoryFilters";
import { formatCurrency } from "@/lib/utils";
import { translateDatabaseError } from "@/lib/errorHandler";

interface Phone {
  id: string;
  imei: string;
  serial_number: string | null;
  model: string | null;
  barcode: string | null;
  batch_number: string | null;
  status: string;
  warranty_expires_at: string | null;
  purchase_date: string | null;
  shop_id: string;
  master_product_id?: string | null;
  sold_in_sale_id?: string | null;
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

const PhoneInventoryContent = () => {
  const { userRole, userShopId } = useAuth();
  const [phones, setPhones] = useState<Phone[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [showDistributeDialog, setShowDistributeDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [masterProducts, setMasterProducts] = useState<any[]>([]);
  const [editingPhone, setEditingPhone] = useState<Phone | null>(null);
  const [formData, setFormData] = useState({
    productName: "",
    imei: "",
    model: "",
    serialNumber: "",
    barcode: "",
    batchNumber: "",
    costPrice: 0,
    sellingPrice: 0,
    warrantyExpiresAt: "",
    purchaseDate: "",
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

    // Fetch master products for phones
    const { data: productsData } = await supabase
      .from("product_master_catalog")
      .select("id, name, suggested_price")
      .eq("product_type", "phone")
      .eq("status", "active")
      .order("name");
    if (productsData) setMasterProducts(productsData);

    let query = supabase.from("phones").select(`*, shops(name, currency_code), product_master_catalog(name, cost_price, selling_price, category_id)`).eq("is_active", true);
    
    if (userShopId && (userRole === "shop_manager" || userRole === "agent")) {
      query = query.eq("shop_id", userShopId);
    }

    const { data, error } = await query.order("created_at", { ascending: false });
    
    if (error) {
      toast.error("Failed to load phones");
    } else if (data) {
      const phonesWithPromo = await Promise.all(
        data.map(async (phone) => {
          const { data: hasPromo } = await supabase.rpc('has_active_promotion', {
            p_product_id: phone.master_product_id,
            p_shop_id: phone.shop_id,
            p_product_type: 'phone',
            p_category_id: phone.product_master_catalog?.category_id
          });
          
          let effectivePrice = phone.product_master_catalog?.selling_price || 0;
          if (hasPromo) {
            const { data: price } = await supabase.rpc('get_effective_price', {
              p_product_id: phone.master_product_id,
              p_shop_id: phone.shop_id,
              p_product_type: 'phone',
              p_category_id: phone.product_master_catalog?.category_id
            });
            effectivePrice = price || effectivePrice;
          }
          
          return { 
            ...phone, 
            has_promotion: hasPromo, 
            effective_price: effectivePrice,
            selling_price: phone.product_master_catalog?.selling_price || 0,
            cost_price: phone.product_master_catalog?.cost_price || 0
          };
        })
      );
      setPhones(phonesWithPromo);
    }
    
    setLoading(false);
  };

  const openEditDialog = (phone: Phone) => {
    setEditingPhone(phone);
    setFormData({
      productName: phone.product_master_catalog?.name || phone.model || "",
      imei: phone.imei,
      model: phone.model || "",
      serialNumber: phone.serial_number || "",
      barcode: phone.barcode || "",
      batchNumber: phone.batch_number || "",
      costPrice: phone.cost_price || phone.product_master_catalog?.cost_price || 0,
      sellingPrice: phone.selling_price || phone.product_master_catalog?.selling_price || 0,
      warrantyExpiresAt: phone.warranty_expires_at || "",
      purchaseDate: phone.purchase_date || "",
    });
    setShowEditDialog(true);
  };

  const handleDelete = async (phone: Phone) => {
    if (!["admin", "manager"].includes(userRole || "")) {
      toast.error("Access denied");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to remove phone "${phone.product_master_catalog?.name || phone.model}" (IMEI: ${phone.imei}) from inventory? This will hide it from lists but preserve historical data.`
    );

    if (!confirmed) return;

    if (phone.sold_in_sale_id) {
      toast.error("Cannot remove - this phone has been sold");
      return;
    }

    // Soft delete: Set is_active flag to false
    const { error } = await supabase
      .from("phones")
      .update({ 
        is_active: false,
        deactivated_by: (await supabase.auth.getUser()).data.user?.id,
        deactivated_at: new Date().toISOString()
      })
      .eq("id", phone.id);

    if (error) {
      toast.error("Unable to remove this phone. Please try again.");
    } else {
      toast.success("Phone removed from inventory");
      fetchData();
    }
  };

  const handleUpdatePhone = async () => {
    if (!editingPhone) return;

    const updates: any = {
      model: formData.model,
      serial_number: formData.serialNumber,
      barcode: formData.barcode,
      batch_number: formData.batchNumber,
      selling_price: formData.sellingPrice,
      warranty_expires_at: formData.warrantyExpiresAt || null,
      purchase_date: formData.purchaseDate || null,
    };

    if (["admin", "manager"].includes(userRole || "")) {
      updates.cost_price = formData.costPrice;
    }

    const { error } = await supabase.from("phones").update(updates).eq("id", editingPhone.id);

    if (error) {
      toast.error("Failed to update phone");
    } else {
      toast.success("Phone updated successfully");
      setShowEditDialog(false);
      fetchData();
    }
  };

  const filteredPhones = phones.filter((phone) => {
    const matchesShop = selectedShop === "all" || phone.shop_id === selectedShop;
    const matchesStatus = statusFilter === "all" || phone.status === statusFilter;
    const matchesSearch =
      phone.imei.toLowerCase().includes(searchTerm.toLowerCase()) ||
      phone.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      phone.serial_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      phone.product_master_catalog?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesShop && matchesStatus && matchesSearch;
  });

  const stats = {
    total: phones.length,
    in_stock: phones.filter((p) => p.status === "in_stock").length,
    sold: phones.filter((p) => p.status === "sold").length,
    faulty: phones.filter((p) => p.status === "faulty").length,
    warranty_expiring: phones.filter((p) => {
      if (!p.warranty_expires_at) return false;
      const daysUntilExpiry = Math.ceil((new Date(p.warranty_expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      return daysUntilExpiry > 0 && daysUntilExpiry <= 30;
    }).length,
  };

  const getStatusBadge = (status: string) => {
    const variantMap: { [key: string]: "default" | "destructive" | "outline" | "secondary" } = {
      in_stock: "default",
      sold: "secondary",
      faulty: "destructive",
      returned: "outline",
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
        productType="phone"
        userRole={userRole}
        userShopId={userShopId}
        onSuccess={fetchData}
      />

      <div className="grid gap-4 md:grid-cols-5">
        <StatCard title="Total Phones" value={stats.total} icon={Smartphone} />
        <StatCard title="In Stock" value={stats.in_stock} icon={CheckCircle} variant="success" />
        <StatCard title="Sold" value={stats.sold} icon={CheckCircle} variant="default" />
        <StatCard title="Faulty" value={stats.faulty} icon={XCircle} variant="destructive" />
        <StatCard title="Warranty Expiring" value={stats.warranty_expiring} icon={AlertTriangle} variant="warning" />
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
          <CardTitle>Phones ({filteredPhones.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product Name</TableHead>
                <TableHead>IMEI</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Serial Number</TableHead>
                <TableHead>Status</TableHead>
                {(userRole === "admin" || userRole === "manager") && (
                  <TableHead className="text-right">Cost Price</TableHead>
                )}
                <TableHead className="text-right">Selling Price</TableHead>
                <TableHead>Warranty Expires</TableHead>
                <TableHead>Shop</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPhones.map((phone) => (
                <TableRow key={phone.id}>
                  <TableCell className="font-medium">
                    {phone.product_master_catalog?.name || phone.model || "-"}
                  </TableCell>
                  <TableCell className="font-mono">{phone.imei}</TableCell>
                  <TableCell>{phone.model || "-"}</TableCell>
                  <TableCell className="font-mono">{phone.serial_number || "-"}</TableCell>
                  <TableCell>{getStatusBadge(phone.status)}</TableCell>
                  {(userRole === "admin" || userRole === "manager") && (
                    <TableCell className="text-right">
                      {formatCurrency(phone.cost_price || 0, phone.shops.currency_code)}
                    </TableCell>
                  )}
                  <TableCell className="text-right">
                    <PriceDisplay
                      costPrice={phone.cost_price || 0}
                      sellingPrice={phone.effective_price || phone.selling_price || 0}
                      currencyCode={phone.shops.currency_code}
                      showProfit={false}
                      isPromotional={phone.has_promotion}
                      originalPrice={phone.selling_price}
                      showCostToAdmins={false}
                      userRole={userRole}
                    />
                  </TableCell>
                  <TableCell>
                    {phone.warranty_expires_at ? new Date(phone.warranty_expires_at).toLocaleDateString() : "-"}
                  </TableCell>
                  <TableCell>{phone.shops.name}</TableCell>
                  <TableCell>
                    <ActionsMenu
                      onEdit={() => openEditDialog(phone)}
                      onDelete={() => handleDelete(phone)}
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
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Phone Details</DialogTitle>
          </DialogHeader>
          {editingPhone && (
            <div className="space-y-4">
              <div>
                <Label>Product Name</Label>
                <Input value={formData.productName} disabled className="bg-muted" />
              </div>
              <div>
                <Label>IMEI (Read-only)</Label>
                <Input value={formData.imei} disabled className="bg-muted font-mono" />
              </div>
              <div>
                <Label>Model</Label>
                <Input
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                />
              </div>
              <div>
                <Label>Serial Number</Label>
                <Input
                  value={formData.serialNumber}
                  onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                />
              </div>
              <div>
                <Label>Barcode</Label>
                <Input
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                />
              </div>
              <div>
                <Label>Batch Number</Label>
                <Input
                  value={formData.batchNumber}
                  onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
                />
              </div>
              {["admin", "manager"].includes(userRole || "") && (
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
              )}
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
              <div>
                <Label>Warranty Expires At</Label>
                <Input
                  type="date"
                  value={formData.warrantyExpiresAt}
                  onChange={(e) => setFormData({ ...formData, warrantyExpiresAt: e.target.value })}
                />
              </div>
              <div>
                <Label>Purchase Date</Label>
                <Input
                  type="date"
                  value={formData.purchaseDate}
                  onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowEditDialog(false)}>
                  Cancel
                </Button>
                <Button onClick={handleUpdatePhone}>Save Changes</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PhoneInventoryContent;
