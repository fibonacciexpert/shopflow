import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Tag, TrendingUp, Calendar, DollarSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PromotionForm } from "@/components/promotions/PromotionForm";
import { PromotionsTable } from "@/components/promotions/PromotionsTable";

const Promotions = () => {
  const [promotions, setPromotions] = useState<any[]>([]);
  const [filteredPromotions, setFilteredPromotions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [targetTypeFilter, setTargetTypeFilter] = useState("all");
  const [showDialog, setShowDialog] = useState(false);
  const [editingPromotion, setEditingPromotion] = useState<any>(null);

  useEffect(() => {
    fetchPromotions();
  }, []);

  useEffect(() => {
    filterPromotions();
  }, [promotions, searchTerm, statusFilter, targetTypeFilter]);

  const fetchPromotions = async () => {
    setLoading(true);
    
    // Fetch all promotions
    const { data: promotionsData, error: promotionsError } = await supabase
      .from("promotions")
      .select("*")
      .order("created_at", { ascending: false });

    if (promotionsError) {
      console.error("Error fetching promotions:", promotionsError);
      setLoading(false);
      return;
    }

    // Fetch related data separately
    const [productsData, categoriesData, shopsData] = await Promise.all([
      supabase.from("product_master_catalog").select("id, name"),
      supabase.from("product_categories").select("id, name"),
      supabase.from("shops").select("id, name")
    ]);

    // Create lookup maps
    const productsMap = new Map(productsData.data?.map(p => [p.id, p.name]));
    const categoriesMap = new Map(categoriesData.data?.map(c => [c.id, c.name]));
    const shopsMap = new Map(shopsData.data?.map(s => [s.id, s.name]));

    // Enrich promotions with related names
    const enrichedPromotions = promotionsData?.map(promo => ({
      ...promo,
      product_master_catalog: promo.target_type === 'product' && promo.target_id 
        ? { name: productsMap.get(promo.target_id) || 'Unknown' }
        : null,
      product_categories: promo.target_type === 'category' && promo.target_id
        ? { name: categoriesMap.get(promo.target_id) || 'Unknown' }
        : null,
      shops: promo.shop_id 
        ? { name: shopsMap.get(promo.shop_id) || 'Unknown' }
        : null
    })) || [];

    setPromotions(enrichedPromotions);
    setLoading(false);
  };

  const filterPromotions = () => {
    let filtered = [...promotions];

    if (searchTerm) {
      filtered = filtered.filter((promo) =>
        promo.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== "all") {
      const now = new Date();
      filtered = filtered.filter((promo) => {
        const start = new Date(promo.start_date);
        const end = new Date(promo.end_date);

        if (statusFilter === "active") {
          return promo.is_active && now >= start && now <= end;
        } else if (statusFilter === "scheduled") {
          return promo.is_active && now < start;
        } else if (statusFilter === "expired") {
          return !promo.is_active || now > end;
        }
        return true;
      });
    }

    if (targetTypeFilter !== "all") {
      filtered = filtered.filter((promo) => promo.target_type === targetTypeFilter);
    }

    setFilteredPromotions(filtered);
  };

  const getStats = () => {
    const now = new Date();
    const active = promotions.filter(
      (p) => p.is_active && now >= new Date(p.start_date) && now <= new Date(p.end_date)
    ).length;
    const scheduled = promotions.filter(
      (p) => p.is_active && now < new Date(p.start_date)
    ).length;
    const expired = promotions.filter(
      (p) => !p.is_active || now > new Date(p.end_date)
    ).length;
    const totalSavings = promotions.reduce((sum, p) => {
      if (p.discount_percentage) {
        return sum + (p.promotional_price * p.discount_percentage / 100);
      }
      return sum;
    }, 0);

    return { active, scheduled, expired, totalSavings };
  };

  const stats = getStats();

  const handleEdit = (promotion: any) => {
    setEditingPromotion(promotion);
    setShowDialog(true);
  };

  const handleDialogClose = () => {
    setShowDialog(false);
    setEditingPromotion(null);
  };

  const handleSuccess = () => {
    fetchPromotions();
    handleDialogClose();
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Promotions</h1>
          <p className="text-muted-foreground">Manage promotional pricing campaigns</p>
        </div>
        <Button onClick={() => setShowDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Create Promotion
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Promotions</CardTitle>
            <Tag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.active}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Scheduled</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.scheduled}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expired</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.expired}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Campaigns</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{promotions.length}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              placeholder="Search promotions..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
              </SelectContent>
            </Select>

            <Select value={targetTypeFilter} onValueChange={setTargetTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="product">Product</SelectItem>
                <SelectItem value="category">Category</SelectItem>
                <SelectItem value="product_type">Product Type</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Promotions List</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Loading promotions...</div>
          ) : (
            <PromotionsTable
              promotions={filteredPromotions}
              onEdit={handleEdit}
              onRefresh={fetchPromotions}
            />
          )}
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingPromotion ? "Edit Promotion" : "Create New Promotion"}
            </DialogTitle>
          </DialogHeader>
          <PromotionForm
            mode={editingPromotion ? "edit" : "create"}
            initialData={editingPromotion}
            onSuccess={handleSuccess}
            onCancel={handleDialogClose}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Promotions;
