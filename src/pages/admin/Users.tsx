import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Edit, Shield, Copy, Key, Eye, EyeOff, Ban, CheckCircle, MoreVertical, Trash2, Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreateAllocationDialog } from "@/components/CreateAllocationDialog";
import { ReconcileAllocationDialog } from "@/components/ReconcileAllocationDialog";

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
  const [newUser, setNewUser] = useState({ email: "", full_name: "", phone: "", role: "agent", shop_id: "none", password: "" });
  const [showPassword, setShowPassword] = useState(false);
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

  // Auto-set shop for shop_managers when dialog opens
  useEffect(() => {
    if (dialogOpen && userRole === 'shop_manager' && userShopId) {
      setNewUser(prev => ({ ...prev, shop_id: userShopId }));
    }
  }, [dialogOpen, userRole, userShopId]);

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

  const generateStrongPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%";
    let password = "";
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewUser({ ...newUser, password });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied", description: "Password copied to clipboard" });
  };

  const handleCreateUser = async () => {
    if (!newUser.email || !newUser.full_name) {
      toast({ title: "Error", description: "Email and name are required", variant: "destructive" });
      return;
    }

    if (!newUser.password || newUser.password.length < 8) {
      toast({ title: "Error", description: "Password must be at least 8 characters", variant: "destructive" });
      return;
    }

    // Shop managers must assign users to their shop
    if (userRole === 'shop_manager' && newUser.shop_id !== userShopId) {
      toast({ title: "Error", description: "You can only create users for your shop", variant: "destructive" });
      return;
    }

    const tempPassword = newUser.password;
    
    try {
      // Get the current session token
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('No active session');
      }

      // Call the edge function to create user
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: {
          email: newUser.email,
          password: tempPassword,
          full_name: newUser.full_name,
          phone: newUser.phone,
          role: newUser.role,
          shop_id: newUser.shop_id,
        },
      });

      if (error) {
        console.error('Edge function error:', error);
        throw error;
      }

      if (!data.success) {
        throw new Error(data.error || 'Failed to create user');
      }

      toast({ 
        title: "User created", 
        description: `Password: ${tempPassword}. Make sure they have saved it!`,
        duration: 10000,
      });

      setDialogOpen(false);
      setNewUser({ email: "", full_name: "", phone: "", role: "agent", shop_id: "none", password: "" });
      setShowPassword(false);
      fetchUsers();
    } catch (error: any) {
      console.error('Error creating user:', error);
      toast({ 
        title: "Error", 
        description: error.message || "Failed to create user", 
        variant: "destructive" 
      });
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

  const handleUpdateUser = async () => {
    if (!editingUser) return;

    // Shop managers cannot change shop allocation
    if (userRole === 'shop_manager' && editingUser.shop_id !== userShopId) {
      toast({ 
        title: "Error", 
        description: "You cannot change shop assignments", 
        variant: "destructive" 
      });
      return;
    }

    try {
      // Check if email changed and user has permission
      const originalUser = users.find(u => u.id === editingUser.id);
      const emailChanged = originalUser?.email !== editingUser.email;

      if (emailChanged) {
        // Only admin and manager can update emails
        if (!['admin', 'manager'].includes(userRole || '')) {
          toast({
            title: "Error",
            description: "Only admin and manager can update emails",
            variant: "destructive"
          });
          return;
        }

        // Call edge function to update email
        const { data, error: emailError } = await supabase.functions.invoke('update-user-email', {
          body: {
            user_id: editingUser.id,
            new_email: editingUser.email,
          },
        });

        if (emailError || !data?.success) {
          throw new Error(data?.error || emailError?.message || 'Failed to update email');
        }

        toast({ title: "Email updated", description: "User email has been updated" });
      }

      // Update profile
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: editingUser.full_name,
          phone: editingUser.phone,
          shop_id: editingUser.shop_id || null,
          status: editingUser.status,
        })
        .eq("id", editingUser.id);

      if (profileError) throw profileError;

      // Update role if changed - use DELETE + INSERT to handle missing records
      if (editingUser.role) {
        const { data: currentUser } = await supabase.auth.getUser();
        
        // Delete existing role
        await supabase
          .from("user_roles")
          .delete()
          .eq("user_id", editingUser.id);

        // Insert new role
        const { error: roleError } = await supabase
          .from("user_roles")
          .insert({
            user_id: editingUser.id,
            role: editingUser.role as any,
            assigned_by: currentUser.user?.id,
            assigned_at: new Date().toISOString()
          });

        if (roleError) throw roleError;
      }

      toast({ title: "Success", description: "User updated successfully" });
      setEditDialogOpen(false);
      setEditingUser(null);
      fetchUsers();
    } catch (error: any) {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to update user", 
        variant: "destructive" 
      });
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;

    try {
      // Delete user roles first
      const { error: roleError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", deletingUser.id);

      if (roleError) throw roleError;

      // Delete profile
      const { error: profileError } = await supabase
        .from("profiles")
        .delete()
        .eq("id", deletingUser.id);

      if (profileError) throw profileError;

      toast({ title: "Success", description: "User deleted successfully" });
      setDeleteDialogOpen(false);
      setDeletingUser(null);
      fetchUsers();
    } catch (error: any) {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to delete user", 
        variant: "destructive" 
      });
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
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            {activeTab === "users" && (
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Add User
              </Button>
            )}
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New User</DialogTitle>
              <DialogDescription>Add a new user to the system</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  placeholder="user@example.com"
                />
              </div>
              <div>
                <Label>Full Name</Label>
                <Input
                  value={newUser.full_name}
                  onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
                  placeholder="John Doe"
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  placeholder="+254700000000"
                />
              </div>
              <div>
                <Label>Password</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type={showPassword ? "text" : "password"}
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      placeholder="Enter password (min 8 chars)"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                  <Button type="button" variant="outline" onClick={generateStrongPassword}>
                    <Key className="h-4 w-4" />
                  </Button>
                  {newUser.password && (
                    <Button type="button" variant="outline" onClick={() => copyToClipboard(newUser.password)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                {newUser.password && (
                  <p className={`text-xs mt-1 ${newUser.password.length >= 8 ? 'text-green-600' : 'text-destructive'}`}>
                    {newUser.password.length >= 8 ? '✓ Strong password' : '✗ Too short (min 8 chars)'}
                  </p>
                )}
              </div>
              <div>
                <Label>Role</Label>
                <Select value={newUser.role} onValueChange={(v) => setNewUser({ ...newUser, role: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {userRole === 'admin' && <SelectItem value="admin">Admin</SelectItem>}
                    {(userRole === 'admin' || userRole === 'manager') && (
                      <SelectItem value="manager">Manager</SelectItem>
                    )}
                    {(userRole === 'admin' || userRole === 'manager') && (
                      <SelectItem value="shop_manager">Shop Manager</SelectItem>
                    )}
                    <SelectItem value="agent">Agent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Assign to Shop {userRole === 'shop_manager' ? '(Required)' : '(Optional)'}</Label>
                <Select 
                  value={newUser.shop_id || (userRole === 'shop_manager' ? userShopId || "none" : "none")} 
                  onValueChange={(v) => setNewUser({ ...newUser, shop_id: v === "none" ? "" : v })}
                  disabled={userRole === 'shop_manager'}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select shop" />
                  </SelectTrigger>
                  <SelectContent>
                    {userRole !== 'shop_manager' && <SelectItem value="none">No shop</SelectItem>}
                    {shops
                      .filter(shop => userRole !== 'shop_manager' || shop.id === userShopId)
                      .map((shop) => (
                        <SelectItem key={shop.id} value={shop.id}>
                          {shop.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleCreateUser} className="w-full">
                Create User
              </Button>
            </div>
          </DialogContent>
        </Dialog>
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

          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Shop</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.full_name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{user.email}</TableCell>
                    <TableCell>{user.phone || "—"}</TableCell>
                    <TableCell>
                      <Badge className={getRoleBadgeColor(user.role || "agent")}>
                        {user.role || "agent"}
                      </Badge>
                    </TableCell>
                    <TableCell>{user.shop_name}</TableCell>
                    <TableCell>
                      <Badge variant={user.status === "active" ? "default" : "secondary"}>
                        {user.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditDialog(user)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit User
                          </DropdownMenuItem>
                          {(userRole === 'admin' || userRole === 'manager') && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                onClick={() => {
                                  setDeletingUser(user);
                                  setDeleteDialogOpen(true);
                                }}
                                className="text-destructive"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete User
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="allocations" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Field Agent Allocations</CardTitle>
                <CardDescription>Manage field agent stock allocations</CardDescription>
              </div>
              <Button onClick={() => setCreateAllocationOpen(true)} className="gap-2">
                <Package className="h-4 w-4" />
                New Allocation
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              ) : allocations.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No allocations found</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Allocation #</TableHead>
                      <TableHead>Agent</TableHead>
                      <TableHead>Shop</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allocations.map((allocation) => (
                      <TableRow key={allocation.id}>
                        <TableCell className="font-mono text-xs">
                          {allocation.allocation_number}
                        </TableCell>
                        <TableCell>
                          {allocation.agent?.full_name}
                          <div className="text-xs text-muted-foreground">
                            {allocation.agent?.phone}
                          </div>
                        </TableCell>
                        <TableCell>{allocation.shop?.name}</TableCell>
                        <TableCell>
                          {new Date(allocation.allocation_date).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {allocation.items?.[0]?.count || 0} items
                        </TableCell>
                        <TableCell>{getStatusBadge(allocation.status)}</TableCell>
                        <TableCell className="text-right">
                          {allocation.status === "active" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openReconcileDialog(allocation.id)}
                            >
                              Reconcile
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Update user information and permissions</DialogDescription>
          </DialogHeader>
          {editingUser && (
            <div className="space-y-4">
              <div>
                <Label>Email {(userRole === 'admin' || userRole === 'manager') && <span className="text-xs text-muted-foreground">(Admin/Manager only)</span>}</Label>
                <Input
                  type="email"
                  value={editingUser.email || ""}
                  onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                  placeholder="user@example.com"
                  disabled={userRole !== 'admin' && userRole !== 'manager'}
                />
              </div>
              <div>
                <Label>Full Name</Label>
                <Input
                  value={editingUser.full_name}
                  onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })}
                  placeholder="John Doe"
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={editingUser.phone || ""}
                  onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                  placeholder="+254700000000"
                />
              </div>
              <div>
                <Label>Role</Label>
                <Select 
                  value={editingUser.role || "agent"} 
                  onValueChange={(v) => setEditingUser({ ...editingUser, role: v as any })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {userRole === 'admin' && <SelectItem value="admin">Admin</SelectItem>}
                    {(userRole === 'admin' || userRole === 'manager') && (
                      <SelectItem value="manager">Manager</SelectItem>
                    )}
                    {(userRole === 'admin' || userRole === 'manager') && (
                      <SelectItem value="shop_manager">Shop Manager</SelectItem>
                    )}
                    <SelectItem value="agent">Agent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Assign to Shop</Label>
                <Select 
                  value={editingUser.shop_id || "none"} 
                  onValueChange={(v) => setEditingUser({ ...editingUser, shop_id: v === "none" ? null : v })}
                  disabled={userRole === 'shop_manager'}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select shop" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No shop</SelectItem>
                    {shops.map((shop) => (
                      <SelectItem key={shop.id} value={shop.id}>
                        {shop.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select 
                  value={editingUser.status} 
                  onValueChange={(v) => setEditingUser({ ...editingUser, status: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleUpdateUser} className="w-full">
                Update User
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {deletingUser?.full_name}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
