module Api
  module V1
    class TagsController < BaseController
      def index
        scope = Current.account.tags.ordered
        scope = scope.where("name ILIKE ?", "#{Tag.sanitize_sql_like(params[:q].to_s.squish)}%") if params[:q].present?
        render_page(scope, TagSerializer)
      end

      def create
        render_data(Current.account.tags.create!(tag_params), TagSerializer, status: :created)
      end

      def update
        tag.update!(tag_params)
        render_data(tag, TagSerializer)
      end

      # Tags have no soft delete (01-collection data model); only unused tags can go.
      def destroy
        if tag.taggings.exists?
          render_error(:in_use, status: :unprocessable_content)
        else
          tag.destroy!
          head :no_content
        end
      end

      private
        def tag
          @tag ||= Current.account.tags.find(params[:id])
        end

        def tag_params
          params.expect(tag: [ :name ])
        end
    end
  end
end
