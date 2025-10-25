import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface AllocationItem {
  id: string;
  product_type: string;
  item_name: string;
  quantity_allocated?: number;
  quantity_sold?: number;
  unit_price: number;
  sim_card_id?: string;
  inventory_id?: string;
}

interface ReconcileAllocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allocationId: string | null;
  onSuccess: () => void;
}

export const ReconcileAllocationDialog = ({
  open,
  onOpenChange,
  allocationId,
  onSuccess,
}: ReconcileAllocationDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<AllocationItem[]>([]);
  const [returnedQuantities, setReturnedQuantities] = useState<Record<string, number>>({});
  const [lossReasons, setLossReasons] = useState<Record<string, string>>({});
  const [lossActions, setLossActions] = useState<Record<string, string>>({});
  const [reconciliationNotes, setReconciliationNotes] = useState("");

  useEffect(() => {
    if (open && allocationId) {
      fetchAllocationItems();
    }
  }, [open, allocationId]);

  const fetchAllocationItems = async () => {
    if (!allocationId) return;

    const { data } = await supabase
      .from("agent_allocation_items")
      .select("*")
      .eq("allocation_id", allocationId);

    if (data) {
      setItems(data);
      // Initialize returned quantities with what was sold
      const initial: Record<string, number> = {};
      data.forEach((item) => {
        if (item.product_type === "airtime" && item.quantity_allocated) {
          initial[item.id] = item.quantity_sold || 0;
        }
      });
      setReturnedQuantities(initial);
    }
  };

  const handleReturnedQuantityChange = (itemId: string, value: number) => {
    setReturnedQuantities({ ...returnedQuantities, [itemId]: value });
  };

  const handleReconcile = async () => {
    if (!allocationId) return;

    try {
      setLoading(true);
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id;

      // Update allocation items with reconciliation data
      for (const item of items) {
        const updateData: any = {
          reconciled_at: new Date().toISOString(),
        };

        if (item.product_type === "airtime") {
          const returned = returnedQuantities[item.id] || 0;
          const allocated = item.quantity_allocated || 0;
          const sold = item.quantity_sold || 0;
          const expected = allocated - sold;
          
          updateData.quantity_returned = returned;
          
          if (returned < expected) {
            // There's a loss
            updateData.loss_reason = lossReasons[item.id] || "";
            updateData.loss_action_taken = lossActions[item.id] || "";
          }
        } else if (item.product_type === "sim_card") {
          // Check if SIM was returned
          if (item.sim_card_id) {
            const { data: simData } = await supabase
              .from("sim_cards")
              .select("status")
              .eq("id", item.sim_card_id)
              .single();

            if (simData?.status === "sold" || simData?.status === "activated") {
              // SIM was sold/activated - no return needed
              updateData.quantity_sold = 1;
            } else {
              // SIM should be returned
              const lossReason = lossReasons[item.id];
              if (lossReason) {
                updateData.loss_reason = lossReason;
                updateData.loss_action_taken = lossActions[item.id] || "";
              }
            }
          }
          updateData.reconciled_at = new Date().toISOString();
        }

        const { error: itemError } = await supabase
          .from("agent_allocation_items")
          .update(updateData)
          .eq("id", item.id);

        if (itemError) throw itemError;
      }

      // Update allocation status
      const { error: allocError } = await supabase
        .from("agent_allocations")
        .update({
          status: "completed",
          reconciled_at: new Date().toISOString(),
          reconciled_by: userId,
          reconciliation_notes: reconciliationNotes,
        })
        .eq("id", allocationId);

      if (allocError) throw allocError;

      // Return unsold SIMs to stock
      const simItems = items.filter((i) => i.product_type === "sim_card" && i.sim_card_id);
      for (const item of simItems) {
        const { data: simData } = await supabase
          .from("sim_cards")
          .select("status")
          .eq("id", item.sim_card_id!)
          .single();

        if (simData && simData.status !== "sold" && simData.status !== "activated") {
          // Return SIM to stock
          await supabase
            .from("sim_cards")
            .update({
              status: "in_stock",
              allocated_to_agent: null,
              allocation_id: null,
            })
            .eq("id", item.sim_card_id!);
        }
      }

      // Return unsold airtime to inventory
      for (const item of items) {
        if (item.product_type === "airtime" && item.inventory_id) {
          const returned = returnedQuantities[item.id] || 0;
          if (returned > 0) {
            const { data: invData } = await supabase
              .from("inventory")
              .select("stock_quantity")
              .eq("id", item.inventory_id)
              .single();

            if (invData) {
              await supabase
                .from("inventory")
                .update({ stock_quantity: invData.stock_quantity + returned })
                .eq("id", item.inventory_id);
            }
          }
        }
      }

      toast({ title: "Allocation reconciled successfully" });
      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (error: any) {
      console.error("Reconciliation error:", error);
      toast({
        title: "Failed to reconcile allocation",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setReturnedQuantities({});
    setLossReasons({});
    setLossActions({});
    setReconciliationNotes("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Reconcile Allocation</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-3">
            {items.map((item) => {
              const allocated = item.quantity_allocated || 1;
              const sold = item.quantity_sold || 0;
              const expected = allocated - sold;
              const returned = returnedQuantities[item.id] || 0;
              const hasLoss = returned < expected;

              return (
                <Card key={item.id}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center justify-between">
                      <span>{item.item_name}</span>
                      <Badge variant={item.product_type === "sim_card" ? "default" : "secondary"}>
                        {item.product_type === "sim_card" ? "SIM" : "Airtime"}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {item.product_type === "airtime" ? (
                      <>
                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <div className="text-muted-foreground">Allocated</div>
                            <div className="font-semibold">{allocated}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Sold</div>
                            <div className="font-semibold">{sold}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Expected Return</div>
                            <div className="font-semibold">{expected}</div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label>Actual Returned Quantity *</Label>
                          <Input
                            type="number"
                            min="0"
                            max={expected}
                            value={returned}
                            onChange={(e) =>
                              handleReturnedQuantityChange(item.id, parseInt(e.target.value) || 0)
                            }
                          />
                        </div>

                        {hasLoss && (
                          <div className="space-y-3 p-3 bg-destructive/10 rounded-md">
                            <div className="text-sm font-medium text-destructive">
                              Loss detected: {expected - returned} units
                            </div>
                            <div className="space-y-2">
                              <Label>Loss Reason *</Label>
                              <Input
                                placeholder="Explain the loss (theft, damage, etc.)"
                                value={lossReasons[item.id] || ""}
                                onChange={(e) =>
                                  setLossReasons({ ...lossReasons, [item.id]: e.target.value })
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>Action Taken *</Label>
                              <Input
                                placeholder="What action was taken?"
                                value={lossActions[item.id] || ""}
                                onChange={(e) =>
                                  setLossActions({ ...lossActions, [item.id]: e.target.value })
                                }
                              />
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="space-y-3">
                        <div className="text-sm text-muted-foreground">
                          {sold > 0 ? "✓ SIM was sold/activated" : "SIM should be returned"}
                        </div>
                        {sold === 0 && (
                          <div className="space-y-3 p-3 bg-orange-50 rounded-md border border-orange-200">
                            <div className="space-y-2">
                              <Label>If not returned, explain why</Label>
                              <Input
                                placeholder="Loss reason (optional)"
                                value={lossReasons[item.id] || ""}
                                onChange={(e) =>
                                  setLossReasons({ ...lossReasons, [item.id]: e.target.value })
                                }
                              />
                            </div>
                            {lossReasons[item.id] && (
                              <div className="space-y-2">
                                <Label>Action Taken</Label>
                                <Input
                                  placeholder="What action was taken?"
                                  value={lossActions[item.id] || ""}
                                  onChange={(e) =>
                                    setLossActions({ ...lossActions, [item.id]: e.target.value })
                                  }
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="space-y-2">
            <Label>Reconciliation Notes</Label>
            <Textarea
              placeholder="Any additional notes about this reconciliation..."
              value={reconciliationNotes}
              onChange={(e) => setReconciliationNotes(e.target.value)}
              rows={3}
            />
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
              disabled={loading}
            >
              Cancel
            </Button>
            <Button onClick={handleReconcile} className="flex-1" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Reconciling...
                </>
              ) : (
                "Complete Reconciliation"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
