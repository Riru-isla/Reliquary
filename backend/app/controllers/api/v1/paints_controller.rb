module Api
  module V1
    class PaintsController < BaseController
      FILTERS = { brand_id: :by_brand, range_id: :by_range, type_id: :by_type, state: :by_state, q: :search }.freeze

      # GET /paints?q=&brand_id=&range_id=&type_id=&state=
      def index
        scope = Current.account.paints.kept.includes(Painting::PaintSerializer::PRELOAD).ordered
        scope = FILTERS.reduce(scope) do |filtered, (param, scope_name)|
          params[param].present? ? filtered.public_send(scope_name, params[param]) : filtered
        end
        render_page(scope, Painting::PaintSerializer)
      end

      def show
        render_data(paint, Painting::PaintSerializer)
      end

      def create
        render_data(Current.account.paints.create!(paint_params), Painting::PaintSerializer, status: :created)
      end

      def update
        paint.update!(paint_params)
        render_data(paint, Painting::PaintSerializer)
      end

      def destroy
        discard_record(paint)
      end

      private
        def paint
          @paint ||= Current.account.paints.kept.find(params[:id])
        end

        def paint_params
          params.expect(paint: [ :name, :manufacturer_code, :barcode, :hex,
                                 :paint_brand_id, :paint_range_id, :paint_type_id ])
        end
    end
  end
end
