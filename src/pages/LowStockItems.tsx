import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertTriangle, Search, Download, RefreshCw } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface LowStockItem {
  id: string;
  item_name: string;
  stock_quantity: number;
  reorder_level: number;
  unit: string;
  shop_id: string;
  category: string | null;
}

interface Shop {
  id: string;
  name: string;
}

const LowStockItems = () => {
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<LowStockItem[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedShop, setSelectedShop] = useState<string>("all");
  const { userShopId, userRole } = useAuth();

  useEffect(() => {
    fetchData();
  }, [userShopId, userRole]);

  useEffect(() => {
    filterItems();
  }, [lowStockItems, searchQuery, selectedShop]);

  const fetchData = async () => {
    setLoading(true);
    
    // Fetch low stock items
    let query = supabase
      .from("inventory")
      .select("id, item_name, stock_quantity, reorder_level, unit, shop_id, category")
      .order("stock_quantity", { ascending: true });

    // Filter by shop for shop managers
    if (userRole === "shop_manager" && userShopId) {
      query = query.eq("shop_id", userShopId);
    }

    const { data, error } = await query;

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch low stock items",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    // Filter low stock items
    const lowStock = data?.filter(item => item.stock_quantity <= item.reorder_level) || [];
    setLowStockItems(lowStock);

    // Fetch shops for filter (admins and managers only)
    if (userRole === "admin" || userRole === "manager") {
      const { data: shopsData } = await supabase
        .from("shops")
        .select("id, name")
        .order("name");
      
      setShops(shopsData || []);
    }

    setLoading(false);
  };

  const filterItems = () => {
    let filtered = [...lowStockItems];

    // Filter by search query
    if (searchQuery) {
      filtered = filtered.filter(item =>
        item.item_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Filter by shop
    if (selectedShop !== "all") {
      filtered = filtered.filter(item => item.shop_id === selectedShop);
    }

    setFilteredItems(filtered);
  };

  const getStatusBadge = (item: LowStockItem) => {
    if (item.stock_quantity === 0) {
      return <Badge variant="destructive">Out of Stock</Badge>;
    }
    if (item.stock_quantity <= item.reorder_level * 0.25) {
      return <Badge className="bg-orange-500 hover:bg-orange-600">Critical</Badge>;
    }
    return <Badge variant="secondary">Low</Badge>;
  };

  const getShopName = (shopId: string) => {
    return shops.find(shop => shop.id === shopId)?.name || "Unknown Shop";
  };

  const exportToCSV = () => {
    const headers = ["Item Name", "Category", "Current Stock", "Reorder Level", "Unit", "Shop", "Status"];
    const rows = filteredItems.map(item => [
      item.item_name,
      item.category || "N/A",
      item.stock_quantity,
      item.reorder_level,
      item.unit,
      getShopName(item.shop_id),
      item.stock_quantity === 0 ? "Out of Stock" : item.stock_quantity <= item.reorder_level * 0.25 ? "Critical" : "Low"
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `low-stock-items-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: "Export Successful",
      description: "Low stock items exported to CSV",
    });
  };

  const outOfStockCount = filteredItems.filter(item => item.stock_quantity === 0).length;
  const criticalCount = filteredItems.filter(item => 
    item.stock_quantity > 0 && item.stock_quantity <= item.reorder_level * 0.25
  ).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <AlertTriangle className="h-8 w-8 text-amber-600" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Low Stock Items</h1>
          <p className="text-muted-foreground">
            Monitor and manage inventory items that need restocking
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Total Low Stock</CardDescription>
            <CardTitle className="text-3xl">{filteredItems.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Out of Stock</CardDescription>
            <CardTitle className="text-3xl text-destructive">{outOfStockCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Critical Level</CardDescription>
            <CardTitle className="text-3xl text-orange-500">{criticalCount}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filters and Actions */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row gap-4 md:items-center md:justify-between">
            <div className="flex-1 flex flex-col md:flex-row gap-4">
              {/* Search */}
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search items..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              {/* Shop Filter (for admins/managers) */}
              {(userRole === "admin" || userRole === "manager") && shops.length > 0 && (
                <Select value={selectedShop} onValueChange={setSelectedShop}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="All Shops" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Shops</SelectItem>
                    {shops.map(shop => (
                      <SelectItem key={shop.id} value={shop.id}>
                        {shop.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={fetchData}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
              <Button variant="outline" size="sm" onClick={exportToCSV}>
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredItems.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No low stock items found</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Current Stock</TableHead>
                    <TableHead className="text-right">Reorder Level</TableHead>
                    {(userRole === "admin" || userRole === "manager") && (
                      <TableHead>Shop</TableHead>
                    )}
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.item_name}</TableCell>
                      <TableCell>{item.category || "N/A"}</TableCell>
                      <TableCell className="text-right">
                        {item.stock_quantity} {item.unit}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.reorder_level} {item.unit}
                      </TableCell>
                      {(userRole === "admin" || userRole === "manager") && (
                        <TableCell>{getShopName(item.shop_id)}</TableCell>
                      )}
                      <TableCell>{getStatusBadge(item)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default LowStockItems;
