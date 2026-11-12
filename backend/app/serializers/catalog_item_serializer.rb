# A model in lists. CatalogItemDetailSerializer adds purchases and boxes.
module CatalogItemSerializer
  PRELOAD = [ :game, :faction, :subfaction, :tags, { photos: { file_attachment: :blob } } ].freeze

  def self.call(item)
    {
      id: item.id,
      name: item.name,
      kind: item.kind,
      status: item.status,
      created_via: item.created_via,
      reviewed_at: item.reviewed_at,
      game: ReferenceSerializer.call(item.game),
      faction: ReferenceSerializer.call(item.faction),
      subfaction: ReferenceSerializer.call(item.subfaction),
      tags: item.tags.map { |tag| TagSerializer.call(tag) },
      missing_fields: item.missing_fields,
      thumbnail_url: PhotoSerializer.thumb_url(item.photos.first)
    }
  end
end
