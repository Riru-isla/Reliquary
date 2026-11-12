module Api
  module V1
    class RecipesController < BaseController
      # GET /recipes?q= (name, or a paint's name or code)
      def index
        scope = Current.account.recipes.kept.includes(Painting::RecipeSerializer::PRELOAD).ordered
        scope = scope.search(params[:q]) if params[:q].present?
        render_page(scope, Painting::RecipeSerializer)
      end

      def show
        render_data(recipe, Painting::RecipeSerializer)
      end

      def create
        created = Current.account.recipes.new
        save_recipe(created)
        render_data(created, Painting::RecipeSerializer, status: :created)
      end

      def update
        save_recipe(recipe)
        render_data(recipe, Painting::RecipeSerializer)
      end

      def destroy
        discard_record(recipe)
      end

      # Paints this recipe uses that I don't own: offered for the wishlist when saving.
      def missing_paints
        owned = Current.account.paint_stocks.owned.where("quantity > 0").select(:paint_id)
        paints = recipe.paints.kept.where.not(id: owned).includes(Painting::PaintSerializer::PRELOAD).ordered
        render json: { data: paints.map { |paint| Painting::PaintSerializer.call(paint) } }
      end

      private
        def recipe
          @recipe ||= Current.account.recipes.kept.find(params[:id])
        end

        def save_recipe(record)
          attributes = params.expect(recipe: [ :name, :notes, tag_names: [],
                                               steps: [ [ :description, :mix_unit, :notes, paints: [ [ :paint_id, :amount ] ] ] ] ])
          steps = attributes.delete(:steps)
          Painting::Recipe.transaction do
            record.update!(attributes)
            Painting::RecipeStepsReplacement.new(record, steps).call unless steps.nil?
          end
        end
    end
  end
end
