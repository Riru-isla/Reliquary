module CatalogItemDetailSerializer
  def self.call(item)
    CatalogItemSerializer.call(item).merge(
      properties: item.properties,
      photos: item.photos.map { |photo| PhotoSerializer.call(photo) },
      owned_total: item.owned_total,
      purchases: item.owned_items.kept.ordered.includes(:product).map { |owned| OwnedItemSerializer.call(owned) },
      boxes: item.product_contents.joins(:product).merge(Product.kept).includes(:product).map do |content|
        { id: content.product.id, name: content.product.name, quantity: content.quantity }
      end
    )
  end
end
