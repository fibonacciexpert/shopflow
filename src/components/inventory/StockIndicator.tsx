import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface StockIndicatorProps {
  current: number;
  reorderLevel: number;
  showDetails?: boolean;
  productType?: "serialized" | "inventory";
}

export const StockIndicator = ({
  current,
  reorderLevel,
  showDetails = false,
  productType = "inventory",
}: StockIndicatorProps) => {
  const getStatus = () => {
    if (current === 0) return { label: "Out of Stock", variant: "destructive" as const };
    if (current <= reorderLevel * 0.5) return { label: "Critical", variant: "destructive" as const };
    if (current <= reorderLevel) return { label: "Low Stock", variant: "secondary" as const };
    return { label: "In Stock", variant: "default" as const };
  };

  const status = getStatus();

  if (!showDetails) {
    return <Badge variant={status.variant}>{status.label}</Badge>;
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger>
          <Badge variant={status.variant}>{status.label}</Badge>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-xs space-y-1">
            <p>Current: {current}</p>
            <p>Reorder Level: {reorderLevel}</p>
            {current <= reorderLevel && (
              <p className="text-destructive font-medium">
                Reorder {reorderLevel - current + Math.ceil(reorderLevel * 0.5)} units
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
