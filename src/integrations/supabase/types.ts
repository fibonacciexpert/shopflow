export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      agent_allocation_items: {
        Row: {
          allocated_at: string | null
          allocation_id: string
          denomination: number | null
          id: string
          inventory_id: string | null
          item_name: string
          loss_action_taken: string | null
          loss_reason: string | null
          network_provider: string | null
          product_type: string
          quantity_allocated: number | null
          quantity_returned: number | null
          quantity_sold: number | null
          reconciled_at: string | null
          sim_card_id: string | null
          unit_price: number | null
        }
        Insert: {
          allocated_at?: string | null
          allocation_id: string
          denomination?: number | null
          id?: string
          inventory_id?: string | null
          item_name: string
          loss_action_taken?: string | null
          loss_reason?: string | null
          network_provider?: string | null
          product_type: string
          quantity_allocated?: number | null
          quantity_returned?: number | null
          quantity_sold?: number | null
          reconciled_at?: string | null
          sim_card_id?: string | null
          unit_price?: number | null
        }
        Update: {
          allocated_at?: string | null
          allocation_id?: string
          denomination?: number | null
          id?: string
          inventory_id?: string | null
          item_name?: string
          loss_action_taken?: string | null
          loss_reason?: string | null
          network_provider?: string | null
          product_type?: string
          quantity_allocated?: number | null
          quantity_returned?: number | null
          quantity_sold?: number | null
          reconciled_at?: string | null
          sim_card_id?: string | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_allocation_items_allocation_id_fkey"
            columns: ["allocation_id"]
            isOneToOne: false
            referencedRelation: "agent_allocations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_allocation_items_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_allocation_items_sim_card_id_fkey"
            columns: ["sim_card_id"]
            isOneToOne: false
            referencedRelation: "sim_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_allocations: {
        Row: {
          agent_id: string
          allocated_by: string
          allocation_date: string | null
          allocation_number: string | null
          created_at: string | null
          id: string
          notes: string | null
          reconciled_at: string | null
          reconciled_by: string | null
          reconciliation_notes: string | null
          shop_id: string
          status: string | null
          updated_at: string | null
        }
        Insert: {
          agent_id: string
          allocated_by: string
          allocation_date?: string | null
          allocation_number?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reconciliation_notes?: string | null
          shop_id: string
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_id?: string
          allocated_by?: string
          allocation_date?: string | null
          allocation_number?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reconciliation_notes?: string | null
          shop_id?: string
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_allocations_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string | null
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      inventory: {
        Row: {
          barcode: string | null
          category: string | null
          category_id: string | null
          cost_price: number | null
          created_at: string | null
          deactivated_at: string | null
          deactivated_by: string | null
          distributed_by: string | null
          expiry_date: string | null
          has_barcode: boolean | null
          id: string
          is_active: boolean
          item_code: string | null
          item_name: string
          last_distribution_date: string | null
          master_product_id: string | null
          product_type: Database["public"]["Enums"]["product_type"] | null
          reorder_level: number | null
          requires_serial_tracking: boolean | null
          selling_price: number | null
          shop_id: string
          status: string | null
          stock_quantity: number
          unit: string | null
          unit_price: number
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          barcode?: string | null
          category?: string | null
          category_id?: string | null
          cost_price?: number | null
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          distributed_by?: string | null
          expiry_date?: string | null
          has_barcode?: boolean | null
          id?: string
          is_active?: boolean
          item_code?: string | null
          item_name: string
          last_distribution_date?: string | null
          master_product_id?: string | null
          product_type?: Database["public"]["Enums"]["product_type"] | null
          reorder_level?: number | null
          requires_serial_tracking?: boolean | null
          selling_price?: number | null
          shop_id: string
          status?: string | null
          stock_quantity?: number
          unit?: string | null
          unit_price: number
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          barcode?: string | null
          category?: string | null
          category_id?: string | null
          cost_price?: number | null
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          distributed_by?: string | null
          expiry_date?: string | null
          has_barcode?: boolean | null
          id?: string
          is_active?: boolean
          item_code?: string | null
          item_name?: string
          last_distribution_date?: string | null
          master_product_id?: string | null
          product_type?: Database["public"]["Enums"]["product_type"] | null
          reorder_level?: number | null
          requires_serial_tracking?: boolean | null
          selling_price?: number | null
          shop_id?: string
          status?: string | null
          stock_quantity?: number
          unit?: string | null
          unit_price?: number
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_master_product_id_fkey"
            columns: ["master_product_id"]
            isOneToOne: false
            referencedRelation: "product_master_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_suggestions: {
        Row: {
          agent_id: string
          created_at: string | null
          description: string | null
          id: string
          item_name: string
          quantity: number | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          shop_id: string
          status: string | null
          suggested_price: number | null
          unit: string | null
          updated_at: string | null
        }
        Insert: {
          agent_id: string
          created_at?: string | null
          description?: string | null
          id?: string
          item_name: string
          quantity?: number | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shop_id: string
          status?: string | null
          suggested_price?: number | null
          unit?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_id?: string
          created_at?: string | null
          description?: string | null
          id?: string
          item_name?: string
          quantity?: number | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shop_id?: string
          status?: string | null
          suggested_price?: number | null
          unit?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_suggestions_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      phones: {
        Row: {
          activation_date: string | null
          barcode: string | null
          batch_number: string | null
          cost_price: number | null
          created_at: string | null
          deactivated_at: string | null
          deactivated_by: string | null
          distributed_by: string | null
          distribution_date: string | null
          id: string
          imei: string
          inventory_id: string | null
          is_active: boolean
          master_product_id: string | null
          model: string | null
          purchase_date: string | null
          selling_price: number | null
          serial_number: string | null
          shop_id: string
          sold_in_sale_id: string | null
          status: string | null
          updated_at: string | null
          warranty_expires_at: string | null
        }
        Insert: {
          activation_date?: string | null
          barcode?: string | null
          batch_number?: string | null
          cost_price?: number | null
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          distributed_by?: string | null
          distribution_date?: string | null
          id?: string
          imei: string
          inventory_id?: string | null
          is_active?: boolean
          master_product_id?: string | null
          model?: string | null
          purchase_date?: string | null
          selling_price?: number | null
          serial_number?: string | null
          shop_id: string
          sold_in_sale_id?: string | null
          status?: string | null
          updated_at?: string | null
          warranty_expires_at?: string | null
        }
        Update: {
          activation_date?: string | null
          barcode?: string | null
          batch_number?: string | null
          cost_price?: number | null
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          distributed_by?: string | null
          distribution_date?: string | null
          id?: string
          imei?: string
          inventory_id?: string | null
          is_active?: boolean
          master_product_id?: string | null
          model?: string | null
          purchase_date?: string | null
          selling_price?: number | null
          serial_number?: string | null
          shop_id?: string
          sold_in_sale_id?: string | null
          status?: string | null
          updated_at?: string | null
          warranty_expires_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phones_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phones_master_product_id_fkey"
            columns: ["master_product_id"]
            isOneToOne: false
            referencedRelation: "product_master_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phones_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phones_sold_in_sale_id_fkey"
            columns: ["sold_in_sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          created_at: string | null
          description: string | null
          icon: string | null
          id: string
          name: string
          sort_order: number | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          sort_order?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          sort_order?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      product_master_catalog: {
        Row: {
          category_id: string | null
          cost_price: number | null
          created_at: string | null
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          denomination: number | null
          description: string | null
          id: string
          is_deleted: boolean
          name: string
          network_provider: string | null
          product_type: Database["public"]["Enums"]["product_type"] | null
          requires_barcode: boolean | null
          requires_serial_tracking: boolean | null
          selling_price: number | null
          status: string | null
          suggested_price: number | null
          updated_at: string | null
        }
        Insert: {
          category_id?: string | null
          cost_price?: number | null
          created_at?: string | null
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          denomination?: number | null
          description?: string | null
          id?: string
          is_deleted?: boolean
          name: string
          network_provider?: string | null
          product_type?: Database["public"]["Enums"]["product_type"] | null
          requires_barcode?: boolean | null
          requires_serial_tracking?: boolean | null
          selling_price?: number | null
          status?: string | null
          suggested_price?: number | null
          updated_at?: string | null
        }
        Update: {
          category_id?: string | null
          cost_price?: number | null
          created_at?: string | null
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          denomination?: number | null
          description?: string | null
          id?: string
          is_deleted?: boolean
          name?: string
          network_provider?: string | null
          product_type?: Database["public"]["Enums"]["product_type"] | null
          requires_barcode?: boolean | null
          requires_serial_tracking?: boolean | null
          selling_price?: number | null
          status?: string | null
          suggested_price?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_master_catalog_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          agent_mode: string | null
          created_at: string | null
          email: string | null
          full_name: string
          id: string
          phone: string | null
          shop_id: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          agent_mode?: string | null
          created_at?: string | null
          email?: string | null
          full_name: string
          id: string
          phone?: string | null
          shop_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_mode?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          shop_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          discount_percentage: number | null
          end_date: string
          id: string
          is_active: boolean | null
          name: string
          promotional_price: number
          shop_id: string | null
          start_date: string
          target_id: string | null
          target_product_type:
            | Database["public"]["Enums"]["product_type"]
            | null
          target_type: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          discount_percentage?: number | null
          end_date: string
          id?: string
          is_active?: boolean | null
          name: string
          promotional_price: number
          shop_id?: string | null
          start_date: string
          target_id?: string | null
          target_product_type?:
            | Database["public"]["Enums"]["product_type"]
            | null
          target_type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          discount_percentage?: number | null
          end_date?: string
          id?: string
          is_active?: boolean | null
          name?: string
          promotional_price?: number
          shop_id?: string | null
          start_date?: string
          target_id?: string | null
          target_product_type?:
            | Database["public"]["Enums"]["product_type"]
            | null
          target_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promotions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotions_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          agent_id: string
          commission: number | null
          created_at: string | null
          id: string
          notes: string | null
          payment_method: string | null
          shop_id: string
          status: string | null
          total_amount: number
          updated_at: string | null
        }
        Insert: {
          agent_id: string
          commission?: number | null
          created_at?: string | null
          id?: string
          notes?: string | null
          payment_method?: string | null
          shop_id: string
          status?: string | null
          total_amount: number
          updated_at?: string | null
        }
        Update: {
          agent_id?: string
          commission?: number | null
          created_at?: string | null
          id?: string
          notes?: string | null
          payment_method?: string | null
          shop_id?: string
          status?: string | null
          total_amount?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_items: {
        Row: {
          barcode_scanned: string | null
          cost_price: number | null
          id: string
          inventory_id: string | null
          item_name: string
          original_price: number | null
          quantity: number
          sale_id: string
          sim_card_id: string | null
          subtotal: number
          unit_price: number
          was_promotional: boolean | null
        }
        Insert: {
          barcode_scanned?: string | null
          cost_price?: number | null
          id?: string
          inventory_id?: string | null
          item_name: string
          original_price?: number | null
          quantity: number
          sale_id: string
          sim_card_id?: string | null
          subtotal: number
          unit_price: number
          was_promotional?: boolean | null
        }
        Update: {
          barcode_scanned?: string | null
          cost_price?: number | null
          id?: string
          inventory_id?: string | null
          item_name?: string
          original_price?: number | null
          quantity?: number
          sale_id?: string
          sim_card_id?: string | null
          subtotal?: number
          unit_price?: number
          was_promotional?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_items_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_items_sim_card_id_fkey"
            columns: ["sim_card_id"]
            isOneToOne: false
            referencedRelation: "sim_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_managers: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          id: string
          manager_id: string
          shop_id: string
        }
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          manager_id: string
          shop_id: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          manager_id?: string
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_managers_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shops: {
        Row: {
          category: string | null
          country_code: string | null
          created_at: string | null
          currency_code: string | null
          id: string
          is_test_shop: boolean
          location: string
          manager_id: string | null
          name: string
          status: string | null
          updated_at: string | null
        }
        Insert: {
          category?: string | null
          country_code?: string | null
          created_at?: string | null
          currency_code?: string | null
          id?: string
          is_test_shop?: boolean
          location: string
          manager_id?: string | null
          name: string
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          country_code?: string | null
          created_at?: string | null
          currency_code?: string | null
          id?: string
          is_test_shop?: boolean
          location?: string
          manager_id?: string | null
          name?: string
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      sim_cards: {
        Row: {
          activation_date: string | null
          allocated_at: string | null
          allocated_to_agent: string | null
          allocation_id: string | null
          barcode: string
          batch_number: string | null
          cost_price: number | null
          created_at: string | null
          deactivated_at: string | null
          deactivated_by: string | null
          distributed_by: string | null
          distribution_date: string | null
          expiry_date: string | null
          iccid: string | null
          id: string
          inventory_id: string | null
          is_active: boolean
          item_name: string | null
          master_product_id: string | null
          registered_at: string | null
          registered_by: string | null
          selling_price: number | null
          shop_id: string
          sold_at: string | null
          sold_by: string | null
          sold_in_sale_id: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          activation_date?: string | null
          allocated_at?: string | null
          allocated_to_agent?: string | null
          allocation_id?: string | null
          barcode: string
          batch_number?: string | null
          cost_price?: number | null
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          distributed_by?: string | null
          distribution_date?: string | null
          expiry_date?: string | null
          iccid?: string | null
          id?: string
          inventory_id?: string | null
          is_active?: boolean
          item_name?: string | null
          master_product_id?: string | null
          registered_at?: string | null
          registered_by?: string | null
          selling_price?: number | null
          shop_id: string
          sold_at?: string | null
          sold_by?: string | null
          sold_in_sale_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          activation_date?: string | null
          allocated_at?: string | null
          allocated_to_agent?: string | null
          allocation_id?: string | null
          barcode?: string
          batch_number?: string | null
          cost_price?: number | null
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          distributed_by?: string | null
          distribution_date?: string | null
          expiry_date?: string | null
          iccid?: string | null
          id?: string
          inventory_id?: string | null
          is_active?: boolean
          item_name?: string | null
          master_product_id?: string | null
          registered_at?: string | null
          registered_by?: string | null
          selling_price?: number | null
          shop_id?: string
          sold_at?: string | null
          sold_by?: string | null
          sold_in_sale_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sim_cards_allocation_id_fkey"
            columns: ["allocation_id"]
            isOneToOne: false
            referencedRelation: "agent_allocations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sim_cards_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sim_cards_master_product_id_fkey"
            columns: ["master_product_id"]
            isOneToOne: false
            referencedRelation: "product_master_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sim_cards_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sim_cards_sold_in_sale_id_fkey"
            columns: ["sold_in_sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_distribution_items: {
        Row: {
          created_at: string | null
          distribution_id: string
          id: string
          phone_id: string | null
          quantity: number | null
          serial_number: string | null
          shop_id: string
          sim_card_id: string | null
          unit_price: number | null
        }
        Insert: {
          created_at?: string | null
          distribution_id: string
          id?: string
          phone_id?: string | null
          quantity?: number | null
          serial_number?: string | null
          shop_id: string
          sim_card_id?: string | null
          unit_price?: number | null
        }
        Update: {
          created_at?: string | null
          distribution_id?: string
          id?: string
          phone_id?: string | null
          quantity?: number | null
          serial_number?: string | null
          shop_id?: string
          sim_card_id?: string | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_distribution_items_distribution_id_fkey"
            columns: ["distribution_id"]
            isOneToOne: false
            referencedRelation: "stock_distributions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_distribution_items_phone_id_fkey"
            columns: ["phone_id"]
            isOneToOne: false
            referencedRelation: "phones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_distribution_items_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_distribution_items_sim_card_id_fkey"
            columns: ["sim_card_id"]
            isOneToOne: false
            referencedRelation: "sim_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_distributions: {
        Row: {
          created_at: string | null
          distribution_date: string | null
          distributor_id: string
          id: string
          method: string | null
          notes: string | null
          product_id: string
          product_type: Database["public"]["Enums"]["product_type"]
        }
        Insert: {
          created_at?: string | null
          distribution_date?: string | null
          distributor_id: string
          id?: string
          method?: string | null
          notes?: string | null
          product_id: string
          product_type: Database["public"]["Enums"]["product_type"]
        }
        Update: {
          created_at?: string | null
          distribution_date?: string | null
          distributor_id?: string
          id?: string
          method?: string | null
          notes?: string | null
          product_id?: string
          product_type?: Database["public"]["Enums"]["product_type"]
        }
        Relationships: [
          {
            foreignKeyName: "stock_distributions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_master_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      transfers: {
        Row: {
          approved_by: string | null
          created_at: string | null
          from_shop_id: string | null
          id: string
          reason: string | null
          requested_by: string
          status: string | null
          to_shop_id: string | null
          transfer_type: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          approved_by?: string | null
          created_at?: string | null
          from_shop_id?: string | null
          id?: string
          reason?: string | null
          requested_by: string
          status?: string | null
          to_shop_id?: string | null
          transfer_type: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          approved_by?: string | null
          created_at?: string | null
          from_shop_id?: string | null
          id?: string
          reason?: string | null
          requested_by?: string
          status?: string | null
          to_shop_id?: string | null
          transfer_type?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transfers_from_shop_id_fkey"
            columns: ["from_shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_to_shop_id_fkey"
            columns: ["to_shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      sales_profit_view: {
        Row: {
          agent_id: string | null
          cost_price: number | null
          created_at: string | null
          id: string | null
          item_name: string | null
          profit_per_unit: number | null
          quantity: number | null
          sale_id: string | null
          selling_price: number | null
          shop_id: string | null
          status: string | null
          total_profit: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      get_active_allocations_count: {
        Args: { p_agent_id: string }
        Returns: number
      }
      get_agent_allocated_items: {
        Args: { p_agent_id: string }
        Returns: {
          allocation_id: string
          denomination: number
          inventory_id: string
          item_name: string
          network_provider: string
          product_type: string
          quantity_allocated: number
          quantity_remaining: number
          quantity_sold: number
          unit_price: number
        }[]
      }
      get_effective_price: {
        Args: {
          p_agent_mode?: string
          p_category_id?: string
          p_product_id: string
          p_product_type: string
          p_shop_id: string
        }
        Returns: number
      }
      get_recent_login_history: {
        Args: { limit_count?: number }
        Returns: {
          login_method: string
          login_time: string
          user_email: string
          user_id: string
          user_name: string
        }[]
      }
      get_user_shop_id: { Args: { _user_id: string }; Returns: string }
      has_active_promotion: {
        Args: {
          p_category_id?: string
          p_product_id: string
          p_product_type: string
          p_shop_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_allocation_sold: {
        Args: { p_agent_id: string; p_inventory_id: string; p_quantity: number }
        Returns: undefined
      }
      reverse_sale_transaction: {
        Args: { p_reason: string; p_reversed_by: string; p_sale_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "manager" | "shop_manager" | "agent"
      product_type: "sim_card" | "accessory" | "phone" | "airtime"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "manager", "shop_manager", "agent"],
      product_type: ["sim_card", "accessory", "phone", "airtime"],
    },
  },
} as const
