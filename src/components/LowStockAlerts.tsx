import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";

interface LowStockItem {
  id: string;
  item_name: string;
  stock_quantity: number;
  reorder_level: number;
  unit: string;
  shop_id: string;
}

export const LowStockAlerts = () => {
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { userShopId, userRole } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchLowStockItems();
  }, [userShopId]);

  const fetchLowStockItems = async () => {
    setLoading(true);
    let query = supabase
      .from("inventory")
      .select("id, item_name, stock_quantity, reorder_level, unit, shop_id")
      .order("stock_quantity", { ascending: true });

    // Filter by shop for shop managers
    if (userRole === "shop_manager" && userShopId) {
      query = query.eq("shop_id", userShopId);
    }

    const { data } = await query;
    
    // Filter low stock items - items at or below reorder level
    const lowStock = data?.filter(item => 
      item.reorder_level != null && 
      item.stock_quantity <= item.reorder_level
    ) || [];
    setLowStockItems(lowStock);
    setLoading(false);
  };

  if (loading) return null;
  if (lowStockItems.length === 0) return null;

  const outOfStockCount = lowStockItems.filter(item => item.stock_quantity === 0).length;
  const criticalCount = lowStockItems.filter(item => 
    item.stock_quantity > 0 && item.stock_quantity <= item.reorder_level * 0.25
  ).length;

  return (
    <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <CardTitle className="text-lg">Low Stock Alerts</CardTitle>
          </div>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => navigate("/inventory/low-stock")}
            className="text-amber-700 hover:text-amber-800 dark:text-amber-500 dark:hover:text-amber-400"
          >
            View All
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
        <CardDescription>
          {lowStockItems.length} item{lowStockItems.length !== 1 ? "s" : ""} need restocking
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>Total Low Stock</CardDescription>
              <CardTitle className="text-3xl">{lowStockItems.length}</CardTitle>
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
      </CardContent>
    </Card>
  );
};
