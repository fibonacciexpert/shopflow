import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

interface Sale {
  id: string;
  total_amount: number;
  payment_method: string;
  status: string;
  created_at: string;
  agent_id: string;
  agent_profile?: {
    full_name: string;
  };
}

const Sales = () => {
  const { user, userRole, userShopId } = useAuth();
  const navigate = useNavigate();
  const [sales, setSales] = useState<Sale[]>([]);
  const [currencyCode, setCurrencyCode] = useState("KES");
  const [loading, setLoading] = useState(true);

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

      // Fetch agent profiles separately
      if (salesData && salesData.length > 0) {
        const agentIds = [...new Set(salesData.map(s => s.agent_id))];
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", agentIds);

        const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || []);
        
        const enrichedSales = salesData.map(sale => ({
          ...sale,
          agent_profile: profilesMap.get(sale.agent_id)
        }));
        
        setSales(enrichedSales);

        // Fetch currency from first sale's shop
        if (salesData[0]?.shop_id) {
          const { data: shopData } = await supabase.from("shops").select("currency_code").eq("id", salesData[0].shop_id).single();
          if (shopData) setCurrencyCode(shopData.currency_code);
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-success text-success-foreground";
      case "pending":
        return "bg-warning text-warning-foreground";
      case "cancelled":
        return "bg-destructive text-destructive-foreground";
      default:
        return "bg-secondary text-secondary-foreground";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Sales</h1>
          <p className="text-muted-foreground">View and manage sales transactions</p>
        </div>
        {userRole === "agent" && (
          <Button onClick={() => navigate("/sales/new")}>
            <Plus className="mr-2 h-4 w-4" />
            New Sale
          </Button>
        )}
      </div>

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
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Agent</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell>
                        {new Date(sale.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>{sale.agent_profile?.full_name || "Unknown"}</TableCell>
                      <TableCell className="font-medium">
                        {formatCurrency(Number(sale.total_amount), currencyCode)}
                      </TableCell>
                      <TableCell className="capitalize">{sale.payment_method}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(sale.status)}>
                          {sale.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Sales;
