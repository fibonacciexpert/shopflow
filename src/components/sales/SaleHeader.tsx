import { ArrowLeft, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

type SaleMode = "accessory" | "sim" | "phone" | "airtime";

interface SaleHeaderProps {
  saleMode: SaleMode;
  onModeChange: (mode: SaleMode) => void;
  shops: { id: string; name: string }[];
  selectedShop: string;
  onShopChange: (shopId: string) => void;
  cartItemCount: number;
  onCartOpen: () => void;
  onBack: () => void;
  userRole?: string;
  agentMode?: string;
}

export const SaleHeader = ({
  saleMode,
  onModeChange,
  shops,
  selectedShop,
  onShopChange,
  cartItemCount,
  onCartOpen,
  onBack,
  userRole,
  agentMode,
}: SaleHeaderProps) => {
  const showShopSelector = userRole === "admin" || userRole === "manager";
  const isFieldAgent = agentMode === 'field';

  return (
    <div className="sticky top-0 z-40 bg-background border-b">
      <div className="flex items-center justify-between p-4 max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-xl font-bold">New Sale</h1>
        </div>

        <div className="flex items-center gap-3">
          {showShopSelector && (
            <Select value={selectedShop} onValueChange={onShopChange}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select shop" />
              </SelectTrigger>
              <SelectContent>
                {shops.map((shop) => (
                  <SelectItem key={shop.id} value={shop.id}>
                    {shop.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Button variant="outline" size="icon" className="relative" onClick={onCartOpen}>
            <ShoppingCart className="h-5 w-5" />
            {cartItemCount > 0 && (
              <Badge className="absolute -top-2 -right-2 h-6 w-6 rounded-full p-0 flex items-center justify-center">
                {cartItemCount}
              </Badge>
            )}
          </Button>
        </div>
      </div>

      {/* Sale Mode Tabs */}
      <div className="border-t px-4 py-2">
        <Tabs value={saleMode} onValueChange={(v) => onModeChange(v as SaleMode)}>
          <TabsList className={`grid w-full ${isFieldAgent ? 'grid-cols-2' : 'grid-cols-4'}`}>
            {!isFieldAgent && <TabsTrigger value="accessory">Accessories</TabsTrigger>}
            {!isFieldAgent && <TabsTrigger value="phone">Phones</TabsTrigger>}
            <TabsTrigger value="sim">SIM Cards</TabsTrigger>
            <TabsTrigger value="airtime">Airtime</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
    </div>
  );
};
