import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

const promotionSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  target_type: z.enum(["product", "category", "product_type"]),
  target_id: z.string().optional(),
  target_product_type: z.enum(["accessory", "phone", "sim_card", "airtime"]).optional(),
  shop_id: z.string().optional(),
  promotional_price: z.number().min(0, "Price must be positive"),
  discount_percentage: z.number().min(0).max(100).optional(),
  start_date: z.date(),
  end_date: z.date(),
  is_active: z.boolean(),
}).refine(data => data.end_date > data.start_date, {
  message: "End date must be after start date",
  path: ["end_date"],
});

type PromotionFormData = z.infer<typeof promotionSchema>;

interface PromotionFormProps {
  mode: "create" | "edit";
  initialData?: any;
  onSuccess: () => void;
  onCancel: () => void;
}

export const PromotionForm = ({ mode, initialData, onSuccess, onCancel }: PromotionFormProps) => {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [originalPrice, setOriginalPrice] = useState<number>(0);

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<PromotionFormData>({
    resolver: zodResolver(promotionSchema),
    defaultValues: initialData ? {
      ...initialData,
      start_date: new Date(initialData.start_date),
      end_date: new Date(initialData.end_date),
    } : {
      is_active: true,
      start_date: new Date(),
      end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
    },
  });

  const targetType = watch("target_type");
  const targetId = watch("target_id");
  const promotionalPrice = watch("promotional_price");
  const discountPercentage = watch("discount_percentage");

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (targetType === "product" && targetId) {
      fetchOriginalPrice();
    }
  }, [targetType, targetId]);

  useEffect(() => {
    if (originalPrice > 0 && promotionalPrice > 0) {
      const discount = ((originalPrice - promotionalPrice) / originalPrice) * 100;
      setValue("discount_percentage", Math.round(discount));
    }
  }, [promotionalPrice, originalPrice]);

  useEffect(() => {
    if (originalPrice > 0 && discountPercentage !== undefined && discountPercentage >= 0) {
      const promoPrice = originalPrice * (1 - discountPercentage / 100);
      setValue("promotional_price", parseFloat(promoPrice.toFixed(2)));
    }
  }, [discountPercentage, originalPrice]);

  const fetchData = async () => {
    const [productsRes, categoriesRes, shopsRes] = await Promise.all([
      supabase.from("product_master_catalog").select("id, name, selling_price, status").eq("status", "active"),
      supabase.from("product_categories").select("id, name, status").eq("status", "active"),
      supabase.from("shops").select("id, name, status").eq("status", "active"),
    ]);

    if (productsRes.data) setProducts(productsRes.data);
    if (categoriesRes.data) setCategories(categoriesRes.data);
    if (shopsRes.data) setShops(shopsRes.data);
  };

  const fetchOriginalPrice = async () => {
    const { data } = await supabase
      .from("product_master_catalog")
      .select("selling_price")
      .eq("id", targetId)
      .single();
    
    if (data?.selling_price) {
      setOriginalPrice(data.selling_price);
    }
  };

  const onSubmit = async (data: PromotionFormData) => {
    setLoading(true);
    try {
      const payload = {
        name: data.name,
        description: data.description,
        target_type: data.target_type,
        target_id: data.target_type === "product_type" ? null : data.target_id,
        target_product_type: data.target_type === "product_type" ? data.target_product_type : null,
        shop_id: data.shop_id || null,
        promotional_price: data.promotional_price,
        discount_percentage: data.discount_percentage,
        start_date: data.start_date.toISOString(),
        end_date: data.end_date.toISOString(),
        is_active: data.is_active,
      };

      if (mode === "create") {
        const { error } = await supabase.from("promotions").insert(payload);
        if (error) throw error;
        toast.success("Promotion created successfully");
      } else {
        const { error } = await supabase.from("promotions").update(payload).eq("id", initialData.id);
        if (error) throw error;
        toast.success("Promotion updated successfully");
      }

      onSuccess();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <Label>Promotion Name</Label>
        <Input {...register("name")} placeholder="Summer Sale 2024" />
        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
      </div>

      <div>
        <Label>Description</Label>
        <Textarea {...register("description")} placeholder="Limited time offer..." rows={2} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Target Type</Label>
          <Select onValueChange={(value) => setValue("target_type", value as any)} defaultValue={targetType}>
            <SelectTrigger>
              <SelectValue placeholder="Select target" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="product">Specific Product</SelectItem>
              <SelectItem value="category">Product Category</SelectItem>
              <SelectItem value="product_type">Product Type</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>Shop (Optional)</Label>
          <Select onValueChange={(value) => setValue("shop_id", value === "all" ? undefined : value)} defaultValue={watch("shop_id")}>
            <SelectTrigger>
              <SelectValue placeholder="All Shops" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Shops (Global)</SelectItem>
              {shops.map((shop) => (
                <SelectItem key={shop.id} value={shop.id}>{shop.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {targetType === "product" && (
        <div>
          <Label>Select Product</Label>
          <Select onValueChange={(value) => setValue("target_id", value)} defaultValue={targetId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose product" />
            </SelectTrigger>
            <SelectContent>
              {products.map((product) => (
                <SelectItem key={product.id} value={product.id}>
                  {product.name} - KES {product.selling_price}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {targetType === "category" && (
        <div>
          <Label>Select Category</Label>
          <Select onValueChange={(value) => setValue("target_id", value)} defaultValue={targetId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {targetType === "product_type" && (
        <div>
          <Label>Select Product Type</Label>
          <Select onValueChange={(value) => setValue("target_product_type", value as any)} defaultValue={watch("target_product_type")}>
            <SelectTrigger>
              <SelectValue placeholder="Choose type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="accessory">Accessories</SelectItem>
              <SelectItem value="phone">Phones</SelectItem>
              <SelectItem value="sim_card">SIM Cards</SelectItem>
              <SelectItem value="airtime">Airtime</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Promotional Price (KES)</Label>
          <Input 
            type="number" 
            step="0.01" 
            {...register("promotional_price", { valueAsNumber: true })} 
            placeholder="99.00"
          />
          {errors.promotional_price && <p className="text-sm text-destructive">{errors.promotional_price.message}</p>}
        </div>

        <div>
          <Label>Discount %</Label>
          <Input 
            type="number" 
            step="1" 
            {...register("discount_percentage", { valueAsNumber: true })} 
            placeholder="20"
          />
        </div>
      </div>

      {originalPrice > 0 && (
        <p className="text-sm text-muted-foreground">
          Original Price: KES {originalPrice.toFixed(2)}
        </p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Start Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-start">
                <CalendarIcon className="mr-2 h-4 w-4" />
                {watch("start_date") ? format(watch("start_date"), "PPP") : "Pick a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar mode="single" selected={watch("start_date")} onSelect={(date) => date && setValue("start_date", date)} />
            </PopoverContent>
          </Popover>
        </div>

        <div>
          <Label>End Date</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-start">
                <CalendarIcon className="mr-2 h-4 w-4" />
                {watch("end_date") ? format(watch("end_date"), "PPP") : "Pick a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar mode="single" selected={watch("end_date")} onSelect={(date) => date && setValue("end_date", date)} />
            </PopoverContent>
          </Popover>
          {errors.end_date && <p className="text-sm text-destructive">{errors.end_date.message}</p>}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <Label>Active</Label>
        <Switch checked={watch("is_active")} onCheckedChange={(checked) => setValue("is_active", checked)} />
      </div>

      <div className="flex gap-2 justify-end pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={loading}>
          {loading ? "Saving..." : mode === "create" ? "Create Promotion" : "Update Promotion"}
        </Button>
      </div>
    </form>
  );
};
