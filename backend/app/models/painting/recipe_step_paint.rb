module Painting
  class RecipeStepPaint < ApplicationRecord
    self.table_name = "recipe_step_paints"

    include AccountOwned

    belongs_to :step, class_name: "Painting::RecipeStep", foreign_key: :recipe_step_id, inverse_of: :step_paints
    belongs_to :paint, class_name: "Painting::Paint"

    validates :amount, numericality: { greater_than: 0 }, allow_nil: true
    validates_same_account :paint

    before_validation { self.account ||= step&.account }
  end
end
