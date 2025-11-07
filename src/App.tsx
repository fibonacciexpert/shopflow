import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Layout from "@/components/Layout";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Sales from "./pages/Sales";
import NewSale from "./pages/NewSale";
import Reports from "./pages/Reports";
import Inventory from "./pages/Inventory";
import PhoneInventory from "./pages/PhoneInventory";
import SimInventory from "./pages/SimInventory";
import LowStockItems from "./pages/LowStockItems";
import Users from "./pages/admin/Users";
import Shops from "./pages/admin/Shops";
import Products from "./pages/admin/Products";
import ProductsGuide from "./pages/admin/ProductsGuide";
import SystemGuide from "./pages/SystemGuide";
import Categories from "./pages/admin/Categories";
import Promotions from "./pages/admin/Promotions";
import Transfers from "./pages/Transfers";
import ActivityMonitor from "./pages/ActivityMonitor";
import AuditLogs from "./pages/AuditLogs";
import Profit from "./pages/reports/Profit";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/sales" element={<ProtectedRoute><Sales /></ProtectedRoute>} />
              <Route path="/sales/new" element={<ProtectedRoute allowedRoles={["admin", "manager", "shop_manager", "agent"]}><NewSale /></ProtectedRoute>} />
              <Route path="/reports" element={<ProtectedRoute allowedRoles={["admin", "manager", "shop_manager", "agent"]}><Reports /></ProtectedRoute>} />
              <Route path="/reports/profit" element={<ProtectedRoute allowedRoles={["admin", "manager", "shop_manager"]}><Profit /></ProtectedRoute>} />
              <Route path="/inventory" element={<ProtectedRoute allowedRoles={["admin", "manager", "shop_manager"]}><Inventory /></ProtectedRoute>} />
              <Route path="/inventory/low-stock" element={<ProtectedRoute allowedRoles={["admin", "manager", "shop_manager"]}><LowStockItems /></ProtectedRoute>} />
              <Route path="/admin/users" element={<ProtectedRoute allowedRoles={["admin", "manager", "shop_manager"]}><Users /></ProtectedRoute>} />
              <Route path="/admin/shops" element={<ProtectedRoute allowedRoles={["admin", "manager"]}><Shops /></ProtectedRoute>} />
              <Route path="/admin/products" element={<ProtectedRoute allowedRoles={["admin", "manager"]}><Products /></ProtectedRoute>} />
              <Route path="/admin/products/guide" element={<ProtectedRoute allowedRoles={["admin", "manager", "shop_manager"]}><ProductsGuide /></ProtectedRoute>} />
              <Route path="/admin/categories" element={<ProtectedRoute allowedRoles={["admin", "manager"]}><Categories /></ProtectedRoute>} />
              <Route path="/admin/promotions" element={<ProtectedRoute allowedRoles={["admin", "manager"]}><Promotions /></ProtectedRoute>} />
              <Route path="/transfers" element={<ProtectedRoute allowedRoles={["admin", "manager", "shop_manager", "agent"]}><Transfers /></ProtectedRoute>} />
              <Route path="/system-guide" element={<ProtectedRoute allowedRoles={["admin", "manager", "shop_manager", "agent"]}><SystemGuide /></ProtectedRoute>} />
              <Route path="/activity" element={<ProtectedRoute allowedRoles={["admin", "manager"]}><ActivityMonitor /></ProtectedRoute>} />
              <Route path="/audit-logs" element={<ProtectedRoute allowedRoles={["admin"]}><AuditLogs /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Layout>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
