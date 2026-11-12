module Painting
  # A paint with my stock at a glance: owned quantity and wishlist flag (decision 4).
  module PaintSerializer
    PRELOAD = %i[brand range type stocks].freeze

    def self.call(paint)
      owned = paint.owned_stock
      wishlist = paint.wishlist_stock
      {
        id: paint.id,
        name: paint.name,
        manufacturer_code: paint.manufacturer_code,
        barcode: paint.barcode,
        hex: paint.hex,
        brand: ReferenceSerializer.call(paint.brand),
        range: ReferenceSerializer.call(paint.range),
        type: ReferenceSerializer.call(paint.type),
        owned: owned && { stock_id: owned.id, quantity: owned.quantity, notes: owned.notes },
        wishlist: wishlist && { stock_id: wishlist.id, notes: wishlist.notes }
      }
    end
  end
end
