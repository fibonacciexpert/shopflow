-- Create product_categories table
CREATE TABLE public.product_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  icon TEXT,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS for product_categories
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;

-- RLS policies for product_categories
CREATE POLICY "Everyone can view active categories"
  ON public.product_categories
  FOR SELECT
  USING (status = 'active' OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage categories"
  ON public.product_categories
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create product_type enum
CREATE TYPE product_type AS ENUM ('sim_card', 'accessory');

-- Create sim_cards table
CREATE TABLE public.sim_cards (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  barcode TEXT NOT NULL UNIQUE,
  iccid TEXT,
  batch_number TEXT,
  inventory_id UUID REFERENCES public.inventory(id),
  status TEXT DEFAULT 'in_stock' CHECK (status IN ('in_stock', 'sold', 'activated', 'expired')),
  sold_in_sale_id UUID REFERENCES public.sales(id),
  activation_date TIMESTAMP WITH TIME ZONE,
  expiry_date DATE,
  shop_id UUID NOT NULL REFERENCES public.shops(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS for sim_cards
ALTER TABLE public.sim_cards ENABLE ROW LEVEL SECURITY;

-- RLS policies for sim_cards
CREATE POLICY "Users can view sim cards from their shop"
  ON public.sim_cards
  FOR SELECT
  USING (
    shop_id = get_user_shop_id(auth.uid()) 
    OR has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'manager'::app_role)
  );

CREATE POLICY "Agents can update sim cards when selling"
  ON public.sim_cards
  FOR UPDATE
  USING (
    shop_id = get_user_shop_id(auth.uid())
  );

CREATE POLICY "Admins and managers can manage sim cards"
  ON public.sim_cards
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'manager'::app_role)
  );

-- Add new columns to inventory table
ALTER TABLE public.inventory 
  ADD COLUMN category_id UUID REFERENCES public.product_categories(id),
  ADD COLUMN product_type product_type DEFAULT 'accessory',
  ADD COLUMN barcode TEXT,
  ADD COLUMN has_barcode BOOLEAN DEFAULT false,
  ADD COLUMN requires_serial_tracking BOOLEAN DEFAULT false;

-- Add new columns to sales_items table
ALTER TABLE public.sales_items 
  ADD COLUMN sim_card_id UUID REFERENCES public.sim_cards(id),
  ADD COLUMN barcode_scanned TEXT;

-- Create indexes for performance
CREATE INDEX idx_inventory_barcode ON public.inventory(barcode) WHERE barcode IS NOT NULL;
CREATE INDEX idx_inventory_category ON public.inventory(category_id);
CREATE INDEX idx_simcards_barcode ON public.sim_cards(barcode);
CREATE INDEX idx_simcards_shop ON public.sim_cards(shop_id);
CREATE INDEX idx_simcards_status ON public.sim_cards(status);
CREATE INDEX idx_sales_items_sim_card ON public.sales_items(sim_card_id);

-- Insert default categories
INSERT INTO public.product_categories (name, icon, sort_order) VALUES
  ('SIM Cards', 'Smartphone', 1),
  ('Phone Cases', 'ShieldCheck', 2),
  ('Chargers', 'Zap', 3),
  ('Cables', 'Cable', 4),
  ('Headphones', 'Headphones', 5),
  ('Screen Protectors', 'Shield', 6),
  ('Accessories', 'Package', 7);

-- Trigger to update updated_at timestamp for product_categories
CREATE TRIGGER update_product_categories_updated_at
  BEFORE UPDATE ON public.product_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger to update updated_at timestamp for sim_cards
CREATE TRIGGER update_sim_cards_updated_at
  BEFORE UPDATE ON public.sim_cards
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();