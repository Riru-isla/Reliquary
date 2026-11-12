module Api
  module V1
    # GET /owned_summary: one row per model I own, with its total quantity.
    class OwnedSummaryController < BaseController
      include CatalogFilters

      TOTAL_SQL = <<~SQL.squish.freeze
        (SELECT SUM(o.quantity) FROM owned_items o
         WHERE o.catalog_item_id = catalog_items.id AND o.discarded_at IS NULL) AS owned_total_sum
      SQL

      def index
        owned_ids = Current.account.owned_items.kept.select(:catalog_item_id)
        scope = Current.account.catalog_items.kept.where(id: owned_ids)
                       .select("catalog_items.*", TOTAL_SQL)
                       .includes(:game, :faction, :subfaction, photos: { file_attachment: :blob }).ordered
        render_page(apply_catalog_filters(scope), OwnedSummarySerializer)
      end
    end
  end
end
