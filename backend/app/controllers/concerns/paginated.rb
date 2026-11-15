# Every list response is { data: [...], meta: { page, per_page, total, next } }.
module Paginated
  extend ActiveSupport::Concern

  include Pagy::Method

  PER_PAGE = 25
  MAX_PER_PAGE = 100

  private
    # `serializer` is anything that responds to #call(record).
    # `preload` receives the page's records before serializing (for associations that
    # `includes` can't express, like polymorphic subjects).
    def render_page(scope, serializer, preload: nil)
      pagy, records = pagy(:offset, scope, limit: PER_PAGE, client_limit: MAX_PER_PAGE, limit_key: "per_page")
      preload&.call(records)
      render json: {
        data: records.map { |record| serializer.call(record) },
        meta: { page: pagy.page, per_page: pagy.limit, total: pagy.count, next: pagy.next }
      }
    end
end
