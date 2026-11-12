module Painting
  # Brands, ranges and types: a name, plus the brand for ranges.
  module CatalogEntrySerializer
    def self.call(entry)
      data = { id: entry.id, name: entry.name }
      data[:brand_id] = entry.paint_brand_id if entry.respond_to?(:paint_brand_id)
      data
    end
  end
end
