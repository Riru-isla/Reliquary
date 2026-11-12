module Painting
  # A paint in the catalog. Identity: brand + range-or-none + manufacturer code, or
  # + name when there is no code (decisions 2 and 12).
  class Paint < ApplicationRecord
    self.table_name = "paints"

    include AccountOwned
    include Discardable

    HEX_FORMAT = /\A#[0-9A-F]{6}\z/

    belongs_to :brand, class_name: "Painting::Brand", foreign_key: :paint_brand_id, inverse_of: :paints
    belongs_to :range, class_name: "Painting::PaintRange", foreign_key: :paint_range_id, optional: true,
                       inverse_of: :paints
    belongs_to :type, class_name: "Painting::PaintType", foreign_key: :paint_type_id, optional: true,
                      inverse_of: :paints
    has_many :stocks, class_name: "Painting::Stock", foreign_key: :paint_id, inverse_of: :paint,
                      dependent: :restrict_with_error

    normalizes :name, with: ->(name) { name.squish }
    normalizes :manufacturer_code, with: ->(code) { code.squish.upcase.presence }
    normalizes :barcode, with: ->(barcode) { barcode.strip.presence }
    # "abc123", "#abc123" → "#ABC123"; anything else is kept as typed and fails validation.
    normalizes :hex, with: ->(hex) { hex.strip.delete_prefix("#").then { |v| v.empty? ? nil : "##{v.upcase}" } }

    validates :name, presence: true
    validates :hex, format: { with: HEX_FORMAT }, allow_nil: true
    validates_same_account :brand, :range, :type
    validate :range_belongs_to_brand
    validate :identity_is_unique

    scope :ordered, -> { order(Arel.sql("lower(paints.name)"), :id) }
    scope :by_brand, ->(id) { where(paint_brand_id: id) }
    scope :by_range, ->(id) { where(paint_range_id: id) }
    scope :by_type, ->(id) { where(paint_type_id: id) }
    scope :by_state, lambda { |state|
      stock = Stock.where(state: state)
      stock = stock.where("quantity > 0") if state == "owned"
      where(id: stock.select(:paint_id))
    }
    # Matches the name or the manufacturer code (the search-first screen, decision 4).
    scope :search, lambda { |query|
      like = "%#{sanitize_sql_like(query.to_s.squish)}%"
      where("paints.name ILIKE :like OR paints.manufacturer_code ILIKE :like", like: like)
    }

    # Paints with the same identity as these attributes (kept only).
    def self.matching_identity(brand_id:, range_id:, code:, name:)
      scope = kept.where(paint_brand_id: brand_id, paint_range_id: range_id)
      code.present? ? scope.where(manufacturer_code: code) : scope.where(manufacturer_code: nil).where("lower(name) = ?", name.to_s.downcase)
    end

    def owned_stock
      stocks.find { |stock| stock.state == "owned" }
    end

    def wishlist_stock
      stocks.find { |stock| stock.state == "wishlist" }
    end

    private
      def range_belongs_to_brand
        errors.add(:range, :wrong_brand) if range && range.paint_brand_id != paint_brand_id
      end

      def identity_is_unique
        return if name.blank? || paint_brand_id.nil?

        clash = self.class.matching_identity(brand_id: paint_brand_id, range_id: paint_range_id,
                                             code: manufacturer_code, name: name).where.not(id: id)
        errors.add(manufacturer_code.present? ? :manufacturer_code : :name, :taken) if clash.exists?
      end
  end
end
