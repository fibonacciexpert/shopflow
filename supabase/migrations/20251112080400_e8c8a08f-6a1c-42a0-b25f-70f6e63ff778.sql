-- Add boolean flags for soft delete on master products and inventory items
ALTER TABLE product_master_catalog 
ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE inventory 
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE phones 
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE sim_cards 
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- Update existing records to ensure they have correct values
UPDATE product_master_catalog SET is_deleted = FALSE WHERE is_deleted IS NULL;
UPDATE inventory SET is_active = TRUE WHERE is_active IS NULL;
UPDATE phones SET is_active = TRUE WHERE is_active IS NULL;
UPDATE sim_cards SET is_active = TRUE WHERE is_active IS NULL;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_products_is_deleted ON product_master_catalog(is_deleted);
CREATE INDEX IF NOT EXISTS idx_inventory_is_active ON inventory(is_active);
CREATE INDEX IF NOT EXISTS idx_phones_is_active ON phones(is_active);
CREATE INDEX IF NOT EXISTS idx_sim_cards_is_active ON sim_cards(is_active);

-- Add audit columns for tracking who deleted and when
ALTER TABLE product_master_catalog 
ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE inventory 
ADD COLUMN IF NOT EXISTS deactivated_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE phones 
ADD COLUMN IF NOT EXISTS deactivated_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE sim_cards 
ADD COLUMN IF NOT EXISTS deactivated_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMP WITH TIME ZONE;