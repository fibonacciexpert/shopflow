import { createContext, useContext, useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  userRole: string | null;
  userShopId: string | null;
  agentMode: string | null;
  refreshAgentMode: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, fullName: string, phone: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userShopId, setUserShopId] = useState<string | null>(null);
  const [agentMode, setAgentMode] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          // Fetch user role and shop_id after state update
          setTimeout(() => {
            fetchUserData(session.user.id);
          }, 0);
        } else {
          setUserRole(null);
          setUserShopId(null);
          setAgentMode(null);
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchUserData(session.user.id);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserData = async (userId: string) => {
    try {
      // Get user roles (fetch all, prioritize highest)
      const { data: rolesData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);

      if (rolesData && rolesData.length > 0) {
        // Prioritize: admin > manager > shop_manager > agent
        const rolePriority: Record<string, number> = { admin: 4, manager: 3, shop_manager: 2, agent: 1 };
        const sortedRoles = rolesData.sort((a, b) => (rolePriority[b.role] || 0) - (rolePriority[a.role] || 0));
        setUserRole(sortedRoles[0].role);
      }

      // Get user shop_id and agent_mode
      const { data: profileData } = await supabase
        .from("profiles")
        .select("shop_id, agent_mode, status")
        .eq("id", userId)
        .maybeSingle();

      if (profileData) {
        // Check if user is inactive
        if (profileData.status === "inactive") {
          await supabase.auth.signOut();
          navigate("/auth");
          return;
        }
        
        setUserShopId(profileData.shop_id);
        setAgentMode(profileData.agent_mode || 'shop');
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signUp = async (email: string, password: string, fullName: string, phone: string) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName,
          phone: phone,
        },
      },
    });
    return { error };
  };

  const refreshAgentMode = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from("profiles")
      .select("agent_mode")
      .eq("id", user.id)
      .maybeSingle();
    
    if (data) {
      setAgentMode(data.agent_mode || 'shop');
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUserRole(null);
    setUserShopId(null);
    setAgentMode(null);
    navigate("/auth");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        userRole,
        userShopId,
        agentMode,
        refreshAgentMode,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
