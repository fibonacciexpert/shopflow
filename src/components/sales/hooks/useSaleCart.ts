import { useState, useCallback } from "react";
import { InventoryItem, SimCard } from "./useSaleData";
import { useToast } from "@/hooks/use-toast";

export type SaleItem = {
  uid: string;
  inventoryId?: string;
  phoneId?: string;
  simCardId?: string;
  itemType: "accessory" | "phone" | "sim" | "airtime";
  name: string;
  quantity: number;
  price: number;
  originalPrice?: number;
  wasPromotional?: boolean;
  subtotal: number;
  imei?: string;
  barcode?: string;
  costPrice?: number;
  stock_quantity?: number;
};

export const useSaleCart = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<SaleItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [notes, setNotes] = useState<string>("");

  // Add inventory item (accessory/airtime) to cart
  const addInventoryItem = useCallback((item: InventoryItem) => {
    // Check existing quantity in cart
    const existingItem = items.find(i => i.inventoryId === item.id);
    const currentCartQty = existingItem ? existingItem.quantity : 0;
    
    // Validate against available stock
    if (currentCartQty + 1 > item.stock_quantity) {
      toast({
        title: "Insufficient Stock",
        description: `Only ${item.stock_quantity} available for "${item.item_name}"`,
        variant: "destructive"
      });
      return;
    }

    const price = item.has_promotion && item.promotional_price 
      ? item.promotional_price 
      : item.unit_price;

    const newItem: SaleItem = {
      uid: `inv-${item.id}-${Date.now()}`,
      inventoryId: item.id,
      itemType: (item.product_type as any) || "accessory",
      name: item.item_name,
      quantity: 1,
      price: price,
      originalPrice: item.has_promotion ? item.unit_price : undefined,
      wasPromotional: item.has_promotion || false,
      subtotal: price,
      barcode: item.barcode || undefined,
      stock_quantity: item.stock_quantity,
    };

    setItems(prev => {
      const existing = prev.find(i => i.inventoryId === item.id);
      if (existing) {
        // Check if we can increment
        if (existing.quantity + 1 > item.stock_quantity) {
          toast({
            title: "Insufficient Stock",
            description: `Only ${item.stock_quantity} available`,
            variant: "destructive"
          });
          return prev;
        }
        return prev.map(i => 
          i.inventoryId === item.id 
            ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.price }
            : i
        );
      }
      return [...prev, newItem];
    });
  }, [items, toast]);

  // Add phone to cart
  const addPhone = useCallback((phone: any, price: number) => {
    const newItem: SaleItem = {
      uid: `phone-${phone.id}-${Date.now()}`,
      phoneId: phone.id,
      itemType: "phone",
      name: phone.product_master_catalog?.name || phone.model || "Phone",
      quantity: 1,
      price: price,
      subtotal: price,
      imei: phone.imei,
    };

    setItems(prev => [...prev, newItem]);
  }, []);

  // Add SIM to cart
  const addSim = useCallback((sim: SimCard, price: number) => {
    const newItem: SaleItem = {
      uid: `sim-${sim.id}-${Date.now()}`,
      simCardId: sim.id,
      itemType: "sim",
      name: sim.item_name || "SIM Card",
      quantity: 1,
      price: price,
      subtotal: price,
      barcode: sim.barcode,
    };

    setItems(prev => [...prev, newItem]);
  }, []);

  // Update item quantity
  const updateQuantity = useCallback((uid: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      setItems(prev => prev.filter(item => item.uid !== uid));
    } else {
      setItems(prev => prev.map(item => {
        if (item.uid === uid) {
          // Validate against stock if available
          if (item.stock_quantity && newQuantity > item.stock_quantity) {
            toast({
              title: "Insufficient Stock",
              description: `Only ${item.stock_quantity} available`,
              variant: "destructive"
            });
            return item;
          }
          return { ...item, quantity: newQuantity, subtotal: newQuantity * item.price };
        }
        return item;
      }));
    }
  }, [toast]);

  // Remove item from cart
  const removeItem = useCallback((uid: string) => {
    setItems(prev => prev.filter(item => item.uid !== uid));
  }, []);

  // Calculate totals
  const calculateTotal = useCallback(() => {
    return items.reduce((sum, item) => sum + item.subtotal, 0);
  }, [items]);

  const calculateSavings = useCallback(() => {
    return items.reduce((sum, item) => {
      if (item.wasPromotional && item.originalPrice) {
        return sum + ((item.originalPrice - item.price) * item.quantity);
      }
      return sum;
    }, 0);
  }, [items]);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  // Clear cart
  const clearCart = useCallback(() => {
    setItems([]);
    setPaymentMethod("cash");
    setNotes("");
  }, []);

  return {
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
  };
};
