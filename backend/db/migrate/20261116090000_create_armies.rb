# Workbench 03c, "Armies": a named group of projects with a shared idea (concept)
# and palette, e.g. "Black Iyanden" across Craftworld, Harlequin and Exodite projects.
class CreateArmies < ActiveRecord::Migration[8.1]
  def change
    create_table :armies do |t|
      t.references :account, null: false, foreign_key: true
      t.string :name, null: false
      t.text :concept
      t.datetime :discarded_at
      t.timestamps
    end

    # A palette entry is a paint, or a free colour name ("cream") to swap for a paint later.
    create_table :army_palette_entries do |t|
      t.references :account, null: false, foreign_key: true
      t.references :army, null: false, foreign_key: true
      t.references :paint, foreign_key: true
      t.string :label
      t.string :role
      t.integer :position, null: false, default: 0
      t.timestamps
    end

    add_reference :painting_projects, :army, foreign_key: true
  end
end
