module Painting
  # The colors for one area ("Pink Horrors flesh"): ordered steps, each with one
  # paint, or several as a mix. An account-wide library, used by scheme parts.
  class Recipe < ApplicationRecord
    self.table_name = "recipes"

    include AccountOwned
    include Discardable
    include Taggable
    include Versioned

    has_many :steps, -> { order(:position, :id) }, class_name: "Painting::RecipeStep",
                                                   inverse_of: :recipe, dependent: :destroy
    has_many :parts, class_name: "Painting::SchemePart", inverse_of: :recipe, dependent: :restrict_with_error

    normalizes :name, with: ->(name) { name.squish }
    validates :name, presence: true

    scope :ordered, -> { order(Arel.sql("lower(recipes.name)"), :id) }
    # Matches the recipe's name, or the name or code of a paint it uses.
    scope :search, lambda { |query|
      like = "%#{sanitize_sql_like(query.to_s.squish)}%"
      used = RecipeStepPaint.joins(:step, :paint)
                            .where("paints.name ILIKE :like OR paints.manufacturer_code ILIKE :like", like: like)
                            .select("recipe_steps.recipe_id")
      where("recipes.name ILIKE ?", like).or(where(id: used))
    }

    def paints
      Paint.where(id: RecipeStepPaint.joins(:step).where(recipe_steps: { recipe_id: id }).select(:paint_id))
    end

    private
      def discardable?
        return true unless parts.exists?

        errors.add(:base, :in_use)
        false
      end
  end
end
