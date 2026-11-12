module Painting
  # Sets a recipe's steps to exactly the given list, in order:
  # [{ description, mix_unit, notes, paints: [{ paint_id, amount }] }]. Steps belong
  # to one recipe only, so replacing them loses nothing.
  class RecipeStepsReplacement
    def initialize(recipe, steps)
      @recipe = recipe
      @steps = steps
    end

    def call
      recipe.steps.destroy_all
      steps.each_with_index do |step_data, index|
        step = recipe.steps.create!(account: recipe.account, position: index + 1, description: step_data[:description].presence,
                                    mix_unit: step_data[:mix_unit].presence, notes: step_data[:notes].presence)
        Array(step_data[:paints]).each_with_index do |paint_data, paint_index|
          paint = recipe.account.paints.kept.find(paint_data[:paint_id])
          step.step_paints.create!(account: recipe.account, paint: paint, amount: paint_data[:amount].presence, position: paint_index)
        end
      end
      recipe.steps.reset
    end

    private
      attr_reader :recipe, :steps
  end
end
