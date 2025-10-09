-- Add 'phone' to product_type enum
ALTER TYPE product_type ADD VALUE IF NOT EXISTS 'phone';

-- Create phones table for individual phone tracking
CREATE TABLE IF NOT EXISTS public.phones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  inventory_id UUID REFERENCES public.inventory(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  imei TEXT NOT NULL UNIQUE,
  serial_number TEXT,
  model TEXT,
  barcode TEXT,
  batch_number TEXT,
  status TEXT DEFAULT 'in_stock' CHECK (status IN ('in_stock', 'sold', 'faulty', 'returned')),
  warranty_expires_at DATE,
  purchase_date DATE,
  sold_in_sale_id UUID REFERENCES public.sales(id),
  activation_date TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on phones table
ALTER TABLE public.phones ENABLE ROW LEVEL SECURITY;

-- RLS Policies for phones table
CREATE POLICY "Admins and managers can manage phones"
  ON public.phones
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role)
  );

CREATE POLICY "Shop managers can manage phones in their shop"
  ON public.phones
  FOR ALL
  USING (
    has_role(auth.uid(), 'shop_manager'::app_role) AND 
    shop_id = get_user_shop_id(auth.uid())
  );

CREATE POLICY "Agents can update phones when selling"
  ON public.phones
  FOR UPDATE
  USING (shop_id = get_user_shop_id(auth.uid()));

CREATE POLICY "Users can view phones from their shop"
  ON public.phones
  FOR SELECT
  USING (
    shop_id = get_user_shop_id(auth.uid()) OR 
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role)
  );

-- Add trigger for updated_at
CREATE TRIGGER update_phones_updated_at
  BEFORE UPDATE ON public.phones
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_phones_imei ON public.phones(imei);
CREATE INDEX IF NOT EXISTS idx_phones_shop_id ON public.phones(shop_id);
CREATE INDEX IF NOT EXISTS idx_phones_status ON public.phones(status);
CREATE INDEX IF NOT EXISTS idx_phones_inventory_id ON public.phones(inventory_id);