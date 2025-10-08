import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Lightbulb, Plus, Check, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";

interface Suggestion {
  id: string;
  item_name: string;
  description: string | null;
  suggested_price: number | null;
  quantity: number;
  unit: string;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  agent_id: string;
  agent_name?: string;
}

export const InventorySuggestions = () => {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newSuggestion, setNewSuggestion] = useState({
    item_name: "",
    description: "",
    suggested_price: "",
    quantity: 1,
    unit: "pcs",
  });
  const { user, userRole, userShopId } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchSuggestions();
  }, [userRole, userShopId]);

  const fetchSuggestions = async () => {
    setLoading(true);
    let query = supabase
      .from("inventory_suggestions")
      .select("*")
      .order("created_at", { ascending: false });

    // Agents see only their own suggestions
    if (userRole === "agent") {
      query = query.eq("agent_id", user?.id);
    }
    // Shop managers see suggestions for their shop
    else if (userRole === "shop_manager" && userShopId) {
      query = query.eq("shop_id", userShopId);
    }

    const { data } = await query;
    
    if (data) {
      // Fetch agent names separately
      const suggestionsWithNames = await Promise.all(
        data.map(async (suggestion) => {
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", suggestion.agent_id)
            .single();
          
          return {
            ...suggestion,
            agent_name: profile?.full_name || "Unknown",
          };
        })
      );
      setSuggestions(suggestionsWithNames);
    }
    setLoading(false);
  };

  const handleSubmitSuggestion = async () => {
    if (!newSuggestion.item_name || !userShopId) {
      toast({ title: "Error", description: "Item name is required", variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("inventory_suggestions").insert([
      {
        agent_id: user?.id,
        shop_id: userShopId,
        item_name: newSuggestion.item_name,
        description: newSuggestion.description || null,
        suggested_price: newSuggestion.suggested_price ? parseFloat(newSuggestion.suggested_price) : null,
        quantity: newSuggestion.quantity,
        unit: newSuggestion.unit,
      },
    ]);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Suggestion submitted for review" });
      setDialogOpen(false);
      setNewSuggestion({ item_name: "", description: "", suggested_price: "", quantity: 1, unit: "pcs" });
      fetchSuggestions();
    }
  };

  const handleReviewSuggestion = async (id: string, status: "approved" | "rejected", reason?: string) => {
    const { error } = await supabase
      .from("inventory_suggestions")
      .update({
        status,
        reviewed_by: user?.id,
        reviewed_at: new Date().toISOString(),
        rejection_reason: reason || null,
      })
      .eq("id", id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ 
        title: "Success", 
        description: status === "approved" ? "Suggestion approved" : "Suggestion rejected" 
      });
      fetchSuggestions();
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      pending: "secondary",
      approved: "default",
      rejected: "destructive",
    };
    return <Badge variant={variants[status] || "default"}>{status}</Badge>;
  };

  if (loading) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-yellow-600" />
            <CardTitle>Inventory Suggestions</CardTitle>
          </div>
          {userRole === "agent" && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-2">
                  <Plus className="h-4 w-4" />
                  Suggest Item
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Suggest New Inventory Item</DialogTitle>
                  <DialogDescription>
                    Suggest a new product that customers are requesting
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>Item Name *</Label>
                    <Input
                      value={newSuggestion.item_name}
                      onChange={(e) => setNewSuggestion({ ...newSuggestion, item_name: e.target.value })}
                      placeholder="e.g., Phone Case XYZ"
                    />
                  </div>
                  <div>
                    <Label>Description</Label>
                    <Textarea
                      value={newSuggestion.description}
                      onChange={(e) => setNewSuggestion({ ...newSuggestion, description: e.target.value })}
                      placeholder="Why is this item needed?"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Suggested Price</Label>
                      <Input
                        type="number"
                        value={newSuggestion.suggested_price}
                        onChange={(e) => setNewSuggestion({ ...newSuggestion, suggested_price: e.target.value })}
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <Label>Unit</Label>
                      <Input
                        value={newSuggestion.unit}
                        onChange={(e) => setNewSuggestion({ ...newSuggestion, unit: e.target.value })}
                        placeholder="pcs"
                      />
                    </div>
                  </div>
                  <Button onClick={handleSubmitSuggestion} className="w-full">
                    Submit Suggestion
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
        <CardDescription>
          {userRole === "agent" 
            ? "Suggest items customers are requesting" 
            : "Review and approve suggestions from agents"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {suggestions.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">No suggestions yet</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Status</TableHead>
                {userRole !== "agent" && <TableHead>Agent</TableHead>}
                {(userRole === "manager" || userRole === "shop_manager" || userRole === "admin") && (
                  <TableHead>Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {suggestions.map((suggestion) => (
                <TableRow key={suggestion.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{suggestion.item_name}</p>
                      {suggestion.description && (
                        <p className="text-sm text-muted-foreground">{suggestion.description}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {suggestion.suggested_price 
                      ? formatCurrency(suggestion.suggested_price, "KES") 
                      : "—"}
                  </TableCell>
                  <TableCell>{getStatusBadge(suggestion.status)}</TableCell>
                  {userRole !== "agent" && (
                  <TableCell>
                    {suggestion.agent_name || "Unknown"}
                  </TableCell>
                  )}
                  {(userRole === "manager" || userRole === "shop_manager" || userRole === "admin") && (
                    <TableCell>
                      {suggestion.status === "pending" && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleReviewSuggestion(suggestion.id, "approved")}
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleReviewSuggestion(suggestion.id, "rejected", "Not needed")}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};
