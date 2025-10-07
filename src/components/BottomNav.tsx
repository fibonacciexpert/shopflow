import { Link, useLocation } from "react-router-dom";
import { Home, ShoppingCart, Package, BarChart3, Smartphone } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const BottomNav = () => {
  const location = useLocation();
  const { userRole } = useAuth();

  const navItems = [
    { path: "/dashboard", icon: Home, label: "Home", roles: ["admin", "manager", "shop_manager", "agent"] },
    { path: "/sales/new", icon: ShoppingCart, label: "Sell", roles: ["agent", "shop_manager"] },
    { path: "/sim-sale", icon: Smartphone, label: "SIM", roles: ["agent", "shop_manager"], primary: true },
    { path: "/sales", icon: Package, label: "Sales", roles: ["admin", "manager", "shop_manager", "agent"] },
    { path: "/reports", icon: BarChart3, label: "Reports", roles: ["admin", "manager", "shop_manager", "agent"] },
  ];

  const filteredItems = navItems.filter((item) => 
    item.roles.includes(userRole || "")
  );

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-card md:hidden">
      <div className="flex items-center justify-around h-16">
        {filteredItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center justify-center flex-1 h-full transition-colors",
                isActive 
                  ? "text-primary" 
                  : "text-muted-foreground hover:text-foreground",
                item.primary && "scale-110"
              )}
            >
              <Icon className={cn(
                "h-5 w-5 mb-1",
                item.primary && "h-6 w-6"
              )} />
              <span className="text-xs font-medium">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
