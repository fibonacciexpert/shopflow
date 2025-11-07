import { Home, Package, ShoppingCart, Users, Store, Settings, LogOut, BarChart3, Package2, User, ChevronUp, ArrowRightLeft, Activity, FileText, Smartphone, CreditCard, FolderTree, Tag, BookOpen } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import ChangePasswordDialog from "./ChangePasswordDialog";

const AppSidebar = () => {
  const { open } = useSidebar();
  const location = useLocation();
  const { user, userRole, signOut } = useAuth();
  const [profileData, setProfileData] = useState<{ full_name: string; phone: string } | null>(null);
  
  useEffect(() => {
    if (user?.id) {
      supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (data) setProfileData(data);
        });
    }
  }, [user?.id]);
  
  const isActive = (path: string) => location.pathname === path;
  const getNavCls = ({ isActive }: { isActive: boolean }) =>
    isActive 
      ? "bg-sidebar-accent text-sidebar-accent-foreground" 
      : "hover:bg-sidebar-accent/50";

  // Define menu items based on role
  const menuItems = [
    { title: "Dashboard", url: "/dashboard", icon: Home, roles: ["admin", "manager", "shop_manager", "agent"] },
    { title: "New Sale", url: "/sales/new", icon: ShoppingCart, roles: ["admin", "manager", "shop_manager", "agent"] },
    { title: "Sales", url: "/sales", icon: Package, roles: ["admin", "manager", "shop_manager", "agent"] },
    { title: "Reports", url: "/reports", icon: BarChart3, roles: ["admin", "manager", "shop_manager", "agent"] },
    { title: "Inventory", url: "/inventory", icon: Package, roles: ["admin", "manager", "shop_manager"] },
    { title: "Transfers", url: "/transfers", icon: ArrowRightLeft, roles: ["admin", "manager", "shop_manager", "agent"] },
    { title: "Activity", url: "/activity", icon: Activity, roles: ["admin", "manager"] },
    { title: "Users", url: "/admin/users", icon: Users, roles: ["admin", "manager", "shop_manager"] },
    { title: "Shops", url: "/admin/shops", icon: Store, roles: ["admin", "manager"] },
    { title: "Products", url: "/admin/products", icon: Package2, roles: ["admin", "manager"] },
    { title: "Categories", url: "/admin/categories", icon: FolderTree, roles: ["admin", "manager"] },
    { title: "Promotions", url: "/admin/promotions", icon: Tag, roles: ["admin", "manager"] },
    { title: "Audit Logs", url: "/audit-logs", icon: FileText, roles: ["admin"] },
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
                  <NavLink to={item.url} end>
                    {({ isActive }) => (
                      <SidebarMenuButton
                        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                          isActive
                            ? "bg-sidebar-accent text-sidebar-accent-foreground"
                            : "text-sidebar-foreground hover:bg-sidebar-accent/50"
                        }`}
                      >
                        <item.icon className="h-5 w-5" />
                        {open && <span>{item.title}</span>}
                      </SidebarMenuButton>
                    )}
                  </NavLink>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              className="w-full justify-between hover:bg-sidebar-accent"
            >
              <div className="flex items-center gap-2">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground">
                    {profileData?.full_name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
                {open && (
                  <div className="flex flex-col items-start text-left">
                    <span className="text-sm font-medium text-sidebar-foreground">
                      {profileData?.full_name || user?.email?.split("@")[0] || "User"}
                    </span>
                    <span className="text-xs text-sidebar-foreground/60 capitalize">
                      {userRole?.replace("_", " ")}
                    </span>
                  </div>
                )}
              </div>
              {open && <ChevronUp className="h-4 w-4 text-sidebar-foreground/60" />}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0" align="end" side="top">
            <div className="p-4">
              <div className="flex items-start gap-3 mb-3">
                <Avatar className="h-12 w-12 flex-shrink-0">
                  <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                    {profileData?.full_name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="font-medium truncate">{profileData?.full_name || "User"}</span>
                  <span className="text-sm text-muted-foreground break-words">{user?.email}</span>
                  <span className="text-xs text-muted-foreground capitalize mt-1">
                    {userRole?.replace("_", " ")}
                  </span>
                </div>
              </div>
              
              <Separator className="my-3" />
              
              <div className="space-y-2">
                <ChangePasswordDialog />
                <NavLink to="/system-guide">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-start gap-2"
                  >
                    <BookOpen className="h-4 w-4" />
                    System Guide
                  </Button>
                </NavLink>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2"
                  onClick={signOut}
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AppSidebar;
