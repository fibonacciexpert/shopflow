import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Shop {
  id: string;
  name: string;
  location: string;
  currency_code: string;
  country_code: string;
  status: string;
  category: string | null;
  is_test_shop: boolean;
}

interface EditShopDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shop: Shop | null;
  onSuccess: () => void;
}

export function EditShopDialog({ open, onOpenChange, shop, onSuccess }: EditShopDialogProps) {
  const { toast } = useToast();
  const { userRole } = useAuth();
  const [formData, setFormData] = useState({
    name: "",
    location: "",
    currency_code: "KES",
    country_code: "KE",
    category: "",
    status: "active",
    is_test_shop: false,
  });

  useEffect(() => {
    if (shop) {
      setFormData({
        name: shop.name,
        location: shop.location,
        currency_code: shop.currency_code,
        country_code: shop.country_code,
        category: shop.category || "",
        status: shop.status,
        is_test_shop: shop.is_test_shop,
      });
    }
  }, [shop]);

  const handleSubmit = async () => {
    if (!shop) return;

    if (!formData.name || !formData.location) {
      toast({ title: "Error", description: "Name and location are required", variant: "destructive" });
      return;
    }

    const { error } = await supabase
      .from("shops")
      .update({
        name: formData.name,
        location: formData.location,
        currency_code: formData.currency_code,
        country_code: formData.country_code,
        category: formData.category || null,
        status: formData.status,
        is_test_shop: formData.is_test_shop,
      })
      .eq("id", shop.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Shop updated successfully" });
      onSuccess();
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Shop</DialogTitle>
          <DialogDescription>Update shop information</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Shop Name</Label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>
          <div>
            <Label>Location</Label>
            <Input
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            />
          </div>
          <div>
            <Label>Currency Code</Label>
            <Select value={formData.currency_code} onValueChange={(v) => setFormData({ ...formData, currency_code: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="KES">KES (Kenyan Shilling)</SelectItem>
                <SelectItem value="USD">USD (US Dollar)</SelectItem>
                <SelectItem value="EUR">EUR (Euro)</SelectItem>
                <SelectItem value="GBP">GBP (British Pound)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Country Code</Label>
            <Input
              value={formData.country_code}
              onChange={(e) => setFormData({ ...formData, country_code: e.target.value })}
              maxLength={2}
            />
          </div>
          <div>
            <Label>Category (Optional)</Label>
            <Input
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            />
          </div>
          <div>
            <Label>Status</Label>
            <Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {userRole === "admin" && (
            <div className="flex items-center space-x-2">
              <Checkbox
                id="is_test_shop"
                checked={formData.is_test_shop}
                onCheckedChange={(checked) => setFormData({ ...formData, is_test_shop: checked as boolean })}
              />
              <Label htmlFor="is_test_shop" className="text-sm font-normal cursor-pointer">
                Mark as Test Shop (for testing purposes only)
              </Label>
            </div>
          )}
          <div className="flex gap-2 pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleSubmit} className="flex-1">
              Update Shop
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
