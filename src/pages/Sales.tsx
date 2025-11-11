import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from "react-router-dom";
import { SalesFilters } from "@/components/sales/SalesFilters";
import { SalesTable } from "@/components/sales/SalesTable";
import { SaleDetailsDialog } from "@/components/sales/SaleDetailsDialog";
import { DeleteSaleDialog } from "@/components/sales/DeleteSaleDialog";
import { format, subDays } from "date-fns";

interface Sale {
  id: string;
  total_amount: number;
  payment_method: string;
  status: string;
  created_at: string;
  agent_id?: string;
  shop_id?: string;
  notes?: string;
  agent_profile?: {
    full_name: string;
  };
  shop?: {
    name: string;
    currency_code?: string;
  };
  items?: Array<{
    item_name: string;
    quantity: number;
    unit_price?: number;
    subtotal?: number;
    was_promotional?: boolean;
    original_price?: number;
  }>;
}

const Sales = () => {
  const { user, userRole, userShopId } = useAuth();
  const navigate = useNavigate();
  const [sales, setSales] = useState<Sale[]>([]);
  const [allSales, setAllSales] = useState<Sale[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [currencyCode, setCurrencyCode] = useState("KES");
  const [loading, setLoading] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingSale, setDeletingSale] = useState<Sale | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  
  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [shopFilter, setShopFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  useEffect(() => {
    if (user) {
      fetchSales();
      fetchShops();
    }
  }, [user, userRole, userShopId]);

  useEffect(() => {
    applyFilters();
  }, [searchQuery, dateFilter, shopFilter, statusFilter, paymentFilter, allSales]);

  const fetchShops = async () => {
    if (userRole === "admin" || userRole === "manager") {
      const { data } = await supabase
        .from("shops")
        .select("id, name, is_test_shop")
        .eq("is_test_shop", false);
      setShops(data || []);
    }
  };

  const fetchSales = async () => {
    try {
      let query = supabase
        .from("sales")
        .select("*, shops!inner(is_test_shop, name, currency_code)")
        .eq("shops.is_test_shop", false)
        .order("created_at", { ascending: false });

      // Filter based on role
      if (userRole === "agent") {
        query = query.eq("agent_id", user?.id);
      } else if (userRole === "shop_manager" && userShopId) {
        query = query.eq("shop_id", userShopId);
      }

      const { data: salesData, error } = await query;
      if (error) throw error;

      if (salesData && salesData.length > 0) {
        // Fetch agent profiles, shop names, and sales items in parallel
        const agentIds = [...new Set(salesData.map(s => s.agent_id))];
        const shopIds = [...new Set(salesData.map(s => s.shop_id).filter(Boolean))];
        const saleIds = salesData.map(s => s.id);

        const [{ data: profilesData }, { data: shopsData }, { data: itemsData }] = await Promise.all([
          supabase.from("profiles").select("id, full_name").in("id", agentIds),
          supabase.from("shops").select("id, name, currency_code").in("id", shopIds),
          supabase.from("sales_items").select("sale_id, item_name, quantity, unit_price, subtotal, was_promotional, original_price").in("sale_id", saleIds),
        ]);

        const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || []);
        const shopsMap = new Map(shopsData?.map(s => [s.id, s]) || []);
        
        // Group items by sale_id
        const itemsMap = new Map<string, Array<{
          item_name: string;
          quantity: number;
          unit_price?: number;
          subtotal?: number;
          was_promotional?: boolean;
          original_price?: number;
        }>>();
        itemsData?.forEach(item => {
          if (!itemsMap.has(item.sale_id)) {
            itemsMap.set(item.sale_id, []);
          }
          itemsMap.get(item.sale_id)!.push({
            item_name: item.item_name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            subtotal: item.subtotal,
            was_promotional: item.was_promotional,
            original_price: item.original_price,
          });
        });

        const enrichedSales = salesData.map(sale => ({
          ...sale,
          agent_profile: profilesMap.get(sale.agent_id),
          shop: shopsMap.get(sale.shop_id),
          items: itemsMap.get(sale.id) || [],
        }));

        setAllSales(enrichedSales);
        setSales(enrichedSales);

        // Set currency from first shop
        if (salesData[0]?.shop_id && shopsMap.has(salesData[0].shop_id)) {
          setCurrencyCode(shopsMap.get(salesData[0].shop_id)?.currency_code || "KES");
        }
      } else {
        setAllSales([]);
        setSales([]);
      }
    } catch (error) {
      console.error("Error fetching sales:", error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...allSales];
    
    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(sale =>
        sale.agent_profile?.full_name.toLowerCase().includes(q) ||
        sale.id.toLowerCase().includes(q) ||
        sale.items?.some(item => item.item_name.toLowerCase().includes(q))
      );
    }
    
    // Date filter
    if (dateFilter !== "all") {
      const today = new Date();
      let startDate;
      
      switch (dateFilter) {
        case "today":
          startDate = format(today, "yyyy-MM-dd");
          break;
        case "week":
          startDate = format(subDays(today, 7), "yyyy-MM-dd");
          break;
        case "month":
          startDate = format(subDays(today, 30), "yyyy-MM-dd");
          break;
      }
      
      if (startDate) {
        filtered = filtered.filter(sale => sale.created_at >= startDate);
      }
    }
    
    // Shop filter
    if (shopFilter !== "all") {
      filtered = filtered.filter(sale => sale.shop_id === shopFilter);
    }
    
    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(sale => sale.status === statusFilter);
    }
    
    // Payment method filter
    if (paymentFilter !== "all") {
      filtered = filtered.filter(sale => sale.payment_method === paymentFilter);
    }
    
    setSales(filtered);
  };

  const canDeleteSale = (sale: Sale) => {
    // Only allow deletion of completed sales
    if (sale.status !== "completed") return false;

    // Admin and manager can delete any sale
    if (userRole === "admin" || userRole === "manager") return true;

    // Shop manager can only delete sales from their own shop
    if (userRole === "shop_manager" && userShopId === sale.shop_id) return true;

    return false;
  };

  const handleDeleteSale = (sale: Sale) => {
    setDeletingSale(sale);
    setDeleteDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <SalesFilters userRole={userRole} onNewSale={() => navigate("/sales/new")} />

      <Card>
        <CardHeader>
          <CardTitle>Recent Sales</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Search and Filters */}
          <div className="grid gap-4 md:grid-cols-4 mb-4">
            <div>
              <Label>Search</Label>
              <Input
                placeholder="Agent, Sale ID, Product..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div>
              <Label>Date Range</Label>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="week">Last 7 Days</SelectItem>
                  <SelectItem value="month">Last 30 Days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(userRole === "admin" || userRole === "manager") && shops.length > 0 && (
              <div>
                <Label>Shop</Label>
                <Select value={shopFilter} onValueChange={setShopFilter}>
                  <SelectTrigger>
                    <SelectValue />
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
              </div>
            )}
            <div>
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center p-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : sales.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center">
              <p className="text-muted-foreground">No sales found</p>
              {userRole === "agent" && (
                <Button className="mt-4" onClick={() => navigate("/sales/new")}>
                  Create Your First Sale
                </Button>
              )}
            </div>
          ) : (
            <SalesTable
                  sales={sales}
                  currencyCode={currencyCode}
                  canDeleteSale={canDeleteSale}
                  onDeleteSale={handleDeleteSale}
                  onViewDetails={(sale) => {
                    setSelectedSale(sale);
                    setDetailsDialogOpen(true);
                  }}
                />
          )}
        </CardContent>
      </Card>

      <DeleteSaleDialog
        sale={deletingSale}
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onSuccess={fetchSales}
      />

      <SaleDetailsDialog
        open={detailsDialogOpen}
        onOpenChange={setDetailsDialogOpen}
        sale={selectedSale}
        currencyCode={currencyCode}
      />
    </div>
  );
};

export default Sales;
