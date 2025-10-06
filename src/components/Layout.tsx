import { ReactNode } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import AppSidebar from "./AppSidebar";
import BottomNav from "./BottomNav";
import { useAuth } from "@/hooks/useAuth";

interface LayoutProps {
  children: ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const { user } = useAuth();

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
            <header className="sticky top-0 z-10 flex md:hidden h-14 items-center border-b bg-background px-4">
              <h1 className="text-lg font-semibold">ShopFlow</h1>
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
