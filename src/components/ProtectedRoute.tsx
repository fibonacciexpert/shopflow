import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

export const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  const { user, loading, userRole } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
    }
    
    if (!loading && user && allowedRoles && userRole && !allowedRoles.includes(userRole)) {
      navigate("/dashboard");
    }
    
    // Check user status periodically
    const checkUserStatus = async () => {
      if (!user) return;
      
      const { data } = await supabase
        .from("profiles")
        .select("status")
        .eq("id", user.id)
        .single();
      
      if (data?.status === "inactive") {
        await supabase.auth.signOut();
        navigate("/auth");
      }
    };
    
    if (user) {
      checkUserStatus();
      // Check status every 30 seconds
      const interval = setInterval(checkUserStatus, 30000);
      return () => clearInterval(interval);
    }
  }, [user, loading, navigate, allowedRoles, userRole]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (allowedRoles && userRole && !allowedRoles.includes(userRole)) {
    return null;
  }

  return <>{children}</>;
};
