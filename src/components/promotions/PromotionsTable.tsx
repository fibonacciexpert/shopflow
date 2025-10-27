import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MoreVertical, Edit, Trash, Power, PowerOff } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

interface PromotionsTableProps {
  promotions: any[];
  onEdit: (promotion: any) => void;
  onRefresh: () => void;
}

export const PromotionsTable = ({ promotions, onEdit, onRefresh }: PromotionsTableProps) => {
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const getStatus = (promo: any) => {
    const now = new Date();
    const start = new Date(promo.start_date);
    const end = new Date(promo.end_date);

    if (!promo.is_active) return { label: "Inactive", variant: "secondary" as const };
    if (now < start) return { label: "Scheduled", variant: "default" as const };
    if (now >= start && now <= end) return { label: "Active", variant: "default" as const };
    return { label: "Expired", variant: "secondary" as const };
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("promotions")
      .update({ is_active: !currentStatus })
      .eq("id", id);

    if (error) {
      toast.error("Failed to update promotion");
    } else {
      toast.success(`Promotion ${!currentStatus ? "activated" : "deactivated"}`);
      onRefresh();
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;

    const { error } = await supabase.from("promotions").delete().eq("id", deleteId);

    if (error) {
      toast.error("Failed to delete promotion");
    } else {
      toast.success("Promotion deleted");
      onRefresh();
    }
    setDeleteId(null);
  };

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Target</TableHead>
            <TableHead>Shop</TableHead>
            <TableHead>Promo Price</TableHead>
            <TableHead>Discount</TableHead>
            <TableHead>Duration</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {promotions.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="text-center text-muted-foreground">
                No promotions found
              </TableCell>
            </TableRow>
          ) : (
            promotions.map((promo) => {
              const status = getStatus(promo);
              return (
                <TableRow key={promo.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{promo.name}</div>
                      {promo.description && (
                        <div className="text-xs text-muted-foreground">{promo.description}</div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {promo.target_type === "product" && `Product: ${promo.product_master_catalog?.name || "N/A"}`}
                      {promo.target_type === "category" && `Category: ${promo.product_categories?.name || "N/A"}`}
                      {promo.target_type === "product_type" && `Type: ${promo.target_product_type}`}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {promo.shop_id ? (
                      promo.shops?.name || "N/A"
                    ) : (
                      <Badge>All Shops</Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-bold">KES {promo.promotional_price}</TableCell>
                  <TableCell>
                    {promo.discount_percentage ? `${promo.discount_percentage}%` : "—"}
                  </TableCell>
                  <TableCell>
                    <div className="text-xs">
                      <div>{format(new Date(promo.start_date), "MMM dd, yyyy")}</div>
                      <div className="text-muted-foreground">to {format(new Date(promo.end_date), "MMM dd, yyyy")}</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => onEdit(promo)}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleToggleActive(promo.id, promo.is_active)}>
                          {promo.is_active ? (
                            <>
                              <PowerOff className="h-4 w-4 mr-2" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <Power className="h-4 w-4 mr-2" />
                              Activate
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setDeleteId(promo.id)} className="text-destructive">
                          <Trash className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Promotion</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this promotion? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
