-- Add 'manager' to app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'manager';

-- Create product_master_catalog table
CREATE TABLE IF NOT EXISTS public.product_master_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  category_id UUID REFERENCES public.product_categories(id),
  product_type product_type DEFAULT 'accessory',
  requires_barcode BOOLEAN DEFAULT true,
  requires_serial_tracking BOOLEAN DEFAULT false,
  suggested_price NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive'))
);

-- Create shop_managers table (many-to-many)
CREATE TABLE IF NOT EXISTS public.shop_managers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  manager_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  assigned_by UUID REFERENCES auth.users(id),
  UNIQUE(shop_id, manager_id)
);

-- Add currency and country to shops table
ALTER TABLE public.shops 
  ADD COLUMN IF NOT EXISTS currency_code TEXT DEFAULT 'KES',
  ADD COLUMN IF NOT EXISTS country_code TEXT DEFAULT 'KE';

-- Add master_product_id to inventory
ALTER TABLE public.inventory 
  ADD COLUMN IF NOT EXISTS master_product_id UUID REFERENCES public.product_master_catalog(id);

-- Enable RLS on new tables
ALTER TABLE public.product_master_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_managers ENABLE ROW LEVEL SECURITY;

-- RLS Policies for product_master_catalog
CREATE POLICY "Admins can manage master products"
  ON public.product_master_catalog
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Managers can view master products"
  ON public.product_master_catalog
  FOR SELECT
  USING (has_role(auth.uid(), 'manager') OR has_role(auth.uid(), 'admin'));

-- RLS Policies for shop_managers
CREATE POLICY "Admins can manage shop managers"
  ON public.shop_managers
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Managers can view their assignments"
  ON public.shop_managers
  FOR SELECT
  USING (manager_id = auth.uid() OR has_role(auth.uid(), 'admin'));

-- Update inventory RLS to include managers
DROP POLICY IF EXISTS "Shop managers and admins can manage inventory" ON public.inventory;
CREATE POLICY "Shop managers and admins can manage inventory"
  ON public.inventory
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin') 
    OR has_role(auth.uid(), 'manager')
    OR (has_role(auth.uid(), 'shop_manager') AND shop_id = get_user_shop_id(auth.uid()))
  );

-- Update shops RLS for managers
CREATE POLICY "Managers can view their assigned shops"
  ON public.shops
  FOR SELECT
  USING (
    id IN (SELECT shop_id FROM public.shop_managers WHERE manager_id = auth.uid())
    OR has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'manager')
  );

-- Trigger for updated_at on product_master_catalog
CREATE TRIGGER update_product_master_catalog_updated_at
  BEFORE UPDATE ON public.product_master_catalog
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Update user role to admin (duncankigen24archive@gmail.com)
UPDATE public.user_roles 
SET role = 'admin' 
WHERE user_id = (
  SELECT id FROM auth.users WHERE email = 'duncankigen24archive@gmail.com'
);