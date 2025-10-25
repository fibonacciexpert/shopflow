import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { ShopSelector } from "./allocations/ShopSelector";
import { AgentSelector } from "./allocations/AgentSelector";
import { SimCardSelector } from "./allocations/SimCardSelector";
import { AirtimeSelector } from "./allocations/AirtimeSelector";
import { AllocationSummary } from "./allocations/AllocationSummary";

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

interface Shop {
  id: string;
  name: string;
}

interface CreateAllocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shopId?: string; // Optional for admin/manager
  onSuccess: () => void;
}

export const CreateAllocationDialog = ({
  open,
  onOpenChange,
  shopId,
  onSuccess,
}: CreateAllocationDialogProps) => {
  const { userRole, userShopId } = useAuth();
  const [loading, setLoading] = useState(false);
  
  // Shop selection for admin/manager
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState("");
  
  // Agent and items
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState("");
  const [simCards, setSimCards] = useState<SimCard[]>([]);
  const [airtimeItems, setAirtimeItems] = useState<AirtimeInventory[]>([]);
  const [selectedSims, setSelectedSims] = useState<Set<string>>(new Set());
  const [airtimeQuantities, setAirtimeQuantities] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");

  const needsShopSelection = !shopId && (userRole === "admin" || userRole === "manager");
  const effectiveShopId = shopId || selectedShop;

  useEffect(() => {
    if (open) {
      if (needsShopSelection) {
        fetchShops();
      } else {
        // For shop managers, use their shop directly
        if (shopId) {
          setSelectedShop(shopId);
          fetchAgents(shopId);
          fetchSimCards(shopId);
          fetchAirtimeInventory(shopId);
        }
      }
    }
  }, [open, shopId, needsShopSelection]);

  useEffect(() => {
    // When shop is selected, fetch related data
    if (selectedShop && needsShopSelection) {
      fetchAgents(selectedShop);
      fetchSimCards(selectedShop);
      fetchAirtimeInventory(selectedShop);
    }
  }, [selectedShop]);

  const fetchShops = async () => {
    const { data } = await supabase.from("shops").select("id, name").eq("status", "active");
    if (data) setShops(data);
  };

  const fetchAgents = async (targetShopId: string) => {
    // Step 1: Get all active profiles in the shop
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, phone")
      .eq("shop_id", targetShopId)
      .eq("status", "active");

    if (profileError || !profiles) {
      console.error("Error fetching profiles:", profileError);
      setAgents([]);
      return;
    }

    // Step 2: Filter to only users with "agent" role
    const { data: roles, error: rolesError } = await supabase
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", profiles.map(p => p.id))
      .eq("role", "agent");

    if (rolesError) {
      console.error("Error fetching roles:", rolesError);
      setAgents([]);
      return;
    }

    // Step 3: Match profiles with agent role
    const agentIds = new Set(roles?.map(r => r.user_id) || []);
    const agentProfiles = profiles.filter(p => agentIds.has(p.id));
    
    setAgents(agentProfiles);
  };

  const fetchSimCards = async (targetShopId: string) => {
    const { data } = await supabase
      .from("sim_cards")
      .select("id, barcode, iccid, item_name, status")
      .eq("shop_id", targetShopId)
      .eq("status", "in_stock")
      .is("allocated_to_agent", null);

    if (data) setSimCards(data);
  };

  const fetchAirtimeInventory = async (targetShopId: string) => {
    const { data } = await supabase
      .from("inventory")
      .select("id, item_name, stock_quantity, unit_price")
      .eq("shop_id", targetShopId)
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
    if (needsShopSelection && !selectedShop) {
      toast({ title: "Please select a shop", variant: "destructive" });
      return;
    }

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
          shop_id: effectiveShopId,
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
            unit_price: 0,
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
    setSelectedShop("");
    setSelectedAgent("");
    setSelectedSims(new Set());
    setAirtimeQuantities({});
    setNotes("");
  };

  const totalSims = selectedSims.size;
  const totalAirtime = Object.keys(airtimeQuantities).length;
  const totalAirtimeUnits = Object.values(airtimeQuantities).reduce((a, b) => a + b, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Field Agent Allocation</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Shop Selection - Only for Admin/Manager */}
          {needsShopSelection && (
            <ShopSelector
              shops={shops}
              selectedShop={selectedShop}
              onShopChange={setSelectedShop}
            />
          )}

          {/* Agent Selection - Only show after shop is selected (for admin/manager) */}
          {(!needsShopSelection || selectedShop) && (
            <>
              <AgentSelector
                agents={agents}
                selectedAgent={selectedAgent}
                onAgentChange={setSelectedAgent}
              />

              <Tabs defaultValue="sims" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="sims">SIM Cards ({totalSims})</TabsTrigger>
                  <TabsTrigger value="airtime">Airtime ({totalAirtime})</TabsTrigger>
                </TabsList>

                <TabsContent value="sims">
                  <SimCardSelector
                    simCards={simCards}
                    selectedSims={selectedSims}
                    onToggleSim={toggleSim}
                  />
                </TabsContent>

                <TabsContent value="airtime">
                  <AirtimeSelector
                    airtimeItems={airtimeItems}
                    airtimeQuantities={airtimeQuantities}
                    onQuantityChange={handleAirtimeQuantityChange}
                  />
                </TabsContent>
              </Tabs>

              <AllocationSummary
                totalSims={totalSims}
                totalAirtime={totalAirtime}
                totalAirtimeUnits={totalAirtimeUnits}
                notes={notes}
                onNotesChange={setNotes}
              />
            </>
          )}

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
              disabled={loading || (needsShopSelection && !selectedShop)}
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
