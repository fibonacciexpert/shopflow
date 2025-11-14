import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, endOfDay } from "date-fns";
import { useNavigate } from "react-router-dom";
import { ReportsFilters } from "@/components/reports/ReportsFilters";
import { ReportCards } from "@/components/reports/ReportCards";
import { SalesTrendChart } from "@/components/reports/SalesTrendChart";
import { TopProductsTable } from "@/components/reports/TopProductsTable";
import { AgentPerformanceTable } from "@/components/reports/AgentPerformanceTable";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DollarSign, ArrowRight } from "lucide-react";

interface Shop {
  id: string;
  name: string;
  currency_code: string;
  is_test_shop?: boolean;
}

interface ReportData {
  totalSales: number;
  totalItems: number;
  avgOrderValue: number;
  lowStockItems: number;
}

const Reports = () => {
  const { userRole, userShopId } = useAuth();
  const navigate = useNavigate();
  const [dateFrom, setDateFrom] = useState<Date>(subDays(new Date(), 7));
  const [dateTo, setDateTo] = useState<Date>(new Date());
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("all");
  const [includeTestData, setIncludeTestData] = useState<boolean>(false);
  const [reportData, setReportData] = useState<ReportData>({ totalSales: 0, totalItems: 0, avgOrderValue: 0, lowStockItems: 0 });
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [salesTrend, setSalesTrend] = useState<any[]>([]);
  const [agentPerformance, setAgentPerformance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currencyCode, setCurrencyCode] = useState("KES");

  useEffect(() => {
    fetchShops();
  }, []);

  useEffect(() => {
    if (shops.length > 0 || userRole === "agent") {
      fetchReports();
    }
  }, [dateFrom, dateTo, selectedShop, shops, includeTestData]);

  const fetchShops = async () => {
    if (userRole === "admin" || userRole === "manager") {
      const { data } = await supabase.from("shops").select("id, name, currency_code, is_test_shop");
      setShops(data || []);
    } else if (userRole === "shop_manager" && userShopId) {
      const { data } = await supabase.from("shops").select("id, name, currency_code, is_test_shop").eq("id", userShopId);
      setShops(data || []);
      if (data && data.length > 0) {
        setSelectedShop(data[0].id);
        setCurrencyCode(data[0].currency_code);
      }
    }
  };

  const fetchReports = async () => {
    setLoading(true);
    try {
      // Determine shop filter
      let shopFilter = selectedShop;
      if (userRole === "agent") {
        shopFilter = "agent";
      } else if (selectedShop !== "all") {
        const shop = shops.find(s => s.id === selectedShop);
        if (shop) setCurrencyCode(shop.currency_code);
      } else {
        setCurrencyCode("KES");
      }

      // Fetch data in parallel for better performance
      const [salesResult, inventoryResult] = await Promise.all([
        fetchSalesData(shopFilter),
        fetchLowStockItems(shopFilter),
      ]);

      if (salesResult) {
        const { salesData, agentProfiles } = salesResult;
        
        const totalSales = salesData.reduce((sum, s) => sum + Number(s.total_amount), 0);
        const totalItems = salesData.reduce((sum, s) => sum + (s.sales_items?.reduce((iSum: number, i: any) => iSum + i.quantity, 0) || 0), 0);
        const avgOrderValue = salesData.length > 0 ? totalSales / salesData.length : 0;

        setReportData({ 
          totalSales, 
          totalItems, 
          avgOrderValue, 
          lowStockItems: inventoryResult?.length || 0 
        });

        // Calculate sales trend
        const trendMap = new Map<string, number>();
        salesData.forEach(sale => {
          const date = format(new Date(sale.created_at), "MMM dd");
          trendMap.set(date, (trendMap.get(date) || 0) + Number(sale.total_amount));
        });
        setSalesTrend(Array.from(trendMap.entries()).map(([date, amount]) => ({ date, amount })));

        // Calculate top products
        const productMap = new Map<string, { quantity: number; revenue: number }>();
        salesData.forEach(sale => {
          sale.sales_items?.forEach((item: any) => {
            const existing = productMap.get(item.item_name) || { quantity: 0, revenue: 0 };
            productMap.set(item.item_name, {
              quantity: existing.quantity + item.quantity,
              revenue: existing.revenue + Number(item.subtotal),
            });
          });
        });
        const topProds = Array.from(productMap.entries())
          .map(([name, data]) => ({ name, ...data }))
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 10);
        setTopProducts(topProds);

        // Calculate agent performance with batch profiles
        if (userRole !== "agent" && agentProfiles) {
          const agentMap = new Map<string, { name: string; sales: number; items: number }>();
          
          salesData.forEach(sale => {
            const agentId = sale.agent_id;
            const profile = agentProfiles.get(agentId);
            const existing = agentMap.get(agentId) || { 
              name: profile?.full_name || "Unknown", 
              sales: 0, 
              items: 0 
            };
            
            agentMap.set(agentId, {
              ...existing,
              sales: existing.sales + Number(sale.total_amount),
              items: existing.items + (sale.sales_items?.reduce((sum: number, i: any) => sum + i.quantity, 0) || 0)
            });
          });
          
          setAgentPerformance(
            Array.from(agentMap.values()).sort((a, b) => b.sales - a.sales)
          );
        }
      }
    } catch (error) {
      console.error("Error fetching reports:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSalesData = async (shopFilter: string) => {
    let salesQuery = supabase
      .from("sales")
      .select("*, sales_items(quantity, item_name, subtotal), shops!inner(is_test_shop)")
      .gte("created_at", dateFrom.toISOString())
      .lte("created_at", endOfDay(dateTo).toISOString())
      .eq("status", "completed");

    if (shopFilter === "agent") {
      const { data: { user } } = await supabase.auth.getUser();
      salesQuery = salesQuery.eq("agent_id", user?.id);
    } else if (shopFilter !== "all") {
      salesQuery = salesQuery.eq("shop_id", shopFilter);
    }

    // Filter out test shops unless includeTestData is true
    if (!includeTestData && userRole !== "agent") {
      salesQuery = salesQuery.eq("shops.is_test_shop", false);
    }

    const { data: salesData, error } = await salesQuery;
    if (error) throw error;

    // Batch fetch agent profiles if needed
    let agentProfiles = null;
    if (userRole !== "agent" && salesData && salesData.length > 0) {
      const agentIds = [...new Set(salesData.map(s => s.agent_id))];
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", agentIds);
      
      agentProfiles = new Map(profilesData?.map(p => [p.id, p]) || []);
    }

    return { salesData: salesData || [], agentProfiles };
  };

  const fetchLowStockItems = async (shopFilter: string) => {
    let inventoryQuery = supabase
      .from("inventory")
      .select("id, item_name, stock_quantity, reorder_level");

    if (shopFilter === "agent") {
      if (userShopId) inventoryQuery = inventoryQuery.eq("shop_id", userShopId);
    } else if (shopFilter !== "all") {
      inventoryQuery = inventoryQuery.eq("shop_id", shopFilter);
    } else if (userShopId) {
      inventoryQuery = inventoryQuery.eq("shop_id", userShopId);
    }

    const { data: allInventory } = await inventoryQuery;
    return allInventory?.filter(item => item.stock_quantity <= (item.reorder_level || 10)) || [];
  };

  const exportToCSV = () => {
    const dateRange = `${format(dateFrom, "yyyy-MM-dd")}-to-${format(dateTo, "yyyy-MM-dd")}`;
    const shopName = selectedShop === "all" ? "all-shops" : shops.find(s => s.id === selectedShop)?.name || "shop";
    
    const headers = [
      "Date",
      "Shop",
      "Agent",
      "Product",
      "Quantity Sold",
      "Revenue",
    ];
    
    const rows = topProducts.map(p => [
      format(new Date(), "yyyy-MM-dd HH:mm"),
      shopName,
      "Multiple Agents",
      p.name,
      p.quantity,
      p.revenue.toFixed(2),
    ]);
    
    const csvContent = [headers, ...rows].map(row => row.join(",")).join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-report-${dateRange}-${shopName}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <ReportsFilters
        dateFrom={dateFrom}
        dateTo={dateTo}
        selectedShop={selectedShop}
        shops={shops}
        userRole={userRole}
        includeTestData={includeTestData}
        onDateFromChange={setDateFrom}
        onDateToChange={setDateTo}
        onShopChange={setSelectedShop}
        onIncludeTestDataChange={setIncludeTestData}
        onExport={exportToCSV}
      />

      {loading ? (
        <div className="flex justify-center p-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <>
          <ReportCards data={reportData} currencyCode={currencyCode} />
          
          {(userRole === "admin" || userRole === "manager" || userRole === "shop_manager") && (
            <Card className="border-primary/20 hover:border-primary/40 transition-colors cursor-pointer" onClick={() => navigate("/reports/profit")}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-lg bg-primary/10">
                      <DollarSign className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">Profit Analysis</CardTitle>
                      <CardDescription>View detailed profit margins and performance metrics</CardDescription>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon">
                    <ArrowRight className="h-5 w-5" />
                  </Button>
                </div>
              </CardHeader>
            </Card>
          )}
          
          <SalesTrendChart data={salesTrend} />
          <TopProductsTable products={topProducts} currencyCode={currencyCode} />
          {(userRole === "admin" || userRole === "manager" || userRole === "shop_manager") && (
            <AgentPerformanceTable agents={agentPerformance} currencyCode={currencyCode} />
          )}
        </>
      )}
    </div>
  );
};

export default Reports;
