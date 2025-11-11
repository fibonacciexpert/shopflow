import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreateAllocationDialog } from "@/components/CreateAllocationDialog";
import { ReconcileAllocationDialog } from "@/components/ReconcileAllocationDialog";
import { UserTable } from "@/components/users/UserTable";
import { CreateUserDialog } from "@/components/users/CreateUserDialog";
import { EditUserDialog } from "@/components/users/EditUserDialog";
import { DeleteUserDialog } from "@/components/users/DeleteUserDialog";
import { AllocationsTab } from "@/components/users/AllocationsTab";

interface User {
  id: string;
  full_name: string;
  phone: string;
  shop_id: string | null;
  status: string;
  role?: string;
  shop_name?: string;
  email: string;
}

const Users = () => {
  const { userRole, userShopId } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [shops, setShops] = useState<any[]>([]);
  const { toast } = useToast();
  
  // Allocations state
  const [activeTab, setActiveTab] = useState("users");
  const [allocations, setAllocations] = useState<any[]>([]);
  const [createAllocationOpen, setCreateAllocationOpen] = useState(false);
  const [reconcileAllocationOpen, setReconcileAllocationOpen] = useState(false);
  const [selectedAllocationId, setSelectedAllocationId] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
    fetchShops();
    if (activeTab === "allocations") {
      fetchAllocations();
    }
  }, [activeTab]);


  const fetchShops = async () => {
    let query = supabase.from("shops").select("id, name, is_test_shop").eq("status", "active");
    
    // Non-admins cannot see test shops
    if (userRole !== "admin") {
      query = query.eq("is_test_shop", false);
    }
    
    const { data } = await query;
    if (data) setShops(data);
  };

  const fetchAllocations = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("agent_allocations")
        .select("*")
        .order("allocation_date", { ascending: false });

      // Shop managers only see allocations for their shop
      if (userRole === "shop_manager" && userShopId) {
        query = query.eq("shop_id", userShopId);
      }

      const { data: allocationsData, error } = await query;

      if (error) throw error;
      if (!allocationsData) {
        setAllocations([]);
        setLoading(false);
        return;
      }

      // Fetch agent details
      const agentIds = [...new Set(allocationsData.map(a => a.agent_id).filter(Boolean))];
      const { data: agentsData } = await supabase
        .from("profiles")
        .select("id, full_name, phone")
        .in("id", agentIds);

      const agentMap = new Map(agentsData?.map(a => [a.id, { full_name: a.full_name, phone: a.phone }]) || []);

      // Fetch shop names
      const shopIds = [...new Set(allocationsData.map(a => a.shop_id).filter(Boolean))];
      const { data: shopsData } = await supabase
        .from("shops")
        .select("id, name")
        .in("id", shopIds);

      const shopMap = new Map(shopsData?.map(s => [s.id, { name: s.name }]) || []);

      // Fetch item counts
      const allocationIds = allocationsData.map(a => a.id);
      const { data: itemsData } = await supabase
        .from("agent_allocation_items")
        .select("allocation_id")
        .in("allocation_id", allocationIds);

      const itemCountMap = new Map();
      itemsData?.forEach(item => {
        const count = itemCountMap.get(item.allocation_id) || 0;
        itemCountMap.set(item.allocation_id, count + 1);
      });

      // Build final allocations array
      const enrichedAllocations = allocationsData.map(allocation => ({
        ...allocation,
        agent: agentMap.get(allocation.agent_id) || { full_name: "Unknown", phone: "" },
        shop: shopMap.get(allocation.shop_id) || { name: "Unknown" },
        items: [{ count: itemCountMap.get(allocation.id) || 0 }],
      }));

      setAllocations(enrichedAllocations);
    } catch (error: any) {
      console.error("Error fetching allocations:", error);
      toast({
        title: "Error",
        description: "Failed to load allocations",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    
    try {
      let query = supabase
        .from("profiles")
        .select("id, full_name, phone, shop_id, status, email");

      if (userRole === "shop_manager" && userShopId) {
        query = query.eq("shop_id", userShopId);
      }

      const { data: profiles, error } = await query;

      if (error) throw error;
      if (!profiles) {
        setUsers([]);
        setLoading(false);
        return;
      }

      // Fetch shop names and test shop status
      const shopIds = [...new Set(profiles.map(p => p.shop_id).filter(Boolean))];
      const { data: shopsData } = await supabase
        .from("shops")
        .select("id, name, is_test_shop")
        .in("id", shopIds);

      const shopMap = new Map(shopsData?.map(s => [s.id, s.name]) || []);
      const testShopIds = new Set(shopsData?.filter(s => s.is_test_shop).map(s => s.id) || []);

      // Fetch user roles
      const userIds = profiles.map(p => p.id);
      const { data: rolesData } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds);

      const roleMap = new Map(rolesData?.map(r => [r.user_id, r.role]) || []);

      // Build users array - email now comes directly from profiles
      let formattedUsers: User[] = profiles.map((profile: any) => ({
        id: profile.id,
        full_name: profile.full_name,
        phone: profile.phone,
        shop_id: profile.shop_id,
        status: profile.status,
        role: roleMap.get(profile.id) || "agent",
        shop_name: shopMap.get(profile.shop_id) || "—",
        email: profile.email || "—",
      }));

      // Apply role-based filtering
      if (userRole === "shop_manager") {
        // Shop managers: only show users from their shop (excluding admins/managers)
        formattedUsers = formattedUsers.filter(u => 
          u.shop_id === userShopId && 
          !['admin', 'manager'].includes(u.role)
        );
      } else if (userRole === "manager") {
        // Managers: show all except admins and test shop users
        formattedUsers = formattedUsers.filter(u => 
          u.role !== 'admin' && 
          !testShopIds.has(u.shop_id || "")
        );
      } else if (userRole !== "admin") {
        // Non-admins cannot see test shop users
        formattedUsers = formattedUsers.filter(u => !testShopIds.has(u.shop_id || ""));
      }
      // Admins see everyone (no filtering)

      setUsers(formattedUsers);
    } catch (error: any) {
      console.error("Error fetching users:", error);
      toast({ 
        title: "Error", 
        description: "Failed to load users", 
        variant: "destructive" 
      });
    } finally {
      setLoading(false);
    }
  };



  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "admin": return "bg-accent text-accent-foreground";
      case "manager": return "bg-primary text-primary-foreground";
      case "shop_manager": return "bg-secondary text-secondary-foreground";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const openEditDialog = (user: User) => {
    // Email is now available directly from the user object (fetched from profiles table)
    setEditingUser(user);
    setEditDialogOpen(true);
  };


  const openReconcileDialog = (allocationId: string) => {
    setSelectedAllocationId(allocationId);
    setReconcileAllocationOpen(true);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500">Active</Badge>;
      case "reconciled":
        return <Badge className="bg-blue-500">Reconciled</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Cancelled</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };


  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">User Management</h1>
          <p className="text-muted-foreground">Manage users, roles, and field agent allocations</p>
        </div>
        {activeTab === "users" && (
          <Button onClick={() => setDialogOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Add User
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="allocations">Field Agent Allocations</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>All Users</CardTitle>
              <CardDescription>Search and manage user accounts</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, phone, or role..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <UserTable
                users={users}
                search={search}
                loading={loading}
                userRole={userRole}
                onEdit={openEditDialog}
                onDelete={(user) => {
                  setDeletingUser(user);
                  setDeleteDialogOpen(true);
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="allocations" className="mt-6">
          <AllocationsTab
            allocations={allocations}
            loading={loading}
            userRole={userRole}
            userShopId={userShopId}
            onNewAllocation={() => setCreateAllocationOpen(true)}
            onReconcile={openReconcileDialog}
          />
        </TabsContent>
      </Tabs>

      {/* User Management Dialogs */}
      <CreateUserDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSuccess={fetchUsers}
        userRole={userRole}
        userShopId={userShopId}
        shops={shops}
      />

      <EditUserDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        user={editingUser}
        onSuccess={fetchUsers}
        userRole={userRole}
        userShopId={userShopId}
        shops={shops}
      />

      <DeleteUserDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        user={deletingUser}
        onSuccess={fetchUsers}
      />

      {/* Allocation Dialogs */}
      <CreateAllocationDialog
        open={createAllocationOpen}
        onOpenChange={setCreateAllocationOpen}
        shopId={userRole === "shop_manager" ? userShopId || undefined : undefined}
        onSuccess={fetchAllocations}
      />
      
      <ReconcileAllocationDialog
        open={reconcileAllocationOpen}
        onOpenChange={setReconcileAllocationOpen}
        allocationId={selectedAllocationId}
        onSuccess={fetchAllocations}
      />
    </div>
  );
};

export default Users;
