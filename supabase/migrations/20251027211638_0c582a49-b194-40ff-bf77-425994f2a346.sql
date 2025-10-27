-- Improve increment_allocation_sold function with quantity validation and pessimistic locking
CREATE OR REPLACE FUNCTION public.increment_allocation_sold(
  p_inventory_id UUID,
  p_agent_id UUID,
  p_quantity INTEGER
) RETURNS VOID AS $$
DECLARE
  v_allocated INTEGER;
  v_sold INTEGER;
BEGIN
  -- Lock row and get quantities
  SELECT quantity_allocated, quantity_sold 
  INTO v_allocated, v_sold
  FROM public.agent_allocation_items
  WHERE inventory_id = p_inventory_id
    AND product_type = 'airtime'
    AND allocation_id IN (
      SELECT id FROM public.agent_allocations 
      WHERE agent_id = p_agent_id AND status = 'active'
    )
  FOR UPDATE;  -- Pessimistic lock prevents race conditions
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active allocation found for this airtime product';
  END IF;
  
  -- Validate quantity (prevent overselling)
  IF v_sold + p_quantity > v_allocated THEN
    RAISE EXCEPTION 'Insufficient allocated quantity: % allocated, % already sold, % requested',
      v_allocated, v_sold, p_quantity;
  END IF;
  
  -- Safe to increment
  UPDATE public.agent_allocation_items
  SET quantity_sold = quantity_sold + p_quantity
  WHERE inventory_id = p_inventory_id
    AND product_type = 'airtime'
    AND allocation_id IN (
      SELECT id FROM public.agent_allocations 
      WHERE agent_id = p_agent_id AND status = 'active'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;