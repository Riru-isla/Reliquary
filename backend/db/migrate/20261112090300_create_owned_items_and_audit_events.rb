# One row per purchase; removals lower or discard it and always leave an audit row.
class CreateOwnedItemsAndAuditEvents < ActiveRecord::Migration[8.1]
  def change
    create_table :owned_items do |t|
      t.references :account, null: false, foreign_key: true
      t.references :catalog_item, null: false, foreign_key: true
      t.references :product, foreign_key: true
      t.integer :quantity, null: false
      t.date :acquired_at
      t.text :notes
      t.datetime :discarded_at
      t.timestamps
    end
    add_check_constraint :owned_items, "quantity > 0", name: "owned_items_quantity_positive"

    create_table :audit_events do |t|
      t.references :account, null: false, foreign_key: true
      t.references :subject, polymorphic: true, null: false
      t.string :action, null: false
      t.text :reason
      t.jsonb :data, null: false, default: {}
      t.datetime :created_at, null: false
    end
  end
end
