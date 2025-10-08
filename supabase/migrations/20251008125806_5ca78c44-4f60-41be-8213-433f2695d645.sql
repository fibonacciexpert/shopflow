-- Drop old view-only policy for managers
DROP POLICY IF EXISTS "Managers can view master products" ON product_master_catalog;

-- Create new full management policy for managers
CREATE POLICY "Managers can manage master products"
ON product_master_catalog
FOR ALL
TO authenticated
USING (
  has_role(auth.uid(), 'manager'::app_role) OR 
  has_role(auth.uid(), 'admin'::app_role)
)
WITH CHECK (
  has_role(auth.uid(), 'manager'::app_role) OR 
  has_role(auth.uid(), 'admin'::app_role)
);