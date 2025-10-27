import { Badge } from "@/components/ui/badge";
import { Tag } from "lucide-react";

interface PromotionBadgeProps {
  originalPrice?: number;
  promotionalPrice: number;
  currencyCode?: string;
  className?: string;
}

export const PromotionBadge = ({ 
  originalPrice, 
  promotionalPrice, 
  currencyCode = "KES",
  className 
}: PromotionBadgeProps) => {
  const discount = originalPrice 
    ? Math.round(((originalPrice - promotionalPrice) / originalPrice) * 100)
    : 0;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Badge variant="destructive" className="text-xs">
        <Tag className="h-3 w-3 mr-1" />
        PROMO {discount > 0 && `-${discount}%`}
      </Badge>
      {originalPrice && originalPrice > promotionalPrice && (
        <span className="text-xs line-through text-muted-foreground">
          {currencyCode} {originalPrice.toFixed(2)}
        </span>
      )}
    </div>
  );
};
