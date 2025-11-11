import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Smartphone, Search, ScanBarcode } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils";
import { PromotionBadge } from "@/components/inventory/PromotionBadge";

interface PhoneBrowserProps {
  phones: any[];
  currency: string;
  categories?: any[];
  onAddToCart: (phone: any, price: number) => void;
  onOpenScanner?: () => void;
}

export const PhoneBrowser = ({ phones, currency, categories = [], onAddToCart, onOpenScanner }: PhoneBrowserProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const filteredPhones = useMemo(() => {
    let filtered = phones.filter(p => p.status === "in_stock");

    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(phone =>
        phone.model?.toLowerCase().includes(q) ||
        phone.imei?.toLowerCase().includes(q) ||
        phone.product_master_catalog?.name.toLowerCase().includes(q) ||
        phone.barcode?.toLowerCase().includes(q)
      );
    }

    // Category filter
    if (categoryFilter !== "all") {
      filtered = filtered.filter(phone =>
        phone.product_master_catalog?.category_id === categoryFilter
      );
    }

    return filtered;
  }, [phones, searchQuery, categoryFilter]);

  return (
    <div className="space-y-4 p-4 max-w-7xl mx-auto">
      <div className="flex items-center gap-2 mb-4">
        <Smartphone className="h-5 w-5" />
        <h2 className="text-lg font-semibold">Available Phones</h2>
        <Badge variant="outline">{filteredPhones.length}</Badge>
      </div>

      {/* Search & Filter Row */}
      <div className="flex gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by model, IMEI, barcode..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        {categories.length > 0 && (
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map(cat => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {onOpenScanner && (
          <Button variant="outline" onClick={onOpenScanner}>
            <ScanBarcode className="h-4 w-4 mr-2" />
            Scan
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredPhones.map((phone) => {
          const name = phone.product_master_catalog?.name || phone.model || "Phone";
          const price = phone.has_promotion 
            ? (phone.promotional_price || phone.selling_price) 
            : phone.selling_price || phone.product_master_catalog?.suggested_price || 0;

          return (
            <Card key={phone.id} className="p-4 hover:shadow-lg transition-shadow">
              <div className="space-y-3">
                <div>
                  <h3 className="font-semibold">{name}</h3>
                  {phone.product_master_catalog?.description && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {phone.product_master_catalog.description}
                    </p>
                  )}
                  {phone.model && (
                    <p className="text-sm text-muted-foreground">{phone.model}</p>
                  )}
                  {phone.imei && (
                    <p className="text-xs text-muted-foreground mt-1">IMEI: {phone.imei}</p>
                  )}
                  {phone.has_promotion && (
                    <PromotionBadge
                      originalPrice={phone.original_price || phone.selling_price}
                      promotionalPrice={phone.promotional_price}
                      currencyCode={currency}
                      className="mt-2"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-primary">
                    {formatCurrency(price, currency)}
                  </span>
                  <Button size="sm" onClick={() => onAddToCart(phone, price)}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {filteredPhones.length === 0 && (
        <p className="text-center text-muted-foreground py-8">
          {searchQuery || categoryFilter !== "all" ? "No phones found matching your filters" : "No phones available"}
        </p>
      )}
    </div>
  );
};
