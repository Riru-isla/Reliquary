module Api
  module V1
    class ProjectMiniaturesController < BaseController
      # The miniature page: the miniature with its history, where it belongs (for the
      # breadcrumbs) and the schemes it could use.
      def show
        item = miniature.item
        render json: { data: Painting::MiniatureSerializer.call(miniature).merge(
          history: miniature.status_changes.map { |change| change.slice(:from_status, :to_status, :changed_at) },
          kit: { id: item.id, name: item.display_name, scheme: ReferenceSerializer.call(item.scheme) },
          project: ReferenceSerializer.call(item.project),
          army: ReferenceSerializer.call(item.project.army),
          available_schemes: Current.account.schemes.kept.where(catalog_item_id: item.catalog_item_id).order(:name)
                                    .map { |scheme| Painting::SchemeSerializer.summary(scheme) }
        ) }
      end

      # { name, scheme_id }: rename ("Sergeant") or paint with another scheme of the same model.
      def update
        attributes = params.expect(project_miniature: [ :name, :scheme_id ])
        if attributes.key?(:scheme_id)
          attributes[:scheme] = attributes[:scheme_id].present? ? Current.account.schemes.kept.find(attributes[:scheme_id]) : nil
          attributes.delete(:scheme_id)
        end
        miniature.update!(attributes)
        render_data(miniature, Painting::MiniatureSerializer)
      end

      # Only a miniature still in the box can be removed (no work, no history to lose).
      def destroy
        return render_error(:in_use, status: :unprocessable_content) unless miniature.status == "in_box"

        item = miniature.item
        Painting::Miniature.transaction do
          miniature.destroy!
          item.destroy! if item.miniatures.reload.empty?
          item.update!(quantity: item.miniatures.count) unless item.destroyed?
        end
        head :no_content
      end

      # POST /project_miniatures/status { ids: [...], status }: bulk status change.
      def bulk_status
        status = params.require(:status)
        return render_error(:bad_request, status: :bad_request) unless status.in?(Painting::MINIATURE_STATUSES)

        miniatures = scope.where(id: Array(params.require(:ids))).to_a
        raise ActiveRecord::RecordNotFound if miniatures.empty?

        Painting::Miniature.transaction { miniatures.each { |m| m.change_status!(status) } }
        miniatures.map { |m| m.item.project }.uniq.each(&:touch_activity!)
        render json: { data: miniatures.map { |m| Painting::MiniatureSerializer.call(m) } }
      end

      private
        def scope
          Current.account.project_miniatures.joins(item: :project).merge(Painting::Project.kept)
        end

        def miniature
          @miniature ||= scope.find(params[:id])
        end
    end
  end
end
