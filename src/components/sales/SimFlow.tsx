import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScanBarcode, CheckCircle, AlertCircle, Plus } from "lucide-react";
import { SimCard } from "./hooks/useSaleData";
import BarcodeScanner from "@/components/BarcodeScanner";
import { formatCurrency } from "@/lib/utils";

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
      // For field agents, SIMs are free (promotional)
      const price = isFieldAgent ? 0 : simPrice;
      onAddToCart(finalSim, price);
      onReopenScanner();
    }
  };

  return (
    <div className="space-y-4 p-4 max-w-3xl mx-auto">
      {/* Scanner */}
      {showScanner && (
        <BarcodeScanner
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
                {isFieldAgent ? "Browse Allocated SIMs" : "Browse SIM Cards"} ({availableSims.length})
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
                {isFieldAgent ? "FREE (Promotional)" : formatCurrency(simPrice, currency)}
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
                {isFieldAgent 
                  ? "Field agents cannot register new SIMs" 
                  : "Fill in the details below"}
              </p>
            </div>
          </div>

          {isFieldAgent ? (
            <div className="text-center py-4">
              <p className="text-muted-foreground mb-4">
                Please contact your manager to register this SIM
              </p>
              <Button variant="outline" onClick={onReopenScanner}>
                Scan Another
              </Button>
            </div>
          ) : (
            <>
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
            </>
          )}
        </Card>
      )}

      {/* Available SIMs Browser (shown when requested) */}
    </div>
  );
};
