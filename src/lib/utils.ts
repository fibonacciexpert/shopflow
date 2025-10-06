import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currencyCode: string = "KES"): string {
  const symbols: Record<string, string> = {
    KES: "KSh",
    USD: "$",
    EUR: "€",
    GBP: "£",
  };
  
  const symbol = symbols[currencyCode] || currencyCode;
  return `${symbol} ${amount.toFixed(2)}`;
}
