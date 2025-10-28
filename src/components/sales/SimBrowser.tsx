import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ShoppingCart, X } from "lucide-react";
import { SimCard } from "./hooks/useSaleData";

interface SimBrowserProps {
  sims: SimCard[];
  currency: string;
  simPrice: number;
  agentMode: string;
  onAddToCart: (sim: SimCard, price: number) => void;
  onClose: () => void;
}

export const SimBrowser = ({ 
  sims, 
  currency, 
  simPrice, 
  agentMode, 
  onAddToCart, 
  onClose 
}: SimBrowserProps) => {
  const isFieldAgent = agentMode === 'field';

  const handleAddSim = (sim: SimCard) => {
    const price = isFieldAgent ? 0 : simPrice;
    onAddToCart(sim, price);
  };

  return (
    <Card className="p-6 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Available SIM Cards</h3>
          <p className="text-sm text-muted-foreground">
            {sims.length} SIM cards in stock
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {sims.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No SIM cards available</p>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Barcode</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>ICCID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Price</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sims.map((sim) => (
                <TableRow key={sim.id}>
                  <TableCell className="font-mono text-sm">{sim.barcode}</TableCell>
                  <TableCell>{sim.item_name || "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{sim.iccid || "—"}</TableCell>
                  <TableCell>
                    <Badge 
                      variant={sim.status === "in_stock" ? "default" : "secondary"}
                    >
                      {sim.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-bold">
                    {isFieldAgent ? (
                      <span className="text-green-600">FREE</span>
                    ) : (
                      `${currency} ${simPrice.toFixed(2)}`
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      onClick={() => handleAddSim(sim)}
                      disabled={sim.status !== "in_stock"}
                    >
                      <ShoppingCart className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
};
