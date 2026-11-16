module Painting
  # One colour of an army's palette: a paint, or a free name ("cream") until one is
  # picked, with an optional role ("main", "accent", "armour (Exodites)").
  class ArmyPaletteEntry < ApplicationRecord
    self.table_name = "army_palette_entries"

    include AccountOwned

    belongs_to :army, class_name: "Painting::Army", inverse_of: :palette_entries
    belongs_to :paint, class_name: "Painting::Paint", optional: true

    normalizes :label, with: ->(label) { label.squish.presence }
    normalizes :role, with: ->(role) { role.squish.presence }
    validates_same_account :army, :paint
    validate :paint_or_label

    before_validation { self.account ||= army&.account }

    private
      def paint_or_label
        errors.add(:label, :blank) if paint.nil? && label.blank?
      end
  end
end
