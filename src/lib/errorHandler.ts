export const translateDatabaseError = (error: any): string => {
  const message = error?.message || error?.toString() || "An error occurred";
  
  // Foreign key constraint violations
  if (message.includes("foreign key constraint")) {
    if (message.includes("stock_distribution_items")) {
      return "This item has distribution history and cannot be deleted.";
    }
    if (message.includes("sales_items")) {
      return "This item has sales history and cannot be deleted.";
    }
    if (message.includes("agent_allocation_items")) {
      return "This item is allocated to agents and cannot be deleted.";
    }
    return "This item is referenced by other records and cannot be deleted.";
  }
  
  // Unique constraint violations
  if (message.includes("duplicate key") || message.includes("unique constraint")) {
    if (message.includes("barcode")) {
      return "This barcode already exists in the system.";
    }
    if (message.includes("imei")) {
      return "This IMEI number is already registered.";
    }
    if (message.includes("iccid")) {
      return "This ICCID is already registered.";
    }
    return "This record already exists in the system.";
  }
  
  // Row Level Security
  if (message.includes("row-level security") || message.includes("policy")) {
    return "You don't have permission to perform this action.";
  }
  
  // Connection errors
  if (message.includes("network") || message.includes("connection")) {
    return "Network connection error. Please check your internet connection.";
  }
  
  // Default: Return a generic user-friendly message
  return "Unable to complete this action. Please try again or contact support.";
};

// Usage wrapper for toast notifications
export const handleDatabaseError = (error: any) => {
  return {
    title: "Error",
    description: translateDatabaseError(error),
    variant: "destructive" as const
  };
};
