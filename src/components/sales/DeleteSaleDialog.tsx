import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

interface DeleteSaleDialogProps {
  sale: {
    id: string;
    total_amount: number;
    created_at: string;
  } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DeleteSaleDialog({ sale, open, onOpenChange, onSuccess }: DeleteSaleDialogProps) {
  const { toast } = useToast();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!sale) return;

    setIsDeleting(true);
    try {
      // Get all sales items for this sale
      const { data: salesItems, error: itemsError } = await supabase
        .from("sales_items")
        .select("*")
        .eq("sale_id", sale.id);

      if (itemsError) throw itemsError;

      // Reverse inventory changes for accessories
      for (const item of salesItems || []) {
        if (item.inventory_id) {
          // Manually increment inventory
          const { data: currentInv } = await supabase
            .from("inventory")
            .select("stock_quantity")
            .eq("id", item.inventory_id)
            .single();

          if (currentInv) {
            await supabase
              .from("inventory")
              .update({ 
                stock_quantity: currentInv.stock_quantity + item.quantity
              })
              .eq("id", item.inventory_id);
          }
        }

        // Reverse SIM card status
        if (item.sim_card_id) {
          await supabase
            .from("sim_cards")
            .update({
              status: "in_stock",
              sold_in_sale_id: null,
              sold_by: null,
              sold_at: null,
            })
            .eq("id", item.sim_card_id);
        }
      }

      // Reverse phone status by finding phones sold in this sale
      const { data: phones } = await supabase
        .from("phones")
        .select("id")
        .eq("sold_in_sale_id", sale.id);

      if (phones && phones.length > 0) {
        await supabase
          .from("phones")
          .update({
            status: "in_stock",
            sold_in_sale_id: null,
          })
          .in("id", phones.map(p => p.id));
      }

      // Mark sale as cancelled (don't delete for audit trail)
      const { error: saleError } = await supabase
        .from("sales")
        .update({ status: "cancelled" })
        .eq("id", sale.id);

      if (saleError) throw saleError;

      toast({
        title: "Sale Cancelled",
        description: "Sale has been successfully reversed and inventory restored.",
      });

      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error reversing sale:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to reverse sale. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reverse This Sale?</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <p>This will undo the sale and restore inventory:</p>
            <ul className="list-disc list-inside space-y-1 text-sm">
              <li>Inventory stock will be restored</li>
              <li>Phone/SIM status will be reset to "in_stock"</li>
              <li>Sale will be marked as "cancelled"</li>
              <li>This action cannot be undone</li>
            </ul>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isDeleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isDeleting ? "Reversing..." : "Reverse Sale"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
