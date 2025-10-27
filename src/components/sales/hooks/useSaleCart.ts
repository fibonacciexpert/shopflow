import { useState, useCallback } from "react";
import { InventoryItem, SimCard } from "./useSaleData";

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
};

export const useSaleCart = () => {
  const [items, setItems] = useState<SaleItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [notes, setNotes] = useState<string>("");

  // Add inventory item (accessory/airtime) to cart
  const addInventoryItem = useCallback((item: InventoryItem) => {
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
    };

    setItems(prev => {
      const existing = prev.find(i => i.inventoryId === item.id);
      if (existing) {
        return prev.map(i => 
          i.inventoryId === item.id 
            ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.price }
            : i
        );
      }
      return [...prev, newItem];
    });
  }, []);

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
      setItems(prev => prev.map(item => 
        item.uid === uid 
          ? { ...item, quantity: newQuantity, subtotal: newQuantity * item.price }
          : item
      ));
    }
  }, []);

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
