module Painting
  # A paint brand (Vallejo, a made-up "Acme Paints"…). User-managed, never hard-coded.
  class Brand < ApplicationRecord
    self.table_name = "paint_brands"

    include AccountOwned
    include Discardable
    include UniquelyNamed

    has_many :ranges, class_name: "Painting::PaintRange", foreign_key: :paint_brand_id,
                      inverse_of: :brand, dependent: :restrict_with_error
    has_many :paints, class_name: "Painting::Paint", foreign_key: :paint_brand_id,
                      inverse_of: :brand, dependent: :restrict_with_error

    validates_unique_name_within :account_id

    private
      def discardable?
        return true unless ranges.kept.exists? || paints.kept.exists?

        errors.add(:base, :in_use)
        false
      end
  end
end
