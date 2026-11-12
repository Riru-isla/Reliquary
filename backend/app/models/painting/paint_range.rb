module Painting
  # A brand's range ("Game Color"). Optional on a paint (decision 12).
  class PaintRange < ApplicationRecord
    self.table_name = "paint_ranges"

    include AccountOwned
    include Discardable
    include UniquelyNamed

    belongs_to :brand, class_name: "Painting::Brand", foreign_key: :paint_brand_id, inverse_of: :ranges
    has_many :paints, class_name: "Painting::Paint", foreign_key: :paint_range_id,
                      inverse_of: :range, dependent: :restrict_with_error

    validates_unique_name_within :paint_brand_id
    validates_same_account :brand

    private
      def discardable?
        return true unless paints.kept.exists?

        errors.add(:base, :in_use)
        false
      end
  end
end
