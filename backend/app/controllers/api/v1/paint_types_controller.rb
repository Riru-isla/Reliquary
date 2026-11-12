module Api
  module V1
    class PaintTypesController < BaseController
      include PaintCatalogEntryActions

      private
        def scope = Current.account.paint_types
        def permitted = params.expect(paint_type: [ :name ])
    end
  end
end
