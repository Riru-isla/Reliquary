# One purchase of a model: how many, when, and from which box (if any).
class OwnedItem < ApplicationRecord
  include AccountOwned
  include Discardable

  belongs_to :catalog_item
  belongs_to :product, optional: true
  has_many :audit_events, as: :subject, dependent: :restrict_with_error

  validates :quantity, numericality: { only_integer: true, greater_than: 0 }
  validates_same_account :catalog_item, :product

  scope :ordered, -> { order(Arel.sql("acquired_at DESC NULLS LAST"), id: :desc) }

  class InvalidRemoval < StandardError; end

  # Removes some or all miniatures of this purchase (sold, lost, given away).
  # Removing all of them discards the purchase. Always writes an audit event.
  def remove!(quantity:, reason: nil)
    quantity = Integer(quantity, exception: false)
    raise InvalidRemoval unless quantity && quantity.between?(1, self.quantity)

    transaction do
      before = self.quantity
      if quantity == before
        update!(discarded_at: Time.current)
      else
        update!(quantity: before - quantity)
      end
      audit_events.create!(account: account, action: "removed", reason: reason.presence,
                           data: { quantity_removed: quantity, quantity_before: before,
                                   catalog_item_id: catalog_item_id, product_id: product_id })
    end
  end
end
