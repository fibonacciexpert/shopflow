import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

interface AirtimeInventory {
  id: string;
  item_name: string;
  stock_quantity: number;
  unit_price: number;
}

interface AirtimeSelectorProps {
  airtimeItems: AirtimeInventory[];
  airtimeQuantities: Record<string, number>;
  onQuantityChange: (inventoryId: string, quantity: number) => void;
}

export const AirtimeSelector = ({ airtimeItems, airtimeQuantities, onQuantityChange }: AirtimeSelectorProps) => {
  return (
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
                      Available: {item.stock_quantity} | Price: KES {item.unit_price}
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
                        onQuantityChange(item.id, parseInt(e.target.value) || 0)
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
  );
};
