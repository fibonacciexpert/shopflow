import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InventorySuggestions } from "@/components/InventorySuggestions";
import PhoneInventoryContent from "./PhoneInventory";
import SimInventoryContent from "./SimInventory";
import AccessoryInventoryContent from "./AccessoryInventory";
import AirtimeInventoryContent from "./AirtimeInventory";
import UnifiedInventoryContent from "./UnifiedInventory";

const Inventory = () => {
  const [loading] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Inventory</h1>
          <p className="text-muted-foreground">Manage stock levels, enable products, and review inventory suggestions</p>
      </div>
    </div>

    {loading ? (
        <div className="flex justify-center p-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : (
        <Tabs defaultValue="all" className="w-full">
          <TabsList>
            <TabsTrigger value="all">All Items</TabsTrigger>
            <TabsTrigger value="accessories">Accessories</TabsTrigger>
            <TabsTrigger value="phones">Phones</TabsTrigger>
            <TabsTrigger value="sim_cards">SIM Cards</TabsTrigger>
            <TabsTrigger value="airtime">Airtime</TabsTrigger>
            <TabsTrigger value="suggestions">Suggestions</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="mt-4">
            <UnifiedInventoryContent />
          </TabsContent>

          <TabsContent value="accessories" className="mt-4">
            <AccessoryInventoryContent />
          </TabsContent>

          <TabsContent value="phones" className="mt-4">
            <PhoneInventoryContent />
          </TabsContent>

          <TabsContent value="sim_cards" className="mt-4">
            <SimInventoryContent />
          </TabsContent>

          <TabsContent value="airtime" className="mt-4">
            <AirtimeInventoryContent />
          </TabsContent>

          <TabsContent value="suggestions" className="mt-4">
            <InventorySuggestions />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
};

export default Inventory;
