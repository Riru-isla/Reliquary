module Painting
  # My stock of one paint in one state: owned (with a quantity, may be 0) or on the
  # wishlist. A paint can be both at once, for example a second bottle (decision 3).
  class Stock < ApplicationRecord
    self.table_name = "paint_stock"

    include AccountOwned

    STATES = %w[owned wishlist].freeze

    belongs_to :paint, class_name: "Painting::Paint", inverse_of: :stocks

    validates :state, inclusion: { in: STATES }
    validates :quantity, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
    validates :paint_id, uniqueness: { scope: :state }
    validates_same_account :paint

    before_validation { self.account ||= paint&.account }

    scope :owned, -> { where(state: "owned") }
    scope :wishlist, -> { where(state: "wishlist") }

    class NotOnWishlist < StandardError; end

    # "+ Owned": adds bottles (creating the owned row if needed).
    def self.add_owned!(paint, quantity: 1)
      transaction do
        stock = paint.stocks.lock.find_or_create_by!(state: "owned") { |s| s.quantity = 0 }
        stock.update!(quantity: stock.quantity + quantity)
        stock
      end
    end

    # "♥ Wishlist": adding it twice is harmless.
    def self.add_to_wishlist!(paint, notes: nil)
      paint.stocks.find_or_create_by!(state: "wishlist") { |s| s.notes = notes }
    end

    # "Bought it": the wishlist row goes and owned goes up by 1, atomically (business rules).
    def bought!
      raise NotOnWishlist unless state == "wishlist"

      owned = transaction do
        destroy!
        self.class.add_owned!(paint)
      end
      paint.stocks.reset # the wishlist row is gone; don't serve a stale list
      owned
    end
  end
end
