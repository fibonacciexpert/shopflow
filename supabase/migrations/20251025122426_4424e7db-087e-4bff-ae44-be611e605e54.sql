-- Phase 1: Database Schema for Field Agent Allocation System

-- 1.1 Update Profiles Table with agent_mode
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS agent_mode TEXT DEFAULT 'shop' 
CHECK (agent_mode IN ('shop', 'field'));

CREATE INDEX IF NOT EXISTS idx_profiles_agent_mode ON public.profiles(agent_mode);

COMMENT ON COLUMN public.profiles.agent_mode IS 
'Agent operation mode: shop (full inventory) or field (allocated items only)';

-- 1.2 Create Agent Allocations Table
CREATE TABLE public.agent_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_number TEXT,
  agent_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  allocated_by UUID NOT NULL REFERENCES auth.users(id),
  allocation_date TIMESTAMP WITH TIME ZONE DEFAULT now(),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'recalled')),
  
  -- Reconciliation fields
  reconciled_at TIMESTAMP WITH TIME ZONE,
  reconciled_by UUID REFERENCES auth.users(id),
  reconciliation_notes TEXT,
  
  -- Metadata
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.agent_allocations ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_agent_allocations_agent_id ON public.agent_allocations(agent_id);
CREATE INDEX idx_agent_allocations_shop_id ON public.agent_allocations(shop_id);
CREATE INDEX idx_agent_allocations_status ON public.agent_allocations(status);
CREATE INDEX idx_agent_allocations_date ON public.agent_allocations(allocation_date DESC);

-- RLS Policies
CREATE POLICY "Agents can view their own allocations"
ON public.agent_allocations FOR SELECT
USING (agent_id = auth.uid());

CREATE POLICY "Managers can view allocations in their shop"
ON public.agent_allocations FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'manager', 'shop_manager')
  )
);

CREATE POLICY "Managers can create allocations"
ON public.agent_allocations FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'manager', 'shop_manager')
  )
);

CREATE POLICY "Managers can update allocations"
ON public.agent_allocations FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'manager', 'shop_manager')
  )
);

-- Trigger for updated_at
CREATE TRIGGER update_allocations_updated_at
BEFORE UPDATE ON public.agent_allocations
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 1.3 Create Agent Allocation Items Table
CREATE TABLE public.agent_allocation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id UUID NOT NULL REFERENCES public.agent_allocations(id) ON DELETE CASCADE,
  product_type TEXT NOT NULL CHECK (product_type IN ('sim_card', 'airtime')),
  
  -- For SIM cards (individual tracking)
  sim_card_id UUID REFERENCES public.sim_cards(id) ON DELETE SET NULL,
  
  -- For airtime (quantity-based)
  inventory_id UUID REFERENCES public.inventory(id) ON DELETE SET NULL,
  quantity_allocated INTEGER CHECK (quantity_allocated > 0),
  quantity_sold INTEGER DEFAULT 0 CHECK (quantity_sold >= 0),
  quantity_returned INTEGER CHECK (quantity_returned >= 0),
  
  -- Loss tracking
  loss_reason TEXT,
  loss_action_taken TEXT,
  
  -- Pricing & metadata
  unit_price NUMERIC(10, 2) DEFAULT 0,
  network_provider TEXT,
  denomination NUMERIC,
  item_name TEXT NOT NULL,
  
  -- Timestamps
  allocated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  reconciled_at TIMESTAMP WITH TIME ZONE,
  
  -- Constraints
  CONSTRAINT check_sim_or_airtime CHECK (
    (product_type = 'sim_card' AND sim_card_id IS NOT NULL AND inventory_id IS NULL AND quantity_allocated IS NULL)
    OR
    (product_type = 'airtime' AND inventory_id IS NOT NULL AND quantity_allocated IS NOT NULL AND sim_card_id IS NULL)
  ),
  
  CONSTRAINT check_quantities_valid CHECK (
    quantity_sold <= COALESCE(quantity_allocated, 1) AND
    quantity_returned <= COALESCE(quantity_allocated, 1) - COALESCE(quantity_sold, 0)
  )
);

-- Enable RLS
ALTER TABLE public.agent_allocation_items ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_allocation_items_allocation_id ON public.agent_allocation_items(allocation_id);
CREATE INDEX idx_allocation_items_sim_card_id ON public.agent_allocation_items(sim_card_id);
CREATE INDEX idx_allocation_items_inventory_id ON public.agent_allocation_items(inventory_id);
CREATE INDEX idx_allocation_items_product_type ON public.agent_allocation_items(product_type);

-- RLS Policies
CREATE POLICY "Agents can view their allocation items"
ON public.agent_allocation_items FOR SELECT
USING (
  allocation_id IN (
    SELECT id FROM agent_allocations WHERE agent_id = auth.uid()
  )
);

CREATE POLICY "Managers can view allocation items"
ON public.agent_allocation_items FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'manager', 'shop_manager')
  )
);

CREATE POLICY "Managers can manage allocation items"
ON public.agent_allocation_items FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'manager', 'shop_manager')
  )
);

CREATE POLICY "Agents can update sold quantities"
ON public.agent_allocation_items FOR UPDATE
USING (
  allocation_id IN (
    SELECT id FROM agent_allocations WHERE agent_id = auth.uid() AND status = 'active'
  )
)
WITH CHECK (
  allocation_id IN (
    SELECT id FROM agent_allocations WHERE agent_id = auth.uid() AND status = 'active'
  )
);

-- 1.4 Update SIM Cards Table
ALTER TABLE public.sim_cards 
ADD COLUMN IF NOT EXISTS allocated_to_agent UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS allocated_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS allocation_id UUID REFERENCES public.agent_allocations(id);

-- Update status constraint to include 'allocated'
ALTER TABLE public.sim_cards DROP CONSTRAINT IF EXISTS sim_cards_status_check;
ALTER TABLE public.sim_cards ADD CONSTRAINT sim_cards_status_check 
CHECK (status IN ('in_stock', 'sold', 'reserved', 'allocated'));

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_sim_cards_allocated_to ON public.sim_cards(allocated_to_agent);
CREATE INDEX IF NOT EXISTS idx_sim_cards_allocation_id ON public.sim_cards(allocation_id);

-- 1.5 Create Database Functions

-- Function: Check Active Allocations Count
CREATE OR REPLACE FUNCTION public.get_active_allocations_count(p_agent_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::INTEGER
  FROM public.agent_allocations
  WHERE agent_id = p_agent_id AND status = 'active';
$$;

-- Function: Update Airtime Allocation Sold Quantity
CREATE OR REPLACE FUNCTION public.increment_allocation_sold(
  p_inventory_id UUID,
  p_agent_id UUID,
  p_quantity INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.agent_allocation_items
  SET quantity_sold = quantity_sold + p_quantity
  WHERE inventory_id = p_inventory_id
    AND product_type = 'airtime'
    AND allocation_id IN (
      SELECT id FROM public.agent_allocations 
      WHERE agent_id = p_agent_id AND status = 'active'
    );
    
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active allocation found for this airtime product';
  END IF;
END;
$$;

-- Function: Get Agent's Available Allocated Items
CREATE OR REPLACE FUNCTION public.get_agent_allocated_items(p_agent_id UUID)
RETURNS TABLE (
  allocation_id UUID,
  product_type TEXT,
  item_name TEXT,
  network_provider TEXT,
  denomination NUMERIC,
  quantity_allocated INTEGER,
  quantity_sold INTEGER,
  quantity_remaining INTEGER,
  unit_price NUMERIC,
  inventory_id UUID
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    aai.allocation_id,
    aai.product_type,
    aai.item_name,
    aai.network_provider,
    aai.denomination,
    aai.quantity_allocated,
    aai.quantity_sold,
    (COALESCE(aai.quantity_allocated, 1) - COALESCE(aai.quantity_sold, 0)) as quantity_remaining,
    aai.unit_price,
    aai.inventory_id
  FROM public.agent_allocation_items aai
  JOIN public.agent_allocations aa ON aa.id = aai.allocation_id
  WHERE aa.agent_id = p_agent_id 
    AND aa.status = 'active'
    AND (
      (aai.product_type = 'sim_card' AND aai.sim_card_id IN (
        SELECT id FROM sim_cards WHERE status IN ('in_stock', 'allocated')
      ))
      OR
      (aai.product_type = 'airtime' AND (aai.quantity_allocated - aai.quantity_sold) > 0)
    );
$$;