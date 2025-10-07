import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import BarcodeScanner from "@/components/BarcodeScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, ScanBarcode, CheckCircle, AlertCircle, Smartphone } from "lucide-react";

interface SimCard {
  id: string;
  barcode: string;
  iccid: string | null;
  batch_number: string | null;
  status: string;
  expiry_date: string | null;
}

const SimSale = () => {
  const navigate = useNavigate();
  const { user, userShopId } = useAuth();
  const { toast } = useToast();
  const [showScanner, setShowScanner] = useState(false);
  const [scannedBarcode, setScannedBarcode] = useState("");
  const [simCard, setSimCard] = useState<SimCard | null>(null);
  const [isNewSim, setIsNewSim] = useState(false);
  const [shopCurrency, setShopCurrency] = useState("KES");
  const [simInventoryId, setSimInventoryId] = useState<string | null>(null);
  
  // Form state for new SIM registration
  const [newSim, setNewSim] = useState({
    barcode: "",
    iccid: "",
    batch_number: "",
    expiry_date: "",
  });

  useEffect(() => {
    if (userShopId) {
      fetchShopDetails();
      fetchSimInventory();
    }
  }, [userShopId]);

  const fetchShopDetails = async () => {
    if (!userShopId) return;
    const { data } = await supabase.from("shops").select("currency_code").eq("id", userShopId).maybeSingle();
    if (data) setShopCurrency(data.currency_code || "KES");
  };

  const fetchSimInventory = async () => {
    if (!userShopId) return;
    const { data } = await supabase
      .from("inventory")
      .select("id")
      .eq("shop_id", userShopId)
      .eq("product_type", "sim_card")
      .maybeSingle();
    
    if (data) {
      setSimInventoryId(data.id);
    }
  };

  const handleBarcodeScanned = async (barcode: string) => {
    setScannedBarcode(barcode);
    setShowScanner(false);
    await lookupSim(barcode);
  };

  const lookupSim = async (barcode: string) => {
    if (!userShopId) return;

    const { data, error } = await supabase
      .from("sim_cards")
      .select("*")
      .eq("barcode", barcode)
      .eq("shop_id", userShopId)
      .maybeSingle();

    if (error) {
      toast({ title: "Error", description: "Failed to lookup SIM", variant: "destructive" });
      return;
    }

    if (data) {
      setSimCard(data);
      setIsNewSim(false);
      
      if (data.status === "sold") {
        toast({ title: "Already Sold", description: "This SIM has already been sold", variant: "destructive" });
      }
    } else {
      // SIM not found - prepare for registration
      setIsNewSim(true);
      setSimCard(null);
      setNewSim({ ...newSim, barcode });
      toast({ title: "New SIM", description: "Register this SIM to continue" });
    }
  };

  const handleRegisterSim = async () => {
    if (!userShopId || !newSim.barcode) {
      toast({ title: "Error", description: "Missing required fields", variant: "destructive" });
      return;
    }

    // Create SIM card entry
    const { data: simData, error: simError } = await supabase
      .from("sim_cards")
      .insert({
        barcode: newSim.barcode,
        iccid: newSim.iccid || null,
        batch_number: newSim.batch_number || null,
        expiry_date: newSim.expiry_date || null,
        shop_id: userShopId,
        status: "in_stock",
      })
      .select()
      .single();

    if (simError) {
      toast({ title: "Error", description: simError.message, variant: "destructive" });
      return;
    }

    if (simData) {
      setSimCard(simData);
      setIsNewSim(false);
      toast({ title: "Success", description: "SIM registered successfully" });
    }
  };

  const handleCompleteSale = async () => {
    if (!simCard || !user || !userShopId || !simInventoryId) {
      toast({ title: "Error", description: "Missing required data", variant: "destructive" });
      return;
    }

    if (simCard.status === "sold") {
      toast({ title: "Error", description: "This SIM has already been sold", variant: "destructive" });
      return;
    }

    // Create sale record (tracking only - no payment amount)
    const { data: saleData, error: saleError } = await supabase
      .from("sales")
      .insert({
        agent_id: user.id,
        shop_id: userShopId,
        total_amount: 0, // Tracking only
        payment_method: "tracking",
        notes: `SIM Card Sale - Barcode: ${simCard.barcode}`,
        status: "completed",
      })
      .select()
      .single();

    if (saleError || !saleData) {
      toast({ title: "Error", description: "Failed to create sale record", variant: "destructive" });
      return;
    }

    // Create sales item entry
    const { error: itemError } = await supabase.from("sales_items").insert({
      sale_id: saleData.id,
      inventory_id: simInventoryId,
      item_name: `SIM Card - ${simCard.barcode}`,
      quantity: 1,
      unit_price: 0,
      subtotal: 0,
    });

    if (itemError) {
      toast({ title: "Error", description: "Failed to create sale item", variant: "destructive" });
      return;
    }

    // Update SIM card status
    const { error: updateError } = await supabase
      .from("sim_cards")
      .update({
        status: "sold",
        sold_in_sale_id: saleData.id,
      })
      .eq("id", simCard.id);

    if (updateError) {
      toast({ title: "Error", description: "Failed to update SIM status", variant: "destructive" });
      return;
    }

    toast({ title: "Success", description: "SIM sale recorded successfully", duration: 3000 });
    
    // Reset for next sale
    setScannedBarcode("");
    setSimCard(null);
    setIsNewSim(false);
    setNewSim({ barcode: "", iccid: "", batch_number: "", expiry_date: "" });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-background pb-6">
      {/* Header - Safaricom green theme */}
      <div className="sticky top-0 z-20 bg-green-600 text-white shadow-lg">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => navigate("/dashboard")}
              className="text-white hover:bg-green-700"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <Smartphone className="h-6 w-6" />
            <h1 className="text-xl font-bold">SIM Card Sales</h1>
          </div>
        </div>
      </div>

      <div className="p-4 max-w-2xl mx-auto space-y-6">
        {/* Scan Section */}
        {!scannedBarcode && (
          <Card className="p-8 text-center bg-gradient-to-br from-green-50 to-white border-green-200">
            <Smartphone className="h-20 w-20 mx-auto mb-4 text-green-600" />
            <h2 className="text-2xl font-bold mb-2">Scan SIM Barcode</h2>
            <p className="text-muted-foreground mb-6">Use the scanner to track SIM card sales</p>
            <Button 
              onClick={() => setShowScanner(true)} 
              size="lg" 
              className="w-full max-w-xs bg-green-600 hover:bg-green-700 text-lg h-14"
            >
              <ScanBarcode className="h-6 w-6 mr-2" />
              Start Scanning
            </Button>
            <div className="mt-6 pt-6 border-t">
              <Label className="text-sm font-medium">Or enter barcode manually</Label>
              <div className="flex gap-2 mt-2">
                <Input
                  value={scannedBarcode}
                  onChange={(e) => setScannedBarcode(e.target.value)}
                  placeholder="Enter barcode..."
                  className="text-lg h-12"
                />
                <Button 
                  onClick={() => scannedBarcode && lookupSim(scannedBarcode)}
                  size="lg"
                  className="bg-green-600 hover:bg-green-700"
                >
                  Lookup
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* New SIM Registration */}
        {isNewSim && (
          <Card className="p-6 border-orange-300 bg-orange-50">
            <div className="flex items-start gap-3 mb-4">
              <AlertCircle className="h-6 w-6 text-orange-600 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-bold text-lg">New SIM Card</h3>
                <p className="text-sm text-muted-foreground">This barcode is not in the system. Register it below.</p>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <Label>Barcode *</Label>
                <Input value={newSim.barcode} disabled className="bg-white" />
              </div>
              <div>
                <Label>ICCID (Optional)</Label>
                <Input
                  value={newSim.iccid}
                  onChange={(e) => setNewSim({ ...newSim, iccid: e.target.value })}
                  placeholder="19-20 digit number"
                  className="bg-white"
                />
              </div>
              <div>
                <Label>Batch Number (Optional)</Label>
                <Input
                  value={newSim.batch_number}
                  onChange={(e) => setNewSim({ ...newSim, batch_number: e.target.value })}
                  placeholder="Batch/Lot number"
                  className="bg-white"
                />
              </div>
              <div>
                <Label>Expiry Date (Optional)</Label>
                <Input
                  type="date"
                  value={newSim.expiry_date}
                  onChange={(e) => setNewSim({ ...newSim, expiry_date: e.target.value })}
                  className="bg-white"
                />
              </div>
              <Button onClick={handleRegisterSim} className="w-full bg-green-600 hover:bg-green-700" size="lg">
                Register SIM
              </Button>
              <Button 
                variant="outline" 
                onClick={() => {
                  setScannedBarcode("");
                  setIsNewSim(false);
                  setNewSim({ barcode: "", iccid: "", batch_number: "", expiry_date: "" });
                }}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </Card>
        )}

        {/* Existing SIM - Ready to Sell */}
        {simCard && !isNewSim && (
          <Card className="p-6 border-green-300 bg-green-50">
            <div className="flex items-start gap-3 mb-4">
              <CheckCircle className="h-6 w-6 text-green-600 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h3 className="font-bold text-lg">SIM Card Found</h3>
                <p className="text-sm text-muted-foreground">Review details and complete sale</p>
              </div>
            </div>
            <div className="space-y-3 mb-6 bg-white p-4 rounded-lg">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Barcode:</span>
                <span className="font-bold">{simCard.barcode}</span>
              </div>
              {simCard.iccid && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ICCID:</span>
                  <span className="font-mono text-sm">{simCard.iccid}</span>
                </div>
              )}
              {simCard.batch_number && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Batch:</span>
                  <span>{simCard.batch_number}</span>
                </div>
              )}
              {simCard.expiry_date && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Expiry:</span>
                  <span>{new Date(simCard.expiry_date).toLocaleDateString()}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t">
                <span className="text-muted-foreground">Status:</span>
                <span className={`font-bold ${simCard.status === "sold" ? "text-red-600" : "text-green-600"}`}>
                  {simCard.status === "sold" ? "SOLD" : "AVAILABLE"}
                </span>
              </div>
            </div>
            
            {simCard.status !== "sold" ? (
              <>
                <Button 
                  onClick={handleCompleteSale} 
                  className="w-full bg-green-600 hover:bg-green-700 text-lg h-14 mb-3" 
                  size="lg"
                >
                  <CheckCircle className="h-5 w-5 mr-2" />
                  Complete Sale
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setScannedBarcode("");
                    setSimCard(null);
                  }}
                  className="w-full"
                >
                  Scan Another
                </Button>
              </>
            ) : (
              <Button 
                variant="outline" 
                onClick={() => {
                  setScannedBarcode("");
                  setSimCard(null);
                }}
                className="w-full"
              >
                Scan Another SIM
              </Button>
            )}
          </Card>
        )}
      </div>

      {/* Floating Scan Button */}
      {scannedBarcode && !showScanner && (
        <Button 
          onClick={() => setShowScanner(true)} 
          size="lg" 
          className="fixed bottom-6 right-6 h-16 w-16 rounded-full shadow-xl bg-green-600 hover:bg-green-700 z-30"
        >
          <ScanBarcode className="h-7 w-7" />
        </Button>
      )}

      {showScanner && (
        <BarcodeScanner 
          onScan={handleBarcodeScanned} 
          onClose={() => setShowScanner(false)} 
        />
      )}
    </div>
  );
};

export default SimSale;
