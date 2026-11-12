require "csv"

module Painting
  # Imports a paint CSV, compatible with the earlier PaintVault iOS app (decision 8):
  # columns brand, range, type, manufacturerCode, name, barcode, collectionQuantity
  # (+ optional hex); header names in any case; "," or ";" detected; BOM stripped.
  #
  # Each row upserts its paint by identity and creates missing brands, ranges and
  # types. collectionQuantity > 0 sets the owned quantity to exactly that number;
  # 0 or empty only adds the paint to the catalog. A bad row is reported and
  # skipped; it never stops the rest of the file.
  class CsvImport
    REQUIRED_COLUMNS = %w[brand name].freeze
    MAX_BYTES = 5.megabytes
    BOM = "﻿".freeze

    class InvalidFile < StandardError
      attr_reader :reason, :details

      def initialize(reason, details = {})
        @reason = reason
        @details = details
        super(reason.to_s)
      end
    end

    class RowError < StandardError
      attr_reader :code

      def initialize(code)
        @code = code
        super(code.to_s)
      end
    end

    def initialize(account:, file:)
      @account = account
      @file = file
    end

    def call
      rows = parse(read_text)
      import = account.paint_imports.new(filename: file.original_filename.to_s.presence || "import.csv",
                                         rows_total: rows.size)
      rows.each.with_index(2) { |row, line| import_row(row, line, import) } # line 1 is the header
      import.save!
      import
    end

    private
      attr_reader :account, :file

      def read_text
        raise InvalidFile.new(:not_a_file) unless file.respond_to?(:read)
        raise InvalidFile.new(:too_large, max_bytes: MAX_BYTES) if file.size > MAX_BYTES

        text = file.read.to_s.dup.force_encoding(Encoding::UTF_8)
        # Excel on Windows often saves CSVs as Windows-1252; convert so accents survive.
        text = text.force_encoding(Encoding::Windows_1252).encode(Encoding::UTF_8) unless text.valid_encoding?
        text = text.delete_prefix(BOM)
        raise InvalidFile.new(:empty) if text.strip.empty?

        text
      end

      def parse(text)
        header = text.lines.first.to_s
        separator = header.count(";") > header.count(",") ? ";" : ","
        table = CSV.parse(text, col_sep: separator, headers: true, skip_blanks: true,
                                header_converters: ->(name) { name.to_s.strip.downcase.delete(" _") })
        missing = REQUIRED_COLUMNS - table.headers.compact
        raise InvalidFile.new(:missing_columns, missing: missing) if missing.any?

        table.each.reject { |row| row.fields.all?(&:blank?) }
      rescue CSV::MalformedCSVError => error
        raise InvalidFile.new(:malformed, line: error.line_number)
      end

      def import_row(row, line, import)
        values = row.to_h.transform_values { |value| value.to_s.strip }
        quantity = owned_quantity(values["collectionquantity"])

        ActiveRecord::Base.transaction(requires_new: true) do
          paint, created = upsert_paint(values)
          created ? import.paints_created += 1 : import.paints_updated += 1
          if quantity.positive?
            set_owned(paint, quantity)
            import.owned_set += 1
          end
        end
      rescue RowError => error
        import.row_errors << { line: line, code: error.code.to_s }
      rescue ActiveRecord::RecordInvalid => error
        import.row_errors << { line: line, code: "validation_failed", details: error.record.errors.details }
      end

      def owned_quantity(value)
        return 0 if value.blank?

        Integer(value, 10).tap { |n| raise RowError.new(:invalid_quantity) if n.negative? }
      rescue ArgumentError
        raise RowError.new(:invalid_quantity)
      end

      def upsert_paint(values)
        raise RowError.new(:missing_brand) if values["brand"].blank?
        raise RowError.new(:missing_name) if values["name"].blank?

        brand = find_or_create(account.paint_brands, values["brand"])
        range = values["range"].present? ? find_or_create(brand.ranges, values["range"], account: account) : nil
        type = values["type"].present? ? find_or_create(account.paint_types, values["type"]) : nil
        code = values["manufacturercode"].to_s.squish.upcase.presence

        paint = account.paints.matching_identity(brand_id: brand.id, range_id: range&.id, code: code,
                                                 name: values["name"].squish).first
        created = paint.nil?
        paint ||= account.paints.new(brand: brand, range: range, manufacturer_code: code)
        paint.name = values["name"]
        paint.type = type if type
        paint.barcode = values["barcode"] if values["barcode"].present?
        paint.hex = values["hex"] if values["hex"].present?
        paint.save!
        [ paint, created ]
      end

      def find_or_create(scope, name, **extra)
        name = name.squish
        scope.kept.find_by("lower(name) = ?", name.downcase) || scope.create!(name: name, **extra)
      end

      def set_owned(paint, quantity)
        stock = paint.stocks.find_or_initialize_by(state: "owned")
        stock.update!(quantity: quantity)
      end
  end
end
