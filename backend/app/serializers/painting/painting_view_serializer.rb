module Painting
  # Everything the painting screen needs for one kit (03-workbench, screen 3): the kit,
  # its project, its scheme (parts tree with recipes), miniatures, photos, and the
  # other schemes made for this model.
  module PaintingViewSerializer
    def self.call(item)
      scheme = item.scheme && Scheme.includes(SchemeSerializer::PRELOAD).find(item.scheme_id)
      ProjectItemSerializer.call(item).merge(
        project: ReferenceSerializer.call(item.project),
        army: ReferenceSerializer.call(item.project.army),
        scheme: scheme && SchemeSerializer.call(scheme),
        available_schemes: item.account.schemes.kept.where(catalog_item_id: item.catalog_item_id).order(:name)
                               .map { |s| SchemeSerializer.summary(s) },
        miniatures: item.miniatures.map { |miniature| MiniatureSerializer.call(miniature) },
        photos: item.photos.map { |photo| PhotoSerializer.call(photo) }
      )
    end
  end
end
