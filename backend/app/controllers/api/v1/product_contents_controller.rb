module Api
  module V1
    class ProductContentsController < BaseController
      def create
        attributes = params.expect(product_content: [ :product_id, :catalog_item_id, :quantity ])
        product = Current.account.products.kept.find(attributes[:product_id])
        catalog_item = Current.account.catalog_items.kept.find(attributes[:catalog_item_id])
        content = product.product_contents.create!(catalog_item: catalog_item, quantity: attributes[:quantity])
        render_data(content, ProductContentSerializer, status: :created)
      end

      def update
        content.update!(params.expect(product_content: [ :quantity ]))
        render_data(content, ProductContentSerializer)
      end

      # A content line is a fact about the box, not data I own: removing it is a plain delete.
      def destroy
        content.destroy!
        head :no_content
      end

      private
        def content
          @content ||= Current.account.product_contents.find(params[:id])
        end
    end
  end
end
