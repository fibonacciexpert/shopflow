import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { 
  BookOpen, 
  Users, 
  Package, 
  ShoppingCart, 
  TrendingUp, 
  Settings,
  Download,
  AlertCircle,
  CheckCircle2,
  ArrowRight
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

const SystemGuide = () => {
  const { userRole } = useAuth();
  
  // Define sections visibility by role
  const canSeeSection = (roles: string[]) => {
    return userRole && roles.includes(userRole);
  };
  
  const downloadGuide = async () => {
    const guideElement = document.getElementById('guide-content');
    if (!guideElement) return;

    try {
      // Create canvas from HTML
      const canvas = await html2canvas(guideElement, {
        scale: 2,
        useCORS: true,
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const imgWidth = 210; // A4 width in mm
      const pageHeight = 297; // A4 height in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      // Add additional pages if content is longer
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`System-Guide-${userRole || 'User'}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">System User Guide</h1>
          <p className="text-muted-foreground">
            Complete guide for using the Inventory & Sales Management System
          </p>
        </div>
        <Button onClick={downloadGuide} variant="outline">
          <Download className="mr-2 h-4 w-4" />
          Download Guide
        </Button>
      </div>

      <div id="guide-content" className="space-y-6">
        {/* Getting Started */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              1. Getting Started
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">1.1 Logging In</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Navigate to the login page</li>
                <li>Enter your email address and password</li>
                <li>Click "Sign In" button</li>
                <li>You'll be redirected to the dashboard based on your role</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">1.2 Understanding User Roles</h3>
              <div className="space-y-2 ml-4">
                <div className="border-l-4 border-primary pl-3">
                  <p className="font-medium text-sm">Admin</p>
                  <p className="text-xs text-muted-foreground">Full system access - manages all shops, users, products, and views all reports</p>
                </div>
                <div className="border-l-4 border-blue-500 pl-3">
                  <p className="font-medium text-sm">Manager</p>
                  <p className="text-xs text-muted-foreground">Manages multiple shops, shop managers, and agents. Cannot see admin accounts</p>
                </div>
                <div className="border-l-4 border-green-500 pl-3">
                  <p className="font-medium text-sm">Shop Manager</p>
                  <p className="text-xs text-muted-foreground">Manages their assigned shop - inventory, sales, and shop-specific users</p>
                </div>
                <div className="border-l-4 border-orange-500 pl-3">
                  <p className="font-medium text-sm">Agent (Field Agent)</p>
                  <p className="text-xs text-muted-foreground">Makes sales using allocated inventory. Can work in "field mode" for mobile selling</p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-2">1.3 Changing Your Password</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Click on your profile icon (top right corner)</li>
                <li>Select "Change Password"</li>
                <li>Enter your current password</li>
                <li>Enter and confirm your new password</li>
                <li>Click "Change Password" to save</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Product Management - Admin/Manager Only */}
        {canSeeSection(["admin", "manager"]) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              2. Master Product Catalog (Admin/Manager)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Important:</strong> Master products must be created before you can add inventory to shops
              </AlertDescription>
            </Alert>

            <div>
              <h3 className="font-semibold mb-2">2.1 Adding a New Product</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Admin → Products</li>
                <li>Click "Add Product" button</li>
                <li>Fill in the product details:
                  <ul className="list-circle list-inside ml-6 mt-1">
                    <li><strong>Product Name:</strong> e.g., "Samsung Galaxy A23", "USB Type-C Cable"</li>
                    <li><strong>Product Type:</strong> Select Accessory, Phone, SIM Card, or Airtime</li>
                    <li><strong>Category:</strong> Optional - helps with filtering</li>
                    <li><strong>Suggested Price:</strong> Retail price suggestion</li>
                    <li><strong>Description:</strong> Detailed product information (will appear on sales receipts)</li>
                    <li><strong>Requires Barcode:</strong> Check if product needs barcode scanning</li>
                    <li><strong>Requires Serial Tracking:</strong> Check for phones (IMEI tracking)</li>
                  </ul>
                </li>
                <li>Click "Create Product"</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">2.2 Editing Products</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Find the product in the list</li>
                <li>Click the menu icon (three dots)</li>
                <li>Select "Edit"</li>
                <li>Update the necessary fields</li>
                <li>Click "Save Changes"</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">2.3 Managing Categories</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Admin → Categories</li>
                <li>Click "Add Category" to create new categories</li>
                <li>Categories help organize products for easier filtering</li>
              </ul>
            </div>
          </CardContent>
        </Card>
        )}

        {/* Inventory Management - Admin/Manager/Shop Manager */}
        {canSeeSection(["admin", "manager", "shop_manager"]) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              3. Inventory Management
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">3.1 Distributing Stock (Admin/Manager)</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Inventory → Unified Inventory (or specific inventory type)</li>
                <li>Click "Distribute Stock" button</li>
                <li>Select the shop to receive stock</li>
                <li>Select the product from master catalog</li>
                <li>Enter quantity or specific details:
                  <ul className="list-circle list-inside ml-6 mt-1">
                    <li><strong>Accessories/Airtime:</strong> Enter quantity</li>
                    <li><strong>Phones:</strong> Enter IMEI number (one at a time)</li>
                    <li><strong>SIM Cards:</strong> Enter barcode/ICCID (one at a time)</li>
                  </ul>
                </li>
                <li>Set the selling price for that shop</li>
                <li>Click "Distribute" to complete</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">3.2 Adding Stock (Shop Manager)</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Navigate to your inventory page</li>
                <li>Click "Add Stock" button</li>
                <li>Select product from master catalog</li>
                <li>Enter quantity or serial/barcode details</li>
                <li>Set your selling price</li>
                <li>Click "Add Stock"</li>
                <li><em>Note: You can only add stock to your assigned shop</em></li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">3.3 Viewing Inventory</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li><strong>Unified Inventory:</strong> See all products in one place</li>
                <li><strong>By Category:</strong> Phone Inventory, SIM Inventory, Accessory Inventory, Airtime Inventory</li>
                <li><strong>Low Stock Items:</strong> Quick view of items running low</li>
                <li>Use filters to search by name, category, or status</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">3.4 Stock Allocations (for Field Agents)</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Transfers → Allocations</li>
                <li>Click "Create Allocation"</li>
                <li>Select the agent to receive stock</li>
                <li>Select shop (source of stock)</li>
                <li>Choose product type and items to allocate</li>
                <li>Enter quantities for each item</li>
                <li>Click "Create Allocation"</li>
                <li><em>Agents can only sell from allocated stock when in field mode</em></li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">3.5 Exporting Inventory</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>On any inventory page, click "Export CSV"</li>
                <li>The file will download with current stock levels</li>
                <li>Shop managers will see their shop name in the export</li>
              </ul>
            </div>
          </CardContent>
        </Card>
        )}

        {/* Sales Management - All Roles */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              4. Making Sales
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">4.1 Processing a Sale</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Sales → New Sale</li>
                <li>Select product category tab (Accessories, Phones, SIM Cards, Airtime)</li>
                <li>Browse or search for products</li>
                <li>Click on a product to add it to cart:
                  <ul className="list-circle list-inside ml-6 mt-1">
                    <li><strong>Accessories:</strong> Select quantity</li>
                    <li><strong>Phones:</strong> Select specific phone by IMEI</li>
                    <li><strong>SIM Cards:</strong> Scan barcode or select from list</li>
                    <li><strong>Airtime:</strong> Select amount/value</li>
                  </ul>
                </li>
                <li>Review items in cart (right side panel)</li>
                <li>Adjust quantities if needed</li>
                <li>Select payment method (Cash, M-Pesa, Bank)</li>
                <li>Add notes (optional)</li>
                <li>Click "Complete Sale"</li>
                <li>Wait for confirmation message - <strong>Do not click multiple times!</strong></li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">4.2 Field Agent Sales</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Ensure you have stock allocated to you</li>
                <li>Toggle "Field Mode" ON in your profile</li>
                <li>You will only see products allocated to you</li>
                <li>Process sales normally as described above</li>
                <li>Sales are recorded against your allocations</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">4.3 Viewing Sales History</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Sales → Sales History</li>
                <li>Use filters to find specific sales:
                  <ul className="list-circle list-inside ml-6 mt-1">
                    <li>Date range</li>
                    <li>Payment method</li>
                    <li>Search by product name or sale ID</li>
                  </ul>
                </li>
                <li>Click on any sale to view full details</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">4.4 Reversing a Sale (Admin Only)</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Sales History</li>
                <li>Find the sale to reverse</li>
                <li>Click menu icon → "Delete Sale"</li>
                <li>Confirm the reversal</li>
                <li><em>Note: Stock will be returned to inventory</em></li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">4.5 Using Barcode Scanner</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>On New Sale page (SIM Cards tab), click "Scan Barcode"</li>
                <li>Allow camera access when prompted</li>
                <li>Point camera at SIM card barcode</li>
                <li>Scanner will automatically detect and add to cart</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Reports */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              5. Reports & Analytics
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">5.1 Accessing Reports</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Reports from the main menu</li>
                <li>Available reports:
                  <ul className="list-circle list-inside ml-6 mt-1">
                    <li><strong>Sales Overview:</strong> Total sales, revenue, trends</li>
                    <li><strong>Profit Analysis:</strong> Profit margins and earnings</li>
                    <li><strong>Agent Performance:</strong> Sales by agent/shop manager</li>
                    <li><strong>Top Products:</strong> Best-selling items</li>
                    <li><strong>Sales Trends:</strong> Daily/weekly/monthly charts</li>
                  </ul>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">5.2 Using Filters</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Select date range to filter reports</li>
                <li>Filter by shop (admin/manager only)</li>
                <li>Filter by agent or product type</li>
                <li>Click "Apply Filters" to update report</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">5.3 Exporting Reports</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Most reports have an "Export CSV" button</li>
                <li>Click to download report data</li>
                <li>Open in Excel or Google Sheets for further analysis</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* User Management - Admin/Manager/Shop Manager */}
        {canSeeSection(["admin", "manager", "shop_manager"]) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              6. User Management (Admin/Manager/Shop Manager)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">6.1 Creating a New User</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Admin → Users</li>
                <li>Click "Add User" button</li>
                <li>Fill in user details:
                  <ul className="list-circle list-inside ml-6 mt-1">
                    <li><strong>Full Name:</strong> User's complete name</li>
                    <li><strong>Email:</strong> Valid email address (used for login)</li>
                    <li><strong>Phone Number:</strong> Contact number</li>
                    <li><strong>Role:</strong> Admin, Manager, Shop Manager, or Agent</li>
                    <li><strong>Shop:</strong> Assign shop (required for Shop Manager and Agent only)</li>
                    <li><strong>Password:</strong> Set initial password (user can change later)</li>
                  </ul>
                </li>
                <li>Click "Create User"</li>
                <li><em>Note: Admins and Managers are not assigned to specific shops</em></li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">6.2 Editing User Details</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Find the user in the list</li>
                <li>Click menu icon (three dots) → "Edit"</li>
                <li>Update necessary information</li>
                <li><strong>Change Password:</strong> Enter new password if needed</li>
                <li>Click "Save Changes"</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">6.3 User Visibility by Role</h3>
              <div className="space-y-2 ml-4 text-sm">
                <p><strong>Admin:</strong> Can see all users</p>
                <p><strong>Manager:</strong> Can see all shop managers and agents (no admin accounts)</p>
                <p><strong>Shop Manager:</strong> Can only see users from their assigned shop (no admin/manager accounts)</p>
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-2">6.4 Deleting Users</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Only Admin and Manager roles can delete users</li>
                <li>Click menu icon → "Delete"</li>
                <li>Confirm the deletion</li>
                <li><em>Warning: This action cannot be undone</em></li>
              </ul>
            </div>
          </CardContent>
        </Card>
        )}

        {/* Shop Management - Admin/Manager Only */}
        {canSeeSection(["admin", "manager"]) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              7. Shop Management (Admin/Manager)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">7.1 Adding a New Shop</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Admin → Shops</li>
                <li>Click "Add Shop"</li>
                <li>Enter shop details:
                  <ul className="list-circle list-inside ml-6 mt-1">
                    <li>Shop Name</li>
                    <li>Location/Address</li>
                    <li>Contact Information</li>
                  </ul>
                </li>
                <li>Click "Create Shop"</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">7.2 Editing Shop Details</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Find the shop in the list</li>
                <li>Click "Edit" button</li>
                <li>Update information as needed</li>
                <li>Save changes</li>
              </ul>
            </div>
          </CardContent>
        </Card>
        )}

        {/* Promotions - Admin/Manager Only */}
        {canSeeSection(["admin", "manager"]) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              8. Promotions (Admin/Manager)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">8.1 Creating a Promotion</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Go to Admin → Promotions</li>
                <li>Click "Add Promotion"</li>
                <li>Fill in promotion details:
                  <ul className="list-circle list-inside ml-6 mt-1">
                    <li><strong>Name:</strong> Promotion title</li>
                    <li><strong>Discount Type:</strong> Percentage or Fixed Amount</li>
                    <li><strong>Discount Value:</strong> e.g., 10% or KES 500</li>
                    <li><strong>Start/End Date:</strong> Promotion period</li>
                    <li><strong>Products:</strong> Select which products are on promotion</li>
                  </ul>
                </li>
                <li>Click "Create Promotion"</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">8.2 How Promotions Work</h3>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                <li>Promoted products show a "badge" in the sales interface</li>
                <li>Discounts are automatically applied during checkout</li>
                <li>Original price and discounted price both display</li>
                <li>Total savings are shown on receipts</li>
              </ul>
            </div>
          </CardContent>
        </Card>
        )}

        {/* Troubleshooting - All Roles */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              9. Troubleshooting & Common Issues
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="font-semibold mb-2">9.1 "No Products Available" When Making Sale</h3>
              <div className="ml-4 space-y-2">
                <p className="text-sm"><strong>Problem:</strong> Cannot see any products in New Sale page</p>
                <p className="text-sm"><strong>Solution:</strong></p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                  <li>Ensure master products have been created (Admin → Products)</li>
                  <li>Verify stock has been distributed to your shop</li>
                  <li>Check that products are marked as "In Stock"</li>
                  <li>For field agents: Ensure you have stock allocated and field mode is enabled</li>
                </ul>
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-2">9.2 "Sale Failed" Error</h3>
              <div className="ml-4 space-y-2">
                <p className="text-sm"><strong>Solution:</strong></p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                  <li>Check your internet connection</li>
                  <li>Verify that products are still in stock</li>
                  <li>Do not click "Complete Sale" multiple times - wait for response</li>
                  <li>Refresh the page and try again</li>
                </ul>
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-2">9.3 Cannot See Certain Users</h3>
              <div className="ml-4 space-y-2">
                <p className="text-sm"><strong>Solution:</strong></p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                  <li>This is based on your role permissions</li>
                  <li>Shop Managers only see users from their shop</li>
                  <li>Managers cannot see admin accounts</li>
                  <li>Contact your administrator if you need access</li>
                </ul>
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-2">9.4 Barcode Scanner Not Working</h3>
              <div className="ml-4 space-y-2">
                <p className="text-sm"><strong>Solution:</strong></p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                  <li>Allow camera permissions in your browser</li>
                  <li>Ensure good lighting on the barcode</li>
                  <li>Hold camera steady and at appropriate distance</li>
                  <li>Try manual entry if scanning repeatedly fails</li>
                </ul>
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-2">9.5 Forgot Password</h3>
              <div className="ml-4 space-y-2">
                <p className="text-sm"><strong>Solution:</strong></p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                  <li>Contact your administrator or manager</li>
                  <li>They can reset your password from Users page</li>
                  <li>You will receive a new password to use for login</li>
                  <li>Change your password immediately after logging in</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Best Practices */}
        <Card className="border-primary">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" />
              10. Best Practices
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <ArrowRight className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm"><strong>Keep product descriptions detailed</strong> - They appear on receipts and help identify products quickly</p>
            </div>
            <div className="flex gap-2">
              <ArrowRight className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm"><strong>Update inventory regularly</strong> - Distribute stock as soon as it arrives to keep accurate records</p>
            </div>
            <div className="flex gap-2">
              <ArrowRight className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm"><strong>Use categories</strong> - Categorize products for easier filtering and reporting</p>
            </div>
            <div className="flex gap-2">
              <ArrowRight className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm"><strong>Monitor low stock alerts</strong> - Check Low Stock Items page regularly to avoid stockouts</p>
            </div>
            <div className="flex gap-2">
              <ArrowRight className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm"><strong>Reconcile allocations</strong> - Field agents should report sales promptly and reconcile allocations weekly</p>
            </div>
            <div className="flex gap-2">
              <ArrowRight className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm"><strong>Review reports weekly</strong> - Use analytics to understand sales patterns and make informed decisions</p>
            </div>
            <div className="flex gap-2">
              <ArrowRight className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm"><strong>Train new users</strong> - Ensure all users understand their role and responsibilities before giving access</p>
            </div>
            <div className="flex gap-2">
              <ArrowRight className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm"><strong>Secure passwords</strong> - Use strong passwords and change them regularly</p>
            </div>
          </CardContent>
        </Card>

        {/* Quick Reference */}
        <Card className="bg-muted/50">
          <CardHeader>
            <CardTitle>Quick Reference - Common Tasks</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="font-semibold mb-1">Add Stock:</p>
                <p className="text-muted-foreground">Inventory → Distribute/Add Stock</p>
              </div>
              <div>
                <p className="font-semibold mb-1">Make a Sale:</p>
                <p className="text-muted-foreground">Sales → New Sale</p>
              </div>
              <div>
                <p className="font-semibold mb-1">View Reports:</p>
                <p className="text-muted-foreground">Reports → Select report type</p>
              </div>
              <div>
                <p className="font-semibold mb-1">Add User:</p>
                <p className="text-muted-foreground">Admin → Users → Add User</p>
              </div>
              <div>
                <p className="font-semibold mb-1">Create Product:</p>
                <p className="text-muted-foreground">Admin → Products → Add Product</p>
              </div>
              <div>
                <p className="font-semibold mb-1">Allocate to Agent:</p>
                <p className="text-muted-foreground">Transfers → Allocations → Create</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            For additional support or questions not covered in this guide, please contact your system administrator.
          </AlertDescription>
        </Alert>
      </div>
    </div>
  );
};

export default SystemGuide;
