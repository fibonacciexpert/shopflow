-- Add policy for admins and managers to view all promotions
CREATE POLICY "Admins and managers can view all promotions"
ON promotions
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'manager'::app_role)
  OR (
    has_role(auth.uid(), 'shop_manager'::app_role) 
    AND (shop_id = get_user_shop_id(auth.uid()) OR shop_id IS NULL)
  )
);