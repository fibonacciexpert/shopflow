import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ActionsMenu } from "@/components/inventory/ActionsMenu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

interface Product {
  id: string;
  name: string;
  description: string | null;
  product_type: string;
  category_id?: string | null;
  requires_barcode: boolean;
  requires_serial_tracking: boolean;
  suggested_price: number | null;
  status: string;
  category_name?: string;
}

const Products = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [newProduct, setNewProduct] = useState({
    name: "",
    description: "",
    category_id: "none",
    product_type: "accessory" as "accessory" | "phone" | "sim_card" | "airtime",
    requires_barcode: true,
    requires_serial_tracking: false,
    suggested_price: "",
    cost_price: "",
    selling_price: "",
    network_provider: "",
    denomination: "",
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    const { data } = await supabase.from("product_categories").select("*").eq("status", "active");
    if (data) setCategories(data);
  };

  const fetchProducts = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("product_master_catalog")
      .select(`
        *,
        product_categories(name)
      `)
      .order("created_at", { ascending: false });

    if (data) {
      const productsWithCategory = data.map((p) => ({
        ...p,
        category_name: (p.product_categories as any)?.name || "No category",
      }));
      setProducts(productsWithCategory);
    }
    setLoading(false);
  };

  const handleCreateProduct = async () => {
    if (!newProduct.name) {
      toast({ title: "Error", description: "Product name is required", variant: "destructive" });
      return;
    }

    // Auto-set barcode/serial requirements based on product type
    const requiresBarcode = ['accessory', 'sim_card', 'airtime'].includes(newProduct.product_type);
    const requiresSerial = newProduct.product_type === 'phone';

    const { error } = await supabase.from("product_master_catalog").insert([
      {
        name: newProduct.name,
        description: newProduct.description || null,
        category_id: newProduct.category_id === "none" ? null : newProduct.category_id,
        product_type: newProduct.product_type,
        requires_barcode: requiresBarcode,
        requires_serial_tracking: requiresSerial,
        suggested_price: newProduct.suggested_price ? parseFloat(newProduct.suggested_price) : null,
        cost_price: newProduct.cost_price ? parseFloat(newProduct.cost_price) : null,
        selling_price: newProduct.selling_price ? parseFloat(newProduct.selling_price) : null,
        network_provider: newProduct.product_type === "airtime" && newProduct.network_provider ? newProduct.network_provider : null,
        denomination: newProduct.product_type === "airtime" && newProduct.denomination ? parseFloat(newProduct.denomination) : null,
      },
    ]);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Product created successfully" });
      setDialogOpen(false);
      setNewProduct({
        name: "",
        description: "",
        category_id: "none",
        product_type: "accessory",
        requires_barcode: true,
        requires_serial_tracking: false,
        suggested_price: "",
        cost_price: "",
        selling_price: "",
        network_provider: "",
        denomination: "",
      });
      fetchProducts();
    }
  };

  const handleEditProduct = async () => {
    if (!editingProduct?.name) {
      toast({ title: "Error", description: "Product name is required", variant: "destructive" });
      return;
    }

    const { error } = await supabase
      .from("product_master_catalog")
      .update({
        name: editingProduct.name,
        description: editingProduct.description || null,
        category_id: editingProduct.category_id || null,
        product_type: editingProduct.product_type as "accessory" | "phone" | "sim_card",
        requires_barcode: editingProduct.requires_barcode,
        requires_serial_tracking: editingProduct.requires_serial_tracking,
        suggested_price: editingProduct.suggested_price,
        cost_price: (editingProduct as any).cost_price || null,
        selling_price: (editingProduct as any).selling_price || null,
      })
      .eq("id", editingProduct.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Product updated successfully" });
      setEditDialogOpen(false);
      setEditingProduct(null);
      fetchProducts();
    }
  };

  const handleToggleStatus = async (product: Product) => {
    const newStatus = product.status === "active" ? "inactive" : "active";
    const { error } = await supabase
      .from("product_master_catalog")
      .update({ status: newStatus })
      .eq("id", product.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({
        title: "Success",
        description: `Product ${newStatus === "active" ? "activated" : "deactivated"} successfully`,
      });
      fetchProducts();
    }
  };

  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${product.name}"? This action cannot be undone.`
    );
    
    if (!confirmed) return;

    // Check if product is used in inventory
    const { data: inventoryCheck } = await supabase
      .from("inventory")
      .select("id")
      .eq("master_product_id", product.id)
      .limit(1);

    if (inventoryCheck && inventoryCheck.length > 0) {
      toast({
        title: "Cannot delete",
        description: "This product is being used in inventory and cannot be deleted.",
        variant: "destructive",
      });
      return;
    }

    // Check if product is used in phones
    const { data: phonesCheck } = await supabase
      .from("phones")
      .select("id")
      .eq("master_product_id", product.id)
      .limit(1);

    if (phonesCheck && phonesCheck.length > 0) {
      toast({
        title: "Cannot delete",
        description: "This product is being used in phones inventory and cannot be deleted.",
        variant: "destructive",
      });
      return;
    }

    // Check if product is used in SIM cards
    const { data: simsCheck } = await supabase
      .from("sim_cards")
      .select("id")
      .eq("master_product_id", product.id)
      .limit(1);

    if (simsCheck && simsCheck.length > 0) {
      toast({
        title: "Cannot delete",
        description: "This product is being used in SIM cards inventory and cannot be deleted.",
        variant: "destructive",
      });
      return;
    }

    const { error } = await supabase
      .from("product_master_catalog")
      .delete()
      .eq("id", product.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Product deleted successfully" });
      fetchProducts();
    }
  };

  const openEditDialog = (product: Product) => {
    setEditingProduct(product);
    setEditDialogOpen(true);
  };

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Master Product Catalog</h1>
          <p className="text-muted-foreground">Global product templates for all shops</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh]">
            <DialogHeader>
              <DialogTitle>Create Master Product</DialogTitle>
              <DialogDescription>Add a new product template</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 overflow-y-auto pr-2" style={{ maxHeight: 'calc(90vh - 180px)' }}>
              <div>
                <Label>Product Name</Label>
                <Input
                  value={newProduct.name}
                  onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                  placeholder="Samsung USB Cable"
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  value={newProduct.description}
                  onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                  placeholder="Product description..."
                  rows={3}
                />
              </div>
              <div>
                <Label>Category</Label>
                <Select
                  value={newProduct.category_id}
                  onValueChange={(v) => setNewProduct({ ...newProduct, category_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No category</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Product Type</Label>
                <Select
                  value={newProduct.product_type}
                  onValueChange={(v: any) => setNewProduct({ ...newProduct, product_type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="accessory">Accessory</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                    <SelectItem value="sim_card">SIM Card</SelectItem>
                    <SelectItem value="airtime">Airtime</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {newProduct.product_type === "airtime" && (
                <>
                  <div>
                    <Label>Network Provider</Label>
                    <Select
                      value={newProduct.network_provider}
                      onValueChange={(v) => setNewProduct({ ...newProduct, network_provider: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select network" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Safaricom">Safaricom</SelectItem>
                        <SelectItem value="Airtel">Airtel</SelectItem>
                        <SelectItem value="Telkom">Telkom</SelectItem>
                        <SelectItem value="Faiba">Faiba</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Denomination</Label>
                    <Input
                      type="number"
                      value={newProduct.denomination}
                      onChange={(e) => setNewProduct({ ...newProduct, denomination: e.target.value })}
                      placeholder="e.g., 10, 20, 50, 100, 500"
                    />
                  </div>
                </>
              )}
              <div>
                <Label>Suggested Price (Optional)</Label>
                <Input
                  type="number"
                  value={newProduct.suggested_price}
                  onChange={(e) => setNewProduct({ ...newProduct, suggested_price: e.target.value })}
                  placeholder="100"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Cost Price (Buying Price)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={newProduct.cost_price}
                    onChange={(e) => setNewProduct({ ...newProduct, cost_price: e.target.value })}
                    placeholder="100.00"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    What you pay to suppliers
                  </p>
                </div>
                <div>
                  <Label>Selling Price (Retail Price)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={newProduct.selling_price}
                    onChange={(e) => setNewProduct({ ...newProduct, selling_price: e.target.value })}
                    placeholder="150.00"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Default retail price
                  </p>
                </div>
              </div>
              {newProduct.cost_price && newProduct.selling_price && (
                <div className="bg-muted p-3 rounded-lg">
                  <p className="text-sm font-medium">
                    Profit Margin:{' '}
                    <span className="text-green-600">
                      {(((parseFloat(newProduct.selling_price) - parseFloat(newProduct.cost_price)) / parseFloat(newProduct.cost_price)) * 100).toFixed(1)}%
                    </span>
                  </p>
                </div>
              )}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="barcode"
                  checked={newProduct.requires_barcode}
                  onCheckedChange={(checked) =>
                    setNewProduct({ ...newProduct, requires_barcode: checked as boolean })
                  }
                />
                <Label htmlFor="barcode" className="cursor-pointer">
                  Requires Barcode
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="serial"
                  checked={newProduct.requires_serial_tracking}
                  onCheckedChange={(checked) =>
                    setNewProduct({ ...newProduct, requires_serial_tracking: checked as boolean })
                  }
                />
                <Label htmlFor="serial" className="cursor-pointer">
                  Requires Serial Tracking (e.g., SIM cards)
                </Label>
              </div>
              <Button onClick={handleCreateProduct} className="w-full">
                Create Product
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Products</CardTitle>
          <CardDescription>Master templates available to all shops</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search products..."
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
                  <TableHead>Product Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Cost Price</TableHead>
                  <TableHead>Selling Price</TableHead>
                  <TableHead>Margin</TableHead>
                  <TableHead>Barcode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-muted-foreground" />
                        {product.name}
                      </div>
                    </TableCell>
                    <TableCell>{product.category_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{product.product_type}</Badge>
                    </TableCell>
                    <TableCell>
                      {(product as any).cost_price ? `KES ${(product as any).cost_price.toFixed(2)}` : "—"}
                    </TableCell>
                    <TableCell>
                      {(product as any).selling_price ? `KES ${(product as any).selling_price.toFixed(2)}` : "—"}
                    </TableCell>
                    <TableCell>
                      {(product as any).cost_price && (product as any).selling_price ? (
                        <span className={`font-medium ${
                          (((product as any).selling_price - (product as any).cost_price) / (product as any).cost_price * 100) > 20 
                            ? 'text-green-600' 
                            : 'text-yellow-600'
                        }`}>
                          {((((product as any).selling_price - (product as any).cost_price) / (product as any).cost_price) * 100).toFixed(1)}%
                        </span>
                      ) : "—"}
                    </TableCell>
                    <TableCell>
                      {product.requires_barcode ? (
                        <Badge variant="secondary">Required</Badge>
                      ) : (
                        <span className="text-muted-foreground">Optional</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={product.status === "active" ? "default" : "outline"}>
                        {product.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <ActionsMenu
                        onEdit={() => openEditDialog(product)}
                        onDelete={() => handleDelete(product)}
                        onToggleStatus={() => handleToggleStatus(product)}
                        status={product.status}
                        permissions={{
                          canEdit: true,
                          canDelete: true,
                          canChangeStatus: true,
                        }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit Product Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Product</DialogTitle>
            <DialogDescription>Update product details</DialogDescription>
          </DialogHeader>
          {editingProduct && (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
              <div>
                <Label>Product Name</Label>
                <Input
                  value={editingProduct.name}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  placeholder="Samsung USB Cable"
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  value={editingProduct.description || ""}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  placeholder="Product description..."
                  rows={3}
                />
              </div>
              <div>
                <Label>Category</Label>
                <Select
                  value={editingProduct.category_id || "none"}
                  onValueChange={(v) =>
                    setEditingProduct({ ...editingProduct, category_id: v === "none" ? null : v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No category</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Product Type</Label>
                <Select
                  value={editingProduct.product_type}
                  onValueChange={(v: any) =>
                    setEditingProduct({ ...editingProduct, product_type: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="accessory">Accessory</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                    <SelectItem value="sim_card">SIM Card</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Suggested Price (Optional)</Label>
                <Input
                  type="number"
                  value={editingProduct.suggested_price || ""}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      suggested_price: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  placeholder="100"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Cost Price (Buying Price)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={(editingProduct as any).cost_price || ""}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        cost_price: e.target.value ? parseFloat(e.target.value) : null,
                      } as any)
                    }
                    placeholder="100.00"
                  />
                </div>
                <div>
                  <Label>Selling Price (Retail Price)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={(editingProduct as any).selling_price || ""}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        selling_price: e.target.value ? parseFloat(e.target.value) : null,
                      } as any)
                    }
                    placeholder="150.00"
                  />
                </div>
              </div>
              {(editingProduct as any).cost_price && (editingProduct as any).selling_price && (
                <div className="bg-muted p-3 rounded-lg">
                  <p className="text-sm font-medium">
                    Profit Margin:{' '}
                    <span className="text-green-600">
                      {(((parseFloat((editingProduct as any).selling_price) - parseFloat((editingProduct as any).cost_price)) / parseFloat((editingProduct as any).cost_price)) * 100).toFixed(1)}%
                    </span>
                  </p>
                </div>
              )}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="edit-barcode"
                  checked={editingProduct.requires_barcode}
                  onCheckedChange={(checked) =>
                    setEditingProduct({
                      ...editingProduct,
                      requires_barcode: checked as boolean,
                    })
                  }
                />
                <Label htmlFor="edit-barcode" className="cursor-pointer">
                  Requires Barcode
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="edit-serial"
                  checked={editingProduct.requires_serial_tracking}
                  onCheckedChange={(checked) =>
                    setEditingProduct({
                      ...editingProduct,
                      requires_serial_tracking: checked as boolean,
                    })
                  }
                />
                <Label htmlFor="edit-serial" className="cursor-pointer">
                  Requires Serial Tracking (e.g., SIM cards)
                </Label>
              </div>
              <Button onClick={handleEditProduct} className="w-full">
                Update Product
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Products;
