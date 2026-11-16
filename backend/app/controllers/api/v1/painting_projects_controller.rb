module Api
  module V1
    class PaintingProjectsController < BaseController
      STATUS_FILTERS = %w[active planned done].freeze

      # GET /painting_projects?status=active|planned|done (all by default), most recently worked on first.
      def index
        scope = Current.account.painting_projects.kept.includes(Painting::ProjectSerializer::PRELOAD).recent_first
        scope = scope.by_status(params[:status]) if params[:status].in?(STATUS_FILTERS)
        render_page(scope, Painting::ProjectSerializer)
      end

      def show
        render_data(project, Painting::ProjectDetailSerializer)
      end

      # GET /painting_projects/:id/cover_options: photos that could be the cover.
      def cover_options
        render json: { data: Painting::CoverOptions.new(project).call }
      end

      # POST /painting_projects { painting_project: {...}, from_product_id }: with a box,
      # its contents become the kits ("start a project from a box"); no link to the box is kept.
      def create
        created = Current.account.painting_projects.new
        Painting::Project.transaction do
          created.update!(project_params)
          if params[:from_product_id].present?
            box = Current.account.products.kept.find(params[:from_product_id])
            box.product_contents.each do |content|
              created.items.create!(account: Current.account, catalog_item: content.catalog_item, quantity: content.quantity)
            end
          end
        end
        render_data(created.reload, Painting::ProjectDetailSerializer, status: :created)
      end

      def update
        project.update!(project_params)
        render_data(project, Painting::ProjectDetailSerializer)
      end

      def destroy
        discard_record(project)
      end

      # POST /painting_projects/:id/items { catalog_item_id, quantity, mode: squad|individual, scheme_id }
      # squad: one kit card ×N; individual: N kit cards ×1 (03-workbench, "Squads vs individual miniatures").
      def add_items
        catalog_item = Current.account.catalog_items.kept.find(params.require(:catalog_item_id))
        scheme = params[:scheme_id].present? ? Current.account.schemes.kept.find(params[:scheme_id]) : nil
        quantity = Integer(params.require(:quantity), exception: false)
        return render_error(:invalid_quantity, status: :unprocessable_content) unless quantity&.positive?

        cards = params[:mode] == "individual" ? Array.new(quantity, 1) : [ quantity ]
        start = project.items.maximum(:position).to_i
        items = Painting::Project.transaction do
          cards.each_with_index.map do |count, index|
            project.items.create!(account: Current.account, catalog_item: catalog_item, quantity: count,
                                  scheme: scheme, position: start + index + 1)
          end
        end
        project.touch_activity!
        render json: { data: items.map { |item| Painting::ProjectItemSerializer.call(item) } }, status: :created
      end

      private
        def project
          @project ||= Current.account.painting_projects.kept.find(params[:id])
        end

        def project_params
          attributes = params.expect(painting_project: [ :name, :notes, :status, :started_at, :finished_at,
                                                         :cover_photo_id, :army_id, tag_names: [] ])
          if attributes.key?(:army_id)
            army_id = attributes.delete(:army_id)
            attributes[:army] = army_id.present? ? Current.account.armies.kept.find(army_id) : nil
          end
          if attributes[:cover_photo_id].present?
            attributes[:cover_photo] = Current.account.photos.kept.find(attributes.delete(:cover_photo_id))
          end
          attributes
        end
    end
  end
end
