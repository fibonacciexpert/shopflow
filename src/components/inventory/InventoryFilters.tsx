import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search } from "lucide-react";

interface Shop {
  id: string;
  name: string;
}

interface InventoryFiltersProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedShop: string;
  onShopChange: (value: string) => void;
  shops: Shop[];
  statusFilter: string;
  onStatusChange: (value: string) => void;
  additionalFilters?: React.ReactNode;
  userRole: string | null;
  showShopFilter?: boolean;
}

export const InventoryFilters = ({
  searchTerm,
  onSearchChange,
  selectedShop,
  onShopChange,
  shops,
  statusFilter,
  onStatusChange,
  additionalFilters,
  userRole,
  showShopFilter = true,
}: InventoryFiltersProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Filters</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-10"
            />
          </div>
          {showShopFilter && (userRole === "admin" || userRole === "manager") && (
            <Select value={selectedShop} onValueChange={onShopChange}>
              <SelectTrigger>
                <SelectValue placeholder="All Shops" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Shops</SelectItem>
                {shops.map((shop) => (
                  <SelectItem key={shop.id} value={shop.id}>
                    {shop.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={statusFilter} onValueChange={onStatusChange}>
            <SelectTrigger>
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="in_stock">In Stock</SelectItem>
              <SelectItem value="low_stock">Low Stock</SelectItem>
              <SelectItem value="out_of_stock">Out of Stock</SelectItem>
            </SelectContent>
          </Select>
          {additionalFilters}
        </div>
      </CardContent>
    </Card>
  );
};
