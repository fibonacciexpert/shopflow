-- Add updated_at column to sales table
ALTER TABLE sales 
ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Create trigger to auto-update the timestamp on sales table
CREATE TRIGGER update_sales_updated_at
    BEFORE UPDATE ON sales
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Backfill existing records (set to created_at)
UPDATE sales 
SET updated_at = created_at 
WHERE updated_at IS NULL;