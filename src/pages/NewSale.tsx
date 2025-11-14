import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import BarcodeScanner from "@/components/BarcodeScanner";

// Import new components
import { SaleHeader } from "@/components/sales/SaleHeader";
import { SaleCart } from "@/components/sales/SaleCart";
import { AccessoryBrowser } from "@/components/sales/AccessoryBrowser";
import { PhoneBrowser } from "@/components/sales/PhoneBrowser";
import { SimFlow } from "@/components/sales/SimFlow";
import { SimBrowser } from "@/components/sales/SimBrowser";
import { AirtimeBrowser } from "@/components/sales/AirtimeBrowser";

// Import custom hooks
import { useSaleData } from "@/components/sales/hooks/useSaleData";
import { useSaleCart } from "@/components/sales/hooks/useSaleCart";
import { useSimScanner } from "@/components/sales/hooks/useSimScanner";

type SaleMode = "accessory" | "sim" | "phone" | "airtime";

const NewSale = () => {
  const navigate = useNavigate();
  const { user, userShopId, userRole, agentMode } = useAuth();
  const { toast } = useToast();

  // UI State
  const [saleMode, setSaleMode] = useState<SaleMode>(
    agentMode === 'field' ? 'sim' : 'accessory'
  );
  const [selectedShopId, setSelectedShopId] = useState<string>(userShopId || "");
  const [cartOpen, setCartOpen] = useState(false);
  const [showAccessoryScanner, setShowAccessoryScanner] = useState(false);
  const [showPhoneScanner, setShowPhoneScanner] = useState(false);
  const [showSimBrowser, setShowSimBrowser] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync selectedShopId when userShopId loads (fixes pull-to-refresh for agents)
  useEffect(() => {
    if (userShopId && !selectedShopId) {
      setSelectedShopId(userShopId);
    }
  }, [userShopId, selectedShopId]);

  // Data fetching hook
  const {
    inventory,
    phones,
    sims,
    shops,
    categories,
    shopCurrency,
    agentAllocations,
    loading,
    fetchShops,
    refetch,
  } = useSaleData(selectedShopId, agentMode, user?.id);

  // Cart management hook
  const {
    items,
    paymentMethod,
    notes,
    totalItems,
    setPaymentMethod,
    setNotes,
    addInventoryItem,
    addPhone,
    addSim,
    updateQuantity,
    removeItem,
    calculateTotal,
    calculateSavings,
    clearCart,
  } = useSaleCart();

  // SIM scanner hook
  const {
    showScanner: showSimScanner,
    setShowScanner: setShowSimScanner,
    scannerKey,
    scannedBarcode,
    lookingUp,
    simCard,
    isNewSim,
    simPrice,
    newSim,
    setNewSim,
    handleBarcodeScanned: handleSimBarcodeScanned,
    registerSim,
    reopenScanner,
  } = useSimScanner(selectedShopId, user?.id);

  // Load shops on mount for admin/manager
  useEffect(() => {
    if (userRole === "admin" || userRole === "manager") {
      fetchShops();
    }
  }, [userRole, fetchShops]);

  // Handle accessory barcode scanning
  const handleAccessoryBarcodeScanned = (barcode: string) => {
    const item = inventory.find((i) => i.barcode === barcode);
    if (item) {
      addInventoryItem(item);
      setShowAccessoryScanner(false);
      toast({ title: "Item added", description: item.item_name });
    } else {
      toast({ 
        title: "Not found", 
        description: "Barcode not in inventory", 
        variant: "destructive" 
      });
    }
  };

  // Handle phone barcode scanning
  const handlePhoneBarcodeScanned = (barcode: string) => {
    const phone = phones.find(p => 
      p.barcode === barcode || 
      p.imei === barcode ||
      p.serial_number === barcode
    );
    
    if (phone) {
      const price = phone.has_promotion 
        ? (phone.promotional_price || phone.selling_price)
        : phone.selling_price;
      
      addPhone(phone, price);
      toast({
        title: "Phone added",
        description: `${phone.model || phone.product_master_catalog?.name} added to cart`,
      });
      setShowPhoneScanner(false);
    } else {
      toast({
        title: "Phone not found",
        description: `No phone with barcode "${barcode}" found in inventory`,
        variant: "destructive",
      });
    }
  };

  // Submit sale
  const handleSubmit = async () => {
    if (items.length === 0) {
      toast({ title: "Error", description: "Cart is empty", variant: "destructive" });
      return;
    }

    if (!selectedShopId) {
      toast({ title: "Error", description: "No shop selected", variant: "destructive" });
      return;
    }

    if (isSubmitting) return; // Guard against multiple clicks

    setIsSubmitting(true);
    toast({ title: "Processing sale...", description: "Please wait" });

    try {
      const formattedItems = items.map((item) => ({
        item_type: item.itemType,
        item_name: item.name,
        inventory_id: item.inventoryId || null,
        phone_id: item.phoneId || null,
        sim_card_id: item.simCardId || null,
        quantity: item.quantity,
        price: item.price,
        barcode: item.barcode || null,
      }));

      const { data, error } = await supabase.functions.invoke("process-sale", {
        body: {
          shop_id: selectedShopId,
          items: formattedItems,
          payment_method: paymentMethod,
          notes: notes || null,
          agent_mode: agentMode,
        },
      });

      if (error) throw error;

      if (data?.success) {
        toast({ 
          title: "Success", 
          description: `Sale completed: ${shopCurrency} ${data.sale.total_amount.toFixed(2)}` 
        });
        clearCart();
        refetch();
        navigate("/sales");
      }
    } catch (err: any) {
      console.error("Sale submission error:", err);
      toast({
        title: "Error",
        description: err.message || "Failed to process sale",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Show loading until shop is selected (for agents/shop managers)
  if (!selectedShopId && (userRole === 'agent' || userRole === 'shop_manager')) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading shop data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <SaleHeader
        saleMode={saleMode}
        onModeChange={setSaleMode}
        shops={shops}
        selectedShop={selectedShopId}
        onShopChange={setSelectedShopId}
        cartItemCount={totalItems}
        onCartOpen={() => setCartOpen(true)}
        onBack={() => navigate("/dashboard")}
        userRole={userRole}
        agentMode={agentMode}
      />

      {/* Accessory Scanner */}
      {showAccessoryScanner && (
        <BarcodeScanner
          onScan={handleAccessoryBarcodeScanned}
          onClose={() => setShowAccessoryScanner(false)}
        />
      )}

      {/* Phone Scanner */}
      {showPhoneScanner && (
        <BarcodeScanner
          onScan={handlePhoneBarcodeScanned}
          onClose={() => setShowPhoneScanner(false)}
        />
      )}

      {/* Content based on sale mode */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      ) : (
        <>
          {saleMode === "accessory" && (
            <AccessoryBrowser
              inventory={inventory}
              categories={categories}
              currency={shopCurrency}
              onAddToCart={(item) => {
                addInventoryItem(item);
                toast({ title: "Added", description: item.item_name });
              }}
              onOpenScanner={() => setShowAccessoryScanner(true)}
            />
          )}

          {saleMode === "phone" && (
            <PhoneBrowser
              phones={phones}
              currency={shopCurrency}
              categories={categories}
              onAddToCart={(phone, price) => {
                addPhone(phone, price);
                toast({ 
                  title: "Added", 
                  description: phone.product_master_catalog?.name || phone.model 
                });
              }}
              onOpenScanner={() => setShowPhoneScanner(true)}
            />
          )}

          {saleMode === "sim" && (
            <SimFlow
              showScanner={showSimScanner}
              scannerKey={scannerKey}
              scannedBarcode={scannedBarcode}
              lookingUp={lookingUp}
              simCard={simCard}
              isNewSim={isNewSim}
              simPrice={simPrice}
              newSim={newSim}
              availableSims={sims}
              currency={shopCurrency}
              agentMode={agentMode}
              onOpenScanner={() => setShowSimScanner(true)}
              onCloseScanner={() => setShowSimScanner(false)}
              onBarcodeScanned={handleSimBarcodeScanned}
              onNewSimChange={(field, value) => 
                setNewSim((prev) => ({ ...prev, [field]: value }))
              }
              onRegisterSim={registerSim}
              onAddToCart={(sim, price) => {
                addSim(sim, price);
                toast({ title: "Added", description: sim.item_name || "SIM Card" });
              }}
              onReopenScanner={reopenScanner}
              onShowSimBrowser={() => setShowSimBrowser(true)}
            />
          )}

          {saleMode === "airtime" && (
            <AirtimeBrowser
              inventory={inventory}
              currency={shopCurrency}
              onAddToCart={(item) => {
                addInventoryItem(item);
                toast({ title: "Added", description: item.item_name });
              }}
            />
          )}
        </>
      )}

      {/* SIM Browser */}
      {showSimBrowser && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-auto">
            <SimBrowser
              sims={sims}
              currency={shopCurrency}
              simPrice={simPrice}
              agentMode={agentMode}
              onAddToCart={(sim, price) => {
                addSim(sim, price);
                toast({ title: "Added", description: sim.item_name || "SIM Card" });
                setShowSimBrowser(false);
              }}
              onClose={() => setShowSimBrowser(false)}
            />
          </div>
        </div>
      )}

      {/* Cart */}
      <SaleCart
        open={cartOpen}
        onOpenChange={setCartOpen}
        items={items}
        currency={shopCurrency}
        paymentMethod={paymentMethod}
        notes={notes}
        onPaymentMethodChange={setPaymentMethod}
        onNotesChange={setNotes}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        totalAmount={calculateTotal()}
        totalSavings={calculateSavings()}
      />
    </div>
  );
};

export default NewSale;
