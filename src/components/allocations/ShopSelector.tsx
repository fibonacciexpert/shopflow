import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Shop {
  id: string;
  name: string;
}

interface ShopSelectorProps {
  shops: Shop[];
  selectedShop: string;
  onShopChange: (shopId: string) => void;
  disabled?: boolean;
}

export const ShopSelector = ({ shops, selectedShop, onShopChange, disabled }: ShopSelectorProps) => {
  return (
    <div className="space-y-2">
      <Label>Shop *</Label>
      <Select value={selectedShop} onValueChange={onShopChange} disabled={disabled}>
        <SelectTrigger>
          <SelectValue placeholder="Select shop" />
        </SelectTrigger>
        <SelectContent>
          {shops.length === 0 ? (
            <div className="p-2 text-sm text-muted-foreground text-center">
              No shops available
            </div>
          ) : (
            shops.map((shop) => (
              <SelectItem key={shop.id} value={shop.id}>
                {shop.name}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
};
