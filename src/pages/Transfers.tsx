import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowRightLeft, CheckCircle, XCircle, Clock, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface Shop {
  id: string;
  name: string;
}

interface Transfer {
  id: string;
  transfer_type: string;
  status: string;
  reason: string | null;
  created_at: string;
  from_shop_id: string | null;
  to_shop_id: string | null;
  user_id: string | null;
  requested_by: string;
  approved_by: string | null;
  from_shop?: { name: string };
  to_shop?: { name: string };
  user?: { full_name: string };
  requester?: { full_name: string };
  approver?: { full_name: string };
}

const Transfers = () => {
  const { user, userRole, userShopId } = useAuth();
  const { toast } = useToast();
  const [shops, setShops] = useState<Shop[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [selectedShop, setSelectedShop] = useState<string>("");
  const [transferType, setTransferType] = useState<string>("user_transfer");
  const [selectedUser, setSelectedUser] = useState<string>("");
  const [reason, setReason] = useState<string>("");
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    fetchShops();
    fetchTransfers();
    if (userRole === "admin" || userRole === "manager") {
      fetchUsers();
    }
  }, [userRole]);

  const fetchShops = async () => {
    const { data, error } = await supabase
      .from("shops")
      .select("id, name")
      .eq("status", "active");

    if (!error && data) {
      setShops(data);
    }
  };

  const fetchUsers = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, shop_id")
      .eq("status", "active");

    if (!error && data) {
      setUsers(data);
    }
  };

  const fetchTransfers = async () => {
    let query = supabase
      .from("transfers")
      .select("*")
      .order("created_at", { ascending: false });

    // Filter based on role
    if (userRole === "agent") {
      query = query.eq("requested_by", user?.id);
    } else if (userRole === "shop_manager") {
      query = query.or(`requested_by.eq.${user?.id},from_shop_id.eq.${userShopId},to_shop_id.eq.${userShopId}`);
    }

    const { data, error } = await query;

    if (!error && data) {
      // Fetch related data separately
      const shopIds = [...new Set([
        ...data.map(t => t.from_shop_id),
        ...data.map(t => t.to_shop_id)
      ].filter(Boolean))];
      
      const userIds = [...new Set([
        ...data.map(t => t.user_id),
        ...data.map(t => t.requested_by),
        ...data.map(t => t.approved_by)
      ].filter(Boolean))];

      const [shopsData, usersData] = await Promise.all([
        supabase.from("shops").select("id, name").in("id", shopIds),
        supabase.from("profiles").select("id, full_name").in("id", userIds)
      ]);

      const shopsMap = new Map(shopsData.data?.map(s => [s.id, s]) || []);
      const usersMap = new Map(usersData.data?.map(u => [u.id, u]) || []);

      const enrichedData = data.map(transfer => ({
        ...transfer,
        from_shop: transfer.from_shop_id ? shopsMap.get(transfer.from_shop_id) : undefined,
        to_shop: transfer.to_shop_id ? shopsMap.get(transfer.to_shop_id) : undefined,
        user: transfer.user_id ? usersMap.get(transfer.user_id) : undefined,
        requester: transfer.requested_by ? usersMap.get(transfer.requested_by) : undefined,
        approver: transfer.approved_by ? usersMap.get(transfer.approved_by) : undefined,
      }));

      setTransfers(enrichedData as any);
    }
  };

  const createTransfer = async () => {
    if (!reason.trim()) {
      toast({
        title: "Error",
        description: "Please provide a reason for the transfer",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    const transferData: any = {
      requested_by: user?.id,
      reason: reason.trim(),
      status: "pending",
    };

    if (transferType === "user_transfer") {
      if (!selectedUser || !selectedShop) {
        toast({
          title: "Error",
          description: "Please select both user and target shop",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // SECURITY: Prevent self-transfer
      if (selectedUser === user?.id) {
        toast({
          title: "Error",
          description: "You cannot create a transfer request for yourself",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      const selectedUserData = users.find(u => u.id === selectedUser);
      transferData.transfer_type = "user_transfer";
      transferData.user_id = selectedUser;
      transferData.from_shop_id = selectedUserData?.shop_id;
      transferData.to_shop_id = selectedShop;
    } else {
      // shop_transfer - agent requesting to move to different shop
      if (!selectedShop) {
        toast({
          title: "Error",
          description: "Please select target shop",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }
      transferData.transfer_type = "shop_transfer";
      transferData.user_id = user?.id;
      transferData.from_shop_id = userShopId;
      transferData.to_shop_id = selectedShop;
    }

    const { error } = await supabase.from("transfers").insert(transferData);

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Success",
        description: "Transfer request submitted successfully",
      });
      setReason("");
      setSelectedUser("");
      setSelectedShop("");
      setDialogOpen(false);
      fetchTransfers();
    }

    setLoading(false);
  };

  const handleTransferAction = async (transferId: string, action: "approved" | "rejected" | "pending") => {
    setLoading(true);

    const transfer = transfers.find(t => t.id === transferId);

    // SECURITY: Prevent self-approval
    if (action === "approved" && transfer?.requested_by === user?.id) {
      toast({
        title: "Error",
        description: "You cannot approve your own transfer request",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }
    
    const updateData: any = {
      status: action,
      approved_by: action === "pending" ? null : user?.id,
    };

    const { error: transferError } = await supabase
      .from("transfers")
      .update(updateData)
      .eq("id", transferId);

    if (transferError) {
      toast({
        title: "Error",
        description: transferError.message,
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    // If approved and it's a user/shop transfer, update the user's shop_id
    if (action === "approved" && transfer?.user_id && transfer.to_shop_id) {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ shop_id: transfer.to_shop_id })
        .eq("id", transfer.user_id);

      if (profileError) {
        toast({
          title: "Warning",
          description: "Transfer approved but profile update failed: " + profileError.message,
          variant: "destructive",
        });
      }
    }

    // If unapproving (changing from approved to pending), revert the shop_id
    if (action === "pending" && transfer?.status === "approved" && transfer?.user_id && transfer.from_shop_id) {
      const { error: revertError } = await supabase
        .from("profiles")
        .update({ shop_id: transfer.from_shop_id })
        .eq("id", transfer.user_id);

      if (revertError) {
        toast({
          title: "Warning",
          description: "Transfer unapproved but profile revert failed: " + revertError.message,
          variant: "destructive",
        });
      }
    }

    toast({
      title: "Success",
      description: `Transfer ${action === "pending" ? (transfer?.status === "approved" ? "unapproved" : "unrejected") : action} successfully`,
    });

    fetchTransfers();
    setLoading(false);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="gap-1"><Clock className="h-3 w-3" />Pending</Badge>;
      case "approved":
        return <Badge variant="default" className="gap-1 bg-green-600"><CheckCircle className="h-3 w-3" />Approved</Badge>;
      case "rejected":
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" />Rejected</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const canApprove = userRole === "admin" || userRole === "manager";
  const canRequestUserTransfer = userRole === "admin" || userRole === "manager" || userRole === "shop_manager";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Transfers</h1>
          <p className="text-muted-foreground">Manage user and shop transfer requests</p>
        </div>
        
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <ArrowRightLeft className="mr-2 h-4 w-4" />
              New Transfer Request
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[525px]">
            <DialogHeader>
              <DialogTitle>Create Transfer Request</DialogTitle>
              <DialogDescription>
                Submit a new transfer request for approval
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Transfer Type</label>
                <Select value={transferType} onValueChange={setTransferType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {canRequestUserTransfer && (
                      <SelectItem value="user_transfer">User Transfer (to different shop)</SelectItem>
                    )}
                    {userRole === "agent" && (
                      <SelectItem value="shop_transfer">My Shop Transfer</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>

              {transferType === "user_transfer" && canRequestUserTransfer && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Select User</label>
                  <Select value={selectedUser} onValueChange={setSelectedUser}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose user" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium">Target Shop</label>
                <Select value={selectedShop} onValueChange={setSelectedShop}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose shop" />
                  </SelectTrigger>
                  <SelectContent>
                    {shops.map((shop) => (
                      <SelectItem key={shop.id} value={shop.id}>
                        {shop.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Reason</label>
                <Textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this transfer is needed..."
                  rows={4}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={createTransfer} disabled={loading}>
                Submit Request
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transfer Requests</CardTitle>
          <CardDescription>View and manage transfer requests</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>User</TableHead>
                <TableHead>From Shop</TableHead>
                <TableHead>To Shop</TableHead>
                <TableHead>Requested By</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                {canApprove && <TableHead>Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground">
                    No transfer requests found
                  </TableCell>
                </TableRow>
              ) : (
                transfers.map((transfer) => (
                  <TableRow key={transfer.id}>
                    <TableCell className="capitalize">
                      {transfer.transfer_type.replace("_", " ")}
                    </TableCell>
                    <TableCell>{transfer.user?.full_name || "N/A"}</TableCell>
                    <TableCell>{transfer.from_shop?.name || "N/A"}</TableCell>
                    <TableCell>{transfer.to_shop?.name || "N/A"}</TableCell>
                    <TableCell>{transfer.requester?.full_name || "N/A"}</TableCell>
                    <TableCell>{getStatusBadge(transfer.status)}</TableCell>
                    <TableCell>
                      {new Date(transfer.created_at).toLocaleDateString()}
                    </TableCell>
                    {canApprove && (
                      <TableCell>
                        {transfer.status === "pending" && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => handleTransferAction(transfer.id, "approved")}
                              disabled={loading}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleTransferAction(transfer.id, "rejected")}
                              disabled={loading}
                            >
                              Reject
                            </Button>
                          </div>
                        )}
                        {transfer.status === "approved" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => handleTransferAction(transfer.id, "pending")}
                                disabled={loading}
                              >
                                Unapprove Transfer
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                        {transfer.status === "rejected" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => handleTransferAction(transfer.id, "pending")}
                                disabled={loading}
                              >
                                Unreject Transfer
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default Transfers;
