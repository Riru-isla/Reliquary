module Api
  module V1
    class ProductsController < BaseController
      def index
        scope = Current.account.products.kept.includes(product_contents: :catalog_item).ordered
        scope = scope.search(params[:q]) if params[:q].present?
        render_page(scope, ProductSerializer)
      end

      def show
        render_data(product, ProductSerializer)
      end

      # `contents: [{ catalog_item_id, quantity }]` sets the whole contents list.
      def create
        created = Current.account.products.new
        save_product(created)
        render_data(created, ProductSerializer, status: :created)
      end

      def update
        save_product(product)
        render_data(product, ProductSerializer)
      end

      def destroy
        discard_record(product)
      end

      # POST /products/:id/acquire { acquired_at }: "I bought this".
      def acquire
        owned = product.acquire!(acquired_at: params[:acquired_at].presence || Date.current)
        render json: { data: owned.map { |item| OwnedItemSerializer.call(item) } }, status: :created
      rescue Product::EmptyBox
        render_error(:empty_box, status: :unprocessable_content)
      end

      private
        def product
          @product ||= Current.account.products.kept.find(params[:id])
        end

        def save_product(record)
          attributes = params.expect(product: [ :name, :sku, :source_url, :last_verified_at,
                                                properties: {}, contents: [ [ :catalog_item_id, :quantity ] ] ])
          contents = attributes.delete(:contents)

          Product.transaction do
            record.update!(attributes)
            ProductContentsReplacement.new(record, contents).call unless contents.nil?
          end
          record.product_contents.reset
        end
    end
  end
end
