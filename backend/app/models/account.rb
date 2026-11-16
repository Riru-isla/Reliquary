# The tenant. All data access goes through Current.account.<association>,
# never a global Model.find (PLAN.md principle 5).
class Account < ApplicationRecord
  has_many :users, dependent: :restrict_with_error

  with_options dependent: :restrict_with_error do
    has_many :games
    has_many :factions
    has_many :subfactions
    has_many :catalog_items
    has_many :products
    has_many :product_contents
    has_many :owned_items
    has_many :audit_events
    has_many :tags
    has_many :taggings
    has_many :photos
    has_many :photo_links

    # 02 Paint Vault
    has_many :paint_brands, class_name: "Painting::Brand"
    has_many :paint_ranges, class_name: "Painting::PaintRange"
    has_many :paint_types, class_name: "Painting::PaintType"
    has_many :paints, class_name: "Painting::Paint"
    has_many :paint_stocks, class_name: "Painting::Stock"
    has_many :paint_imports, class_name: "Painting::Import"

    # 03 Workbench
    has_many :recipes, class_name: "Painting::Recipe"
    has_many :recipe_steps, class_name: "Painting::RecipeStep"
    has_many :recipe_step_paints, class_name: "Painting::RecipeStepPaint"
    has_many :schemes, class_name: "Painting::Scheme"
    has_many :scheme_parts, class_name: "Painting::SchemePart"
    has_many :part_pins, class_name: "Painting::PartPin"
    has_many :painting_projects, class_name: "Painting::Project"
    has_many :project_items, class_name: "Painting::ProjectItem"
    has_many :project_miniatures, class_name: "Painting::Miniature"
    has_many :miniature_status_changes, class_name: "Painting::MiniatureStatusChange"
    has_many :notes, class_name: "Painting::Note"
    has_many :armies, class_name: "Painting::Army"
    has_many :army_palette_entries, class_name: "Painting::ArmyPaletteEntry"
    has_many :note_paints, class_name: "Painting::NotePaint"
  end

  validates :name, presence: true
end
