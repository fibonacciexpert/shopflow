import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, Filter, Calendar } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";

interface AuditLog {
  id: string;
  table_name: string;
  action: string;
  record_id: string;
  user_id: string;
  created_at: string;
  old_data: any;
  new_data: any;
  user?: { full_name: string };
}

const AuditLogs = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [tableFilter, setTableFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
  const [dateTo, setDateTo] = useState<Date | undefined>(new Date());
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 25;

  useEffect(() => {
    fetchAuditLogs();
  }, [page, searchTerm, tableFilter, actionFilter, dateFrom, dateTo]);

  const fetchAuditLogs = async () => {
    setLoading(true);
    const start = (page - 1) * pageSize;
    const end = start + pageSize - 1;

    let query = supabase.from("audit_logs").select("*", { count: 'exact' });

    // Apply filters
    if (searchTerm) {
      query = query.or(`table_name.ilike.%${searchTerm}%,record_id.ilike.%${searchTerm}%`);
    }
    if (tableFilter !== "all") {
      query = query.eq("table_name", tableFilter);
    }
    if (actionFilter !== "all") {
      query = query.eq("action", actionFilter);
    }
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
      setTotalCount(count || 0);
      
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
      
      setLogs(enrichedData as any);
    }
    setLoading(false);
  };

  const getActionBadge = (action: string) => {
    const variants: { [key: string]: "default" | "secondary" | "destructive" } = {
      INSERT: "default",
      UPDATE: "secondary",
      DELETE: "destructive",
    };
    return <Badge variant={variants[action] || "outline"}>{action}</Badge>;
  };

  const totalPages = Math.ceil(totalCount / pageSize);
  const uniqueTables = ["inventory", "sales", "profiles", "shops", "sim_cards", "transfers"];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">Audit Logs</h1>
          <p className="text-muted-foreground">
            View and filter all system changes and modifications
          </p>
        </div>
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
          <CardDescription>Filter audit logs by various criteria</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Search</label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Table</label>
              <Select value={tableFilter} onValueChange={setTableFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Tables</SelectItem>
                  {uniqueTables.map((table) => (
                    <SelectItem key={table} value={table}>
                      {table}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Action</label>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  <SelectItem value="INSERT">INSERT</SelectItem>
                  <SelectItem value="UPDATE">UPDATE</SelectItem>
                  <SelectItem value="DELETE">DELETE</SelectItem>
                </SelectContent>
              </Select>
            </div>

          </div>

          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchTerm("");
                setTableFilter("all");
                setActionFilter("all");
                setDateFrom(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
                setDateTo(new Date());
                setPage(1);
              }}
            >
              Clear Filters
            </Button>
            <span className="text-sm text-muted-foreground self-center">
              Showing {((page - 1) * pageSize) + 1}-{Math.min(page * pageSize, totalCount)} of {totalCount} logs
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Audit Log Entries</CardTitle>
          <CardDescription>Detailed record of all system changes</CardDescription>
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
                    <TableHead className="h-9 text-xs">Table</TableHead>
                    <TableHead className="h-9 text-xs">Action</TableHead>
                    <TableHead className="h-9 text-xs">User</TableHead>
                    <TableHead className="h-9 text-xs">Record ID</TableHead>
                    <TableHead className="h-9 text-xs">Timestamp</TableHead>
                    <TableHead className="h-9 text-xs">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-20 text-center text-sm text-muted-foreground">
                        No audit logs found
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((log) => (
                      <TableRow key={log.id} className="h-9">
                        <TableCell className="py-2 text-sm font-medium">{log.table_name}</TableCell>
                        <TableCell className="py-2">{getActionBadge(log.action)}</TableCell>
                        <TableCell className="py-2 text-sm">{log.user?.full_name || "System"}</TableCell>
                        <TableCell className="py-2 font-mono text-xs">
                          {log.record_id.substring(0, 8)}...
                        </TableCell>
                        <TableCell className="py-2 text-sm">{new Date(log.created_at).toLocaleString()}</TableCell>
                        <TableCell className="py-2">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedLog(log)}
                              >
                                View
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                              <DialogHeader>
                                <DialogTitle>Audit Log Details</DialogTitle>
                                <DialogDescription>
                                  {log.action} on {log.table_name} at{" "}
                                  {new Date(log.created_at).toLocaleString()}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div>
                                  <h4 className="font-semibold mb-2">Old Data:</h4>
                                  <pre className="bg-muted p-4 rounded-lg text-xs overflow-x-auto">
                                    {JSON.stringify(log.old_data, null, 2) || "N/A"}
                                  </pre>
                                </div>
                                <div>
                                  <h4 className="font-semibold mb-2">New Data:</h4>
                                  <pre className="bg-muted p-4 rounded-lg text-xs overflow-x-auto">
                                    {JSON.stringify(log.new_data, null, 2) || "N/A"}
                                  </pre>
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
          
          {totalPages > 1 && (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious 
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    className={page === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const pageNum = i + 1;
                  return (
                    <PaginationItem key={pageNum}>
                      <PaginationLink
                        onClick={() => setPage(pageNum)}
                        isActive={page === pageNum}
                        className="cursor-pointer"
                      >
                        {pageNum}
                      </PaginationLink>
                    </PaginationItem>
                  );
                })}
                <PaginationItem>
                  <PaginationNext 
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    className={page === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AuditLogs;
