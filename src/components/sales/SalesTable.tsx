import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { MoreVertical, XCircle, Tag } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Sale {
  id: string;
  total_amount: number;
  payment_method: string;
  status: string;
  created_at: string;
  agent_profile?: { full_name: string };
  shop?: { name: string };
  items?: Array<{
    item_name: string;
    quantity: number;
    was_promotional?: boolean;
  }>;
}

interface SalesTableProps {
  sales: Sale[];
  currencyCode: string;
  canDeleteSale: (sale: Sale) => boolean;
  onDeleteSale: (sale: Sale) => void;
}

export function SalesTable({ sales, currencyCode, canDeleteSale, onDeleteSale }: SalesTableProps) {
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
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Agent</TableHead>
            <TableHead>Items</TableHead>
            <TableHead>Shop</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Payment</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sales.map((sale) => (
          <TableRow key={sale.id}>
              <TableCell>{new Date(sale.created_at).toLocaleDateString()}</TableCell>
              <TableCell>{sale.agent_profile?.full_name || "Unknown"}</TableCell>
              <TableCell>
                {sale.items && sale.items.length > 0 ? (
                  <div className="space-y-1">
                    {sale.items.slice(0, 2).map((item, idx) => (
                      <div key={idx} className="text-sm">
                        {item.quantity}x {item.item_name}
                      </div>
                    ))}
                    {sale.items.length > 2 && (
                      <div className="text-xs text-muted-foreground">
                        +{sale.items.length - 2} more
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell>{sale.shop?.name || "—"}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <span className="font-medium">
                    {formatCurrency(Number(sale.total_amount), currencyCode)}
                  </span>
                  {sale.items?.some(item => item.was_promotional) && (
                    <Badge variant="outline" className="text-xs border-green-500 text-green-600">
                      <Tag className="h-3 w-3 mr-1" />
                      PROMO
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell className="capitalize">{sale.payment_method}</TableCell>
              <TableCell>
                <Badge className={getStatusColor(sale.status)}>{sale.status}</Badge>
              </TableCell>
              <TableCell className="text-right">
                {canDeleteSale(sale) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => onDeleteSale(sale)}
                      >
                        <XCircle className="mr-2 h-4 w-4" />
                        Reverse Sale
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
