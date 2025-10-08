import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity, TrendingUp, Package, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";

interface LoginHistory {
  id: string;
  timestamp: string;
  msg: string;
  level: string;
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
  const [loading, setLoading] = useState(true);
  
  // Pagination states
  const [salesPage, setSalesPage] = useState(1);
  const [inventoryPage, setInventoryPage] = useState(1);
  const [salesTotalCount, setSalesTotalCount] = useState(0);
  const [inventoryTotalCount, setInventoryTotalCount] = useState(0);
  const pageSize = 20;

  // Date range states
  const [dateFrom, setDateFrom] = useState<Date | undefined>(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
  const [dateTo, setDateTo] = useState<Date | undefined>(new Date());

  useEffect(() => {
    fetchData();
  }, [salesPage, inventoryPage, dateFrom, dateTo]);

  const fetchData = async () => {
    setLoading(true);
    await Promise.all([
      fetchLoginHistory(),
      fetchSalesPerformance(),
      fetchInventoryChanges()
    ]);
    setLoading(false);
  };

  const fetchLoginHistory = async () => {
    // Login history would require analytics access
    // For now, we'll show a placeholder
    // In production, you'd query the auth.audit_log_entries table via a database function
    setLoginHistory([]);
  };

  const fetchSalesPerformance = async () => {
    let query = supabase.from("sales").select(`
      agent_id,
      total_amount,
      created_at,
      profiles!sales_agent_id_fkey(full_name)
    `, { count: 'exact' });

    if (dateFrom) {
      query = query.gte('created_at', dateFrom.toISOString());
    }
    if (dateTo) {
      const endOfDay = new Date(dateTo);
      endOfDay.setHours(23, 59, 59, 999);
      query = query.lte('created_at', endOfDay.toISOString());
    }

    const { data, error, count } = await query;

    if (!error && data) {
      setSalesTotalCount(count || 0);
      
      // Group by user
      const performance: { [key: string]: SalesPerformance } = {};
      
      data.forEach((sale: any) => {
        const userId = sale.agent_id;
        if (!performance[userId]) {
          performance[userId] = {
            user_id: userId,
            user_name: sale.profiles?.full_name || "Unknown",
            total_sales: 0,
            total_amount: 0,
            avg_sale: 0,
          };
        }
        performance[userId].total_sales += 1;
        performance[userId].total_amount += parseFloat(sale.total_amount || 0);
      });

      // Calculate averages and paginate
      const perfArray = Object.values(performance).sort((a, b) => b.total_amount - a.total_amount);
      perfArray.forEach((perf) => {
        perf.avg_sale = perf.total_amount / perf.total_sales;
      });

      const start = (salesPage - 1) * pageSize;
      const end = start + pageSize;
      setSalesPerformance(perfArray.slice(start, end));
    }
  };

  const fetchInventoryChanges = async () => {
    const start = (inventoryPage - 1) * pageSize;
    const end = start + pageSize - 1;

    let query = supabase
      .from("audit_logs")
      .select("*", { count: 'exact' })
      .eq("table_name", "inventory");

    if (dateFrom) {
      query = query.gte('created_at', dateFrom.toISOString());
    }
    if (dateTo) {
      const endOfDay = new Date(dateTo);
      endOfDay.setHours(23, 59, 59, 999);
      query = query.lte('created_at', endOfDay.toISOString());
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(start, end);

    if (!error && data) {
      setInventoryTotalCount(count || 0);
      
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

  const salesTotalPages = Math.ceil(salesTotalCount / pageSize);
  const inventoryTotalPages = Math.ceil(inventoryTotalCount / pageSize);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">Activity Monitor</h1>
          <p className="text-muted-foreground">Track system activity and user performance</p>
        </div>
        <div className="flex gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                <Calendar className="h-4 w-4 mr-2" />
                {dateFrom && dateTo 
                  ? `${format(dateFrom, "MMM d")} - ${format(dateTo, "MMM d")}`
                  : "Select dates"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-4" align="end">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">From</label>
                  <CalendarComponent mode="single" selected={dateFrom} onSelect={setDateFrom} className="pointer-events-auto" />
                </div>
                <div>
                  <label className="text-sm font-medium">To</label>
                  <CalendarComponent mode="single" selected={dateTo} onSelect={setDateTo} className="pointer-events-auto" />
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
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
              <CardDescription>
                Track sales metrics for each agent • Showing {((salesPage - 1) * pageSize) + 1}-{Math.min(salesPage * pageSize, salesTotalCount)} of {salesTotalCount}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="h-9 text-xs">User</TableHead>
                        <TableHead className="h-9 text-xs text-right">Total Sales</TableHead>
                        <TableHead className="h-9 text-xs text-right">Total Amount</TableHead>
                        <TableHead className="h-9 text-xs text-right">Average Sale</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {salesPerformance.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="h-20 text-center text-sm text-muted-foreground">
                            No sales data available
                          </TableCell>
                        </TableRow>
                      ) : (
                        salesPerformance.map((perf) => (
                          <TableRow key={perf.user_id} className="h-9">
                            <TableCell className="py-2 text-sm font-medium">{perf.user_name}</TableCell>
                            <TableCell className="py-2 text-sm text-right">{perf.total_sales}</TableCell>
                            <TableCell className="py-2 text-sm text-right">
                              KES {perf.total_amount.toLocaleString()}
                            </TableCell>
                            <TableCell className="py-2 text-sm text-right">
                              KES {perf.avg_sale.toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
              
              {salesTotalPages > 1 && (
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious 
                        onClick={() => setSalesPage(p => Math.max(1, p - 1))}
                        className={salesPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                      />
                    </PaginationItem>
                    {Array.from({ length: Math.min(5, salesTotalPages) }, (_, i) => {
                      const pageNum = i + 1;
                      return (
                        <PaginationItem key={pageNum}>
                          <PaginationLink
                            onClick={() => setSalesPage(pageNum)}
                            isActive={salesPage === pageNum}
                            className="cursor-pointer"
                          >
                            {pageNum}
                          </PaginationLink>
                        </PaginationItem>
                      );
                    })}
                    <PaginationItem>
                      <PaginationNext 
                        onClick={() => setSalesPage(p => Math.min(salesTotalPages, p + 1))}
                        className={salesPage === salesTotalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Inventory Changes</CardTitle>
              <CardDescription>
                Monitor all inventory modifications • Showing {((inventoryPage - 1) * pageSize) + 1}-{Math.min(inventoryPage * pageSize, inventoryTotalCount)} of {inventoryTotalCount}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="h-9 text-xs">Action</TableHead>
                        <TableHead className="h-9 text-xs">User</TableHead>
                        <TableHead className="h-9 text-xs">Changes</TableHead>
                        <TableHead className="h-9 text-xs">Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventoryChanges.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="h-20 text-center text-sm text-muted-foreground">
                            No inventory changes recorded
                          </TableCell>
                        </TableRow>
                      ) : (
                        inventoryChanges.map((change) => (
                          <TableRow key={change.id} className="h-9">
                            <TableCell className="py-2">{getActionBadge(change.action)}</TableCell>
                            <TableCell className="py-2 text-sm">{change.user?.full_name || "System"}</TableCell>
                            <TableCell className="py-2 max-w-md truncate text-sm">
                              {change.action === "UPDATE" && change.old_data && change.new_data && (
                                <span className="text-xs">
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
                            <TableCell className="py-2 text-sm">
                              {new Date(change.created_at).toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
              
              {inventoryTotalPages > 1 && (
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious 
                        onClick={() => setInventoryPage(p => Math.max(1, p - 1))}
                        className={inventoryPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                      />
                    </PaginationItem>
                    {Array.from({ length: Math.min(5, inventoryTotalPages) }, (_, i) => {
                      const pageNum = i + 1;
                      return (
                        <PaginationItem key={pageNum}>
                          <PaginationLink
                            onClick={() => setInventoryPage(pageNum)}
                            isActive={inventoryPage === pageNum}
                            className="cursor-pointer"
                          >
                            {pageNum}
                          </PaginationLink>
                        </PaginationItem>
                      );
                    })}
                    <PaginationItem>
                      <PaginationNext 
                        onClick={() => setInventoryPage(p => Math.min(inventoryTotalPages, p + 1))}
                        className={inventoryPage === inventoryTotalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              )}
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
                    <TableHead>Event</TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loginHistory.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No login history available
                      </TableCell>
                    </TableRow>
                  ) : (
                    loginHistory.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="max-w-md truncate">{log.msg}</TableCell>
                        <TableCell>
                          <Badge variant={log.level === "error" ? "destructive" : "outline"}>
                            {log.level}
                          </Badge>
                        </TableCell>
                        <TableCell>{new Date(log.timestamp).toLocaleString()}</TableCell>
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
