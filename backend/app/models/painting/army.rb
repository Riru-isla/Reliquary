module Painting
  # A group of projects with a shared idea and palette ("Black Iyanden": black and
  # yellow across Craftworld, Harlequin and Exodite projects). 03-workbench, "Phase 03c".
  class Army < ApplicationRecord
    self.table_name = "armies"

    include AccountOwned
    include Discardable
    include Photographable
    include Notable

    has_many :projects, -> { kept.recent_first }, class_name: "Painting::Project", inverse_of: :army
    has_many :palette_entries, -> { order(:position, :id) }, class_name: "Painting::ArmyPaletteEntry",
                                                             inverse_of: :army, dependent: :destroy

    normalizes :name, with: ->(name) { name.squish }
    normalizes :concept, with: ->(concept) { concept.strip.presence }
    validates :name, presence: true

    scope :ordered, -> { order(Arel.sql("lower(armies.name)"), :id) }

    # Replaces the palette: [{ paint_id:, label:, role: }], in order.
    def palette=(entries)
      @palette = Array(entries).map { |entry| entry.to_h.symbolize_keys.slice(:paint_id, :label, :role) }
    end

    after_save :save_palette, if: -> { @palette }

    # Leaving projects standalone (they keep everything else).
    def discard
      transaction do
        Painting::Project.where(army_id: id).update_all(army_id: nil)
        super
      end
    end

    private
      def save_palette
        palette_entries.destroy_all
        @palette.each_with_index do |entry, position|
          paint = entry[:paint_id].present? ? account.paints.kept.find(entry[:paint_id]) : nil
          palette_entries.create!(paint: paint, label: entry[:label], role: entry[:role], position: position)
        end
        @palette = nil
        palette_entries.reset
      end
  end
end
