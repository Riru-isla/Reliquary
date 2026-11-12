module Api
  module V1
    # My paints and wishlist (02-paint-vault). One row per paint and state.
    class PaintStockController < BaseController
      # GET /paint_stock?state=wishlist
      def index
        scope = Current.account.paint_stocks.includes(paint: Painting::PaintSerializer::PRELOAD)
                       .joins(:paint).merge(Painting::Paint.kept)
                       .order(Arel.sql("lower(paints.name)"))
        scope = scope.where(state: params[:state]) if params[:state].present?
        render_page(scope, Painting::StockSerializer)
      end

      # POST /paint_stock { paint_id, state, quantity, notes }
      # owned: adds `quantity` bottles (1 by default). wishlist: adds it once, and
      # says how many I already own, for the duplicate warning (decision 5).
      def create
        attributes = params.expect(paint_stock: [ :paint_id, :state, :quantity, :notes ])
        paint = Current.account.paints.kept.find(attributes[:paint_id])
        stock =
          case attributes[:state]
          when "owned" then Painting::Stock.add_owned!(paint, quantity: Integer(attributes[:quantity] || 1, exception: false) || 1)
          when "wishlist" then Painting::Stock.add_to_wishlist!(paint, notes: attributes[:notes])
          else raise ActionController::BadRequest
          end
        paint.stocks.reset
        render json: { data: Painting::StockSerializer.call(stock), meta: { already_owned: paint.owned_stock&.quantity.to_i } },
               status: :created
      end

      def update
        stock.update!(params.expect(paint_stock: [ :quantity, :notes ]))
        render_data(stock, Painting::StockSerializer)
      end

      # Removing a paint from the wishlist deletes its row. Owned quantities are
      # changed with update (they can go to 0), not deleted.
      def destroy
        return render_error(:owned_stock, status: :unprocessable_content) unless stock.state == "wishlist"

        stock.destroy!
        head :no_content
      end

      # POST /paint_stock/:id/bought: wishlist → owned (+1), atomically.
      def bought
        render_data(stock.bought!, Painting::StockSerializer)
      rescue Painting::Stock::NotOnWishlist
        render_error(:not_on_wishlist, status: :unprocessable_content)
      end

      # POST /paint_stock/wishlist { paint_ids }: "add the missing paints to my
      # wishlist" in one tap (03-workbench, missing paints and recipe save).
      def add_to_wishlist
        paints = Current.account.paints.kept.where(id: Array(params.require(:paint_ids)))
        raise ActiveRecord::RecordNotFound if paints.empty?

        added = paints.count { |paint| Painting::Stock.add_to_wishlist!(paint).previously_new_record? }
        render json: { data: { added: added, already_on_wishlist: paints.size - added } }, status: :created
      end

      private
        def stock
          @stock ||= Current.account.paint_stocks.find(params[:id])
        end
    end
  end
end
