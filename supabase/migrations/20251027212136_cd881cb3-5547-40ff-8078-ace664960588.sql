-- Create function for atomic sale reversal
CREATE OR REPLACE FUNCTION reverse_sale_transaction(
  p_sale_id UUID,
  p_reversed_by UUID,
  p_reason TEXT
) RETURNS VOID AS $$
DECLARE
  v_item RECORD;
  v_sale_status TEXT;
BEGIN
  -- Validate sale exists and can be reversed
  SELECT status INTO v_sale_status
  FROM sales 
  WHERE id = p_sale_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found';
  END IF;
  
  IF v_sale_status != 'completed' THEN
    RAISE EXCEPTION 'Sale cannot be reversed: status is %', v_sale_status;
  END IF;
  
  -- Reverse inventory for accessories
  FOR v_item IN 
    SELECT inventory_id, quantity 
    FROM sales_items 
    WHERE sale_id = p_sale_id AND inventory_id IS NOT NULL
  LOOP
    UPDATE inventory
    SET stock_quantity = stock_quantity + v_item.quantity,
        updated_at = now()
    WHERE id = v_item.inventory_id;
  END LOOP;
  
  -- Reset SIM card statuses
  UPDATE sim_cards
  SET status = 'in_stock',
      sold_in_sale_id = NULL,
      sold_by = NULL,
      sold_at = NULL,
      updated_at = now()
  WHERE id IN (
    SELECT sim_card_id FROM sales_items 
    WHERE sale_id = p_sale_id AND sim_card_id IS NOT NULL
  );
  
  -- Reset phone statuses
  UPDATE phones
  SET status = 'in_stock',
      sold_in_sale_id = NULL,
      updated_at = now()
  WHERE sold_in_sale_id = p_sale_id;
  
  -- Mark sale as cancelled with audit info
  UPDATE sales
  SET status = 'cancelled',
      notes = COALESCE(notes || ' | ', '') || 
              'Reversed by ' || p_reversed_by::TEXT || 
              ' at ' || now()::TEXT || 
              CASE WHEN p_reason IS NOT NULL 
                   THEN ' | Reason: ' || p_reason 
                   ELSE '' END,
      updated_at = now()
  WHERE id = p_sale_id;
  
  -- If any operation fails, entire transaction rolls back automatically
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;