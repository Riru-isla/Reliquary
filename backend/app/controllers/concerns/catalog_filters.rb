# Filters shared by the model lists (catalog items, owned summary): explicit,
# allowlisted params mapped to named scopes (00-foundation, "API conventions").
module CatalogFilters
  extend ActiveSupport::Concern

  FILTERS = {
    game_id: :by_game,
    faction_id: :by_faction,
    subfaction_id: :by_subfaction,
    kind: :by_kind,
    status: :by_status,
    tag: :tagged_with,
    q: :search
  }.freeze

  private
    def apply_catalog_filters(scope)
      FILTERS.reduce(scope) do |filtered, (param, scope_name)|
        params[param].present? ? filtered.public_send(scope_name, params[param]) : filtered
      end
    end
end
