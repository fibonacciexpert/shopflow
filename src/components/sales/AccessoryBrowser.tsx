import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Plus, Tag, ScanBarcode } from "lucide-react";
import { InventoryItem, Category } from "./hooks/useSaleData";
import { formatCurrency } from "@/lib/utils";
import { PromotionBadge } from "@/components/inventory/PromotionBadge";

interface AccessoryBrowserProps {
  inventory: InventoryItem[];
  categories: Category[];
  currency: string;
  onAddToCart: (item: InventoryItem) => void;
  onOpenScanner: () => void;
}

export const AccessoryBrowser = ({
  inventory,
  categories,
  currency,
  onAddToCart,
  onOpenScanner,
}: AccessoryBrowserProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let filtered = inventory.filter((item) => 
      item.stock_quantity > 0 && 
      (item.product_type === "accessory" || !item.product_type)
    );

    if (q) {
      filtered = filtered.filter((item) =>
        item.item_name.toLowerCase().includes(q) ||
        (item.barcode && item.barcode.includes(q))
      );
    }

    if (categoryFilter !== "all") {
      filtered = filtered.filter((item) => item.category_id === categoryFilter);
    }

    return filtered;
  }, [inventory, searchQuery, categoryFilter]);

  return (
    <div className="space-y-4 p-4 max-w-7xl mx-auto">
      {/* Search & Filters */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search accessories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.id}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={onOpenScanner}>
          <ScanBarcode className="h-4 w-4 mr-2" />
          Scan
        </Button>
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
        <p className="text-center text-muted-foreground py-8">No accessories found</p>
      )}
    </div>
  );
};
