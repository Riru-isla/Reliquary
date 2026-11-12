module Api
  module V1
    class PaintImportsController < BaseController
      # Invented brands and paints (PLAN.md: synthetic data only), in the iOS app's format.
      SAMPLE_CSV = <<~CSV.freeze
        brand,range,type,manufacturerCode,name,barcode,collectionQuantity,hex
        Acme Paints,Core,Base,AC-001,Bone White,,1,#EDE6D6
        Acme Paints,Core,Shade,AC-102,Umber Wash,,0,
        Northwind Hobby,,Metallic,NW-55,Old Brass,,2,#B5A642
      CSV

      def index
        render_page(Current.account.paint_imports.order(created_at: :desc), Painting::ImportSerializer)
      end

      # POST /paint_imports (multipart: file) → the import report.
      def create
        import = Painting::CsvImport.new(account: Current.account, file: params.require(:file)).call
        render_data(import, Painting::ImportSerializer, status: :created)
      rescue Painting::CsvImport::InvalidFile => error
        render_error(:invalid_csv, status: :unprocessable_content, details: error.details.merge(reason: error.reason))
      end

      # GET /paint_imports/sample.csv
      def sample
        send_data SAMPLE_CSV, filename: "reliquary-paints-sample.csv", type: "text/csv"
      end
    end
  end
end
