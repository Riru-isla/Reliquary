module Painting
  # How I paint one kit: a tree of parts, each pointing to a recipe. Project kits
  # point to a scheme, so ten Outriders share one (03-workbench, "Parts, schemes and recipes").
  class Scheme < ApplicationRecord
    self.table_name = "schemes"

    include AccountOwned
    include Discardable
    include Taggable
    include Versioned

    belongs_to :catalog_item
    has_many :parts, -> { order(:position, :id) }, class_name: "Painting::SchemePart",
                                                   inverse_of: :scheme, dependent: :destroy
    has_many :project_items, class_name: "Painting::ProjectItem", inverse_of: :scheme, dependent: :restrict_with_error
    has_many :miniatures, class_name: "Painting::Miniature", inverse_of: :scheme, dependent: :restrict_with_error

    normalizes :name, with: ->(name) { name.squish }
    validates :name, presence: true
    validates_same_account :catalog_item

    # Every scheme has one root part standing for the whole kit; its photo holds the
    # pins for the top-level parts (settled 2026-11-12).
    after_create { parts.create!(account: account, name: catalog_item.name) }

    def root_part
      parts.find { |part| part.parent_id.nil? }
    end

    # Paints used by the recipes of this scheme's parts that I don't own.
    def missing_paints
      used = RecipeStepPaint.joins(:step).where(recipe_steps: { recipe_id: parts.select(:recipe_id) }).select(:paint_id)
      account.paints.kept.where(id: used).where.not(id: account.paint_stocks.owned.where("quantity > 0").select(:paint_id))
    end

    private
      def discardable?
        return true unless project_items.exists? || miniatures.exists?

        errors.add(:base, :in_use)
        false
      end
  end
end
