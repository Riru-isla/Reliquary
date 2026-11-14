# What needs my attention, grouped by section, for the bell in the navigation
# (01-collection, "attention bell"). Each section is a fixed rule; new sections
# (boxes, schemes…) are added to SECTIONS without changing the response shape.
class Attention
  LIMIT = 20 # entries listed per section; `total` always has the full count

  SECTIONS = {
    # Models still missing name, photo, game or faction (stubs), newest first.
    "models" => lambda do |account|
      account.catalog_items.kept.stubs.includes(:photos).order(created_at: :desc, id: :desc)
    end
  }.freeze

  def initialize(account)
    @account = account
  end

  def call
    sections = SECTIONS.map { |key, rule| section(key, rule.call(@account)) }
    { total: sections.sum { |section| section[:total] }, sections: sections }
  end

  private
    def section(key, scope)
      items = scope.limit(LIMIT).map { |record| { id: record.id, name: record.name, missing_fields: record.missing_fields } }
      { key: key, total: scope.count, items: items }
    end
end
