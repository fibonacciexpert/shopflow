import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, DollarSign, Percent, TrendingDown, Calendar } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { StatCard } from "@/components/inventory/StatCard";
import { Skeleton } from "@/components/ui/skeleton";
import { format, subDays } from "date-fns";

interface ProfitData {
  sale_id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  cost_price: number;
  created_at: string;
  agent_name: string;
  shop_name: string;
  shop_id: string;
  agent_id: string;
  status: string;
  currency_code: string;
}

const Profit = () => {
  const { userRole, userShopId } = useAuth();
  const [profitData, setProfitData] = useState<ProfitData[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [selectedShop, setSelectedShop] = useState("all");
  const [selectedAgent, setSelectedAgent] = useState("all");
  const [dateRange, setDateRange] = useState("7");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [selectedShop, selectedAgent, dateRange, userShopId, userRole]);

  const fetchData = async () => {
    setLoading(true);

    // Fetch shops
    if (userRole === "admin" || userRole === "manager") {
      const { data: shopsData } = await supabase.from("shops").select("id, name").eq("status", "active");
      setShops(shopsData || []);
    }

    // Fetch agents
    const { data: agentsData } = await supabase
      .from("profiles")
      .select("id, full_name")
      .order("full_name");
    setAgents(agentsData || []);

    // Calculate date range
    const startDate = format(subDays(new Date(), parseInt(dateRange)), "yyyy-MM-dd") + "T00:00:00.000Z";

    // Fetch profit data
    let salesQuery = supabase
      .from("sales")
      .select("id, agent_id, shop_id, created_at, status")
      .eq("status", "completed")
      .gte("created_at", startDate);

    // Apply shop filter
    if (userRole === "shop_manager" && userShopId) {
      salesQuery = salesQuery.eq("shop_id", userShopId);
    } else if (selectedShop !== "all") {
      salesQuery = salesQuery.eq("shop_id", selectedShop);
    }

    // Apply agent filter
    if (selectedAgent !== "all") {
      salesQuery = salesQuery.eq("agent_id", selectedAgent);
    }

    const { data: salesData, error: salesError } = await salesQuery;

    if (salesError || !salesData) {
      console.error("Error fetching sales:", salesError);
      setLoading(false);
      return;
    }

    // Get sale IDs
    const saleIds = salesData.map(s => s.id);

    if (saleIds.length === 0) {
      setProfitData([]);
      setLoading(false);
      return;
    }

    // Fetch sales items for these sales
    const { data: itemsData } = await supabase
      .from("sales_items")
      .select("*")
      .in("sale_id", saleIds);

    // Fetch related data in parallel
    const [shopsData, profilesData] = await Promise.all([
      supabase.from("shops").select("id, name, currency_code"),
      supabase.from("profiles").select("id, full_name")
    ]);

    // Create lookup maps
    const salesMap = new Map(salesData.map(s => [s.id, s]));
    const shopsMap = new Map(shopsData.data?.map(s => [s.id, s]));
    const profilesMap = new Map(profilesData.data?.map(p => [p.id, p]));

    // Merge data
    const formattedData = (itemsData || []).map((item: any) => {
      const sale = salesMap.get(item.sale_id);
      const shop = shopsMap.get(sale?.shop_id);
      const agent = profilesMap.get(sale?.agent_id);
      
      return {
        sale_id: item.sale_id,
        item_name: item.item_name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        cost_price: item.cost_price || 0,
        created_at: sale?.created_at || "",
        agent_name: agent?.full_name || "Unknown",
        shop_name: shop?.name || "Unknown",
        shop_id: sale?.shop_id || "",
        agent_id: sale?.agent_id || "",
        status: sale?.status || "",
        currency_code: shop?.currency_code || "KES",
      };
    });

    setProfitData(formattedData);
    
    // Debug logging
    console.log("Profit Data fetched:", formattedData.length, "items");
    console.log("Date range:", startDate, "to now");
    if (formattedData.length > 0) {
      console.log("Sample item:", formattedData[0]);
    }

    setLoading(false);
  };

  // Calculate metrics
  const totalRevenue = profitData.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const totalCost = profitData.reduce((sum, item) => sum + item.cost_price * item.quantity, 0);
  const totalProfit = totalRevenue - totalCost;
  const avgMargin = totalCost > 0 ? (totalProfit / totalCost) * 100 : 0;

  // Group by product
  const productProfitMap = new Map<string, { revenue: number; cost: number; units: number }>();
  profitData.forEach((item) => {
    const existing = productProfitMap.get(item.item_name) || { revenue: 0, cost: 0, units: 0 };
    productProfitMap.set(item.item_name, {
      revenue: existing.revenue + item.unit_price * item.quantity,
      cost: existing.cost + item.cost_price * item.quantity,
      units: existing.units + item.quantity,
    });
  });

  const topProducts = Array.from(productProfitMap.entries())
    .map(([name, data]) => ({
      name,
      units: data.units,
      revenue: data.revenue,
      cost: data.cost,
      profit: data.revenue - data.cost,
      margin: data.cost > 0 ? ((data.revenue - data.cost) / data.cost) * 100 : 0,
    }))
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 10);

  // Group by agent
  const agentProfitMap = new Map<string, { revenue: number; cost: number; sales_count: number }>();
  profitData.forEach((item) => {
    const key = `${item.agent_id}:${item.agent_name}`;
    const existing = agentProfitMap.get(key) || { revenue: 0, cost: 0, sales_count: 0 };
    agentProfitMap.set(key, {
      revenue: existing.revenue + item.unit_price * item.quantity,
      cost: existing.cost + item.cost_price * item.quantity,
      sales_count: existing.sales_count + 1,
    });
  });

  const agentPerformance = Array.from(agentProfitMap.entries())
    .map(([key, data]) => {
      const [_, name] = key.split(":");
      return {
        name,
        sales_count: data.sales_count,
        revenue: data.revenue,
        profit: data.revenue - data.cost,
        avg_margin: data.cost > 0 ? ((data.revenue - data.cost) / data.cost) * 100 : 0,
      };
    })
    .sort((a, b) => b.profit - a.profit);

  const currencyCode = profitData[0]?.currency_code || "KES";

  if (loading) {
    return (
      <div className="space-y-4 p-8">
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Profit Reports</h1>
          <p className="text-muted-foreground">Analyze profit margins and performance</p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <Label>Date Range</Label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                  <SelectItem value="90">Last 90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(userRole === "admin" || userRole === "manager") && (
              <div>
                <Label>Shop</Label>
                <Select value={selectedShop} onValueChange={setSelectedShop}>
                  <SelectTrigger>
                    <SelectValue />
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
              </div>
            )}
            <div>
              <Label>Agent</Label>
              <Select value={selectedAgent} onValueChange={setSelectedAgent}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Agents</SelectItem>
                  {agents.map((agent) => (
                    <SelectItem key={agent.id} value={agent.id}>
                      {agent.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard
          title="Total Revenue"
          value={formatCurrency(totalRevenue, currencyCode)}
          icon={TrendingUp}
          variant="default"
        />
        <StatCard
          title="Total Cost"
          value={formatCurrency(totalCost, currencyCode)}
          icon={TrendingDown}
          variant="warning"
        />
        <StatCard
          title="Total Profit"
          value={formatCurrency(totalProfit, currencyCode)}
          icon={DollarSign}
          variant="success"
        />
        <StatCard
          title="Avg Margin"
          value={`${avgMargin.toFixed(1)}%`}
          icon={Percent}
          variant={avgMargin > 20 ? "success" : "warning"}
        />
      </div>

      {/* Top Profitable Products */}
      <Card>
        <CardHeader>
          <CardTitle>Top Profitable Products</CardTitle>
        </CardHeader>
        <CardContent>
          {topProducts.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No data available</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Units Sold</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right">Profit</TableHead>
                  <TableHead className="text-right">Margin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProducts.map((product) => (
                  <TableRow key={product.name}>
                    <TableCell className="font-medium">{product.name}</TableCell>
                    <TableCell className="text-right">{product.units}</TableCell>
                    <TableCell className="text-right">{formatCurrency(product.revenue, currencyCode)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(product.cost, currencyCode)}</TableCell>
                    <TableCell className="text-right font-bold text-green-600">
                      {formatCurrency(product.profit, currencyCode)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={product.margin > 20 ? "default" : "outline"}>
                        {product.margin.toFixed(1)}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Agent Profitability */}
      <Card>
        <CardHeader>
          <CardTitle>Agent Performance (Profitability)</CardTitle>
        </CardHeader>
        <CardContent>
          {agentPerformance.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No data available</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead className="text-right">Sales Count</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Profit Generated</TableHead>
                  <TableHead className="text-right">Avg Margin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {agentPerformance.map((agent) => (
                  <TableRow key={agent.name}>
                    <TableCell className="font-medium">{agent.name}</TableCell>
                    <TableCell className="text-right">{agent.sales_count}</TableCell>
                    <TableCell className="text-right">{formatCurrency(agent.revenue, currencyCode)}</TableCell>
                    <TableCell className="text-right font-bold text-green-600">
                      {formatCurrency(agent.profit, currencyCode)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={agent.avg_margin > 20 ? "default" : "outline"}>
                        {agent.avg_margin.toFixed(1)}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Profit;
