import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DollarSign, ShoppingCart, Camera } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import ChangePasswordDialog from "@/components/ChangePasswordDialog";
import { LowStockAlerts } from "@/components/LowStockAlerts";
import { InventorySuggestions } from "@/components/InventorySuggestions";

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, userRole, userShopId } = useAuth();
  const [stats, setStats] = useState({ todaySales: 0, todayItems: 0 });
  const [currencyCode, setCurrencyCode] = useState("KES");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchData();
  }, [user, userShopId]);

  const fetchData = async () => {
    const today = new Date().toISOString().split("T")[0];
    let query = supabase.from("sales").select("total_amount, created_at, shop_id");
    
    if (userRole === "agent") query = query.eq("agent_id", user?.id);
    else if (userShopId) query = query.eq("shop_id", userShopId);

    const { data } = await query;
    const todaySales = data?.filter(s => s.created_at.startsWith(today))
      .reduce((sum, s) => sum + Number(s.total_amount), 0) || 0;

    setStats({ todaySales, todayItems: 0 });

    // Fetch currency from shop
    if (userShopId) {
      const { data: shopData } = await supabase.from("shops").select("currency_code").eq("id", userShopId).single();
      if (shopData) setCurrencyCode(shopData.currency_code);
    }
    
    setLoading(false);
  };

  if (loading) return <p className="text-center py-8">Loading...</p>;

  if (userRole === "agent") {
    return (
      <div className="space-y-4">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold mb-1">Good day! 👋</h1>
            <p className="text-muted-foreground">Ready to make sales?</p>
          </div>
          <ChangePasswordDialog />
        </div>
        <Card>
          <CardHeader><CardTitle className="text-base">Today's Performance</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Sales</p>
                <p className="text-2xl font-bold text-primary">{formatCurrency(stats.todaySales, currencyCode)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Items</p>
                <p className="text-2xl font-bold">{stats.todayItems}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Button size="lg" onClick={() => navigate("/sales/new")} className="w-full h-16 text-lg">
          <Camera className="h-6 w-6 mr-2" />
          Scan & Sell
        </Button>
        <InventorySuggestions />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back!</p>
        </div>
        <ChangePasswordDialog />
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Sales</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.todaySales, currencyCode)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Items Sold</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.todayItems}</div>
          </CardContent>
        </Card>
      </div>
      <LowStockAlerts />
      {(userRole === "manager" || userRole === "shop_manager") && <InventorySuggestions />}
    </div>
  );
};

export default Dashboard;
