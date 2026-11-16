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

ActiveRecord::Schema[8.1].define(version: 2026_11_16_120000) do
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

  create_table "armies", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "name", null: false
    t.text "concept"
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_armies_on_account_id"
  end

  create_table "army_palette_entries", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "army_id", null: false
    t.bigint "paint_id"
    t.string "label"
    t.string "role"
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_army_palette_entries_on_account_id"
    t.index ["army_id"], name: "index_army_palette_entries_on_army_id"
    t.index ["paint_id"], name: "index_army_palette_entries_on_paint_id"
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
    t.check_constraint "status::text = ANY (ARRAY['stub'::character varying::text, 'reviewed'::character varying::text])", name: "catalog_items_status"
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

  create_table "llm_calls", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "task", null: false
    t.string "provider", null: false
    t.string "model"
    t.integer "status", null: false
    t.integer "latency_ms", null: false
    t.integer "input_tokens"
    t.integer "output_tokens"
    t.string "error"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_llm_calls_on_account_id"
    t.index ["provider", "created_at"], name: "index_llm_calls_on_provider_and_created_at"
  end

  create_table "miniature_status_changes", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "project_miniature_id", null: false
    t.string "from_status"
    t.string "to_status", null: false
    t.datetime "changed_at", null: false
    t.index ["account_id"], name: "index_miniature_status_changes_on_account_id"
    t.index ["project_miniature_id"], name: "index_miniature_status_changes_on_project_miniature_id"
  end

  create_table "note_paints", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "note_id", null: false
    t.bigint "paint_id", null: false
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_note_paints_on_account_id"
    t.index ["note_id"], name: "index_note_paints_on_note_id"
    t.index ["paint_id"], name: "index_note_paints_on_paint_id"
  end

  create_table "notes", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "subject_type", null: false
    t.bigint "subject_id", null: false
    t.bigint "painting_project_id"
    t.string "stage"
    t.text "body"
    t.string "status", default: "open", null: false
    t.bigint "recipe_id"
    t.virtual "search", type: :tsvector, as: "to_tsvector('simple'::regconfig, COALESCE(body, ''::text))", stored: true
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id", "created_at"], name: "index_notes_on_account_id_and_created_at"
    t.index ["account_id"], name: "index_notes_on_account_id"
    t.index ["body"], name: "index_notes_on_body_trgm", opclass: :gin_trgm_ops, using: :gin
    t.index ["painting_project_id"], name: "index_notes_on_painting_project_id"
    t.index ["recipe_id"], name: "index_notes_on_recipe_id"
    t.index ["search"], name: "index_notes_on_search", using: :gin
    t.index ["subject_type", "subject_id"], name: "index_notes_on_subject_type_and_subject_id"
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
    t.check_constraint "state::text = ANY (ARRAY['owned'::character varying::text, 'wishlist'::character varying::text])", name: "paint_stock_state"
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

  create_table "painting_projects", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "name", null: false
    t.text "notes"
    t.string "status", default: "planned", null: false
    t.date "started_at"
    t.date "finished_at"
    t.bigint "cover_photo_id"
    t.datetime "last_activity_at", null: false
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "army_id"
    t.index ["account_id", "last_activity_at"], name: "index_painting_projects_on_account_id_and_last_activity_at"
    t.index ["account_id"], name: "index_painting_projects_on_account_id"
    t.index ["army_id"], name: "index_painting_projects_on_army_id"
    t.index ["cover_photo_id"], name: "index_painting_projects_on_cover_photo_id"
    t.check_constraint "status::text = ANY (ARRAY['planned'::character varying::text, 'started'::character varying::text, 'done'::character varying::text])", name: "painting_projects_status"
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

  create_table "part_pins", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "photo_id", null: false
    t.bigint "scheme_part_id", null: false
    t.decimal "x", precision: 6, scale: 5, null: false
    t.decimal "y", precision: 6, scale: 5, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_part_pins_on_account_id"
    t.index ["photo_id", "scheme_part_id"], name: "index_part_pins_on_photo_id_and_scheme_part_id", unique: true
    t.index ["photo_id"], name: "index_part_pins_on_photo_id"
    t.index ["scheme_part_id"], name: "index_part_pins_on_scheme_part_id"
    t.check_constraint "x >= 0::numeric AND x <= 1::numeric AND y >= 0::numeric AND y <= 1::numeric", name: "part_pins_normalized"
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

  create_table "project_items", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "painting_project_id", null: false
    t.bigint "catalog_item_id", null: false
    t.integer "quantity", default: 1, null: false
    t.bigint "scheme_id"
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "name"
    t.index ["account_id"], name: "index_project_items_on_account_id"
    t.index ["catalog_item_id"], name: "index_project_items_on_catalog_item_id"
    t.index ["painting_project_id"], name: "index_project_items_on_painting_project_id"
    t.index ["scheme_id"], name: "index_project_items_on_scheme_id"
    t.check_constraint "quantity > 0", name: "project_items_quantity_positive"
  end

  create_table "project_miniatures", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "project_item_id", null: false
    t.string "name", null: false
    t.string "status", default: "in_box", null: false
    t.bigint "scheme_id"
    t.datetime "finished_at"
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_project_miniatures_on_account_id"
    t.index ["project_item_id"], name: "index_project_miniatures_on_project_item_id"
    t.index ["scheme_id"], name: "index_project_miniatures_on_scheme_id"
    t.check_constraint "status::text = ANY (ARRAY['in_box'::character varying::text, 'assembled'::character varying::text, 'primed'::character varying::text, 'wip'::character varying::text, 'done'::character varying::text])", name: "project_miniatures_status"
  end

  create_table "recipe_step_paints", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "recipe_step_id", null: false
    t.bigint "paint_id", null: false
    t.decimal "amount", precision: 8, scale: 2
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_recipe_step_paints_on_account_id"
    t.index ["paint_id"], name: "index_recipe_step_paints_on_paint_id"
    t.index ["recipe_step_id"], name: "index_recipe_step_paints_on_recipe_step_id"
    t.check_constraint "amount IS NULL OR amount > 0::numeric", name: "recipe_step_paints_amount_positive"
  end

  create_table "recipe_steps", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "recipe_id", null: false
    t.integer "position", default: 0, null: false
    t.string "description"
    t.string "mix_unit"
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_recipe_steps_on_account_id"
    t.index ["recipe_id"], name: "index_recipe_steps_on_recipe_id"
    t.check_constraint "mix_unit IS NULL OR (mix_unit::text = ANY (ARRAY['drops'::character varying::text, 'parts'::character varying::text, 'percent'::character varying::text]))", name: "recipe_steps_mix_unit"
  end

  create_table "recipes", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "name", null: false
    t.text "notes"
    t.bigint "family_id"
    t.bigint "derived_from_id"
    t.integer "version_number", default: 1, null: false
    t.string "change_note"
    t.datetime "locked_at"
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_recipes_on_account_id"
    t.index ["derived_from_id"], name: "index_recipes_on_derived_from_id"
    t.index ["family_id"], name: "index_recipes_on_family_id"
    t.index ["name"], name: "index_recipes_on_name_trgm", opclass: :gin_trgm_ops, using: :gin
  end

  create_table "scheme_parts", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "scheme_id", null: false
    t.bigint "parent_id"
    t.string "name", null: false
    t.integer "position", default: 0, null: false
    t.bigint "recipe_id"
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_scheme_parts_on_account_id"
    t.index ["parent_id"], name: "index_scheme_parts_on_parent_id"
    t.index ["recipe_id"], name: "index_scheme_parts_on_recipe_id"
    t.index ["scheme_id"], name: "index_scheme_parts_on_scheme_id"
  end

  create_table "schemes", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "catalog_item_id", null: false
    t.string "name", null: false
    t.text "notes"
    t.bigint "family_id"
    t.bigint "derived_from_id"
    t.integer "version_number", default: 1, null: false
    t.string "change_note"
    t.datetime "locked_at"
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_schemes_on_account_id"
    t.index ["catalog_item_id"], name: "index_schemes_on_catalog_item_id"
    t.index ["derived_from_id"], name: "index_schemes_on_derived_from_id"
    t.index ["family_id"], name: "index_schemes_on_family_id"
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
  add_foreign_key "armies", "accounts"
  add_foreign_key "army_palette_entries", "accounts"
  add_foreign_key "army_palette_entries", "armies"
  add_foreign_key "army_palette_entries", "paints"
  add_foreign_key "audit_events", "accounts"
  add_foreign_key "catalog_items", "accounts"
  add_foreign_key "catalog_items", "factions"
  add_foreign_key "catalog_items", "games"
  add_foreign_key "catalog_items", "subfactions"
  add_foreign_key "factions", "accounts"
  add_foreign_key "factions", "games"
  add_foreign_key "games", "accounts"
  add_foreign_key "llm_calls", "accounts"
  add_foreign_key "miniature_status_changes", "accounts"
  add_foreign_key "miniature_status_changes", "project_miniatures"
  add_foreign_key "note_paints", "accounts"
  add_foreign_key "note_paints", "notes"
  add_foreign_key "note_paints", "paints"
  add_foreign_key "notes", "accounts"
  add_foreign_key "notes", "painting_projects"
  add_foreign_key "notes", "recipes"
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
  add_foreign_key "painting_projects", "accounts"
  add_foreign_key "painting_projects", "armies"
  add_foreign_key "painting_projects", "photos", column: "cover_photo_id"
  add_foreign_key "paints", "accounts"
  add_foreign_key "paints", "paint_brands"
  add_foreign_key "paints", "paint_ranges"
  add_foreign_key "paints", "paint_types"
  add_foreign_key "part_pins", "accounts"
  add_foreign_key "part_pins", "photos"
  add_foreign_key "part_pins", "scheme_parts"
  add_foreign_key "photo_links", "accounts"
  add_foreign_key "photo_links", "photos"
  add_foreign_key "photos", "accounts"
  add_foreign_key "product_contents", "accounts"
  add_foreign_key "product_contents", "catalog_items"
  add_foreign_key "product_contents", "products"
  add_foreign_key "products", "accounts"
  add_foreign_key "project_items", "accounts"
  add_foreign_key "project_items", "catalog_items"
  add_foreign_key "project_items", "painting_projects"
  add_foreign_key "project_items", "schemes"
  add_foreign_key "project_miniatures", "accounts"
  add_foreign_key "project_miniatures", "project_items"
  add_foreign_key "project_miniatures", "schemes"
  add_foreign_key "recipe_step_paints", "accounts"
  add_foreign_key "recipe_step_paints", "paints"
  add_foreign_key "recipe_step_paints", "recipe_steps"
  add_foreign_key "recipe_steps", "accounts"
  add_foreign_key "recipe_steps", "recipes"
  add_foreign_key "recipes", "accounts"
  add_foreign_key "recipes", "recipes", column: "derived_from_id"
  add_foreign_key "recipes", "recipes", column: "family_id"
  add_foreign_key "scheme_parts", "accounts"
  add_foreign_key "scheme_parts", "recipes"
  add_foreign_key "scheme_parts", "scheme_parts", column: "parent_id"
  add_foreign_key "scheme_parts", "schemes"
  add_foreign_key "schemes", "accounts"
  add_foreign_key "schemes", "catalog_items"
  add_foreign_key "schemes", "schemes", column: "derived_from_id"
  add_foreign_key "schemes", "schemes", column: "family_id"
  add_foreign_key "sessions", "users"
  add_foreign_key "subfactions", "accounts"
  add_foreign_key "subfactions", "factions"
  add_foreign_key "taggings", "accounts"
  add_foreign_key "taggings", "tags"
  add_foreign_key "tags", "accounts"
  add_foreign_key "users", "accounts"
end
