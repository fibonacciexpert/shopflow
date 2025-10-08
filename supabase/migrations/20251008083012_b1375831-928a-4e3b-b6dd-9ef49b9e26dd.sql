-- Phase 1: Core Adjustments Migration

-- 1. Update RLS policies for Manager permissions

-- Allow managers to create and update users (profiles)
DROP POLICY IF EXISTS "Managers can manage profiles" ON public.profiles;
CREATE POLICY "Managers can manage profiles" 
ON public.profiles 
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

-- Allow shop managers to create and manage users in their shop
DROP POLICY IF EXISTS "Shop managers can manage shop profiles" ON public.profiles;
CREATE POLICY "Shop managers can manage shop profiles" 
ON public.profiles 
FOR ALL
USING (
  has_role(auth.uid(), 'shop_manager'::app_role) 
  AND shop_id = get_user_shop_id(auth.uid())
)
WITH CHECK (
  has_role(auth.uid(), 'shop_manager'::app_role) 
  AND shop_id = get_user_shop_id(auth.uid())
);

-- Allow managers to create and manage shops
DROP POLICY IF EXISTS "Managers can manage shops" ON public.shops;
CREATE POLICY "Managers can manage shops" 
ON public.shops 
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

-- Allow managers and shop managers to assign roles
DROP POLICY IF EXISTS "Managers can assign roles" ON public.user_roles;
CREATE POLICY "Managers can assign roles" 
ON public.user_roles 
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'shop_manager'::app_role));

-- 2. Create inventory_suggestions table for agent suggestions
CREATE TABLE IF NOT EXISTS public.inventory_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  description TEXT,
  suggested_price NUMERIC,
  quantity INTEGER DEFAULT 1,
  unit TEXT DEFAULT 'pcs',
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  rejection_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on inventory_suggestions
ALTER TABLE public.inventory_suggestions ENABLE ROW LEVEL SECURITY;

-- Agents can create suggestions and view their own
CREATE POLICY "Agents can create suggestions" 
ON public.inventory_suggestions 
FOR INSERT
WITH CHECK (agent_id = auth.uid() AND shop_id = get_user_shop_id(auth.uid()));

CREATE POLICY "Agents can view their suggestions" 
ON public.inventory_suggestions 
FOR SELECT
USING (agent_id = auth.uid());

-- Managers and shop managers can view and update suggestions
CREATE POLICY "Managers can manage suggestions" 
ON public.inventory_suggestions 
FOR ALL
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'manager'::app_role)
  OR (has_role(auth.uid(), 'shop_manager'::app_role) AND shop_id = get_user_shop_id(auth.uid()))
);

-- Add trigger for updated_at
CREATE TRIGGER update_inventory_suggestions_updated_at
BEFORE UPDATE ON public.inventory_suggestions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Create index for low-stock queries
CREATE INDEX IF NOT EXISTS idx_inventory_low_stock 
ON public.inventory(shop_id, stock_quantity, reorder_level) 
WHERE stock_quantity <= reorder_level;