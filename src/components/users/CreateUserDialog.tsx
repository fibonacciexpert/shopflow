import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Copy } from "lucide-react";

interface Shop {
  id: string;
  name: string;
}

interface CreateUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  userRole: string | null;
  userShopId: string | null;
  shops: Shop[];
}

const generateStrongPassword = () => {
  const length = 12;
  const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
  let password = "";
  for (let i = 0; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return password;
};

const copyToClipboard = async (text: string, label: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  } catch (err) {
    toast.error(`Failed to copy ${label}`);
  }
};

export const CreateUserDialog = ({
  open,
  onOpenChange,
  onSuccess,
  userRole,
  userShopId,
  shops,
}: CreateUserDialogProps) => {
  const [newUser, setNewUser] = useState({
    full_name: "",
    email: "",
    phone: "",
    shop_id: userRole === "shop_manager" ? userShopId || "" : "",
    role: "agent",
    password: generateStrongPassword(),
  });
  const [creating, setCreating] = useState(false);

  const handleCreateUser = async () => {
    // Admin/Manager roles don't require shop assignment
    const requiresShop = !['admin', 'manager'].includes(newUser.role);
    
    if (!newUser.full_name || !newUser.email || (requiresShop && !newUser.shop_id)) {
      toast.error("Please fill in all required fields");
      return;
    }

    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-user", {
        body: {
          email: newUser.email,
          password: newUser.password,
          full_name: newUser.full_name,
          phone: newUser.phone,
          shop_id: ['admin', 'manager'].includes(newUser.role) ? null : newUser.shop_id,
          role: newUser.role,
        },
      });

      if (error) throw error;

      if (data?.error) {
        throw new Error(data.error);
      }

      toast.success("User created successfully", {
        description: `Email: ${newUser.email}, Password: ${newUser.password}`,
        duration: 10000,
      });

      onOpenChange(false);
      setNewUser({
        full_name: "",
        email: "",
        phone: "",
        shop_id: userRole === "shop_manager" ? userShopId || "" : "",
        role: "agent",
        password: generateStrongPassword(),
      });
      onSuccess();
    } catch (error: any) {
      console.error("Error creating user:", error);
      toast.error("Failed to create user", {
        description: error.message,
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create New User</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="full_name">Full Name *</Label>
            <Input
              id="full_name"
              value={newUser.full_name}
              onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
              placeholder="Enter full name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              placeholder="user@example.com"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={newUser.phone}
              onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
              placeholder="+254..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="shop">
              Shop {['admin', 'manager'].includes(newUser.role) ? '' : '*'}
            </Label>
            <Select
              value={newUser.shop_id || "none"}
              onValueChange={(value) => setNewUser({ ...newUser, shop_id: value === "none" ? "" : value })}
              disabled={userRole === "shop_manager" || ['admin', 'manager'].includes(newUser.role)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select shop" />
              </SelectTrigger>
              <SelectContent>
                {['admin', 'manager'].includes(newUser.role) && (
                  <SelectItem value="none">No Shop (Manages All)</SelectItem>
                )}
                {shops.map((shop) => (
                  <SelectItem key={shop.id} value={shop.id}>
                    {shop.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {['admin', 'manager'].includes(newUser.role) && (
              <p className="text-xs text-muted-foreground">
                Admin/Manager roles manage all shops
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Role *</Label>
            <Select
              value={newUser.role}
              onValueChange={(value) => setNewUser({ ...newUser, role: value })}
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
            <Label>Generated Password</Label>
            <div className="flex gap-2">
              <Input value={newUser.password} readOnly className="font-mono" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => copyToClipboard(newUser.password, "Password")}
              >
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewUser({ ...newUser, password: generateStrongPassword() })}
              >
                Regenerate
              </Button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateUser} disabled={creating}>
              {creating ? "Creating..." : "Create User"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
