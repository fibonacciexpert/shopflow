import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { CalendarIcon, Download, TrendingUp, Package, AlertTriangle, Users } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface Shop {
  id: string;
  name: string;
  currency_code: string;
}

interface ReportData {
  totalSales: number;
  totalItems: number;
  avgOrderValue: number;
  lowStockItems: number;
}

const Reports = () => {
  const { userRole, userShopId } = useAuth();
  const [dateFrom, setDateFrom] = useState<Date>(new Date(new Date().setDate(new Date().getDate() - 30)));
  const [dateTo, setDateTo] = useState<Date>(new Date());
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("all");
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
  }, [dateFrom, dateTo, selectedShop, shops]);

  const fetchShops = async () => {
    if (userRole === "admin" || userRole === "manager") {
      const { data } = await supabase.from("shops").select("id, name, currency_code");
      setShops(data || []);
    } else if (userRole === "shop_manager" && userShopId) {
      const { data } = await supabase.from("shops").select("id, name, currency_code").eq("id", userShopId);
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
      let salesQuery = supabase
        .from("sales")
        .select("*, sales_items(quantity, item_name, subtotal)")
        .gte("created_at", dateFrom.toISOString())
        .lte("created_at", dateTo.toISOString());

      if (userRole === "agent") {
        salesQuery = salesQuery.eq("agent_id", (await supabase.auth.getUser()).data.user?.id);
      } else if (selectedShop !== "all") {
        salesQuery = salesQuery.eq("shop_id", selectedShop);
        const shop = shops.find(s => s.id === selectedShop);
        if (shop) setCurrencyCode(shop.currency_code);
      } else {
        setCurrencyCode("KES");
      }

      const { data: salesData } = await salesQuery;

      if (salesData) {
        const totalSales = salesData.reduce((sum, s) => sum + Number(s.total_amount), 0);
        const totalItems = salesData.reduce((sum, s) => sum + (s.sales_items?.reduce((iSum: number, i: any) => iSum + i.quantity, 0) || 0), 0);
        const avgOrderValue = salesData.length > 0 ? totalSales / salesData.length : 0;

        setReportData({ totalSales, totalItems, avgOrderValue, lowStockItems: 0 });

        // Calculate sales trend (daily)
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

        // Calculate per-agent performance
        if (userRole !== "agent") {
          const agentMap = new Map<string, { name: string; sales: number; items: number }>();
          
          for (const sale of salesData) {
            const agentId = sale.agent_id;
            const { data: profile } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("id", agentId)
              .maybeSingle();
            
            const existing = agentMap.get(agentId) || { 
              name: profile?.full_name || "Unknown", 
              sales: 0, 
              items: 0 
            };
            
            agentMap.set(agentId, {
              ...existing,
              sales: existing.sales + Number(sale.total_amount),
              items: existing.items + (sale.sales_items?.reduce((sum, i) => sum + i.quantity, 0) || 0)
            });
          }
          
          setAgentPerformance(
            Array.from(agentMap.values())
              .sort((a, b) => b.sales - a.sales)
          );
        }
      }

      // Fetch low stock items - compare stock_quantity with reorder_level
      let inventoryQuery = supabase.from("inventory").select("*");
      if (selectedShop !== "all" && selectedShop) {
        inventoryQuery = inventoryQuery.eq("shop_id", selectedShop);
      } else if (userShopId) {
        inventoryQuery = inventoryQuery.eq("shop_id", userShopId);
      }
      const { data: allInventory } = await inventoryQuery;
      const lowStock = allInventory?.filter(item => item.stock_quantity <= (item.reorder_level || 10)) || [];
      setReportData(prev => ({ ...prev, lowStockItems: lowStock.length }));
    } catch (error) {
      console.error("Error fetching reports:", error);
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    const csvContent = [
      ["Product", "Quantity Sold", "Revenue"],
      ...topProducts.map(p => [p.name, p.quantity, p.revenue]),
    ]
      .map(row => row.join(","))
      .join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-report-${format(dateFrom, "yyyy-MM-dd")}-to-${format(dateTo, "yyyy-MM-dd")}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Reports</h1>
          <p className="text-muted-foreground">Analytics and insights</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          {(userRole === "admin" || userRole === "manager") && (
            <Select value={selectedShop} onValueChange={setSelectedShop}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select shop" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Shops</SelectItem>
                {shops.map(shop => (
                  <SelectItem key={shop.id} value={shop.id}>{shop.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className={cn("justify-start text-left font-normal", !dateFrom && "text-muted-foreground")}>
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dateFrom ? format(dateFrom, "PPP") : "From date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" selected={dateFrom} onSelect={(date) => date && setDateFrom(date)} initialFocus className="pointer-events-auto" />
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className={cn("justify-start text-left font-normal", !dateTo && "text-muted-foreground")}>
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dateTo ? format(dateTo, "PPP") : "To date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" selected={dateTo} onSelect={(date) => date && setDateTo(date)} initialFocus className="pointer-events-auto" />
            </PopoverContent>
          </Popover>
          <Button onClick={exportToCSV} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center p-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
                <TrendingUp className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(reportData.totalSales, currencyCode)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Items Sold</CardTitle>
                <Package className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{reportData.totalItems}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Avg Order Value</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(reportData.avgOrderValue, currencyCode)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Low Stock Items</CardTitle>
                <AlertTriangle className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{reportData.lowStockItems}</div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Sales Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={salesTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="amount" stroke="hsl(var(--primary))" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top Products</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Quantity Sold</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topProducts.map((product, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell className="text-right">{product.quantity}</TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(product.revenue, currencyCode)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {(userRole === "admin" || userRole === "manager" || userRole === "shop_manager") && agentPerformance.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Agent Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Agent</TableHead>
                      <TableHead className="text-right">Total Sales</TableHead>
                      <TableHead className="text-right">Items Sold</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {agentPerformance.map((agent, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium">{agent.name}</TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(agent.sales, currencyCode)}
                        </TableCell>
                        <TableCell className="text-right">{agent.items}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default Reports;
