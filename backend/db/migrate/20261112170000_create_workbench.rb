# Workbench (03-workbench, "Data model (consolidated, authoritative)"). Phase 03a uses
# every table; the versioning columns (family_id, derived_from_id, version_number,
# change_note, locked_at) exist from the start so phase 03b needs no data migration.
class CreateWorkbench < ActiveRecord::Migration[8.1]
  def change
    create_table :recipes do |t|
      t.references :account, null: false, foreign_key: true
      t.string :name, null: false
      t.text :notes
      t.references :family, foreign_key: { to_table: :recipes }
      t.references :derived_from, foreign_key: { to_table: :recipes }
      t.integer :version_number, null: false, default: 1
      t.string :change_note
      t.datetime :locked_at
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :recipes, :name, using: :gin, opclass: :gin_trgm_ops, name: "index_recipes_on_name_trgm"

    create_table :recipe_steps do |t|
      t.references :account, null: false, foreign_key: true
      t.references :recipe, null: false, foreign_key: true
      t.integer :position, null: false, default: 0
      t.string :description
      t.string :mix_unit
      t.text :notes
      t.timestamps
    end
    add_check_constraint :recipe_steps, "mix_unit IS NULL OR mix_unit IN ('drops', 'parts', 'percent')",
                         name: "recipe_steps_mix_unit"

    create_table :recipe_step_paints do |t|
      t.references :account, null: false, foreign_key: true
      t.references :recipe_step, null: false, foreign_key: true
      t.references :paint, null: false, foreign_key: true
      t.decimal :amount, precision: 8, scale: 2
      t.integer :position, null: false, default: 0
      t.timestamps
    end
    add_check_constraint :recipe_step_paints, "amount IS NULL OR amount > 0", name: "recipe_step_paints_amount_positive"

    create_table :schemes do |t|
      t.references :account, null: false, foreign_key: true
      t.references :catalog_item, null: false, foreign_key: true
      t.string :name, null: false
      t.text :notes
      t.references :family, foreign_key: { to_table: :schemes }
      t.references :derived_from, foreign_key: { to_table: :schemes }
      t.integer :version_number, null: false, default: 1
      t.string :change_note
      t.datetime :locked_at
      t.datetime :discarded_at
      t.timestamps
    end

    create_table :scheme_parts do |t|
      t.references :account, null: false, foreign_key: true
      t.references :scheme, null: false, foreign_key: true
      t.references :parent, foreign_key: { to_table: :scheme_parts }
      t.string :name, null: false
      t.integer :position, null: false, default: 0
      t.references :recipe, foreign_key: true
      t.text :notes
      t.timestamps
    end

    create_table :part_pins do |t|
      t.references :account, null: false, foreign_key: true
      t.references :photo, null: false, foreign_key: true
      t.references :scheme_part, null: false, foreign_key: true
      t.decimal :x, precision: 6, scale: 5, null: false
      t.decimal :y, precision: 6, scale: 5, null: false
      t.timestamps
    end
    add_index :part_pins, %i[photo_id scheme_part_id], unique: true
    add_check_constraint :part_pins, "x BETWEEN 0 AND 1 AND y BETWEEN 0 AND 1", name: "part_pins_normalized"

    create_table :painting_projects do |t|
      t.references :account, null: false, foreign_key: true
      t.string :name, null: false
      t.text :notes
      t.string :status, null: false, default: "planned"
      t.date :started_at
      t.date :finished_at
      t.references :cover_photo, foreign_key: { to_table: :photos }
      t.datetime :last_activity_at, null: false
      t.datetime :discarded_at
      t.timestamps
    end
    add_check_constraint :painting_projects, "status IN ('planned', 'started', 'done')", name: "painting_projects_status"
    add_index :painting_projects, %i[account_id last_activity_at]

    create_table :project_items do |t|
      t.references :account, null: false, foreign_key: true
      t.references :painting_project, null: false, foreign_key: true
      t.references :catalog_item, null: false, foreign_key: true
      t.integer :quantity, null: false, default: 1
      t.references :scheme, foreign_key: true
      t.integer :position, null: false, default: 0
      t.timestamps
    end
    add_check_constraint :project_items, "quantity > 0", name: "project_items_quantity_positive"

    create_table :project_miniatures do |t|
      t.references :account, null: false, foreign_key: true
      t.references :project_item, null: false, foreign_key: true
      t.string :name, null: false
      t.string :status, null: false, default: "in_box"
      t.references :scheme, foreign_key: true
      t.datetime :finished_at
      t.integer :position, null: false, default: 0
      t.timestamps
    end
    add_check_constraint :project_miniatures, "status IN ('in_box', 'assembled', 'primed', 'wip', 'done')",
                         name: "project_miniatures_status"

    create_table :miniature_status_changes do |t|
      t.references :account, null: false, foreign_key: true
      t.references :project_miniature, null: false, foreign_key: true
      t.string :from_status
      t.string :to_status, null: false
      t.datetime :changed_at, null: false
    end
  end
end
