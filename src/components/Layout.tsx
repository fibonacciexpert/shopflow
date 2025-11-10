import { ReactNode } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import AppSidebar from "./AppSidebar";
import BottomNav from "./BottomNav";
import MobileNav from "./MobileNav";
import { useAuth } from "@/hooks/useAuth";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { User, LogOut, Key, BookOpen } from "lucide-react";
import ChangePasswordDialog from "@/components/ChangePasswordDialog";
import { useNavigate } from "react-router-dom";

interface LayoutProps {
  children: ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const { user, userRole, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate("/auth");
  };

  if (!user) {
    return <main className="flex-1 p-4 md:p-6">{children}</main>;
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        {/* Desktop sidebar */}
        <AppSidebar />
        
        <div className="flex flex-1 flex-col">
          {/* Desktop header */}
          {user && (
            <header className="sticky top-0 z-10 hidden md:flex h-14 items-center border-b bg-background px-4">
              <SidebarTrigger />
            </header>
          )}
          
          {/* Mobile header */}
          {user && (
            <header className="sticky top-0 z-10 flex md:hidden h-14 items-center justify-between border-b bg-background px-4">
              <div className="flex items-center gap-2">
                {userRole && ["admin", "manager", "shop_manager"].includes(userRole) && <MobileNav />}
                <h1 className="text-lg font-semibold">ShopFlow</h1>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-9 w-9">
                    <User className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <ChangePasswordDialog />
                  <DropdownMenuItem onClick={() => navigate("/system-guide")}>
                    <BookOpen className="mr-2 h-4 w-4" />
                    System Guide
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </header>
          )}
          
          <main className="flex-1 p-4 md:p-6 pb-20 md:pb-6">
            {children}
          </main>

          {/* Mobile bottom navigation */}
          {user && <BottomNav />}
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Layout;
