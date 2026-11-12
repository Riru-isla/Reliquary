module ProductSerializer
  def self.call(product)
    contents = product.product_contents.map do |content|
      {
        id: content.id,
        quantity: content.quantity,
        catalog_item: { id: content.catalog_item.id, name: content.catalog_item.name, status: content.catalog_item.status }
      }
    end

    {
      id: product.id,
      name: product.name,
      sku: product.sku,
      source_url: product.source_url,
      properties: product.properties,
      last_verified_at: product.last_verified_at,
      contents: contents,
      models_count: contents.sum { |content| content[:quantity] }
    }
  end
end
