module Painting
  # A recipe with its steps; each paint carries what's needed to read it at a glance
  # on the painting screen (name, brand › range, swatch) and whether I own it.
  module RecipeSerializer
    PRELOAD = [ :tags, { steps: { step_paints: { paint: [ :brand, :range, :stocks ] } } } ].freeze

    def self.call(recipe)
      {
        id: recipe.id,
        name: recipe.name,
        notes: recipe.notes,
        version_number: recipe.version_number,
        tags: recipe.tags.map { |tag| TagSerializer.call(tag) },
        steps: recipe.steps.map { |step| step_data(step) }
      }
    end

    def self.step_data(step)
      {
        id: step.id,
        position: step.position,
        description: step.description,
        mix_unit: step.mix_unit,
        notes: step.notes,
        paints: step.step_paints.map do |step_paint|
          paint = step_paint.paint
          {
            amount: step_paint.amount&.to_f,
            paint: {
              id: paint.id, name: paint.name, hex: paint.hex, manufacturer_code: paint.manufacturer_code,
              brand: paint.brand.name, range: paint.range&.name, owned_quantity: paint.owned_stock&.quantity.to_i
            }
          }
        end
      }
    end
  end
end
