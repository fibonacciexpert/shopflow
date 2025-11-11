import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, MapPin, MoreVertical, Edit, Trash2, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EditShopDialog } from "@/components/shops/EditShopDialog";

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

const Shops = () => {
  const [shops, setShops] = useState<Shop[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [newShop, setNewShop] = useState({
    name: "",
    location: "",
    currency_code: "KES",
    country_code: "KE",
    category: "",
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchShops();
  }, []);

  const fetchShops = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { data: userRoleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user?.id || "")
      .single();
    
    let query = supabase.from("shops").select("*").order("created_at", { ascending: false });
    
    // Non-admins cannot see test shops
    if (userRoleData?.role !== "admin") {
      query = query.eq("is_test_shop", false);
    }
    
    const { data } = await query;
    if (data) setShops(data);
    setLoading(false);
  };

  const handleCreateShop = async () => {
    if (!newShop.name || !newShop.location) {
      toast({ title: "Error", description: "Name and location are required", variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("shops").insert([newShop]);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Shop created successfully" });
      setDialogOpen(false);
      setNewShop({ name: "", location: "", currency_code: "KES", country_code: "KE", category: "" });
      fetchShops();
    }
  };

  const handleDeleteShop = async () => {
    if (!selectedShop) return;

    const { error } = await supabase.from("shops").delete().eq("id", selectedShop.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Shop deleted successfully" });
      setDeleteDialogOpen(false);
      setSelectedShop(null);
      fetchShops();
    }
  };

  const filteredShops = shops.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.location.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Shop Management</h1>
          <p className="text-muted-foreground">Manage shops, locations, and currencies</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Add Shop
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Shop</DialogTitle>
              <DialogDescription>Add a new shop to the system</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Shop Name</Label>
                <Input
                  value={newShop.name}
                  onChange={(e) => setNewShop({ ...newShop, name: e.target.value })}
                  placeholder="Downtown Branch"
                />
              </div>
              <div>
                <Label>Location</Label>
                <Input
                  value={newShop.location}
                  onChange={(e) => setNewShop({ ...newShop, location: e.target.value })}
                  placeholder="Nairobi, Kenya"
                />
              </div>
              <div>
                <Label>Currency Code</Label>
                <Select
                  value={newShop.currency_code}
                  onValueChange={(v) => setNewShop({ ...newShop, currency_code: v })}
                >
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
                  value={newShop.country_code}
                  onChange={(e) => setNewShop({ ...newShop, country_code: e.target.value })}
                  placeholder="KE"
                  maxLength={2}
                />
              </div>
              <div>
                <Label>Category (Optional)</Label>
                <Input
                  value={newShop.category}
                  onChange={(e) => setNewShop({ ...newShop, category: e.target.value })}
                  placeholder="Electronics, Retail, etc."
                />
              </div>
              <Button onClick={handleCreateShop} className="w-full">
                Create Shop
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Shops</CardTitle>
          <CardDescription>View and manage shop locations</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search shops..."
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
                  <TableHead>Shop Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Currency</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredShops.map((shop) => (
                  <TableRow key={shop.id}>
                    <TableCell className="font-medium">{shop.name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        {shop.location}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{shop.currency_code}</Badge>
                    </TableCell>
                    <TableCell>{shop.category || "—"}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Badge variant={shop.status === "active" ? "default" : "secondary"}>
                          {shop.status}
                        </Badge>
                        {shop.is_test_shop && (
                          <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                            TEST
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => {
                            setSelectedShop(shop);
                            setEditDialogOpen(true);
                          }}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit Shop
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => {
                              setSelectedShop(shop);
                              setDeleteDialogOpen(true);
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete Shop
                          </DropdownMenuItem>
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

      <EditShopDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        shop={selectedShop}
        onSuccess={fetchShops}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Shop</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{selectedShop?.name}"? This action cannot be undone.
              All associated data (inventory, sales, users) will be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteShop} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Shops;
