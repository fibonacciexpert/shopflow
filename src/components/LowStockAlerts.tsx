import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Package, ArrowRight } from "lucide-react";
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

  const displayItems = lowStockItems.slice(0, 6);
  const hasMore = lowStockItems.length > 6;

  return (
    <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <CardTitle className="text-lg">Low Stock Alerts</CardTitle>
          </div>
          {hasMore && (
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => navigate("/inventory/low-stock")}
              className="text-amber-700 hover:text-amber-800 dark:text-amber-500 dark:hover:text-amber-400"
            >
              View All
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
        <CardDescription>
          {lowStockItems.length} item{lowStockItems.length !== 1 ? "s" : ""} need restocking
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="relative">
          {/* Left fade indicator */}
          <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-amber-50/50 to-transparent dark:from-amber-950/20 pointer-events-none z-10" />
          
          {/* Scrollable container */}
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide scroll-smooth -mx-1 px-1">
            {displayItems.map((item) => (
              <div 
                key={item.id} 
                className="flex-shrink-0 min-w-[200px] max-w-[220px] p-3 bg-white dark:bg-gray-900 rounded-lg border border-border hover:border-amber-300 dark:hover:border-amber-700 transition-colors"
              >
                <div className="flex flex-col gap-2 h-full">
                  <div className="flex items-start gap-2">
                    <Package className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate" title={item.item_name}>
                        {item.item_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Stock: {item.stock_quantity} {item.unit}
                      </p>
                    </div>
                  </div>
                  <Badge 
                    variant={item.stock_quantity === 0 ? "destructive" : "secondary"}
                    className="text-xs w-fit"
                  >
                    {item.stock_quantity === 0 ? "Out of Stock" : `Reorder: ${item.reorder_level}`}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
          
          {/* Right fade indicator */}
          <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-amber-50/50 to-transparent dark:from-amber-950/20 pointer-events-none z-10" />
        </div>
      </CardContent>
    </Card>
  );
};
