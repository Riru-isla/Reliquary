# One shared tag list for the whole app (models now; projects, schemes, recipes later).
class CreateTags < ActiveRecord::Migration[8.1]
  def change
    create_table :tags do |t|
      t.references :account, null: false, foreign_key: true
      t.string :name, null: false
      t.timestamps
    end
    add_index :tags, "account_id, lower(name)", unique: true, name: "index_tags_on_account_and_name"

    create_table :taggings do |t|
      t.references :account, null: false, foreign_key: true
      t.references :tag, null: false, foreign_key: true
      t.references :taggable, polymorphic: true, null: false
      t.timestamps
    end
    add_index :taggings, %i[tag_id taggable_type taggable_id], unique: true, name: "index_taggings_uniqueness"
  end
end
