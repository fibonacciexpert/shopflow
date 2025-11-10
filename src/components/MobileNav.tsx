import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import {
  Home,
  ShoppingCart,
  Package,
  BarChart3,
  Users,
  Store,
  ArrowRightLeft,
  Activity,
  FileText,
  Boxes,
  FolderKanban,
  ListTree,
  Megaphone,
  Eye,
  BookOpen,
} from "lucide-react";

const MobileNav = () => {
  const { userRole } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const menuItems = [
    { path: "/dashboard", icon: Home, label: "Dashboard", roles: ["admin", "manager", "shop_manager"] },
    { path: "/sales/new", icon: ShoppingCart, label: "New Sale", roles: ["admin", "manager", "shop_manager"] },
    { path: "/sales", icon: Package, label: "Sales", roles: ["admin", "manager", "shop_manager"] },
    { path: "/reports", icon: BarChart3, label: "Reports", roles: ["admin", "manager", "shop_manager"] },
    { path: "/reports/profit", icon: BarChart3, label: "Profit Reports", roles: ["admin", "manager"] },
    { path: "/inventory", icon: Boxes, label: "Inventory", roles: ["admin", "manager", "shop_manager"] },
    { path: "/users", icon: Users, label: "Users", roles: ["admin", "manager", "shop_manager"] },
    { path: "/shops", icon: Store, label: "Shops", roles: ["admin", "manager"] },
    { path: "/transfers", icon: ArrowRightLeft, label: "Transfers", roles: ["admin", "manager", "shop_manager"] },
    { path: "/activity-monitor", icon: Activity, label: "Activity Monitor", roles: ["admin", "manager", "shop_manager"] },
    { path: "/audit-logs", icon: FileText, label: "Audit Logs", roles: ["admin"] },
    { path: "/admin/categories", icon: ListTree, label: "Categories", roles: ["admin", "manager"] },
    { path: "/admin/products", icon: FolderKanban, label: "Products", roles: ["admin", "manager"] },
    { path: "/admin/promotions", icon: Megaphone, label: "Promotions", roles: ["admin", "manager", "shop_manager"] },
    { path: "/low-stock", icon: Eye, label: "Low Stock", roles: ["admin", "manager", "shop_manager"] },
    { path: "/system-guide", icon: BookOpen, label: "System Guide", roles: ["admin", "manager", "shop_manager", "agent"] },
  ];

  const filteredItems = menuItems.filter((item) =>
    item.roles.includes(userRole || "")
  );

  const isActive = (path: string) => location.pathname === path;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[280px] sm:w-[320px]">
        <SheetHeader>
          <SheetTitle>Navigation</SheetTitle>
        </SheetHeader>
        <nav className="mt-6 space-y-1">
          {filteredItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                  isActive(item.path)
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
};

export default MobileNav;
