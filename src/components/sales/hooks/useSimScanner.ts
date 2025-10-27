import { useState, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { SimCard } from "./useSaleData";

export const useSimScanner = (selectedShopId: string, userId?: string) => {
  const { toast } = useToast();
  const lastScannedRef = useRef<{ barcode: string; time: number } | null>(null);

  const [showScanner, setShowScanner] = useState(false);
  const [scannerKey, setScannerKey] = useState(0);
  const [scannedBarcode, setScannedBarcode] = useState<string>("");
  const [lookingUp, setLookingUp] = useState(false);
  
  const [simCard, setSimCard] = useState<SimCard | null>(null);
  const [isNewSim, setIsNewSim] = useState<boolean>(false);
  const [simPrice, setSimPrice] = useState(0);
  const [simInventoryId, setSimInventoryId] = useState<string | null>(null);
  
  const [newSim, setNewSim] = useState({
    barcode: "",
    item_name: "",
    iccid: "",
    batch_number: "",
    expiry_date: "",
  });

  // Look up SIM by barcode
  const lookupSim = useCallback(async (barcode: string) => {
    if (!selectedShopId) {
      toast({ title: "Error", description: "No shop selected", variant: "destructive" });
      return;
    }

    setLookingUp(true);
    try {
      const { data, error } = await supabase
        .from("sim_cards")
        .select("*")
        .eq("barcode", barcode)
        .eq("shop_id", selectedShopId)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSimCard(data);
        setIsNewSim(false);
        
        // Fetch SIM price
        const { data: invData } = await supabase
          .from("inventory")
          .select("unit_price, master_product_id, product_master_catalog(suggested_price)")
          .eq("shop_id", selectedShopId)
          .eq("product_type", "sim_card")
          .maybeSingle();
        
        const price = invData?.product_master_catalog?.suggested_price 
          || (invData?.unit_price && invData.unit_price > 0 ? invData.unit_price : 50);
        setSimPrice(price);
        
        if (data.status === "sold") {
          toast({ title: "Already Sold", description: "This SIM has already been sold", variant: "destructive" });
        }
      } else {
        setIsNewSim(true);
        setSimCard(null);
        setNewSim((prev) => ({ ...prev, barcode }));
        toast({ title: "New SIM", description: "Register this SIM to continue" });
      }
    } catch (err) {
      console.error("lookupSim error:", err);
      toast({ title: "Error", description: "Failed to lookup SIM", variant: "destructive" });
    } finally {
      setLookingUp(false);
    }
  }, [selectedShopId, toast]);

  // Handle barcode scan
  const handleBarcodeScanned = useCallback(async (barcode: string) => {
    const now = Date.now();
    if (lastScannedRef.current?.barcode === barcode && now - lastScannedRef.current.time < 2000) {
      return;
    }
    lastScannedRef.current = { barcode, time: now };

    setScannedBarcode(barcode);
    setShowScanner(false);
    await lookupSim(barcode);
  }, [lookupSim]);

  // Register new SIM
  const registerSim = useCallback(async () => {
    if (!selectedShopId || !newSim.barcode) {
      toast({ title: "Error", description: "Barcode is required", variant: "destructive" });
      return null;
    }

    try {
      // Check duplicate
      const { data: existing } = await supabase
        .from("sim_cards")
        .select("id, status, item_name")
        .eq("barcode", newSim.barcode)
        .maybeSingle();

      if (existing) {
        toast({
          title: "Duplicate Barcode",
          description: `Already registered as "${existing.item_name}" (${existing.status})`,
          variant: "destructive",
        });
        return null;
      }

      const { data: simData, error: simError } = await supabase
        .from("sim_cards")
        .insert({
          barcode: newSim.barcode,
          item_name: newSim.item_name || null,
          iccid: newSim.iccid || null,
          batch_number: newSim.batch_number || null,
          expiry_date: newSim.expiry_date || null,
          shop_id: selectedShopId,
          status: "in_stock",
          registered_by: userId,
          registered_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (simError) throw simError;

      toast({ title: "Success", description: "SIM registered successfully" });
      return simData;
    } catch (err: any) {
      console.error("registerSim error:", err);
      toast({ 
        title: "Error", 
        description: err.message || "Failed to register SIM", 
        variant: "destructive" 
      });
      return null;
    }
  }, [newSim, selectedShopId, userId, toast]);

  // Reset scanner
  const reopenScanner = useCallback(() => {
    setShowScanner(true);
    setScannedBarcode("");
    setSimCard(null);
    setIsNewSim(false);
    setScannerKey(prev => prev + 1);
    lastScannedRef.current = null;
  }, []);

  return {
    showScanner,
    setShowScanner,
    scannerKey,
    scannedBarcode,
    lookingUp,
    simCard,
    isNewSim,
    simPrice,
    simInventoryId,
    newSim,
    setNewSim,
    handleBarcodeScanned,
    lookupSim,
    registerSim,
    reopenScanner,
  };
};
