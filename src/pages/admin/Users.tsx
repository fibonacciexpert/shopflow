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
    const { data } = await supabase.from("shops").select("id, name").eq("status", "active");
    if (data) setShops(data);
  };

  const fetchAllocations = async () => {
    setLoading(true);
    let query = supabase
      .from("agent_allocations")
      .select(`
        *,
        agent:agent_id(full_name, phone),
        shop:shop_id(name),
        items:agent_allocation_items(count)
      `)
      .order("allocation_date", { ascending: false });

    // Shop managers only see allocations for their shop
    if (userRole === "shop_manager" && userShopId) {
      query = query.eq("shop_id", userShopId);
    }

    const { data } = await query;
    if (data) setAllocations(data);
    setLoading(false);
  };

  const fetchUsers = async () => {
    setLoading(true);
    
    try {
      let query = supabase
        .from("profiles")
        .select(`
          id,
          full_name,
          phone,
          shop_id,
          status,
          shops(name),
          user_roles(role)
        `);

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

      // Fetch emails for all users
      const userIds = profiles.map(p => p.id);
      const emailPromises = userIds.map(async (userId) => {
        const { data } = await supabase.functions.invoke('get-user-email', {
          body: { user_id: userId }
        });
        return { userId, email: data?.email || "—" };
      });

      const emailResults = await Promise.all(emailPromises);
      const emailMap = new Map(emailResults.map(e => [e.userId, e.email]));

      const formattedUsers: User[] = profiles.map((profile: any) => ({
        id: profile.id,
        full_name: profile.full_name,
        phone: profile.phone,
        shop_id: profile.shop_id,
        status: profile.status,
        role: profile.user_roles?.[0]?.role || "agent",
        shop_name: profile.shops?.name || "—",
        email: emailMap.get(profile.id) || "—",
      }));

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


  const filteredUsers = users.filter(
    (u) =>
      u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      u.phone?.includes(search) ||
      u.role?.toLowerCase().includes(search.toLowerCase())
  );

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "admin": return "bg-accent text-accent-foreground";
      case "manager": return "bg-primary text-primary-foreground";
      case "shop_manager": return "bg-secondary text-secondary-foreground";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const openEditDialog = async (user: User) => {
    // Fetch user email from edge function
    try {
      const { data, error } = await supabase.functions.invoke('get-user-email', {
        body: { user_id: user.id },
      });

      if (error || !data?.success) {
        console.error('Failed to fetch email:', error);
        toast({ title: "Warning", description: "Could not load email", variant: "destructive" });
      }

      setEditingUser({
        ...user,
        email: data?.email || "",
      });
      setEditDialogOpen(true);
    } catch (error) {
      console.error('Error fetching email:', error);
      setEditingUser(user);
      setEditDialogOpen(true);
    }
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
                users={filteredUsers}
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
