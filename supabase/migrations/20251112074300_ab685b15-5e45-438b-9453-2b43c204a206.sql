-- Add status column to inventory table for soft delete
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';

-- Update existing records to active
UPDATE inventory SET status = 'active' WHERE status IS NULL;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_inventory_status ON inventory(status);
CREATE INDEX IF NOT EXISTS idx_phones_status ON phones(status);
CREATE INDEX IF NOT EXISTS idx_sim_cards_status ON sim_cards(status);
CREATE INDEX IF NOT EXISTS idx_products_status ON product_master_catalog(status);