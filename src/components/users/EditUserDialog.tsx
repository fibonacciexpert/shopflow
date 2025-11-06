import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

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

interface Shop {
  id: string;
  name: string;
}

interface EditUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
  onSuccess: () => void;
  userRole: string | null;
  userShopId: string | null;
  shops: Shop[];
}

export const EditUserDialog = ({
  open,
  onOpenChange,
  user,
  onSuccess,
  userRole,
  userShopId,
  shops,
}: EditUserDialogProps) => {
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (user && open) {
      setEditingUser({ ...user });
    }
  }, [user, open]);

  const handleUpdateUser = async () => {
    if (!editingUser) return;

    // Validation: Shop managers cannot change shop
    if (userRole === "shop_manager" && editingUser.shop_id !== userShopId) {
      toast.error("You cannot change shop assignments");
      return;
    }

    // Validation: Shop ID must be valid or null
    if (editingUser.shop_id && editingUser.shop_id !== "none") {
      const shopExists = shops.find((s) => s.id === editingUser.shop_id);
      if (!shopExists) {
        toast.error("Invalid shop selected");
        return;
      }
    }

    setUpdating(true);
    try {
      const originalUser = user;
      const emailChanged = originalUser?.email !== editingUser.email;

      // 1. Update email (if changed and user has permission)
      if (emailChanged) {
        if (!["admin", "manager"].includes(userRole || "")) {
          toast.error("Only admin and manager can update emails");
          setUpdating(false);
          return;
        }

        const { data, error: emailError } = await supabase.functions.invoke("update-user-email", {
          body: {
            user_id: editingUser.id,
            new_email: editingUser.email,
          },
        });

        if (emailError || !data?.success) {
          throw new Error(data?.error || emailError?.message || "Failed to update email");
        }

        toast.success("Email updated");
      }

      // 2. Update profile
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: editingUser.full_name,
          phone: editingUser.phone,
          shop_id: editingUser.shop_id === "none" ? null : editingUser.shop_id,
          status: editingUser.status,
        })
        .eq("id", editingUser.id);

      if (profileError) throw profileError;

      // 3. Update role using UPSERT (handles missing records)
      if (editingUser.role) {
        const { data: currentUser } = await supabase.auth.getUser();

        // First, delete existing roles for this user
        await supabase.from("user_roles").delete().eq("user_id", editingUser.id);

        // Then insert the new role
        const { error: roleError } = await supabase.from("user_roles").insert({
          user_id: editingUser.id,
          role: editingUser.role as any,
          assigned_by: currentUser.user?.id,
          assigned_at: new Date().toISOString(),
        });

        if (roleError) throw roleError;
      }

      // 4. Update password if provided
      if ((editingUser as any).newPassword) {
        const { data, error: passwordError } = await supabase.functions.invoke("update-user-password", {
          body: {
            user_id: editingUser.id,
            new_password: (editingUser as any).newPassword,
          },
        });

        if (passwordError || !data?.success) {
          throw new Error(data?.error || passwordError?.message || "Failed to update password");
        }

        toast.success("Password updated");
      }

      toast.success("User updated successfully");
      onOpenChange(false);
      setEditingUser(null);
      onSuccess();
    } catch (error: any) {
      console.error("Update error:", error);
      toast.error("Failed to update user", {
        description: error.message,
      });
    } finally {
      setUpdating(false);
    }
  };

  if (!editingUser) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit_full_name">Full Name</Label>
            <Input
              id="edit_full_name"
              value={editingUser.full_name}
              onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit_email">Email</Label>
            <Input
              id="edit_email"
              type="email"
              value={editingUser.email}
              onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
              disabled={!["admin", "manager"].includes(userRole || "")}
            />
            {!["admin", "manager"].includes(userRole || "") && (
              <p className="text-xs text-muted-foreground">
                Only admin and manager can update emails
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit_phone">Phone</Label>
            <Input
              id="edit_phone"
              value={editingUser.phone}
              onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit_shop">
              Shop {['admin', 'manager'].includes(editingUser.role || '') ? '' : '*'}
            </Label>
            <Select
              value={editingUser.shop_id || "none"}
              onValueChange={(value) => setEditingUser({ ...editingUser, shop_id: value })}
              disabled={userRole === "shop_manager" || ['admin', 'manager'].includes(editingUser.role || '')}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select shop" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Shop (Manages All)</SelectItem>
                {shops.map((shop) => (
                  <SelectItem key={shop.id} value={shop.id}>
                    {shop.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {['admin', 'manager'].includes(editingUser.role || '') && (
              <p className="text-xs text-muted-foreground">
                Admin/Manager roles manage all shops
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit_role">Role</Label>
            <Select
              value={editingUser.role}
              onValueChange={(value) => setEditingUser({ ...editingUser, role: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="agent">Agent</SelectItem>
                {(userRole === "admin" || userRole === "manager") && (
                  <>
                    <SelectItem value="shop_manager">Shop Manager</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                  </>
                )}
                {userRole === "admin" && <SelectItem value="admin">Admin</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit_status">Status</Label>
            <Select
              value={editingUser.status}
              onValueChange={(value) => setEditingUser({ ...editingUser, status: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {["admin", "manager"].includes(userRole || "") && (
            <div className="space-y-2">
              <Label htmlFor="edit_password">New Password (Optional)</Label>
              <Input
                id="edit_password"
                type="password"
                placeholder="Leave blank to keep current password"
                onChange={(e) => setEditingUser({ ...editingUser, newPassword: e.target.value } as any)}
              />
              <p className="text-xs text-muted-foreground">
                Only fill this if you want to change the user's password
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateUser} disabled={updating}>
              {updating ? "Updating..." : "Update User"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
