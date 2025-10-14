-- Add audit columns to inventory table
ALTER TABLE inventory 
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS distributed_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS last_distribution_date timestamp with time zone;

-- Add audit columns to phones table
ALTER TABLE phones 
  ADD COLUMN IF NOT EXISTS distributed_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS distribution_date timestamp with time zone;

-- Add audit columns to sim_cards table
ALTER TABLE sim_cards 
  ADD COLUMN IF NOT EXISTS distributed_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS distribution_date timestamp with time zone;

-- Create stock distributions table
CREATE TABLE IF NOT EXISTS stock_distributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES product_master_catalog(id) NOT NULL,
  product_type product_type NOT NULL,
  distributor_id uuid REFERENCES auth.users(id) NOT NULL,
  distribution_date timestamp with time zone DEFAULT now(),
  method text DEFAULT 'manual',
  notes text,
  created_at timestamp with time zone DEFAULT now()
);

-- Create stock distribution items table
CREATE TABLE IF NOT EXISTS stock_distribution_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  distribution_id uuid REFERENCES stock_distributions(id) ON DELETE CASCADE NOT NULL,
  shop_id uuid REFERENCES shops(id) NOT NULL,
  quantity integer,
  unit_price numeric,
  phone_id uuid REFERENCES phones(id),
  sim_card_id uuid REFERENCES sim_cards(id),
  serial_number text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT check_quantity_or_item CHECK (
    (quantity IS NOT NULL AND phone_id IS NULL AND sim_card_id IS NULL) OR
    (quantity IS NULL AND (phone_id IS NOT NULL OR sim_card_id IS NOT NULL))
  )
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_stock_distributions_product ON stock_distributions(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_distributions_distributor ON stock_distributions(distributor_id);
CREATE INDEX IF NOT EXISTS idx_stock_distribution_items_shop ON stock_distribution_items(shop_id);
CREATE INDEX IF NOT EXISTS idx_stock_distribution_items_phone ON stock_distribution_items(phone_id);
CREATE INDEX IF NOT EXISTS idx_stock_distribution_items_sim ON stock_distribution_items(sim_card_id);

-- Enable RLS
ALTER TABLE stock_distributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_distribution_items ENABLE ROW LEVEL SECURITY;

-- RLS Policies for stock_distributions
CREATE POLICY "Admins and managers can view distributions"
  ON stock_distributions FOR SELECT
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR
    has_role(auth.uid(), 'shop_manager'::app_role)
  );

CREATE POLICY "Managers can create distributions"
  ON stock_distributions FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR
    has_role(auth.uid(), 'shop_manager'::app_role)
  );

-- RLS Policies for stock_distribution_items
CREATE POLICY "Users can view distribution items for their shop"
  ON stock_distribution_items FOR SELECT
  USING (
    shop_id = get_user_shop_id(auth.uid()) OR
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'manager'::app_role)
  );

CREATE POLICY "Managers can create distribution items"
  ON stock_distribution_items FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR
    (has_role(auth.uid(), 'shop_manager'::app_role) AND shop_id = get_user_shop_id(auth.uid()))
  );

-- Trigger to auto-update inventory audit fields
CREATE OR REPLACE FUNCTION update_inventory_audit_fields()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  NEW.updated_by = auth.uid();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER inventory_audit_trigger
  BEFORE UPDATE ON inventory
  FOR EACH ROW
  EXECUTE FUNCTION update_inventory_audit_fields();