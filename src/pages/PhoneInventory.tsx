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
import { Upload, Smartphone, CheckCircle, XCircle, AlertTriangle, Package, TruckIcon, Edit } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { DistributeStockDialog } from "@/components/DistributeStockDialog";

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
  created_at: string;
  shops: { name: string; currency_code: string };
  product_master_catalog?: { name: string } | null;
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

const PhoneInventoryContent = () => {
  const { userRole, userShopId } = useAuth();
  const [phones, setPhones] = useState<Phone[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [masterProducts, setMasterProducts] = useState<MasterProduct[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [categories, setCategories] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showDistributeDialog, setShowDistributeDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingPhone, setEditingPhone] = useState<Phone | null>(null);
  const [formData, setFormData] = useState({ 
    serialNumber: "", 
    model: "", 
    barcode: "", 
    batchNumber: "", 
    warrantyExpiresAt: "", 
    purchaseDate: "" 
  });
  const [csvFile, setCsvFile] = useState<File | null>(null);

  useEffect(() => {
    fetchData();
    fetchMasterProducts();
    fetchCategories();
  }, [userShopId, userRole]);

  const fetchMasterProducts = async () => {
    const { data } = await supabase
      .from("product_master_catalog")
      .select("*")
      .eq("status", "active")
      .eq("product_type", "phone");
    setMasterProducts(data || []);
  };

  const fetchCategories = async () => {
    const { data } = await supabase
      .from("product_categories")
      .select("*")
      .eq("status", "active")
      .order("sort_order");
    
    if (data) {
      setCategories(data);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    
    // Fetch shops
    if (userRole === "admin" || userRole === "manager") {
      const { data: shopsData } = await supabase.from("shops").select("id, name").eq("status", "active");
      if (shopsData) setShops(shopsData);
    }

    // Fetch phones with master product info
    let query = supabase.from("phones").select("*, shops(name, currency_code), product_master_catalog(name)");
    
    if (userShopId && (userRole === "shop_manager" || userRole === "agent")) {
      query = query.eq("shop_id", userShopId);
    }

    const { data, error } = await query.order("created_at", { ascending: false });
    
    if (error) {
      toast.error("Failed to load phones");
    } else {
      setPhones(data || []);
    }
    
    setLoading(false);
  };

  const openEditDialog = (phone: Phone) => {
    setEditingPhone(phone);
    setFormData({
      serialNumber: phone.serial_number || "",
      model: phone.model || "",
      barcode: phone.barcode || "",
      batchNumber: phone.batch_number || "",
      warrantyExpiresAt: phone.warranty_expires_at || "",
      purchaseDate: phone.purchase_date || "",
    });
    setShowEditDialog(true);
  };

  const handleUpdatePhone = async () => {
    if (!editingPhone) return;

    const { error } = await supabase
      .from("phones")
      .update({
        serial_number: formData.serialNumber || null,
        model: formData.model || null,
        barcode: formData.barcode || null,
        batch_number: formData.batchNumber || null,
        warranty_expires_at: formData.warrantyExpiresAt || null,
        purchase_date: formData.purchaseDate || null,
      })
      .eq("id", editingPhone.id);

    if (error) {
      toast.error("Failed to update phone");
    } else {
      toast.success("Phone updated successfully");
      setShowEditDialog(false);
      setEditingPhone(null);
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
    const matchesCategory = categoryFilter === "all" || (phone as any).master_product_id === categoryFilter;
    return matchesShop && matchesStatus && matchesSearch && matchesCategory;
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

  const handleBulkImport = async () => {
    if (!["admin", "manager", "shop_manager"].includes(userRole || "")) {
      toast.error("Access denied: You don't have permission to import phones");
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
      
      const phoneData = rows
        .filter((row) => row.trim())
        .map((row) => {
          const [imei, serial_number, model, barcode, batch_number, warranty_expires_at, shop_id] = row.split(",").map((s) => s.trim());
          return {
            imei,
            serial_number: serial_number || null,
            model: model || null,
            barcode: barcode || null,
            batch_number: batch_number || null,
            warranty_expires_at: warranty_expires_at || null,
            shop_id,
            status: "in_stock",
          };
        });

      if (userRole === "shop_manager") {
        const invalidShops = phoneData.filter(p => p.shop_id !== userShopId);
        if (invalidShops.length > 0) {
          toast.error("Access denied: You can only import phones to your own shop");
          return;
        }
      }

      const { error } = await supabase.from("phones").insert(phoneData);
      
      if (error) {
        toast.error("Failed to import phones: " + error.message);
      } else {
        toast.success(`Successfully imported ${phoneData.length} phones`);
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
                  <DialogTitle>Bulk Import Phones</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Upload a CSV file with columns: imei, serial_number, model, barcode, batch_number, warranty_expires_at, shop_id, master_product_id
                  </p>
                  <Input type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] || null)} />
                  <Button onClick={handleBulkImport} className="w-full">Import Phones</Button>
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
        productType="phone"
        userRole={userRole}
        userShopId={userShopId}
        onSuccess={fetchData}
      />

      {/* Stats Dashboard */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Phones</CardTitle>
            <Smartphone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Stock</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.in_stock}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sold</CardTitle>
            <CheckCircle className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.sold}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Faulty</CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.faulty}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Warranty Expiring</CardTitle>
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.warranty_expiring}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <Input
              placeholder="Search by IMEI, model, or serial..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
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
                <SelectItem value="sold">Sold</SelectItem>
                <SelectItem value="faulty">Faulty</SelectItem>
                <SelectItem value="returned">Returned</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Phones Table */}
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
                <TableHead>Warranty Expires</TableHead>
                  <TableHead>Shop</TableHead>
                  <TableHead>Created</TableHead>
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
                  <TableCell>
                    {phone.warranty_expires_at ? new Date(phone.warranty_expires_at).toLocaleDateString() : "-"}
                  </TableCell>
                  <TableCell>{phone.shops.name}</TableCell>
                  <TableCell>{new Date(phone.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" onClick={() => openEditDialog(phone)}>
                      <Edit className="h-4 w-4" />
                    </Button>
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
            <DialogTitle>Edit Phone - IMEI: {editingPhone?.imei}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Serial Number</Label>
              <Input 
                value={formData.serialNumber} 
                onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })} 
              />
            </div>
            <div>
              <Label>Model</Label>
              <Input 
                value={formData.model} 
                onChange={(e) => setFormData({ ...formData, model: e.target.value })} 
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
              <Button variant="outline" onClick={() => setShowEditDialog(false)}>Cancel</Button>
              <Button onClick={handleUpdatePhone}>Save Changes</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PhoneInventoryContent;
