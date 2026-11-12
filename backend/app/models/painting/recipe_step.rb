module Painting
  # "Step 1, Step 2…": an optional free-text description ("edge highlight"), and one
  # paint, or several mixed (03-workbench, "Mixes"). `mix_unit` says how the amounts
  # were entered (drops, parts or percent); the UI converts between them.
  class RecipeStep < ApplicationRecord
    self.table_name = "recipe_steps"

    include AccountOwned

    MIX_UNITS = %w[drops parts percent].freeze

    belongs_to :recipe, class_name: "Painting::Recipe", inverse_of: :steps
    has_many :step_paints, -> { order(:position, :id) }, class_name: "Painting::RecipeStepPaint",
                                                         foreign_key: :recipe_step_id, inverse_of: :step, dependent: :destroy

    validates :mix_unit, inclusion: { in: MIX_UNITS }, allow_nil: true
    validates_same_account :recipe

    before_validation { self.account ||= recipe&.account }
  end
end
