# Paint Vault (02-paint-vault): user-managed brands, ranges and types; paints with
# a unique identity; my stock (owned / wishlist); import history.
class CreatePaintVault < ActiveRecord::Migration[8.1]
  def change
    create_table :paint_brands do |t|
      t.references :account, null: false, foreign_key: true
      t.string :name, null: false
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :paint_brands, "account_id, lower(name)", unique: true, where: "discarded_at IS NULL",
                                                        name: "index_paint_brands_on_account_and_name"

    create_table :paint_ranges do |t|
      t.references :account, null: false, foreign_key: true
      t.references :paint_brand, null: false, foreign_key: true
      t.string :name, null: false
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :paint_ranges, "paint_brand_id, lower(name)", unique: true, where: "discarded_at IS NULL",
                                                            name: "index_paint_ranges_on_brand_and_name"

    create_table :paint_types do |t|
      t.references :account, null: false, foreign_key: true
      t.string :name, null: false
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :paint_types, "account_id, lower(name)", unique: true, where: "discarded_at IS NULL",
                                                       name: "index_paint_types_on_account_and_name"

    create_table :paints do |t|
      t.references :account, null: false, foreign_key: true
      t.references :paint_brand, null: false, foreign_key: true
      t.references :paint_range, foreign_key: true
      t.references :paint_type, foreign_key: true
      t.string :manufacturer_code
      t.string :name, null: false
      t.string :barcode
      t.string :hex
      t.datetime :discarded_at
      t.timestamps
    end
    # Identity (decisions 2 and 12): brand + range-or-none + code, or + name when there is no code.
    add_index :paints, "paint_brand_id, COALESCE(paint_range_id, 0), manufacturer_code", unique: true,
              where: "manufacturer_code IS NOT NULL AND discarded_at IS NULL", name: "index_paints_identity_by_code"
    add_index :paints, "paint_brand_id, COALESCE(paint_range_id, 0), lower(name)", unique: true,
              where: "manufacturer_code IS NULL AND discarded_at IS NULL", name: "index_paints_identity_by_name"
    add_index :paints, :name, using: :gin, opclass: :gin_trgm_ops, name: "index_paints_on_name_trgm"
    add_index :paints, :manufacturer_code
    add_check_constraint :paints, "hex IS NULL OR hex ~ '^#[0-9A-F]{6}$'", name: "paints_hex_format"

    create_table :paint_stock do |t|
      t.references :account, null: false, foreign_key: true
      t.references :paint, null: false, foreign_key: true
      t.string :state, null: false
      t.integer :quantity, null: false, default: 1
      t.text :notes
      t.timestamps
    end
    add_index :paint_stock, %i[paint_id state], unique: true
    add_check_constraint :paint_stock, "state IN ('owned', 'wishlist')", name: "paint_stock_state"
    add_check_constraint :paint_stock, "quantity >= 0", name: "paint_stock_quantity_not_negative"

    create_table :paint_imports do |t|
      t.references :account, null: false, foreign_key: true
      t.string :filename, null: false
      t.integer :rows_total, null: false, default: 0
      t.integer :paints_created, null: false, default: 0
      t.integer :paints_updated, null: false, default: 0
      t.integer :owned_set, null: false, default: 0
      t.jsonb :row_errors, null: false, default: []
      t.timestamps
    end
  end
end
