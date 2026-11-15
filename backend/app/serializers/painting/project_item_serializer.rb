module Painting
  # A kit card: model, quantity, scheme, thumbnail and how many miniatures are at each status.
  module ProjectItemSerializer
    def self.call(item)
      statuses = item.miniatures.map(&:status)
      {
        id: item.id,
        project_id: item.painting_project_id,
        name: item.display_name,
        own_name: item.name,
        catalog_item: ReferenceSerializer.call(item.catalog_item),
        quantity: item.quantity,
        scheme: ReferenceSerializer.call(item.scheme),
        thumbnail_url: PhotoSerializer.thumb_url(item.photos.first || item.catalog_item.photos.first),
        status_counts: MINIATURE_STATUSES.index_with { |status| statuses.count(status) },
        removable: item.removable?
      }
    end
  end
end
