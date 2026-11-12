module Api
  module V1
    class PaintBrandsController < BaseController
      include PaintCatalogEntryActions

      private
        def scope = Current.account.paint_brands
        def permitted = params.expect(paint_brand: [ :name ])
    end
  end
end
