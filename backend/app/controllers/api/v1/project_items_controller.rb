module Api
  module V1
    class ProjectItemsController < BaseController
      # The painting screen's data: the kit, its project, its scheme and miniatures.
      def show
        render_data(item, Painting::PaintingViewSerializer)
      end

      # { scheme_id, position }: pick the kit's scheme (made for this model).
      def update
        attributes = params.expect(project_item: [ :name, :scheme_id, :position ])
        if attributes.key?(:scheme_id)
          attributes[:scheme] = attributes[:scheme_id].present? ? Current.account.schemes.kept.find(attributes[:scheme_id]) : nil
          attributes.delete(:scheme_id)
        end
        item.update!(attributes)
        render_data(item, Painting::ProjectItemSerializer)
      end

      # A kit leaves a project only while every miniature is still in the box.
      def destroy
        return render_error(:in_use, status: :unprocessable_content) unless item.removable?

        item.destroy!
        head :no_content
      end

      # POST /project_items/:id/miniatures { count }
      def add_miniatures
        count = Integer(params.require(:count), exception: false)
        return render_error(:invalid_quantity, status: :unprocessable_content) unless count&.between?(1, 100)

        item.add_miniatures!(count)
        item.project.touch_activity!
        render_data(item, Painting::ProjectItemSerializer, status: :created)
      end

      private
        def item
          @item ||= Current.account.project_items.joins(:project).merge(Painting::Project.kept).find(params[:id])
        end
    end
  end
end
