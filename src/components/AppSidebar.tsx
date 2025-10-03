import { Home, Package, ShoppingCart, Users, Store, FileText, Settings, LogOut, BarChart3 } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

const AppSidebar = () => {
  const { open } = useSidebar();
  const location = useLocation();
  const { userRole, signOut } = useAuth();
  
  const isActive = (path: string) => location.pathname === path;
  const getNavCls = ({ isActive }: { isActive: boolean }) =>
    isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/50";

  // Define menu items based on role
  const menuItems = [
    { title: "Dashboard", url: "/dashboard", icon: Home, roles: ["admin", "manager", "shop_manager", "agent"] },
    { title: "Sales", url: "/sales", icon: ShoppingCart, roles: ["admin", "manager", "shop_manager", "agent"] },
    { title: "Inventory", url: "/inventory", icon: Package, roles: ["admin", "manager", "shop_manager"] },
    { title: "Shops", url: "/shops", icon: Store, roles: ["admin", "manager"] },
    { title: "Users", url: "/users", icon: Users, roles: ["admin", "manager"] },
    { title: "Transfers", url: "/transfers", icon: FileText, roles: ["admin", "manager", "shop_manager"] },
    { title: "Reports", url: "/reports", icon: BarChart3, roles: ["admin", "manager", "shop_manager"] },
    { title: "Settings", url: "/settings", icon: Settings, roles: ["admin"] },
  ];

  const filteredItems = menuItems.filter(item => 
    userRole && item.roles.includes(userRole)
  );

  return (
    <Sidebar className={open ? "w-60" : "w-14"}>
      <SidebarHeader className="border-b border-sidebar-border p-4">
        {open && (
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary">
              <Store className="h-5 w-5 text-sidebar-primary-foreground" />
            </div>
            <span className="text-lg font-semibold text-sidebar-foreground">ShopFlow</span>
          </div>
        )}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          {open && <SidebarGroupLabel>Menu</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink to={item.url} end className={getNavCls}>
                      <item.icon className="h-5 w-5" />
                      {open && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <Button
          variant="ghost"
          className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent"
          onClick={signOut}
        >
          <LogOut className="h-5 w-5" />
          {open && <span className="ml-2">Logout</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AppSidebar;
