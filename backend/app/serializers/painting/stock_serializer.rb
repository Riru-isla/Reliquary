module Painting
  module StockSerializer
    def self.call(stock)
      {
        id: stock.id,
        state: stock.state,
        quantity: stock.quantity,
        notes: stock.notes,
        paint: PaintSerializer.call(stock.paint)
      }
    end
  end
end
