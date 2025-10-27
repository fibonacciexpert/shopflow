-- Create promotions table for managing campaigns
CREATE TABLE promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  target_type TEXT NOT NULL CHECK (target_type IN ('product', 'category', 'product_type')),
  target_id UUID, -- references product_master_catalog.id OR product_categories.id
  target_product_type product_type, -- enum: 'accessory', 'phone', 'sim_card', 'airtime'
  shop_id UUID REFERENCES shops(id), -- NULL = global promotion
  promotional_price NUMERIC NOT NULL,
  discount_percentage NUMERIC, -- For display purposes
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  -- Validation: must have either target_id or target_product_type
  CONSTRAINT valid_target CHECK (
    (target_type = 'product_type' AND target_product_type IS NOT NULL) OR
    (target_type IN ('product', 'category') AND target_id IS NOT NULL)
  ),
  
  -- Validation: dates must be logical
  CONSTRAINT valid_dates CHECK (end_date > start_date)
);

-- Indexes for fast lookups
CREATE INDEX idx_promotions_active_dates ON promotions(is_active, start_date, end_date);
CREATE INDEX idx_promotions_target ON promotions(target_type, target_id);
CREATE INDEX idx_promotions_shop ON promotions(shop_id);
CREATE INDEX idx_promotions_product_type ON promotions(target_product_type) WHERE target_type = 'product_type';

-- Trigger for updated_at
CREATE TRIGGER update_promotions_updated_at
  BEFORE UPDATE ON promotions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- RLS Policies
ALTER TABLE promotions ENABLE ROW LEVEL SECURITY;

-- Admins can manage all promotions
CREATE POLICY "Admins can manage promotions"
ON promotions FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Managers can manage all promotions
CREATE POLICY "Managers can manage promotions"
ON promotions FOR ALL
USING (has_role(auth.uid(), 'manager'::app_role));

-- Shop managers can manage their shop promotions only
CREATE POLICY "Shop managers can manage their shop promotions"
ON promotions FOR ALL
USING (
  has_role(auth.uid(), 'shop_manager'::app_role) 
  AND shop_id = get_user_shop_id(auth.uid())
);

-- Everyone can view active promotions
CREATE POLICY "Everyone can view active promotions"
ON promotions FOR SELECT
USING (is_active = true AND now() BETWEEN start_date AND end_date);

-- Dynamic pricing function that respects promotions and agent mode
CREATE OR REPLACE FUNCTION get_effective_price(
  p_product_id UUID,
  p_shop_id UUID,
  p_product_type TEXT,
  p_category_id UUID DEFAULT NULL,
  p_agent_mode TEXT DEFAULT 'shop'
) RETURNS NUMERIC AS $$
DECLARE
  v_price NUMERIC;
  v_promo_price NUMERIC;
BEGIN
  -- Field agents get free SIMs (promotional)
  IF p_agent_mode = 'field' AND p_product_type = 'sim_card' THEN
    RETURN 0;
  END IF;

  -- Priority 1: Check for active product-specific promotion
  SELECT promotional_price INTO v_promo_price
  FROM promotions
  WHERE target_type = 'product' 
    AND target_id = p_product_id
    AND is_active = true
    AND now() BETWEEN start_date AND end_date
    AND (shop_id = p_shop_id OR shop_id IS NULL)
  ORDER BY shop_id NULLS LAST
  LIMIT 1;

  IF v_promo_price IS NOT NULL THEN
    RETURN v_promo_price;
  END IF;

  -- Priority 2: Check for category promotion
  IF p_category_id IS NOT NULL THEN
    SELECT promotional_price INTO v_promo_price
    FROM promotions
    WHERE target_type = 'category' 
      AND target_id = p_category_id
      AND is_active = true
      AND now() BETWEEN start_date AND end_date
      AND (shop_id = p_shop_id OR shop_id IS NULL)
    ORDER BY shop_id NULLS LAST
    LIMIT 1;

    IF v_promo_price IS NOT NULL THEN
      RETURN v_promo_price;
    END IF;
  END IF;

  -- Priority 3: Check for product_type promotion
  SELECT promotional_price INTO v_promo_price
  FROM promotions
  WHERE target_type = 'product_type' 
    AND target_product_type::text = p_product_type
    AND is_active = true
    AND now() BETWEEN start_date AND end_date
    AND (shop_id = p_shop_id OR shop_id IS NULL)
  ORDER BY shop_id NULLS LAST
  LIMIT 1;

  IF v_promo_price IS NOT NULL THEN
    RETURN v_promo_price;
  END IF;

  -- Priority 4: Fallback to regular pricing
  SELECT COALESCE(i.selling_price, pmc.selling_price, 0) INTO v_price
  FROM product_master_catalog pmc
  LEFT JOIN inventory i ON i.master_product_id = pmc.id AND i.shop_id = p_shop_id
  WHERE pmc.id = p_product_id;

  RETURN COALESCE(v_price, 0);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

-- Check if a product has an active promotion
CREATE OR REPLACE FUNCTION has_active_promotion(
  p_product_id UUID,
  p_shop_id UUID,
  p_product_type TEXT,
  p_category_id UUID DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
  v_has_promo BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM promotions
    WHERE is_active = true
      AND now() BETWEEN start_date AND end_date
      AND (shop_id = p_shop_id OR shop_id IS NULL)
      AND (
        (target_type = 'product' AND target_id = p_product_id) OR
        (target_type = 'category' AND target_id = p_category_id) OR
        (target_type = 'product_type' AND target_product_type::text = p_product_type)
      )
  ) INTO v_has_promo;
  
  RETURN COALESCE(v_has_promo, false);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;