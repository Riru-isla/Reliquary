# What a box contains. A plain per-box fact: never derived from another box.
class ProductContent < ApplicationRecord
  include AccountOwned

  belongs_to :product
  belongs_to :catalog_item

  validates :quantity, numericality: { only_integer: true, greater_than: 0 }
  validates :catalog_item_id, uniqueness: { scope: :product_id }
  validates_same_account :product, :catalog_item

  before_validation { self.account ||= product&.account }
end
