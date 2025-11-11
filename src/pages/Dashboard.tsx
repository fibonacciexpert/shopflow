import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DollarSign, ShoppingCart, Camera, Package, ScanBarcode } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { LowStockAlerts } from "@/components/LowStockAlerts";
import { InventorySuggestions } from "@/components/InventorySuggestions";
import { useToast } from "@/hooks/use-toast";

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, userRole, userShopId, agentMode, refreshAgentMode } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState({ todaySales: 0, todayItems: 0 });
  const [currencyCode, setCurrencyCode] = useState("KES");
  const [loading, setLoading] = useState(true);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [activeAllocationsCount, setActiveAllocationsCount] = useState(0);
  const [isSwitchingMode, setIsSwitchingMode] = useState(false);

  useEffect(() => {
    if (user) {
      fetchData();
      checkActiveAllocations();
      if (agentMode === 'field') {
        fetchAllocations();
      }
    }
  }, [user, userShopId, agentMode]);

  const fetchData = async () => {
    const today = new Date().toISOString().split("T")[0];
    let query = supabase
      .from("sales")
      .select("total_amount, created_at, shop_id, sales_items(quantity), shops!inner(is_test_shop)")
      .eq("status", "completed")
      .eq("shops.is_test_shop", false); // Exclude test shop sales
    
    if (userRole === "agent") query = query.eq("agent_id", user?.id);
    else if (userRole !== "admin" && userShopId) query = query.eq("shop_id", userShopId);

    const { data } = await query;
    const todaySalesData = data?.filter(s => s.created_at.startsWith(today)) || [];
    const todaySales = todaySalesData.reduce((sum, s) => sum + Number(s.total_amount), 0);
    const todayItems = todaySalesData.reduce((sum, s) => {
      const items = (s as any).sales_items || [];
      return sum + items.reduce((itemSum: number, item: any) => itemSum + (item.quantity || 0), 0);
    }, 0);

    setStats({ todaySales, todayItems });

    // Fetch currency from shop
    if (userShopId) {
      const { data: shopData } = await supabase.from("shops").select("currency_code").eq("id", userShopId).single();
      if (shopData) setCurrencyCode(shopData.currency_code);
    }
    
    setLoading(false);
  };

  const fetchAllocations = async () => {
    if (!user || agentMode !== 'field') return;
    
    const { data } = await supabase
      .rpc('get_agent_allocated_items', { p_agent_id: user.id });
    
    if (data) setAllocations(data);
  };

  const checkActiveAllocations = async () => {
    if (!user) return;
    
    const { data, count } = await supabase
      .from("agent_allocations")
      .select("id", { count: 'exact', head: true })
      .eq("agent_id", user.id)
      .eq("status", "active");
    
    setActiveAllocationsCount(count || 0);
  };

  const handleModeToggle = async (newMode: 'shop' | 'field') => {
    if (!user) return;
    
    // Show info toast if switching to field mode with no allocations
    if (newMode === 'field' && allocations.length === 0) {
      toast({
        title: "No allocations",
        description: "You don't have any items allocated. Contact your manager to get stock.",
      });
    }
    
    if (newMode === 'shop' && activeAllocationsCount >= 3) {
      toast({
        title: "Reconciliation required",
        description: "You have 3 or more active allocations. Please reconcile them first.",
        variant: "destructive",
      });
      return;
    }
    
    setIsSwitchingMode(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ agent_mode: newMode })
        .eq('id', user.id);
      
      if (error) throw error;
      
      await refreshAgentMode();
      toast({ 
        title: `Switched to ${newMode === 'shop' ? 'Shop' : 'Field'} Mode`,
        description: newMode === 'shop' 
          ? 'Full inventory access enabled'
          : 'Limited to allocated items only'
      });
      
      if (newMode === 'field') {
        fetchAllocations();
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSwitchingMode(false);
    }
  };

  if (loading) return <p className="text-center py-8">Loading...</p>;

  if (userRole === "agent") {
    return (
      <div className="space-y-4">
        <div className="mb-6">
          <h1 className="text-2xl font-bold mb-1">Good day! 👋</h1>
          <p className="text-muted-foreground">Ready to make sales?</p>
        </div>

        {/* Mode Toggle Header */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Agent Mode</h2>
                <p className="text-sm text-muted-foreground">
                  {agentMode === 'shop' 
                    ? 'Full shop inventory access' 
                    : 'Promotional SIMs & Airtime only'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={agentMode === 'shop' ? 'default' : 'secondary'}>
                  {agentMode === 'shop' ? '🏪 Shop' : '🎯 Field'}
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleModeToggle(agentMode === 'shop' ? 'field' : 'shop')}
                  disabled={isSwitchingMode}
                >
                  {isSwitchingMode ? 'Switching...' : 'Switch Mode'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {agentMode === 'field' ? (
          // FIELD AGENT DASHBOARD
          <>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Today's Field Sales</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Revenue</p>
                    <p className="text-2xl font-bold text-primary">
                      {formatCurrency(stats.todaySales, currencyCode)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Items Sold</p>
                    <p className="text-2xl font-bold">{stats.todayItems}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Current Allocations */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center justify-between">
                  Current Stock
                  <Badge variant="outline">{activeAllocationsCount} active</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {allocations.length === 0 ? (
                    <div className="text-center py-6">
                      <Package className="h-12 w-12 mx-auto mb-2 text-muted-foreground opacity-50" />
                      <p className="text-sm text-muted-foreground">No active allocations</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Contact your manager to get stock allocated
                      </p>
                    </div>
                  ) : (
                    allocations.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between border-b pb-2 last:border-0">
                        <div>
                          <p className="font-medium">{item.item_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.product_type === 'sim_card' 
                              ? `${item.network_provider} SIM` 
                              : `${item.network_provider} ${item.denomination} KES`}
                          </p>
                        </div>
                        <div className="text-right">
                          {item.product_type === 'airtime' && (
                            <>
                              <p className="text-sm font-bold text-primary">
                                {item.quantity_remaining} left
                              </p>
                              <p className="text-xs text-muted-foreground">
                                of {item.quantity_allocated}
                              </p>
                            </>
                          )}
                          {item.product_type === 'sim_card' && (
                            <Badge variant="outline">
                              {item.quantity_remaining} SIM{item.quantity_remaining > 1 ? 's' : ''}
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Button 
              size="lg" 
              onClick={() => navigate("/sales/new")} 
              className="w-full h-16 text-lg"
              disabled={allocations.length === 0}
            >
              <ScanBarcode className="h-6 w-6 mr-2" />
              Start Selling
            </Button>
          </>
        ) : (
          // SHOP AGENT DASHBOARD
          <>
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
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back!</p>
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
