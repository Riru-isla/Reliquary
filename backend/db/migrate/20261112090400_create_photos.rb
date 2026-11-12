# Photos are their own records (the file is an Active Storage attachment) and can
# be linked to several records without uploading them twice.
class CreatePhotos < ActiveRecord::Migration[8.1]
  def change
    create_table :photos do |t|
      t.references :account, null: false, foreign_key: true
      t.string :caption
      t.datetime :taken_at
      t.string :stage
      t.datetime :discarded_at
      t.timestamps
    end

    create_table :photo_links do |t|
      t.references :account, null: false, foreign_key: true
      t.references :photo, null: false, foreign_key: true
      t.references :subject, polymorphic: true, null: false
      t.integer :position, null: false, default: 0
      t.timestamps
    end
    add_index :photo_links, %i[photo_id subject_type subject_id], unique: true, name: "index_photo_links_uniqueness"
  end
end
