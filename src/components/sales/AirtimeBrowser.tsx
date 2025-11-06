import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Plus } from "lucide-react";
import { InventoryItem } from "./hooks/useSaleData";
import { formatCurrency } from "@/lib/utils";
import { PromotionBadge } from "@/components/inventory/PromotionBadge";

interface AirtimeBrowserProps {
  inventory: InventoryItem[];
  currency: string;
  onAddToCart: (item: InventoryItem) => void;
}

export const AirtimeBrowser = ({ inventory, currency, onAddToCart }: AirtimeBrowserProps) => {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let filtered = inventory.filter((item) => 
      item.stock_quantity > 0 && item.product_type === "airtime"
    );

    if (q) {
      filtered = filtered.filter((item) =>
        item.item_name.toLowerCase().includes(q)
      );
    }

    return filtered;
  }, [inventory, searchQuery]);

  return (
    <div className="space-y-4 p-4 max-w-7xl mx-auto">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search airtime..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Items Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredItems.map((item) => {
          const displayPrice = item.has_promotion && item.promotional_price 
            ? item.promotional_price 
            : item.unit_price;

          return (
            <Card key={item.id} className="p-4 hover:shadow-lg transition-shadow">
              <div className="space-y-3">
                <div>
                  <h3 className="font-semibold">{item.item_name}</h3>
                  {(item as any).product_master_catalog?.description && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {(item as any).product_master_catalog.description}
                    </p>
                  )}
                  <Badge variant="outline" className="mt-1">
                    Stock: {item.stock_quantity}
                  </Badge>
                </div>

                {/* Promotional Price Display */}
                {item.has_promotion && item.promotional_price ? (
                  <PromotionBadge
                    originalPrice={item.unit_price}
                    promotionalPrice={item.promotional_price}
                    currencyCode={currency}
                  />
                ) : null}

                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-primary">
                    {formatCurrency(displayPrice, currency)}
                  </span>
                  <Button size="sm" onClick={() => onAddToCart(item)}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {filteredItems.length === 0 && (
        <p className="text-center text-muted-foreground py-8">No airtime available</p>
      )}
    </div>
  );
};
