module Api
  module V1
    class CatalogItemsController < BaseController
      include CatalogFilters

      # GET /catalog_items?game_id=&faction_id=&subfaction_id=&kind=&tag=&status=&q=
      def index
        scope = apply_catalog_filters(Current.account.catalog_items.kept.includes(CatalogItemSerializer::PRELOAD).ordered)
        render_page(scope, CatalogItemSerializer)
      end

      # Stubs with their missing fields (the queue screen is module 04).
      def pending
        render_page(Current.account.catalog_items.kept.stubs.includes(CatalogItemSerializer::PRELOAD).ordered,
                    CatalogItemSerializer)
      end

      def show
        render_data(catalog_item, CatalogItemDetailSerializer)
      end

      def create
        item = Current.account.catalog_items.new(created_via: "manual")
        item.update!(catalog_item_params)
        render_data(item, CatalogItemDetailSerializer, status: :created)
      end

      def update
        catalog_item.update!(catalog_item_params)
        render_data(catalog_item, CatalogItemDetailSerializer)
      end

      def destroy
        discard_record(catalog_item)
      end

      private
        def catalog_item
          @catalog_item ||= Current.account.catalog_items.kept.find(params[:id])
        end

        def catalog_item_params
          params.expect(catalog_item: [ :name, :kind, :game_id, :faction_id, :subfaction_id,
                                        properties: {}, tag_names: [] ])
        end
    end
  end
end
