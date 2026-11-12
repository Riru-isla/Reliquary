# One row per model I own, with the total over all purchases (01-collection, decision 9).
module OwnedSummarySerializer
  def self.call(item)
    {
      catalog_item_id: item.id,
      name: item.name,
      kind: item.kind,
      game: ReferenceSerializer.call(item.game),
      faction: ReferenceSerializer.call(item.faction),
      subfaction: ReferenceSerializer.call(item.subfaction),
      owned_total: item.owned_total_sum.to_i,
      thumbnail_url: PhotoSerializer.thumb_url(item.photos.first)
    }
  end
end
