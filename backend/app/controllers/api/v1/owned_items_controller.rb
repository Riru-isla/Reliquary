module Api
  module V1
    class OwnedItemsController < BaseController
      def index
        scope = Current.account.owned_items.kept.includes(:product).ordered
        scope = scope.where(catalog_item_id: params[:catalog_item_id]) if params[:catalog_item_id].present?
        render_page(scope, OwnedItemSerializer)
      end

      def show
        render_data(owned_item, OwnedItemSerializer)
      end

      # A purchase without a box (a loose miniature).
      def create
        attributes = params.expect(owned_item: [ :catalog_item_id, :quantity, :acquired_at, :notes ])
        catalog_item = Current.account.catalog_items.kept.find(attributes.delete(:catalog_item_id))
        owned = catalog_item.owned_items.create!(attributes.merge(account: Current.account))
        render_data(owned, OwnedItemSerializer, status: :created)
      end

      # Quantities only go down through a removal (01-collection, decision 12).
      def update
        owned_item.update!(params.expect(owned_item: [ :acquired_at, :notes ]))
        render_data(owned_item, OwnedItemSerializer)
      end

      # POST /owned_items/:id/remove { quantity, reason }
      def remove
        owned_item.remove!(quantity: params.require(:quantity), reason: params[:reason])
        render_data(owned_item, OwnedItemSerializer)
      rescue OwnedItem::InvalidRemoval
        render_error(:invalid_quantity, status: :unprocessable_content, details: { max: owned_item.quantity })
      end

      private
        def owned_item
          @owned_item ||= Current.account.owned_items.kept.find(params[:id])
        end
    end
  end
end
