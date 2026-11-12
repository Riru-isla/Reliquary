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
  end

  validates :name, presence: true
end
