import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { SalesFilters } from "@/components/sales/SalesFilters";
import { SalesTable } from "@/components/sales/SalesTable";
import { SaleDetailsDialog } from "@/components/sales/SaleDetailsDialog";
import { DeleteSaleDialog } from "@/components/sales/DeleteSaleDialog";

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
  const [currencyCode, setCurrencyCode] = useState("KES");
  const [loading, setLoading] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingSale, setDeletingSale] = useState<Sale | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);

  useEffect(() => {
    if (user) {
      fetchSales();
    }
  }, [user, userRole, userShopId]);

  const fetchSales = async () => {
    try {
      let query = supabase
        .from("sales")
        .select("*")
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

        setSales(enrichedSales);

        // Set currency from first shop
        if (salesData[0]?.shop_id && shopsMap.has(salesData[0].shop_id)) {
          setCurrencyCode(shopsMap.get(salesData[0].shop_id)?.currency_code || "KES");
        }
      } else {
        setSales([]);
      }
    } catch (error) {
      console.error("Error fetching sales:", error);
    } finally {
      setLoading(false);
    }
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
