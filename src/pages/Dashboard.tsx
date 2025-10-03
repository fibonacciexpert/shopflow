import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, Package, ShoppingCart, TrendingUp, Users, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const Dashboard = () => {
  const { user, userRole, userShopId } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    todaySales: 0,
    totalSales: 0,
    lowStock: 0,
    totalShops: 0,
    totalUsers: 0,
    salesCount: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && userRole) {
      fetchDashboardData();
    }
  }, [user, userRole, userShopId]);

  const fetchDashboardData = async () => {
    try {
      // Fetch based on role
      if (userRole === "agent") {
        await fetchAgentData();
      } else if (userRole === "shop_manager") {
        await fetchShopManagerData();
      } else if (userRole === "manager" || userRole === "admin") {
        await fetchManagerAdminData();
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAgentData = async () => {
    // Get today's sales
    const today = new Date().toISOString().split("T")[0];
    const { data: todaySalesData } = await supabase
      .from("sales")
      .select("total_amount")
      .eq("agent_id", user?.id)
      .gte("created_at", `${today}T00:00:00`)
      .lte("created_at", `${today}T23:59:59`);

    const todaySales = todaySalesData?.reduce((sum, sale) => sum + Number(sale.total_amount), 0) || 0;

    // Get total sales
    const { data: totalSalesData } = await supabase
      .from("sales")
      .select("total_amount")
      .eq("agent_id", user?.id);

    const totalSales = totalSalesData?.reduce((sum, sale) => sum + Number(sale.total_amount), 0) || 0;
    const salesCount = totalSalesData?.length || 0;

    setStats({ ...stats, todaySales, totalSales, salesCount });
  };

  const fetchShopManagerData = async () => {
    if (!userShopId) return;

    // Get shop sales
    const { data: salesData } = await supabase
      .from("sales")
      .select("total_amount, created_at")
      .eq("shop_id", userShopId);

    const totalSales = salesData?.reduce((sum, sale) => sum + Number(sale.total_amount), 0) || 0;
    const salesCount = salesData?.length || 0;

    // Get low stock items
    const { data: inventoryData } = await supabase
      .from("inventory")
      .select("*")
      .eq("shop_id", userShopId);

    const lowStock = inventoryData?.filter(item => item.stock_quantity <= item.reorder_level).length || 0;

    setStats({ ...stats, totalSales, lowStock, salesCount });
  };

  const fetchManagerAdminData = async () => {
    // Get all sales
    const { data: salesData } = await supabase
      .from("sales")
      .select("total_amount");

    const totalSales = salesData?.reduce((sum, sale) => sum + Number(sale.total_amount), 0) || 0;
    const salesCount = salesData?.length || 0;

    // Get total shops
    const { count: shopsCount } = await supabase
      .from("shops")
      .select("*", { count: "exact", head: true });

    // Get total users
    const { count: usersCount } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true });

    // Get low stock across all shops
    const { data: inventoryData } = await supabase
      .from("inventory")
      .select("*");

    const lowStock = inventoryData?.filter(item => item.stock_quantity <= item.reorder_level).length || 0;

    setStats({
      ...stats,
      totalSales,
      salesCount,
      totalShops: shopsCount || 0,
      totalUsers: usersCount || 0,
      lowStock,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const renderAgentDashboard = () => (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Welcome back!</h1>
        <p className="text-muted-foreground">Here's your sales overview</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Today's Sales</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats.todaySales.toFixed(2)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats.totalSales.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">{stats.salesCount} transactions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => navigate("/sales/new")}>
              New Sale
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  const renderShopManagerDashboard = () => (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Shop Overview</h1>
        <p className="text-muted-foreground">Monitor your shop's performance</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats.totalSales.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">{stats.salesCount} transactions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Low Stock Items</CardTitle>
            <Package className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.lowStock}</div>
            <p className="text-xs text-muted-foreground">Need attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => navigate("/inventory")}>
              Manage Inventory
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  const renderManagerAdminDashboard = () => (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">System Overview</h1>
        <p className="text-muted-foreground">Monitor all shops and operations</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats.totalSales.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">{stats.salesCount} transactions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Shops</CardTitle>
            <Store className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalShops}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalUsers}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Low Stock Alerts</CardTitle>
            <Package className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.lowStock}</div>
            <p className="text-xs text-muted-foreground">Across all shops</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  return (
    <div>
      {userRole === "agent" && renderAgentDashboard()}
      {userRole === "shop_manager" && renderShopManagerDashboard()}
      {(userRole === "manager" || userRole === "admin") && renderManagerAdminDashboard()}
    </div>
  );
};

export default Dashboard;
