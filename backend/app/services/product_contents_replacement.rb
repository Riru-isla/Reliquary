# Sets a box's contents to exactly the given rows ({ catalog_item_id, quantity }).
# Only the box changes: owned items acquired earlier are snapshots and stay as they were.
class ProductContentsReplacement
  def initialize(product, rows)
    @product = product
    @rows = rows
  end

  def call
    wanted = rows.to_h do |row|
      item = product.account.catalog_items.kept.find(row[:catalog_item_id])
      [ item.id, row[:quantity] ]
    end

    product.product_contents.where.not(catalog_item_id: wanted.keys).destroy_all
    wanted.each do |catalog_item_id, quantity|
      content = product.product_contents.find_or_initialize_by(catalog_item_id: catalog_item_id)
      content.update!(quantity: quantity)
    end
  end

  private
    attr_reader :product, :rows
end
