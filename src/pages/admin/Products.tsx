import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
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
  const [newProduct, setNewProduct] = useState({
    name: "",
    description: "",
    category_id: "none",
    product_type: "accessory" as "accessory" | "sim_card",
    requires_barcode: true,
    requires_serial_tracking: false,
    suggested_price: "",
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

    const { error } = await supabase.from("product_master_catalog").insert([
      {
        name: newProduct.name,
        description: newProduct.description || null,
        category_id: newProduct.category_id === "none" ? null : newProduct.category_id,
        product_type: newProduct.product_type,
        requires_barcode: newProduct.requires_barcode,
        requires_serial_tracking: newProduct.requires_serial_tracking,
        suggested_price: newProduct.suggested_price ? parseFloat(newProduct.suggested_price) : null,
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
      });
      fetchProducts();
    }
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
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Master Product</DialogTitle>
              <DialogDescription>Add a new product template</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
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
                    <SelectItem value="sim_card">SIM Card</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Suggested Price (Optional)</Label>
                <Input
                  type="number"
                  value={newProduct.suggested_price}
                  onChange={(e) => setNewProduct({ ...newProduct, suggested_price: e.target.value })}
                  placeholder="100"
                />
              </div>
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
                  <TableHead>Suggested Price</TableHead>
                  <TableHead>Barcode</TableHead>
                  <TableHead>Status</TableHead>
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
                      {product.suggested_price ? `KES ${product.suggested_price}` : "—"}
                    </TableCell>
                    <TableCell>
                      {product.requires_barcode ? (
                        <Badge variant="secondary">Required</Badge>
                      ) : (
                        <span className="text-muted-foreground">Optional</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={product.status === "active" ? "default" : "secondary"}>
                        {product.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Products;
