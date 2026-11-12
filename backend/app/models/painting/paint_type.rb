module Painting
  # Base, layer, shade, contrast… One list per account, not per brand (decision 1).
  class PaintType < ApplicationRecord
    self.table_name = "paint_types"

    include AccountOwned
    include Discardable
    include UniquelyNamed

    has_many :paints, class_name: "Painting::Paint", foreign_key: :paint_type_id,
                      inverse_of: :type, dependent: :restrict_with_error

    validates_unique_name_within :account_id

    private
      def discardable?
        return true unless paints.kept.exists?

        errors.add(:base, :in_use)
        false
      end
  end
end
