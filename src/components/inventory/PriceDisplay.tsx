import { formatCurrency } from "@/lib/utils";
import { PromotionBadge } from "./PromotionBadge";

interface PriceDisplayProps {
  costPrice: number;
  sellingPrice: number;
  currencyCode: string;
  showProfit?: boolean;
  isPromotional?: boolean;
  originalPrice?: number;
  showCostToAdmins?: boolean;
  userRole?: string;
}

export const PriceDisplay = ({ 
  costPrice, 
  sellingPrice, 
  currencyCode, 
  showProfit = false,
  isPromotional = false,
  originalPrice,
  showCostToAdmins = true,
  userRole
}: PriceDisplayProps) => {
  const profit = sellingPrice - costPrice;
  const profitMargin = costPrice > 0 ? ((profit / costPrice) * 100).toFixed(1) : "0";
  const canSeeCost = showCostToAdmins && (userRole === 'admin' || userRole === 'manager');

  return (
    <div className="space-y-1">
      {isPromotional && (
        <PromotionBadge
          originalPrice={originalPrice}
          promotionalPrice={sellingPrice}
          currencyCode={currencyCode}
        />
      )}
      <div className="font-bold">
        {formatCurrency(sellingPrice, currencyCode)}
      </div>
      {showProfit && canSeeCost && (
        <div className="text-xs text-muted-foreground">
          Cost: {formatCurrency(costPrice, currencyCode)} | 
          Profit: {formatCurrency(profit, currencyCode)} ({profitMargin}%)
        </div>
      )}
    </div>
  );
};
