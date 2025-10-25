import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";

interface Allocation {
  id: string;
  allocation_number: string;
  agent_name: string;
  shop_name: string;
  allocation_date: string;
  status: string;
  total_items: number;
}

interface AllocationsTabProps {
  allocations: Allocation[];
  loading: boolean;
  userRole: string | null;
  userShopId: string | null;
  onNewAllocation: () => void;
  onReconcile: (allocationId: string) => void;
}

const getStatusBadge = (status: string) => {
  switch (status) {
    case "active":
      return <Badge className="bg-green-500">Active</Badge>;
    case "reconciled":
      return <Badge className="bg-blue-500">Reconciled</Badge>;
    case "cancelled":
      return <Badge variant="destructive">Cancelled</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
};

export const AllocationsTab = ({
  allocations,
  loading,
  userRole,
  userShopId,
  onNewAllocation,
  onReconcile,
}: AllocationsTabProps) => {
  if (loading) {
    return <div className="text-center py-8">Loading allocations...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          Manage field agent stock allocations
        </p>
        <Button onClick={onNewAllocation}>
          <Plus className="mr-2 h-4 w-4" />
          New Allocation
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Allocation #</TableHead>
            <TableHead>Agent</TableHead>
            <TableHead>Shop</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Items</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {allocations.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="text-center text-muted-foreground">
                No allocations found
              </TableCell>
            </TableRow>
          ) : (
            allocations.map((allocation) => (
              <TableRow key={allocation.id}>
                <TableCell className="font-medium">{allocation.allocation_number}</TableCell>
                <TableCell>{allocation.agent_name}</TableCell>
                <TableCell>{allocation.shop_name}</TableCell>
                <TableCell>{new Date(allocation.allocation_date).toLocaleDateString()}</TableCell>
                <TableCell>{allocation.total_items}</TableCell>
                <TableCell>{getStatusBadge(allocation.status)}</TableCell>
                <TableCell className="text-right">
                  {allocation.status === "active" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onReconcile(allocation.id)}
                    >
                      Reconcile
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};
