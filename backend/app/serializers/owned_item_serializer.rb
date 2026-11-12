module OwnedItemSerializer
  def self.call(owned)
    {
      id: owned.id,
      catalog_item_id: owned.catalog_item_id,
      product: ReferenceSerializer.call(owned.product),
      quantity: owned.quantity,
      acquired_at: owned.acquired_at,
      notes: owned.notes,
      discarded: owned.discarded?
    }
  end
end
