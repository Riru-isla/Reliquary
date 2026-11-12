# Models (catalog_items), boxes (products) and what each box contains.
class CreateCatalogItemsAndProducts < ActiveRecord::Migration[8.1]
  def change
    create_table :catalog_items do |t|
      t.references :account, null: false, foreign_key: true
      t.string :name, null: false
      t.string :kind
      t.references :game, foreign_key: true
      t.references :faction, foreign_key: true
      t.references :subfaction, foreign_key: true
      t.jsonb :properties, null: false, default: {}
      t.string :status, null: false, default: "stub"
      t.string :created_via, null: false, default: "manual"
      t.datetime :reviewed_at
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :catalog_items, :name, using: :gin, opclass: :gin_trgm_ops, name: "index_catalog_items_on_name_trgm"
    add_index :catalog_items, %i[account_id status]
    add_check_constraint :catalog_items, "status IN ('stub', 'reviewed')", name: "catalog_items_status"

    create_table :products do |t|
      t.references :account, null: false, foreign_key: true
      t.string :name, null: false
      t.string :sku
      t.string :source_url
      t.jsonb :properties, null: false, default: {}
      t.datetime :last_verified_at
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :products, :name, using: :gin, opclass: :gin_trgm_ops, name: "index_products_on_name_trgm"

    create_table :product_contents do |t|
      t.references :account, null: false, foreign_key: true
      t.references :product, null: false, foreign_key: true
      t.references :catalog_item, null: false, foreign_key: true
      t.integer :quantity, null: false
      t.timestamps
    end
    add_index :product_contents, %i[product_id catalog_item_id], unique: true
    add_check_constraint :product_contents, "quantity > 0", name: "product_contents_quantity_positive"
  end
end
