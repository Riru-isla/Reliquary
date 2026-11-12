module ProductContentSerializer
  def self.call(content)
    { id: content.id, product_id: content.product_id, catalog_item_id: content.catalog_item_id, quantity: content.quantity }
  end
end
