module Painting
  # A numbered pin on a part's photo, pointing to one of that part's children.
  # Coordinates are normalized (0–1), so they work at any image size.
  class PartPin < ApplicationRecord
    self.table_name = "part_pins"

    include AccountOwned

    belongs_to :photo
    belongs_to :part, class_name: "Painting::SchemePart", foreign_key: :scheme_part_id, inverse_of: :pins

    validates :x, :y, numericality: { greater_than_or_equal_to: 0, less_than_or_equal_to: 1 }
    validates :scheme_part_id, uniqueness: { scope: :photo_id }
    validates_same_account :photo, :part
    validate :photo_belongs_to_parent

    before_validation { self.account ||= part&.account }

    private
      def photo_belongs_to_parent
        return unless part && photo

        linked = part.parent && PhotoLink.exists?(photo: photo, subject: part.parent)
        errors.add(:photo, :not_on_parent) unless linked
      end
  end
end
