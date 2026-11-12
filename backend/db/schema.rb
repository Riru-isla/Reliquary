# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_11_12_130000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"
  enable_extension "pg_trgm"
  enable_extension "vector"

  create_table "accounts", force: :cascade do |t|
    t.string "name", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
  end

  create_table "active_storage_attachments", force: :cascade do |t|
    t.string "name", null: false
    t.string "record_type", null: false
    t.bigint "record_id", null: false
    t.bigint "blob_id", null: false
    t.datetime "created_at", null: false
    t.index ["blob_id"], name: "index_active_storage_attachments_on_blob_id"
    t.index ["record_type", "record_id", "name", "blob_id"], name: "index_active_storage_attachments_uniqueness", unique: true
  end

  create_table "active_storage_blobs", force: :cascade do |t|
    t.string "key", null: false
    t.string "filename", null: false
    t.string "content_type"
    t.text "metadata"
    t.string "service_name", null: false
    t.bigint "byte_size", null: false
    t.string "checksum"
    t.datetime "created_at", null: false
    t.index ["key"], name: "index_active_storage_blobs_on_key", unique: true
  end

  create_table "active_storage_variant_records", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.string "variation_digest", null: false
    t.index ["blob_id", "variation_digest"], name: "index_active_storage_variant_records_uniqueness", unique: true
  end

  create_table "audit_events", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "subject_type", null: false
    t.bigint "subject_id", null: false
    t.string "action", null: false
    t.text "reason"
    t.jsonb "data", default: {}, null: false
    t.datetime "created_at", null: false
    t.index ["account_id"], name: "index_audit_events_on_account_id"
    t.index ["subject_type", "subject_id"], name: "index_audit_events_on_subject"
  end

  create_table "catalog_items", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "name", null: false
    t.string "kind"
    t.bigint "game_id"
    t.bigint "faction_id"
    t.bigint "subfaction_id"
    t.jsonb "properties", default: {}, null: false
    t.string "status", default: "stub", null: false
    t.string "created_via", default: "manual", null: false
    t.datetime "reviewed_at"
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id", "status"], name: "index_catalog_items_on_account_id_and_status"
    t.index ["account_id"], name: "index_catalog_items_on_account_id"
    t.index ["faction_id"], name: "index_catalog_items_on_faction_id"
    t.index ["game_id"], name: "index_catalog_items_on_game_id"
    t.index ["name"], name: "index_catalog_items_on_name_trgm", opclass: :gin_trgm_ops, using: :gin
    t.index ["subfaction_id"], name: "index_catalog_items_on_subfaction_id"
    t.check_constraint "status::text = ANY (ARRAY['stub'::character varying, 'reviewed'::character varying]::text[])", name: "catalog_items_status"
  end

  create_table "factions", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "game_id", null: false
    t.string "name", null: false
    t.string "aliases", default: [], null: false, array: true
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "game_id, lower((name)::text)", name: "index_factions_on_game_and_name", unique: true, where: "(discarded_at IS NULL)"
    t.index ["account_id"], name: "index_factions_on_account_id"
    t.index ["game_id"], name: "index_factions_on_game_id"
  end

  create_table "games", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "name", null: false
    t.string "aliases", default: [], null: false, array: true
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "account_id, lower((name)::text)", name: "index_games_on_account_and_name", unique: true, where: "(discarded_at IS NULL)"
    t.index ["account_id"], name: "index_games_on_account_id"
  end

  create_table "owned_items", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "catalog_item_id", null: false
    t.bigint "product_id"
    t.integer "quantity", null: false
    t.date "acquired_at"
    t.text "notes"
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_owned_items_on_account_id"
    t.index ["catalog_item_id"], name: "index_owned_items_on_catalog_item_id"
    t.index ["product_id"], name: "index_owned_items_on_product_id"
    t.check_constraint "quantity > 0", name: "owned_items_quantity_positive"
  end

  create_table "paint_brands", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "name", null: false
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "account_id, lower((name)::text)", name: "index_paint_brands_on_account_and_name", unique: true, where: "(discarded_at IS NULL)"
    t.index ["account_id"], name: "index_paint_brands_on_account_id"
  end

  create_table "paint_imports", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "filename", null: false
    t.integer "rows_total", default: 0, null: false
    t.integer "paints_created", default: 0, null: false
    t.integer "paints_updated", default: 0, null: false
    t.integer "owned_set", default: 0, null: false
    t.jsonb "row_errors", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_paint_imports_on_account_id"
  end

  create_table "paint_ranges", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "paint_brand_id", null: false
    t.string "name", null: false
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "paint_brand_id, lower((name)::text)", name: "index_paint_ranges_on_brand_and_name", unique: true, where: "(discarded_at IS NULL)"
    t.index ["account_id"], name: "index_paint_ranges_on_account_id"
    t.index ["paint_brand_id"], name: "index_paint_ranges_on_paint_brand_id"
  end

  create_table "paint_stock", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "paint_id", null: false
    t.string "state", null: false
    t.integer "quantity", default: 1, null: false
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_paint_stock_on_account_id"
    t.index ["paint_id", "state"], name: "index_paint_stock_on_paint_id_and_state", unique: true
    t.index ["paint_id"], name: "index_paint_stock_on_paint_id"
    t.check_constraint "quantity >= 0", name: "paint_stock_quantity_not_negative"
    t.check_constraint "state::text = ANY (ARRAY['owned'::character varying, 'wishlist'::character varying]::text[])", name: "paint_stock_state"
  end

  create_table "paint_types", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "name", null: false
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "account_id, lower((name)::text)", name: "index_paint_types_on_account_and_name", unique: true, where: "(discarded_at IS NULL)"
    t.index ["account_id"], name: "index_paint_types_on_account_id"
  end

  create_table "paints", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "paint_brand_id", null: false
    t.bigint "paint_range_id"
    t.bigint "paint_type_id"
    t.string "manufacturer_code"
    t.string "name", null: false
    t.string "barcode"
    t.string "hex"
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "paint_brand_id, COALESCE(paint_range_id, (0)::bigint), lower((name)::text)", name: "index_paints_identity_by_name", unique: true, where: "((manufacturer_code IS NULL) AND (discarded_at IS NULL))"
    t.index "paint_brand_id, COALESCE(paint_range_id, (0)::bigint), manufacturer_code", name: "index_paints_identity_by_code", unique: true, where: "((manufacturer_code IS NOT NULL) AND (discarded_at IS NULL))"
    t.index ["account_id"], name: "index_paints_on_account_id"
    t.index ["manufacturer_code"], name: "index_paints_on_manufacturer_code"
    t.index ["name"], name: "index_paints_on_name_trgm", opclass: :gin_trgm_ops, using: :gin
    t.index ["paint_brand_id"], name: "index_paints_on_paint_brand_id"
    t.index ["paint_range_id"], name: "index_paints_on_paint_range_id"
    t.index ["paint_type_id"], name: "index_paints_on_paint_type_id"
    t.check_constraint "hex IS NULL OR hex::text ~ '^#[0-9A-F]{6}$'::text", name: "paints_hex_format"
  end

  create_table "photo_links", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "photo_id", null: false
    t.string "subject_type", null: false
    t.bigint "subject_id", null: false
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_photo_links_on_account_id"
    t.index ["photo_id", "subject_type", "subject_id"], name: "index_photo_links_uniqueness", unique: true
    t.index ["photo_id"], name: "index_photo_links_on_photo_id"
    t.index ["subject_type", "subject_id"], name: "index_photo_links_on_subject"
  end

  create_table "photos", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "caption"
    t.datetime "taken_at"
    t.string "stage"
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_photos_on_account_id"
  end

  create_table "product_contents", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "product_id", null: false
    t.bigint "catalog_item_id", null: false
    t.integer "quantity", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_product_contents_on_account_id"
    t.index ["catalog_item_id"], name: "index_product_contents_on_catalog_item_id"
    t.index ["product_id", "catalog_item_id"], name: "index_product_contents_on_product_id_and_catalog_item_id", unique: true
    t.index ["product_id"], name: "index_product_contents_on_product_id"
    t.check_constraint "quantity > 0", name: "product_contents_quantity_positive"
  end

  create_table "products", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "name", null: false
    t.string "sku"
    t.string "source_url"
    t.jsonb "properties", default: {}, null: false
    t.datetime "last_verified_at"
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_products_on_account_id"
    t.index ["name"], name: "index_products_on_name_trgm", opclass: :gin_trgm_ops, using: :gin
  end

  create_table "sessions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "ip_address"
    t.string "user_agent"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id"], name: "index_sessions_on_user_id"
  end

  create_table "subfactions", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "faction_id", null: false
    t.string "name", null: false
    t.string "aliases", default: [], null: false, array: true
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "faction_id, lower((name)::text)", name: "index_subfactions_on_faction_and_name", unique: true, where: "(discarded_at IS NULL)"
    t.index ["account_id"], name: "index_subfactions_on_account_id"
    t.index ["faction_id"], name: "index_subfactions_on_faction_id"
  end

  create_table "taggings", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "tag_id", null: false
    t.string "taggable_type", null: false
    t.bigint "taggable_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_taggings_on_account_id"
    t.index ["tag_id", "taggable_type", "taggable_id"], name: "index_taggings_uniqueness", unique: true
    t.index ["tag_id"], name: "index_taggings_on_tag_id"
    t.index ["taggable_type", "taggable_id"], name: "index_taggings_on_taggable"
  end

  create_table "tags", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "name", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "account_id, lower((name)::text)", name: "index_tags_on_account_and_name", unique: true
    t.index ["account_id"], name: "index_tags_on_account_id"
  end

  create_table "users", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "email_address", null: false
    t.string "password_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_users_on_account_id"
    t.index ["email_address"], name: "index_users_on_email_address", unique: true
  end

  add_foreign_key "active_storage_attachments", "active_storage_blobs", column: "blob_id"
  add_foreign_key "active_storage_variant_records", "active_storage_blobs", column: "blob_id"
  add_foreign_key "audit_events", "accounts"
  add_foreign_key "catalog_items", "accounts"
  add_foreign_key "catalog_items", "factions"
  add_foreign_key "catalog_items", "games"
  add_foreign_key "catalog_items", "subfactions"
  add_foreign_key "factions", "accounts"
  add_foreign_key "factions", "games"
  add_foreign_key "games", "accounts"
  add_foreign_key "owned_items", "accounts"
  add_foreign_key "owned_items", "catalog_items"
  add_foreign_key "owned_items", "products"
  add_foreign_key "paint_brands", "accounts"
  add_foreign_key "paint_imports", "accounts"
  add_foreign_key "paint_ranges", "accounts"
  add_foreign_key "paint_ranges", "paint_brands"
  add_foreign_key "paint_stock", "accounts"
  add_foreign_key "paint_stock", "paints"
  add_foreign_key "paint_types", "accounts"
  add_foreign_key "paints", "accounts"
  add_foreign_key "paints", "paint_brands"
  add_foreign_key "paints", "paint_ranges"
  add_foreign_key "paints", "paint_types"
  add_foreign_key "photo_links", "accounts"
  add_foreign_key "photo_links", "photos"
  add_foreign_key "photos", "accounts"
  add_foreign_key "product_contents", "accounts"
  add_foreign_key "product_contents", "catalog_items"
  add_foreign_key "product_contents", "products"
  add_foreign_key "products", "accounts"
  add_foreign_key "sessions", "users"
  add_foreign_key "subfactions", "accounts"
  add_foreign_key "subfactions", "factions"
  add_foreign_key "taggings", "accounts"
  add_foreign_key "taggings", "tags"
  add_foreign_key "tags", "accounts"
  add_foreign_key "users", "accounts"
end
