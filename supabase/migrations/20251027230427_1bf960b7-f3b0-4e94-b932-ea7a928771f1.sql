-- Phase 1: Database Foundation - Cost Price & Profit Tracking

-- 1.1 Add cost_price and selling_price to product_master_catalog
ALTER TABLE product_master_catalog 
ADD COLUMN IF NOT EXISTS cost_price NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS selling_price NUMERIC;

-- Migrate existing suggested_price data to selling_price
UPDATE product_master_catalog 
SET selling_price = suggested_price
WHERE selling_price IS NULL;

-- Update cost_price based on 60% margin for existing products (adjust as needed)
UPDATE product_master_catalog 
SET cost_price = COALESCE(selling_price * 0.6, 0)
WHERE cost_price = 0 OR cost_price IS NULL;

-- 1.2 Add cost_price to inventory and rename unit_price to selling_price
ALTER TABLE inventory 
ADD COLUMN IF NOT EXISTS cost_price NUMERIC DEFAULT 0;

-- Create new selling_price column and copy unit_price values
ALTER TABLE inventory 
ADD COLUMN IF NOT EXISTS selling_price NUMERIC;

UPDATE inventory 
SET selling_price = unit_price
WHERE selling_price IS NULL;

-- Set cost_price based on 60% margin for existing inventory
UPDATE inventory 
SET cost_price = COALESCE(selling_price * 0.6, 0)
WHERE cost_price = 0 OR cost_price IS NULL;

-- 1.3 Add pricing columns to phones table
ALTER TABLE phones 
ADD COLUMN IF NOT EXISTS cost_price NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS selling_price NUMERIC DEFAULT 0;

-- Inherit prices from master catalog for existing phones
UPDATE phones p
SET cost_price = COALESCE(pmc.cost_price, 0),
    selling_price = COALESCE(pmc.selling_price, 0)
FROM product_master_catalog pmc
WHERE p.master_product_id = pmc.id 
  AND (p.cost_price = 0 OR p.selling_price = 0);

-- 1.4 Add pricing columns to sim_cards table
ALTER TABLE sim_cards 
ADD COLUMN IF NOT EXISTS cost_price NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS selling_price NUMERIC DEFAULT 50;

-- Inherit prices from master catalog for existing SIM cards
UPDATE sim_cards s
SET cost_price = COALESCE(pmc.cost_price, 0),
    selling_price = COALESCE(pmc.selling_price, 50)
FROM product_master_catalog pmc
WHERE s.master_product_id = pmc.id 
  AND (s.cost_price = 0 OR s.selling_price = 0);

-- 1.5 Add cost_price to sales_items for profit tracking
ALTER TABLE sales_items 
ADD COLUMN IF NOT EXISTS cost_price NUMERIC DEFAULT 0;

-- 1.6 Create profit calculation view
CREATE OR REPLACE VIEW sales_profit_view AS
SELECT 
  si.id,
  si.sale_id,
  si.item_name,
  si.quantity,
  si.unit_price as selling_price,
  si.cost_price,
  (si.unit_price - si.cost_price) as profit_per_unit,
  (si.unit_price - si.cost_price) * si.quantity as total_profit,
  s.agent_id,
  s.shop_id,
  s.created_at,
  s.status
FROM sales_items si
JOIN sales s ON s.id = si.sale_id;

COMMENT ON VIEW sales_profit_view IS 'Calculates profit per sale item by comparing selling price (unit_price) with cost_price';