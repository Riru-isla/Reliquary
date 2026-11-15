# A "Box" in the UI: something sold, with contents (models × quantity).
class Product < ApplicationRecord
  include AccountOwned
  include Discardable
  include Photographable

  has_many :product_contents, -> { order(:id) }, dependent: :destroy, inverse_of: :product
  has_many :catalog_items, through: :product_contents
  has_many :owned_items, dependent: :restrict_with_error

  normalizes :name, with: ->(name) { name.squish }

  validates :name, presence: true

  scope :search, ->(query) { where("products.name ILIKE ?", "%#{sanitize_sql_like(query.to_s.squish)}%") }
  scope :ordered, -> { order(Arel.sql("lower(products.name)"), :id) }

  class EmptyBox < StandardError; end

  # "I bought this": one owned item per content line, copied as a snapshot, so
  # later changes to the box never change what I own (01-collection, business rules).
  def acquire!(acquired_at: Date.current)
    raise EmptyBox if product_contents.empty?

    transaction do
      product_contents.map do |content|
        account.owned_items.create!(catalog_item: content.catalog_item, product: self,
                                    quantity: content.quantity, acquired_at: acquired_at)
      end
    end
  end
end
