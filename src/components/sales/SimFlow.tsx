import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScanBarcode, CheckCircle, AlertCircle, Plus, Search } from "lucide-react";
import { SimCard } from "./hooks/useSaleData";
import BarcodeScanner from "@/components/BarcodeScanner";
import { formatCurrency } from "@/lib/utils";
import { PromotionBadge } from "@/components/inventory/PromotionBadge";

interface SimFlowProps {
  showScanner: boolean;
  scannerKey: number;
  scannedBarcode: string;
  lookingUp: boolean;
  simCard: SimCard | null;
  isNewSim: boolean;
  simPrice: number;
  newSim: {
    barcode: string;
    item_name: string;
    iccid: string;
    batch_number: string;
    expiry_date: string;
  };
  availableSims: SimCard[];
  currency: string;
  agentMode: string;
  onOpenScanner: () => void;
  onCloseScanner: () => void;
  onBarcodeScanned: (barcode: string) => void;
  onNewSimChange: (field: string, value: string) => void;
  onRegisterSim: () => Promise<SimCard | null>;
  onAddToCart: (sim: SimCard, price: number) => void;
  onReopenScanner: () => void;
  onShowSimBrowser: () => void;
}

export const SimFlow = ({
  showScanner,
  scannerKey,
  scannedBarcode,
  lookingUp,
  simCard,
  isNewSim,
  simPrice,
  newSim,
  availableSims,
  currency,
  agentMode,
  onOpenScanner,
  onCloseScanner,
  onBarcodeScanned,
  onNewSimChange,
  onRegisterSim,
  onAddToCart,
  onReopenScanner,
  onShowSimBrowser,
}: SimFlowProps) => {
  const isFieldAgent = agentMode === 'field';
  
  // Field agent browse-first state
  const [searchQuery, setSearchQuery] = useState("");
  const [showFieldScanner, setShowFieldScanner] = useState(false);

  const filteredSims = useMemo(() => {
    if (!isFieldAgent) return availableSims;
    
    const q = searchQuery.trim().toLowerCase();
    let filtered = availableSims.filter(sim => sim.status === 'in_stock');
    
    if (q) {
      filtered = filtered.filter(sim => 
        (sim.item_name?.toLowerCase().includes(q)) ||
        (sim.barcode?.toLowerCase().includes(q)) ||
        (sim.iccid?.toLowerCase().includes(q))
      );
    }
    return filtered;
  }, [availableSims, searchQuery, isFieldAgent]);

  const handleCompleteSim = async () => {
    let finalSim = simCard;

    if (isNewSim) {
      if (isFieldAgent) {
        alert("Field agents cannot register new SIMs. Please contact your manager.");
        return;
      }
      const registered = await onRegisterSim();
      if (!registered) return;
      finalSim = registered;
    }

    if (finalSim && finalSim.status !== "sold") {
      const price = isFieldAgent ? 0 : simPrice;
      onAddToCart(finalSim, price);
      onReopenScanner();
    }
  };

  // Field Agent Browse-First UI
  if (isFieldAgent) {
    return (
      <div className="space-y-4 p-4 max-w-7xl mx-auto">
        {/* Field Agent Scanner */}
        {showFieldScanner && (
          <BarcodeScanner
            onScan={(barcode) => {
              const found = availableSims.find(s => s.barcode === barcode && s.status === 'in_stock');
              if (found) {
                onAddToCart(found, 0);
                setShowFieldScanner(false);
              }
            }}
            onClose={() => setShowFieldScanner(false)}
          />
        )}

        {/* Search Bar + Scanner Button */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search your allocated SIM cards..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button variant="outline" onClick={() => setShowFieldScanner(true)}>
            <ScanBarcode className="h-4 w-4 mr-2" />
            Scan
          </Button>
        </div>

        {/* SIM Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredSims.map((sim) => (
            <Card key={sim.id} className="p-4 hover:shadow-lg transition-shadow">
              <div className="space-y-3">
                <div>
                  <h3 className="font-semibold">{sim.item_name || 'SIM Card'}</h3>
                  <Badge variant="outline" className="mt-1 text-xs">
                    {sim.barcode}
                  </Badge>
                  {sim.iccid && (
                    <p className="text-xs text-muted-foreground mt-1">
                      ICCID: {sim.iccid.slice(0, 10)}...
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-primary">FREE</span>
                  <Button size="sm" onClick={() => onAddToCart(sim, 0)}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {filteredSims.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No SIM cards allocated to you</p>
          </div>
        )}
      </div>
    );
  }

  // Shop Mode: Keep existing scan-first flow (UNCHANGED)
  return (
    <div className="space-y-4 p-4 max-w-3xl mx-auto">
      {/* Scanner */}
      {showScanner && (
        <BarcodeScanner
          key={scannerKey}
          onScan={onBarcodeScanned}
          onClose={onCloseScanner}
        />
      )}

      {/* Scanner Button */}
      {!scannedBarcode && (
        <Card className="p-6">
          <div className="text-center space-y-4">
            <ScanBarcode className="h-16 w-16 mx-auto text-muted-foreground" />
            <div>
              <h3 className="text-lg font-semibold">Scan SIM Barcode</h3>
              <p className="text-sm text-muted-foreground">
                Click below to start scanning
              </p>
            </div>
            <Button onClick={onOpenScanner} size="lg">
              <ScanBarcode className="h-5 w-5 mr-2" />
              Open Scanner
            </Button>
            
            {availableSims.length > 0 && (
              <Button variant="outline" onClick={onShowSimBrowser}>
                Browse SIM Cards ({availableSims.length})
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Loading State */}
      {lookingUp && (
        <Card className="p-6 text-center">
          <p className="text-muted-foreground">Looking up SIM...</p>
        </Card>
      )}

      {/* Found SIM */}
      {simCard && !isNewSim && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-8 w-8 text-green-600" />
            <div>
              <h3 className="text-lg font-semibold">SIM Card Found</h3>
              <Badge variant={simCard.status === "sold" ? "destructive" : "default"}>
                {simCard.status}
              </Badge>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Barcode:</span>
              <span className="font-medium">{simCard.barcode}</span>
            </div>
            {simCard.item_name && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Name:</span>
                <span className="font-medium">{simCard.item_name}</span>
              </div>
            )}
            {simCard.iccid && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">ICCID:</span>
                <span className="font-medium">{simCard.iccid}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Price:</span>
              <span className="font-bold text-primary">
                {formatCurrency(simPrice, currency)}
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleCompleteSim}
              disabled={simCard.status === "sold"}
              className="flex-1"
            >
              Add to Cart
            </Button>
            <Button variant="outline" onClick={onReopenScanner}>
              Scan Another
            </Button>
          </div>
        </Card>
      )}

      {/* New SIM Registration */}
      {isNewSim && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-8 w-8 text-yellow-600" />
            <div>
              <h3 className="text-lg font-semibold">Register New SIM</h3>
              <p className="text-sm text-muted-foreground">
                Fill in the details below
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <Label>Barcode *</Label>
              <Input
                value={newSim.barcode}
                onChange={(e) => onNewSimChange("barcode", e.target.value)}
                disabled
              />
            </div>
            <div>
              <Label>Item Name</Label>
              <Input
                value={newSim.item_name}
                onChange={(e) => onNewSimChange("item_name", e.target.value)}
                placeholder="e.g., Safaricom SIM"
              />
            </div>
            <div>
              <Label>ICCID</Label>
              <Input
                value={newSim.iccid}
                onChange={(e) => onNewSimChange("iccid", e.target.value)}
                placeholder="20-digit ICCID"
              />
            </div>
            <div>
              <Label>Batch Number</Label>
              <Input
                value={newSim.batch_number}
                onChange={(e) => onNewSimChange("batch_number", e.target.value)}
                placeholder="Batch number"
              />
            </div>
            <div>
              <Label>Expiry Date</Label>
              <Input
                type="date"
                value={newSim.expiry_date}
                onChange={(e) => onNewSimChange("expiry_date", e.target.value)}
              />
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={handleCompleteSim} className="flex-1">
              Register & Add to Cart
            </Button>
            <Button variant="outline" onClick={onReopenScanner}>
              Cancel
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
};
