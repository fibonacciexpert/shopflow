import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tag } from "lucide-react";

interface SaleDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sale: {
    id: string;
    total_amount: number;
    payment_method: string;
    status: string;
    created_at: string;
    notes?: string;
    agent_profile?: { full_name: string };
    shop?: { name: string; currency_code?: string };
    items?: Array<{
      item_name: string;
      quantity: number;
      unit_price?: number;
      subtotal?: number;
      was_promotional?: boolean;
      original_price?: number;
    }>;
  } | null;
  currencyCode: string;
}

export function SaleDetailsDialog({
  open,
  onOpenChange,
  sale,
  currencyCode,
}: SaleDetailsDialogProps) {
  if (!sale) return null;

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Sale Details
            <Badge className={getStatusColor(sale.status)}>{sale.status}</Badge>
          </DialogTitle>
          <DialogDescription>
            Sale ID: {sale.id.substring(0, 8)}...
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Sale Information */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Date</p>
              <p className="font-medium">
                {new Date(sale.created_at).toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Agent</p>
              <p className="font-medium">
                {sale.agent_profile?.full_name || "Unknown"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Shop</p>
              <p className="font-medium">{sale.shop?.name || "—"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Payment Method</p>
              <p className="font-medium capitalize">{sale.payment_method}</p>
            </div>
          </div>

          {/* Items Table */}
          <div>
            <h4 className="font-semibold mb-3">Items Sold</h4>
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sale.items?.map((item, idx) => (
                    <TableRow key={idx}>
                      <TableCell>
                        <div>
                          <div className="flex items-center gap-2">
                            <span>{item.item_name}</span>
                            {item.was_promotional && (
                              <Badge
                                variant="outline"
                                className="text-xs border-green-500 text-green-600"
                              >
                                <Tag className="h-3 w-3 mr-1" />
                                PROMO
                              </Badge>
                            )}
                          </div>
                          {(item as any).description && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {(item as any).description}
                            </p>
                          )}
                          {item.was_promotional && item.original_price && (
                            <p className="text-xs text-muted-foreground">
                              Original: {formatCurrency(item.original_price, currencyCode)}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{item.quantity}</TableCell>
                      <TableCell className="text-right">
                        {item.unit_price ? formatCurrency(item.unit_price, currencyCode) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {item.subtotal ? formatCurrency(item.subtotal, currencyCode) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Total */}
          <div className="flex justify-between items-center pt-4 border-t">
            <span className="text-lg font-semibold">Total Amount</span>
            <span className="text-2xl font-bold text-primary">
              {formatCurrency(sale.total_amount, currencyCode)}
            </span>
          </div>

          {/* Notes */}
          {sale.notes && (
            <div>
              <h4 className="font-semibold mb-2">Notes</h4>
              <p className="text-sm text-muted-foreground bg-muted p-3 rounded-lg">
                {sale.notes}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
