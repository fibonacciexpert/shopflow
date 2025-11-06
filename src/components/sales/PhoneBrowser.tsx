import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Smartphone } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { PromotionBadge } from "@/components/inventory/PromotionBadge";

interface PhoneBrowserProps {
  phones: any[];
  currency: string;
  onAddToCart: (phone: any, price: number) => void;
}

export const PhoneBrowser = ({ phones, currency, onAddToCart }: PhoneBrowserProps) => {
  return (
    <div className="space-y-4 p-4 max-w-7xl mx-auto">
      <div className="flex items-center gap-2 mb-4">
        <Smartphone className="h-5 w-5" />
        <h2 className="text-lg font-semibold">Available Phones</h2>
        <Badge variant="outline">{phones.length}</Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {phones.map((phone) => {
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

      {phones.length === 0 && (
        <p className="text-center text-muted-foreground py-8">No phones available</p>
      )}
    </div>
  );
};
