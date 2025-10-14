-- Add policy allowing agents to register SIM cards for their own shop
CREATE POLICY "Agents can register sim cards for their shop"
  ON public.sim_cards FOR INSERT
  WITH CHECK (
    shop_id = get_user_shop_id(auth.uid()) AND
    status = 'in_stock'
  );