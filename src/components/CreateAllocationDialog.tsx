import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Loader2, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface Agent {
  id: string;
  full_name: string;
  phone: string;
}

interface SimCard {
  id: string;
  barcode: string;
  iccid: string | null;
  item_name: string | null;
  status: string;
}

interface AirtimeInventory {
  id: string;
  item_name: string;
  stock_quantity: number;
  unit_price: number;
}

interface CreateAllocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shopId: string;
  onSuccess: () => void;
}

export const CreateAllocationDialog = ({
  open,
  onOpenChange,
  shopId,
  onSuccess,
}: CreateAllocationDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState("");
  const [simCards, setSimCards] = useState<SimCard[]>([]);
  const [airtimeItems, setAirtimeItems] = useState<AirtimeInventory[]>([]);
  const [selectedSims, setSelectedSims] = useState<Set<string>>(new Set());
  const [airtimeQuantities, setAirtimeQuantities] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [simSearch, setSimSearch] = useState("");

  useEffect(() => {
    if (open) {
      fetchAgents();
      fetchSimCards();
      fetchAirtimeInventory();
    }
  }, [open, shopId]);

  const fetchAgents = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, phone")
      .eq("shop_id", shopId)
      .eq("agent_mode", "field")
      .eq("status", "active");

    if (data) setAgents(data);
  };

  const fetchSimCards = async () => {
    const { data } = await supabase
      .from("sim_cards")
      .select("id, barcode, iccid, item_name, status")
      .eq("shop_id", shopId)
      .eq("status", "in_stock")
      .is("allocated_to_agent", null);

    if (data) setSimCards(data);
  };

  const fetchAirtimeInventory = async () => {
    const { data } = await supabase
      .from("inventory")
      .select("id, item_name, stock_quantity, unit_price")
      .eq("shop_id", shopId)
      .eq("product_type", "airtime")
      .gt("stock_quantity", 0);

    if (data) setAirtimeItems(data);
  };

  const toggleSim = (simId: string) => {
    const newSelection = new Set(selectedSims);
    if (newSelection.has(simId)) {
      newSelection.delete(simId);
    } else {
      newSelection.add(simId);
    }
    setSelectedSims(newSelection);
  };

  const handleAirtimeQuantityChange = (inventoryId: string, quantity: number) => {
    if (quantity > 0) {
      setAirtimeQuantities({ ...airtimeQuantities, [inventoryId]: quantity });
    } else {
      const newQuantities = { ...airtimeQuantities };
      delete newQuantities[inventoryId];
      setAirtimeQuantities(newQuantities);
    }
  };

  const handleCreateAllocation = async () => {
    if (!selectedAgent) {
      toast({ title: "Please select an agent", variant: "destructive" });
      return;
    }

    if (selectedSims.size === 0 && Object.keys(airtimeQuantities).length === 0) {
      toast({ title: "Please select at least one SIM or airtime item", variant: "destructive" });
      return;
    }

    try {
      setLoading(true);
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id;

      // Check active allocations limit
      const { data: activeAllocations } = await supabase.rpc(
        "get_active_allocations_count",
        { p_agent_id: selectedAgent }
      );

      if (activeAllocations && activeAllocations >= 3) {
        toast({
          title: "Allocation limit reached",
          description: "Agent already has 3 active allocations",
          variant: "destructive",
        });
        return;
      }

      // Generate allocation number
      const allocationNumber = `ALLOC-${new Date().getTime()}-${Math.random().toString(36).substr(2, 6)}`;

      // Create allocation
      const { data: allocation, error: allocError } = await supabase
        .from("agent_allocations")
        .insert({
          agent_id: selectedAgent,
          shop_id: shopId,
          allocated_by: userId,
          allocation_number: allocationNumber,
          status: "active",
          notes,
        })
        .select()
        .single();

      if (allocError) throw allocError;

      // Process SIM cards
      if (selectedSims.size > 0) {
        const simItems = Array.from(selectedSims).map((simId) => {
          const sim = simCards.find((s) => s.id === simId);
          return {
            allocation_id: allocation.id,
            sim_card_id: simId,
            product_type: "sim_card",
            item_name: sim?.item_name || "SIM Card",
            unit_price: 0, // Promotional SIMs are free
          };
        });

        const { error: itemsError } = await supabase
          .from("agent_allocation_items")
          .insert(simItems);

        if (itemsError) throw itemsError;

        // Update SIM cards status
        const { error: simUpdateError } = await supabase
          .from("sim_cards")
          .update({
            allocated_to_agent: selectedAgent,
            allocation_id: allocation.id,
            allocated_at: new Date().toISOString(),
            status: "allocated",
          })
          .in("id", Array.from(selectedSims));

        if (simUpdateError) throw simUpdateError;
      }

      // Process airtime items
      if (Object.keys(airtimeQuantities).length > 0) {
        const airtimeItemsToInsert = Object.entries(airtimeQuantities).map(
          ([inventoryId, quantity]) => {
            const item = airtimeItems.find((a) => a.id === inventoryId);
            return {
              allocation_id: allocation.id,
              inventory_id: inventoryId,
              product_type: "airtime",
              quantity_allocated: quantity,
              quantity_sold: 0,
              item_name: item?.item_name || "Airtime",
              unit_price: item?.unit_price || 0,
            };
          }
        );

        const { error: airtimeError } = await supabase
          .from("agent_allocation_items")
          .insert(airtimeItemsToInsert);

        if (airtimeError) throw airtimeError;

        // Reduce inventory quantities
        for (const [inventoryId, quantity] of Object.entries(airtimeQuantities)) {
          const item = airtimeItems.find((a) => a.id === inventoryId);
          if (item) {
            const { error: invError } = await supabase
              .from("inventory")
              .update({ stock_quantity: item.stock_quantity - quantity })
              .eq("id", inventoryId);
            
            if (invError) throw invError;
          }
        }
      }

      toast({
        title: "Allocation created",
        description: `${allocationNumber} - ${selectedSims.size} SIMs, ${Object.keys(airtimeQuantities).length} airtime items`,
      });

      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (error: any) {
      console.error("Allocation error:", error);
      toast({
        title: "Failed to create allocation",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedAgent("");
    setSelectedSims(new Set());
    setAirtimeQuantities({});
    setNotes("");
    setSimSearch("");
  };

  const filteredSims = simCards.filter(
    (sim) =>
      sim.barcode.toLowerCase().includes(simSearch.toLowerCase()) ||
      sim.iccid?.toLowerCase().includes(simSearch.toLowerCase()) ||
      sim.item_name?.toLowerCase().includes(simSearch.toLowerCase())
  );

  const totalSims = selectedSims.size;
  const totalAirtime = Object.keys(airtimeQuantities).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Field Agent Allocation</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Field Agent *</Label>
            <Select value={selectedAgent} onValueChange={setSelectedAgent}>
              <SelectTrigger>
                <SelectValue placeholder="Select agent" />
              </SelectTrigger>
              <SelectContent>
                {agents.length === 0 ? (
                  <div className="p-2 text-sm text-muted-foreground text-center">
                    No field agents available
                  </div>
                ) : (
                  agents.map((agent) => (
                    <SelectItem key={agent.id} value={agent.id}>
                      {agent.full_name} - {agent.phone}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <Tabs defaultValue="sims" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="sims">
                SIM Cards ({totalSims})
              </TabsTrigger>
              <TabsTrigger value="airtime">
                Airtime ({totalAirtime})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sims" className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by barcode, ICCID..."
                  value={simSearch}
                  onChange={(e) => setSimSearch(e.target.value)}
                  className="pl-10"
                />
              </div>

              <div className="border rounded-md max-h-[300px] overflow-y-auto">
                {filteredSims.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    No available SIM cards
                  </div>
                ) : (
                  <div className="divide-y">
                    {filteredSims.map((sim) => (
                      <div
                        key={sim.id}
                        className="flex items-center gap-3 p-3 hover:bg-muted/50 cursor-pointer"
                        onClick={() => toggleSim(sim.id)}
                      >
                        <Checkbox
                          checked={selectedSims.has(sim.id)}
                          onCheckedChange={() => toggleSim(sim.id)}
                        />
                        <div className="flex-1">
                          <div className="font-medium">{sim.barcode}</div>
                          {sim.iccid && (
                            <div className="text-sm text-muted-foreground">
                              ICCID: {sim.iccid}
                            </div>
                          )}
                          {sim.item_name && (
                            <div className="text-sm text-muted-foreground">
                              {sim.item_name}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="airtime" className="space-y-4">
              <div className="border rounded-md max-h-[300px] overflow-y-auto">
                {airtimeItems.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    No airtime inventory available
                  </div>
                ) : (
                  <div className="divide-y">
                    {airtimeItems.map((item) => (
                      <Card key={item.id} className="border-0 shadow-none">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex-1">
                              <div className="font-medium">{item.item_name}</div>
                              <div className="text-sm text-muted-foreground">
                                Available: {item.stock_quantity} | Price: KES{" "}
                                {item.unit_price}
                              </div>
                            </div>
                            <div className="w-24">
                              <Input
                                type="number"
                                min="0"
                                max={item.stock_quantity}
                                placeholder="Qty"
                                value={airtimeQuantities[item.id] || ""}
                                onChange={(e) =>
                                  handleAirtimeQuantityChange(
                                    item.id,
                                    parseInt(e.target.value) || 0
                                  )
                                }
                              />
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>

          <div className="space-y-2">
            <Label>Notes (Optional)</Label>
            <Textarea
              placeholder="Add any notes about this allocation..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-4">
              <div className="text-sm space-y-1">
                <div className="font-semibold">Allocation Summary:</div>
                <div>• {totalSims} SIM cards</div>
                <div>
                  • {totalAirtime} airtime items (
                  {Object.values(airtimeQuantities).reduce((a, b) => a + b, 0)}{" "}
                  total units)
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateAllocation}
              className="flex-1"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Allocation"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
