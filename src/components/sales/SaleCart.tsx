import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Plus, Minus, Trash2, Tag } from "lucide-react";
import { SaleItem } from "./hooks/useSaleCart";
import { formatCurrency } from "@/lib/utils";

interface SaleCartProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: SaleItem[];
  currency: string;
  paymentMethod: string;
  notes: string;
  onPaymentMethodChange: (method: string) => void;
  onNotesChange: (notes: string) => void;
  onUpdateQuantity: (uid: string, quantity: number) => void;
  onRemoveItem: (uid: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  totalAmount: number;
  totalSavings: number;
}

export const SaleCart = ({
  open,
  onOpenChange,
  items,
  currency,
  paymentMethod,
  notes,
  onPaymentMethodChange,
  onNotesChange,
  onUpdateQuantity,
  onRemoveItem,
  onSubmit,
  isSubmitting,
  totalAmount,
  totalSavings,
}: SaleCartProps) => {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Cart ({items.length} items)</SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-4">
          {items.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Your cart is empty</p>
          ) : (
            <>
              {/* Cart Items */}
              <div className="space-y-3">
                {items.map((item) => (
                  <Card key={item.uid} className="p-3">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-medium">{item.name}</p>
                        
                        {/* Promotional Badge */}
                        {item.wasPromotional && item.originalPrice && (
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs line-through text-muted-foreground">
                              {formatCurrency(item.originalPrice, currency)}
                            </span>
                            <Badge variant="destructive" className="text-xs">
                              <Tag className="h-3 w-3 mr-1" />
                              PROMO
                            </Badge>
                          </div>
                        )}
                        
                        <p className="text-sm font-bold text-primary mt-1">
                          {formatCurrency(item.price, currency)}
                        </p>
                        
                        {item.imei && (
                          <p className="text-xs text-muted-foreground">IMEI: {item.imei}</p>
                        )}
                        {item.barcode && (
                          <p className="text-xs text-muted-foreground">Barcode: {item.barcode}</p>
                        )}
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onRemoveItem(item.uid)}
                        className="text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Quantity Controls */}
                    {item.itemType !== "phone" && item.itemType !== "sim" && (
                      <div className="flex items-center gap-2 mt-3">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => onUpdateQuantity(item.uid, item.quantity - 1)}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-12 text-center font-medium">{item.quantity}</span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          disabled={(item as any).stock_quantity ? item.quantity >= (item as any).stock_quantity : false}
                          onClick={() => onUpdateQuantity(item.uid, item.quantity + 1)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                        <span className="ml-auto font-bold">
                          {formatCurrency(item.subtotal, currency)}
                        </span>
                      </div>
                    )}
                    {/* Show stock availability */}
                    {item.itemType !== "phone" && item.itemType !== "sim" && (item as any).stock_quantity && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {(item as any).stock_quantity} available in stock
                      </p>
                    )}
                  </Card>
                ))}
              </div>

              {/* Total Savings */}
              {totalSavings > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-green-800">
                      🎉 You're saving:
                    </span>
                    <span className="text-lg font-bold text-green-600">
                      {formatCurrency(totalSavings, currency)}
                    </span>
                  </div>
                </div>
              )}

              {/* Payment Method */}
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={paymentMethod} onValueChange={onPaymentMethodChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="mobile">Mobile Money</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label>Notes (optional)</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  placeholder="Add any notes..."
                  rows={3}
                />
              </div>

              {/* Total */}
              <div className="border-t pt-4 space-y-2">
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span>{formatCurrency(totalAmount, currency)}</span>
                </div>
              </div>

              {/* Complete Sale Button */}
              <Button
                onClick={onSubmit}
                disabled={isSubmitting || items.length === 0}
                className="w-full"
                size="lg"
              >
                {isSubmitting ? "Processing..." : "Complete Sale"}
              </Button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
