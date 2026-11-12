module Api
  module V1
    class SchemePartsController < BaseController
      # POST /scheme_parts { scheme_id, parent_id, name, recipe_id, notes }
      def create
        attributes = permitted(:scheme_id)
        scheme = Current.account.schemes.kept.find(attributes.delete(:scheme_id))
        attributes[:parent_id] ||= scheme.root_part.id
        attributes[:position] ||= scheme.parts.where(parent_id: attributes[:parent_id]).maximum(:position).to_i + 1
        created = scheme.parts.create!(resolve(attributes).merge(account: Current.account))
        render_data(created, ->(record) { part_data(record) }, status: :created)
      end

      # { name, parent_id, position, recipe_id, notes }: rename, move, reorder, assign a recipe.
      def update
        part.update!(resolve(permitted))
        render_data(part, ->(record) { part_data(record) })
      end

      # Deletes the part with its children; the root (the kit itself) can't be deleted.
      def destroy
        return render_error(:root_part, status: :unprocessable_content) if part.root?

        part.destroy!
        head :no_content
      end

      private
        def part
          @part ||= Current.account.scheme_parts.joins(:scheme).merge(Painting::Scheme.kept).find(params[:id])
        end

        def permitted(*extra)
          params.expect(scheme_part: [ :name, :parent_id, :position, :recipe_id, :notes, *extra ])
        end

        # Parents and recipes are looked up in the account (404 otherwise).
        def resolve(attributes)
          if attributes[:parent_id].present?
            attributes[:parent] = Current.account.scheme_parts.find(attributes.delete(:parent_id))
          end
          if attributes.key?(:recipe_id)
            recipe_id = attributes.delete(:recipe_id)
            attributes[:recipe] = recipe_id.present? ? Current.account.recipes.kept.find(recipe_id) : nil
          end
          attributes
        end

        def part_data(record)
          record.slice(:id, :scheme_id, :parent_id, :name, :position, :notes, :recipe_id)
        end
    end
  end
end
