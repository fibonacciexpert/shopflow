import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Package } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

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
    
    // Filter low stock items client-side
    const lowStock = data?.filter(item => item.stock_quantity <= item.reorder_level).slice(0, 10) || [];
    setLowStockItems(lowStock);
    setLoading(false);
  };

  if (loading) return null;
  if (lowStockItems.length === 0) return null;

  return (
    <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          <CardTitle className="text-lg">Low Stock Alerts</CardTitle>
        </div>
        <CardDescription>
          {lowStockItems.length} item{lowStockItems.length !== 1 ? "s" : ""} need restocking
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {lowStockItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between p-3 bg-white dark:bg-gray-900 rounded-lg border">
              <div className="flex items-center gap-3">
                <Package className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="font-medium">{item.item_name}</p>
                  <p className="text-sm text-muted-foreground">
                    Stock: {item.stock_quantity} {item.unit}
                  </p>
                </div>
              </div>
              <Badge variant={item.stock_quantity === 0 ? "destructive" : "secondary"}>
                {item.stock_quantity === 0 ? "Out of Stock" : `Reorder at ${item.reorder_level}`}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
