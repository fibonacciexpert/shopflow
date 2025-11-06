import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, Package, Smartphone, CreditCard, Phone } from "lucide-react";
import { StatCard } from "@/components/inventory/StatCard";
import { InventoryFilters } from "@/components/inventory/InventoryFilters";
import { StockIndicator } from "@/components/inventory/StockIndicator";
import { PriceDisplay } from "@/components/inventory/PriceDisplay";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface UnifiedInventoryItem {
  id: string;
  productType: "accessory" | "phone" | "sim_card" | "airtime";
  name: string;
  sku: string;
  stock: number | string;
  costPrice: number;
  sellingPrice: number;
  effectivePrice: number;
  hasPromotion: boolean;
  shop: string;
  shopId: string;
  category?: string;
  status?: string;
  model?: string;
  warranty?: string;
  network?: string;
  denomination?: number;
  expiry?: string;
  reorderLevel?: number;
  currencyCode?: string;
}

interface Shop {
  id: string;
  name: string;
  currency_code: string;
}

const TypeBadge = ({ type }: { type: string }) => {
  const config = {
    accessory: { label: "Accessory", variant: "default" as const, icon: Package },
    phone: { label: "Phone", variant: "secondary" as const, icon: Smartphone },
    sim_card: { label: "SIM", variant: "outline" as const, icon: CreditCard },
    airtime: { label: "Airtime", variant: "default" as const, icon: Phone },
  };

  const { label, variant, icon: Icon } = config[type as keyof typeof config];

  return (
    <Badge variant={variant}>
      <Icon className="h-3 w-3 mr-1" />
      {label}
    </Badge>
  );
};

const UnifiedInventoryContent = () => {
  const [unifiedInventory, setUnifiedInventory] = useState<UnifiedInventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [shops, setShops] = useState<Shop[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedShop, setSelectedShop] = useState("all");
  const [productTypeFilter, setProductTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const { toast } = useToast();

  const userRole = localStorage.getItem("userRole");
  const userShopId = localStorage.getItem("userShopId");

  useEffect(() => {
    fetchShops();
    fetchUnifiedInventory();
  }, []);

  const fetchShops = async () => {
    let query = supabase.from("shops").select("*");

    if (userRole === "shop_manager" || userRole === "agent") {
      query = query.eq("id", userShopId);
    }

    const { data } = await query;
    if (data) setShops(data);
  };

  const fetchUnifiedInventory = async () => {
    setLoading(true);

    const [accessories, phones, sims, airtime] = await Promise.all([
      fetchAccessories(),
      fetchPhones(),
      fetchSims(),
      fetchAirtime(),
    ]);

    const unified = [...accessories, ...phones, ...sims, ...airtime];
    setUnifiedInventory(unified);
    setLoading(false);
  };

  const fetchAccessories = async (): Promise<UnifiedInventoryItem[]> => {
    let query = supabase
      .from("inventory")
      .select("*, shops(name, currency_code), product_master_catalog(name, category_id), product_categories(name)")
      .eq("product_type", "accessory");

    if (userRole === "shop_manager" || userRole === "agent") {
      query = query.eq("shop_id", userShopId);
    }

    const { data } = await query;
    if (!data) return [];

    return data.map((item) => ({
      id: item.id,
      productType: "accessory" as const,
      name: item.item_name,
      sku: item.barcode || "-",
      stock: item.stock_quantity,
      costPrice: item.cost_price || 0,
      sellingPrice: item.selling_price || item.unit_price || 0,
      effectivePrice: item.selling_price || item.unit_price || 0,
      hasPromotion: false,
      shop: item.shops?.name || "-",
      shopId: item.shop_id,
      category: item.product_categories?.name,
      reorderLevel: item.reorder_level,
      currencyCode: item.shops?.currency_code || "KES",
    }));
  };

  const fetchPhones = async (): Promise<UnifiedInventoryItem[]> => {
    let query = supabase
      .from("phones")
      .select("*, shops(name, currency_code), product_master_catalog(name)");

    if (userRole === "shop_manager" || userRole === "agent") {
      query = query.eq("shop_id", userShopId);
    }

    const { data } = await query;
    if (!data) return [];

    return data.map((phone) => ({
      id: phone.id,
      productType: "phone" as const,
      name: phone.product_master_catalog?.name || phone.model || "-",
      sku: phone.imei,
      stock: phone.status,
      costPrice: phone.cost_price || 0,
      sellingPrice: phone.selling_price || 0,
      effectivePrice: phone.selling_price || 0,
      hasPromotion: false,
      shop: phone.shops?.name || "-",
      shopId: phone.shop_id,
      status: phone.status,
      model: phone.model,
      warranty: phone.warranty_expires_at,
      currencyCode: phone.shops?.currency_code || "KES",
    }));
  };

  const fetchSims = async (): Promise<UnifiedInventoryItem[]> => {
    let query = supabase
      .from("sim_cards")
      .select("*, shops(name, currency_code), product_master_catalog(name, network_provider)");

    if (userRole === "shop_manager" || userRole === "agent") {
      query = query.eq("shop_id", userShopId);
    }

    const { data } = await query;
    if (!data) return [];

    return data.map((sim) => ({
      id: sim.id,
      productType: "sim_card" as const,
      name: sim.product_master_catalog?.name || sim.item_name || "-",
      sku: sim.barcode || sim.iccid || "-",
      stock: sim.status,
      costPrice: sim.cost_price || 0,
      sellingPrice: sim.selling_price || 0,
      effectivePrice: sim.selling_price || 0,
      hasPromotion: false,
      shop: sim.shops?.name || "-",
      shopId: sim.shop_id,
      status: sim.status,
      network: sim.product_master_catalog?.network_provider,
      expiry: sim.expiry_date,
      currencyCode: sim.shops?.currency_code || "KES",
    }));
  };

  const fetchAirtime = async (): Promise<UnifiedInventoryItem[]> => {
    let query = supabase
      .from("inventory")
      .select("*, shops(name, currency_code), product_master_catalog(name, network_provider, denomination)")
      .eq("product_type", "airtime");

    if (userRole === "shop_manager" || userRole === "agent") {
      query = query.eq("shop_id", userShopId);
    }

    const { data } = await query;
    if (!data) return [];

    return data.map((item) => ({
      id: item.id,
      productType: "airtime" as const,
      name: item.item_name,
      sku: "-",
      stock: item.stock_quantity,
      costPrice: item.cost_price || 0,
      sellingPrice: item.selling_price || item.unit_price || 0,
      effectivePrice: item.selling_price || item.unit_price || 0,
      hasPromotion: false,
      shop: item.shops?.name || "-",
      shopId: item.shop_id,
      network: item.product_master_catalog?.network_provider,
      denomination: item.product_master_catalog?.denomination,
      reorderLevel: item.reorder_level,
      currencyCode: item.shops?.currency_code || "KES",
    }));
  };

  const filteredInventory = unifiedInventory.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.model && item.model.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesShop = selectedShop === "all" || item.shopId === selectedShop;
    const matchesType = productTypeFilter === "all" || item.productType === productTypeFilter;

    let matchesStatus = true;
    if (statusFilter !== "all") {
      if (typeof item.stock === "number") {
        matchesStatus =
          (statusFilter === "in_stock" && item.stock > 0) ||
          (statusFilter === "out_of_stock" && item.stock === 0);
      } else {
        matchesStatus = statusFilter === "all" || item.stock === statusFilter;
      }
    }

    return matchesSearch && matchesShop && matchesType && matchesStatus;
  });

  const stats = {
    totalItems: unifiedInventory.length,
    totalValue: unifiedInventory.reduce((sum, item) => {
      const quantity = typeof item.stock === "number" ? item.stock : 0;
      return sum + item.costPrice * quantity;
    }, 0),
    accessories: unifiedInventory.filter((i) => i.productType === "accessory").length,
    phones: unifiedInventory.filter((i) => i.productType === "phone").length,
    sims: unifiedInventory.filter((i) => i.productType === "sim_card").length,
    airtime: unifiedInventory.filter((i) => i.productType === "airtime").length,
  };

  const formatCurrency = (amount: number, currency = "KES") => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: currency,
    }).format(amount);
  };

  const handleExportCSV = () => {
    const headers = ["Type", "Product", "SKU", "Stock/Status", "Shop", "Cost", "Selling", "Category/Network"];
    const rows = filteredInventory.map((item) => {
      // For shop managers, show their actual shop name from the shops array
      const shopName = userRole === "shop_manager" && userShopId
        ? shops.find(s => s.id === userShopId)?.name || item.shop
        : item.shop;
      
      return [
        item.productType,
        item.name,
        item.sku,
        item.stock.toString(),
        shopName,
        item.costPrice.toString(),
        item.sellingPrice.toString(),
        item.category || item.network || "-",
      ];
    });

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `unified-inventory-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();

    toast({ title: "Inventory exported successfully" });
  };

  if (loading) {
    return (
      <div className="flex justify-center p-8">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="Total Items" value={stats.totalItems} icon={Package} />
        <StatCard title="Accessories" value={stats.accessories} icon={Package} />
        <StatCard title="Phones" value={stats.phones} icon={Smartphone} />
        <StatCard title="SIM Cards" value={stats.sims} icon={CreditCard} />
      </div>

      <Card className="p-6">
        <InventoryFilters
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          selectedShop={selectedShop}
          onShopChange={setSelectedShop}
          shops={shops}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          userRole={userRole || ""}
          showShopFilter={userRole === "admin" || userRole === "manager"}
          additionalFilters={
            <Select value={productTypeFilter} onValueChange={setProductTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="accessory">Accessories</SelectItem>
                <SelectItem value="phone">Phones</SelectItem>
                <SelectItem value="sim_card">SIM Cards</SelectItem>
                <SelectItem value="airtime">Airtime</SelectItem>
              </SelectContent>
            </Select>
          }
        />

        <div className="mt-4 flex justify-end">
          <Button onClick={handleExportCSV} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Product</TableHead>
              {(userRole === "admin" || userRole === "manager") && <TableHead>Shop</TableHead>}
              <TableHead>SKU/Serial</TableHead>
              <TableHead>Stock/Status</TableHead>
              <TableHead className="text-right">Cost Price</TableHead>
              <TableHead className="text-right">Selling Price</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredInventory.map((item) => (
              <TableRow key={`${item.productType}-${item.id}`}>
                <TableCell>
                  <TypeBadge type={item.productType} />
                </TableCell>
                <TableCell className="font-medium">{item.name}</TableCell>
                {(userRole === "admin" || userRole === "manager") && <TableCell>{item.shop}</TableCell>}
                <TableCell className="font-mono text-sm">{item.sku}</TableCell>
                <TableCell>
                  {typeof item.stock === "number" ? (
                    <StockIndicator
                      current={item.stock}
                      reorderLevel={item.reorderLevel || 10}
                      productType="inventory"
                    />
                  ) : (
                    <Badge variant={item.stock === "in_stock" ? "default" : "secondary"}>{item.stock}</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {userRole === "admin" || userRole === "manager"
                    ? formatCurrency(item.costPrice, item.currencyCode)
                    : "—"}
                </TableCell>
                <TableCell className="text-right">
                  <PriceDisplay
                    costPrice={item.costPrice}
                    sellingPrice={item.effectivePrice}
                    currencyCode={item.currencyCode || "KES"}
                    showProfit={userRole === "admin" || userRole === "manager"}
                    isPromotional={item.hasPromotion}
                    originalPrice={item.sellingPrice}
                    userRole={userRole || ""}
                  />
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {item.category && <div>Cat: {item.category}</div>}
                  {item.network && <div>Net: {item.network}</div>}
                  {item.model && <div>Model: {item.model}</div>}
                  {item.expiry && <div>Exp: {item.expiry}</div>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
};

export default UnifiedInventoryContent;
