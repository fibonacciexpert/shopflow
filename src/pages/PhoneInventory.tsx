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
import { Upload, Smartphone, CheckCircle, XCircle, AlertTriangle, Package } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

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
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showEnableDialog, setShowEnableDialog] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [selectedShopsForEnable, setSelectedShopsForEnable] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchData();
    fetchMasterProducts();
  }, [userShopId, userRole]);

  const fetchMasterProducts = async () => {
    const { data } = await supabase
      .from("product_master_catalog")
      .select("*")
      .eq("status", "active")
      .eq("product_type", "phone");
    setMasterProducts(data || []);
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

  const getEnabledProductsForShops = (productId: string, shopIds: string[]) => {
    return phones.filter(p => p.master_product_id === productId && shopIds.includes(p.shop_id)).length;
  };

  const handleEnableProducts = async () => {
    if (!["admin", "manager", "shop_manager"].includes(userRole || "")) {
      toast.error("Access denied: You don't have permission to enable products");
      return;
    }

    if (selectedProducts.size === 0) {
      toast.error("Please select at least one product");
      return;
    }

    const shopsToEnable = userRole === "shop_manager" 
      ? [userShopId!]
      : Array.from(selectedShopsForEnable);

    if (shopsToEnable.length === 0) {
      toast.error("Please select at least one shop");
      return;
    }

    const insertData = shopsToEnable.flatMap(shopId => 
      Array.from(selectedProducts).map(productId => {
        const product = masterProducts.find(p => p.id === productId);
        return {
          shop_id: shopId,
          master_product_id: productId,
          model: product?.name || "",
          imei: `TEMP_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          status: "in_stock",
          warranty_expires_at: null,
        };
      })
    );

    const { error } = await supabase.from("phones").insert(insertData);
    
    if (error) {
      toast.error("Failed to enable products: " + error.message);
    } else {
      toast.success(`Successfully enabled ${selectedProducts.size} product(s) for ${shopsToEnable.length} shop(s)`);
      setSelectedProducts(new Set());
      setSelectedShopsForEnable(new Set());
      setShowEnableDialog(false);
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
            <Dialog open={showEnableDialog} onOpenChange={setShowEnableDialog}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Package className="h-4 w-4 mr-2" />
                  Enable Products
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Enable Products from Master Catalog</DialogTitle>
                </DialogHeader>
                <div className="space-y-6">
                  {(userRole === "admin" || userRole === "manager") && (
                    <div>
                      <Label className="text-base font-semibold mb-3 block">Select Shops</Label>
                      <div className="grid grid-cols-2 gap-3">
                        {shops.map((shop) => {
                          const availableProducts = masterProducts.filter(
                            p => !phones.some(ph => ph.master_product_id === p.id && ph.shop_id === shop.id)
                          ).length;
                          return (
                            <div key={shop.id} className="flex items-center space-x-2 p-3 border rounded-lg">
                              <Checkbox
                                id={`shop-${shop.id}`}
                                checked={selectedShopsForEnable.has(shop.id)}
                                onCheckedChange={(checked) => {
                                  const newSet = new Set(selectedShopsForEnable);
                                  if (checked) newSet.add(shop.id);
                                  else newSet.delete(shop.id);
                                  setSelectedShopsForEnable(newSet);
                                }}
                              />
                              <Label htmlFor={`shop-${shop.id}`} className="cursor-pointer flex-1">
                                {shop.name}
                                <span className="text-xs text-muted-foreground ml-2">
                                  ({availableProducts} available)
                                </span>
                              </Label>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {userRole === "shop_manager" && userShopId && (
                    <div className="p-4 bg-muted rounded-lg">
                      <Label className="text-sm font-medium">Your Shop</Label>
                      <p className="text-sm text-muted-foreground mt-1">
                        {shops.find(s => s.id === userShopId)?.name || "Your Shop"}
                      </p>
                    </div>
                  )}

                  <div>
                    <Label className="text-base font-semibold mb-3 block">Select Products</Label>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {masterProducts.map((product) => {
                        const shopsToCheck = userRole === "shop_manager" ? [userShopId!] : Array.from(selectedShopsForEnable);
                        const enabledCount = getEnabledProductsForShops(product.id, shopsToCheck);
                        return (
                          <div key={product.id} className="flex items-start space-x-3 p-3 border rounded-lg">
                            <Checkbox
                              id={`product-${product.id}`}
                              checked={selectedProducts.has(product.id)}
                              onCheckedChange={(checked) => {
                                const newSet = new Set(selectedProducts);
                                if (checked) newSet.add(product.id);
                                else newSet.delete(product.id);
                                setSelectedProducts(newSet);
                              }}
                            />
                            <div className="flex-1">
                              <Label htmlFor={`product-${product.id}`} className="cursor-pointer font-medium">
                                {product.name}
                              </Label>
                              {product.description && (
                                <p className="text-xs text-muted-foreground mt-1">{product.description}</p>
                              )}
                              {enabledCount > 0 && (
                                <Badge variant="secondary" className="mt-1 text-xs">
                                  Already in {enabledCount} shop{enabledCount > 1 ? 's' : ''}
                                </Badge>
                              )}
                            </div>
                            {product.suggested_price && (
                              <span className="text-sm text-muted-foreground">
                                KES {product.suggested_price}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <Button
                    onClick={handleEnableProducts}
                    className="w-full"
                    disabled={
                      selectedProducts.size === 0 ||
                      (userRole !== "shop_manager" && selectedShopsForEnable.size === 0)
                    }
                  >
                    Enable Selected Products
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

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
                    Upload a CSV file with columns: imei, serial_number, model, barcode, batch_number, warranty_expires_at, shop_id
                  </p>
                  <Input type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] || null)} />
                  <Button onClick={handleBulkImport} className="w-full">Import Phones</Button>
                </div>
              </DialogContent>
            </Dialog>
          </>
        )}
      </div>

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
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default PhoneInventoryContent;
