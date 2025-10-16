import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Package, ArrowRight, CheckCircle } from "lucide-react";

const ProductsGuide = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold mb-2">Master Products Setup</h1>
        <p className="text-muted-foreground">
          Before distributing stock, you need to create master products in the catalog.
        </p>
      </div>

      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          <strong>Important:</strong> The dropdown in "Add Stock / Distribute Stock" appears empty because there are no master products created yet.
          Follow the steps below to set up your product catalog.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Step-by-Step Guide
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                1
              </div>
              <div className="flex-1">
                <h3 className="font-semibold mb-1">Go to Products Page</h3>
                <p className="text-sm text-muted-foreground mb-3">
                  Navigate to Admin → Products to access the master product catalog.
                </p>
                <Button onClick={() => navigate("/admin/products")} variant="outline" size="sm">
                  Go to Products <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                2
              </div>
              <div className="flex-1">
                <h3 className="font-semibold mb-1">Create Master Products</h3>
                <p className="text-sm text-muted-foreground mb-2">
                  Click "Add Product" and fill in the details:
                </p>
                <ul className="text-sm space-y-1 ml-4 list-disc text-muted-foreground">
                  <li>Product Name (e.g., "USB Cable Type-C", "Samsung Galaxy A23", "Safaricom SIM")</li>
                  <li>Product Type (Accessory, Phone, or SIM Card)</li>
                  <li>Category (optional)</li>
                  <li>Suggested Price</li>
                  <li>Description (optional)</li>
                </ul>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                3
              </div>
              <div className="flex-1">
                <h3 className="font-semibold mb-1">Distribute Stock to Shops</h3>
                <p className="text-sm text-muted-foreground">
                  Once master products are created, they will appear in the dropdowns when you click
                  "Distribute Stock" or "Add Stock" buttons in the inventory pages.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-green-600 text-white flex items-center justify-center">
                <CheckCircle className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold mb-1">You're All Set!</h3>
                <p className="text-sm text-muted-foreground">
                  After creating master products and distributing stock, your shops will have inventory
                  available for sales.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-blue-900">Quick Tips</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-2 text-blue-900">
          <p>• <strong>Accessories:</strong> Use quantity-based tracking (e.g., 50 USB cables)</p>
          <p>• <strong>Phones:</strong> Track by IMEI number (one entry per phone)</p>
          <p>• <strong>SIM Cards:</strong> Track by barcode/ICCID (one entry per SIM)</p>
          <p>• <strong>Shop Managers:</strong> Can only add stock to their own shop</p>
          <p>• <strong>Admins/Managers:</strong> Can distribute stock to any shop</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default ProductsGuide;
