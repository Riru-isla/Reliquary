module Api
  module V1
    class PaintRangesController < BaseController
      include PaintCatalogEntryActions

      # The range is created under a brand of this account (404 otherwise).
      def create
        attributes = permitted
        brand = Current.account.paint_brands.kept.find(attributes.delete(:paint_brand_id))
        range = brand.ranges.create!(attributes.merge(account: Current.account))
        render_data(range, Painting::CatalogEntrySerializer, status: :created)
      end

      private
        def scope = Current.account.paint_ranges
        def permitted = params.expect(paint_range: [ :name, :paint_brand_id ])

        def filtered(relation)
          params[:brand_id].present? ? relation.where(paint_brand_id: params[:brand_id]) : relation
        end
    end
  end
end
