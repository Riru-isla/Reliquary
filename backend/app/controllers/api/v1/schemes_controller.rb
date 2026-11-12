module Api
  module V1
    class SchemesController < BaseController
      # GET /schemes?catalog_item_id=
      def index
        scope = Current.account.schemes.kept.includes(:catalog_item).order(:name)
        scope = scope.where(catalog_item_id: params[:catalog_item_id]) if params[:catalog_item_id].present?
        render_page(scope, ->(scheme) { Painting::SchemeSerializer.summary(scheme) })
      end

      def show
        render_data(Current.account.schemes.kept.includes(Painting::SchemeSerializer::PRELOAD).find(params[:id]),
                    Painting::SchemeSerializer)
      end

      # A new scheme starts with its root part, named after the kit.
      def create
        attributes = params.expect(scheme: [ :catalog_item_id, :name, :notes ])
        catalog_item = Current.account.catalog_items.kept.find(attributes.delete(:catalog_item_id))
        created = Current.account.schemes.create!(attributes.merge(catalog_item: catalog_item))
        render_data(created, Painting::SchemeSerializer, status: :created)
      end

      def update
        scheme.update!(params.expect(scheme: [ :name, :notes ]))
        render_data(scheme, Painting::SchemeSerializer)
      end

      def destroy
        discard_record(scheme)
      end

      # Paints the scheme's recipes use that I don't own, for "add to shopping list".
      def missing_paints
        paints = scheme.missing_paints.includes(Painting::PaintSerializer::PRELOAD).ordered
        render json: { data: paints.map { |paint| Painting::PaintSerializer.call(paint) } }
      end

      private
        def scheme
          @scheme ||= Current.account.schemes.kept.find(params[:id])
        end
    end
  end
end
