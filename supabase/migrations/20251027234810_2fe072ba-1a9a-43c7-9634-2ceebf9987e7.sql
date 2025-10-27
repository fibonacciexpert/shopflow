-- Add promotional tracking columns to sales_items
ALTER TABLE sales_items 
ADD COLUMN IF NOT EXISTS original_price NUMERIC,
ADD COLUMN IF NOT EXISTS was_promotional BOOLEAN DEFAULT false;

-- Add helpful comments
COMMENT ON COLUMN sales_items.original_price IS 'Original price before promotion (if applicable)';
COMMENT ON COLUMN sales_items.was_promotional IS 'Whether this item was sold at promotional price';

-- Create index for efficiently querying promotional sales
CREATE INDEX IF NOT EXISTS idx_sales_items_promotional 
ON sales_items(was_promotional) WHERE was_promotional = true;