import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface SalesFiltersProps {
  userRole: string;
  onNewSale: () => void;
}

export function SalesFilters({ userRole, onNewSale }: SalesFiltersProps) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-3xl font-bold">Sales</h1>
        <p className="text-muted-foreground">View and manage sales transactions</p>
      </div>
      {userRole === "agent" && (
        <Button onClick={onNewSale}>
          <Plus className="mr-2 h-4 w-4" />
          New Sale
        </Button>
      )}
    </div>
  );
}
