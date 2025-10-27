-- Fix Critical Security Issues

-- 1. Fix Sales Items RLS - Prevent cross-shop fraud
DROP POLICY IF EXISTS "Agents can create sales items" ON sales_items;
CREATE POLICY "Agents can create sales items for their shop" 
ON sales_items FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM sales 
    WHERE sales.id = sales_items.sale_id 
    AND sales.shop_id = get_user_shop_id(auth.uid())
  )
);

-- 2. Fix Audit Logs RLS - Block direct inserts from client code
DROP POLICY IF EXISTS "System can insert audit logs" ON audit_logs;
CREATE POLICY "Only triggers can insert audit logs" 
ON audit_logs FOR INSERT 
WITH CHECK (false);

-- 3. Add database constraint to prevent negative inventory (race condition protection)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'stock_non_negative'
  ) THEN
    ALTER TABLE inventory ADD CONSTRAINT stock_non_negative CHECK (stock_quantity >= 0);
  END IF;
END $$;

-- 4. Restrict profiles phone number visibility - Only user and shop managers
DROP POLICY IF EXISTS "Admins and managers can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Shop managers can view profiles in their shop" ON profiles;

CREATE POLICY "Admins can view all profiles"
ON profiles FOR SELECT
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Managers can view profiles in assigned shops"
ON profiles FOR SELECT
USING (
  has_role(auth.uid(), 'manager') 
  AND EXISTS (
    SELECT 1 FROM shop_managers 
    WHERE shop_managers.manager_id = auth.uid() 
    AND shop_managers.shop_id = profiles.shop_id
  )
);

CREATE POLICY "Shop managers can view profiles in their shop"
ON profiles FOR SELECT
USING (
  has_role(auth.uid(), 'shop_manager') 
  AND shop_id = get_user_shop_id(auth.uid())
);

-- 5. Add indexes for better performance on security-critical queries
CREATE INDEX IF NOT EXISTS idx_sales_shop_id ON sales(shop_id);
CREATE INDEX IF NOT EXISTS idx_sales_items_sale_id ON sales_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_shop_managers_manager_shop ON shop_managers(manager_id, shop_id);