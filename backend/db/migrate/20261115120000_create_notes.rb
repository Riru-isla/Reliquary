# Workbench 03b-1, "Notes & photos": a note links to its record through a generic
# subject (any table can have notes without changing this one) plus a copied
# project id, so "all notes in this project" is one indexed query. Validations
# live in Rails (decided with the user, 2026-11-15).
class CreateNotes < ActiveRecord::Migration[8.1]
  def change
    create_table :notes do |t|
      t.references :account, null: false, foreign_key: true
      t.string :subject_type, null: false
      t.bigint :subject_id, null: false
      t.references :painting_project, foreign_key: true
      t.string :stage
      t.text :body
      t.string :status, null: false, default: "open"
      t.references :recipe, foreign_key: true
      t.virtual :search, type: :tsvector, as: "to_tsvector('simple', coalesce(body, ''))", stored: true
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :notes, %i[subject_type subject_id]
    add_index :notes, %i[account_id created_at]
    add_index :notes, :search, using: :gin
    add_index :notes, :body, using: :gin, opclass: :gin_trgm_ops, name: "index_notes_on_body_trgm"

    create_table :note_paints do |t|
      t.references :account, null: false, foreign_key: true
      t.references :note, null: false, foreign_key: true
      t.references :paint, null: false, foreign_key: true
      t.integer :position, null: false, default: 0
      t.timestamps
    end
  end
end
