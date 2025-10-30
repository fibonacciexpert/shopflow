import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Activity, TrendingUp, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface LoginHistory {
  user_id: string;
  user_email: string;
  user_name: string;
  login_time: string;
  login_method: string;
}

interface SalesPerformance {
  user_id: string;
  user_name: string;
  total_sales: number;
  total_amount: number;
  avg_sale: number;
}

interface InventoryChange {
  id: string;
  table_name: string;
  action: string;
  created_at: string;
  user_id: string;
  record_id: string;
  old_data: any;
  new_data: any;
  user?: { full_name: string };
}

const ActivityMonitor = () => {
  const { userRole } = useAuth();
  const [loginHistory, setLoginHistory] = useState<LoginHistory[]>([]);
  const [salesPerformance, setSalesPerformance] = useState<SalesPerformance[]>([]);
  const [inventoryChanges, setInventoryChanges] = useState<InventoryChange[]>([]);
  const [inventoryPage, setInventoryPage] = useState(0);
  const itemsPerPage = 50;

  useEffect(() => {
    fetchLoginHistory();
    fetchSalesPerformance();
    fetchInventoryChanges();
  }, []);

  const fetchLoginHistory = async () => {
    const { data, error } = await supabase.rpc('get_recent_login_history', { limit_count: 50 });
    
    if (error) {
      console.error('Login history error:', error);
      return;
    }
    
    if (data) {
      setLoginHistory(data);
    }
  };

  const fetchSalesPerformance = async () => {
    const { data: salesData, error } = await supabase
      .from("sales")
      .select("agent_id, total_amount");

    if (error) {
      console.error('Sales performance error:', error);
      return;
    }

    if (salesData) {
      // Get unique agent IDs
      const agentIds = [...new Set(salesData.map(s => s.agent_id))];
      
      // Fetch agent profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", agentIds);

      const profileMap = new Map(profiles?.map(p => [p.id, p.full_name]) || []);
      
      // Group by agent
      const data = salesData;
      // Group by user
      const performance: { [key: string]: SalesPerformance } = {};
      
      data.forEach((sale: any) => {
        const userId = sale.agent_id;
        if (!performance[userId]) {
          performance[userId] = {
            user_id: userId,
            user_name: profileMap.get(userId) || "Unknown",
            total_sales: 0,
            total_amount: 0,
            avg_sale: 0,
          };
        }
        performance[userId].total_sales += 1;
        performance[userId].total_amount += parseFloat(sale.total_amount || 0);
      });

      // Calculate averages
      Object.values(performance).forEach((perf) => {
        perf.avg_sale = perf.total_amount / perf.total_sales;
      });

      setSalesPerformance(Object.values(performance).sort((a, b) => b.total_amount - a.total_amount));
    }
  };

  const fetchInventoryChanges = async () => {
    const { data, error } = await supabase
      .from("audit_logs")
      .select("*")
      .eq("table_name", "inventory")
      .order("created_at", { ascending: false })
      .limit(50);

    if (!error && data) {
      // Fetch user names separately
      const userIds = [...new Set(data.map(log => log.user_id).filter(Boolean))];
      const { data: users } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", userIds);

      const usersMap = new Map(users?.map(u => [u.id, u]) || []);
      
      const enrichedData = data.map(log => ({
        ...log,
        user: log.user_id ? usersMap.get(log.user_id) : undefined
      }));
      
      setInventoryChanges(enrichedData as any);
    }
  };

  const getActionBadge = (action: string) => {
    const variants: { [key: string]: "default" | "secondary" | "destructive" } = {
      INSERT: "default",
      UPDATE: "secondary",
      DELETE: "destructive",
    };
  return <Badge variant={variants[action] || "outline"}>{action}</Badge>;
  };

  const paginatedInventoryChanges = inventoryChanges.slice(
    inventoryPage * itemsPerPage,
    (inventoryPage + 1) * itemsPerPage
  );
  const totalInventoryPages = Math.ceil(inventoryChanges.length / itemsPerPage);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Activity Monitor</h1>
        <p className="text-muted-foreground">Track system activity and user performance</p>
      </div>

      <Tabs defaultValue="sales" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="sales" className="gap-2">
            <TrendingUp className="h-4 w-4" />
            Sales Performance
          </TabsTrigger>
          <TabsTrigger value="inventory" className="gap-2">
            <Package className="h-4 w-4" />
            Inventory Changes
          </TabsTrigger>
          <TabsTrigger value="logins" className="gap-2">
            <Activity className="h-4 w-4" />
            Login History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sales" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Sales Performance by User</CardTitle>
              <CardDescription>Track sales metrics for each agent</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead className="text-right">Total Sales</TableHead>
                    <TableHead className="text-right">Total Amount</TableHead>
                    <TableHead className="text-right">Average Sale</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {salesPerformance.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        No sales data available
                      </TableCell>
                    </TableRow>
                  ) : (
                    salesPerformance.map((perf) => (
                      <TableRow key={perf.user_id}>
                        <TableCell className="font-medium">{perf.user_name}</TableCell>
                        <TableCell className="text-right">{perf.total_sales}</TableCell>
                        <TableCell className="text-right">
                          KES {perf.total_amount.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          KES {perf.avg_sale.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Inventory Changes</CardTitle>
              <CardDescription>Monitor all inventory modifications</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Changes</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventoryChanges.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        No inventory changes recorded
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedInventoryChanges.map((change) => (
                      <TableRow key={change.id}>
                        <TableCell>{getActionBadge(change.action)}</TableCell>
                        <TableCell>{change.user?.full_name || "System"}</TableCell>
                        <TableCell className="max-w-md truncate">
                          {change.action === "UPDATE" && change.old_data && change.new_data && (
                            <span className="text-sm">
                              {Object.keys(change.new_data).map(key => (
                                change.old_data[key] !== change.new_data[key] && (
                                  <span key={key} className="mr-2">
                                    {key}: {JSON.stringify(change.old_data[key])} → {JSON.stringify(change.new_data[key])}
                                  </span>
                                )
                              ))}
                            </span>
                          )}
                          {change.action === "INSERT" && "New item added"}
                          {change.action === "DELETE" && "Item removed"}
                        </TableCell>
                        <TableCell>
                          {new Date(change.created_at).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logins" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>User Login History</CardTitle>
              <CardDescription>Recent authentication events</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Login Method</TableHead>
                    <TableHead>Last Login</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loginHistory.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        No login history available
                      </TableCell>
                    </TableRow>
                  ) : (
                    loginHistory.map((log) => (
                      <TableRow key={log.user_id}>
                        <TableCell className="font-medium">{log.user_name}</TableCell>
                        <TableCell>{log.user_email}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{log.login_method}</Badge>
                        </TableCell>
                        <TableCell>{new Date(log.login_time).toLocaleString()}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ActivityMonitor;
