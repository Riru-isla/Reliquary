module Painting
  # An army with its concept, palette, projects and photos.
  module ArmyDetailSerializer
    PRELOAD = [ *ArmySerializer::PRELOAD, { palette_entries: { paint: [ :brand, :range, :stocks ] } } ].freeze

    def self.call(army)
      ArmySerializer.call(army).merge(
        concept: army.concept,
        palette: army.palette_entries.map { |entry| palette_entry(entry) },
        projects: army.projects.map { |project| ProjectSerializer.call(project) },
        photos: army.photos.map { |photo| PhotoSerializer.call(photo) }
      )
    end

    def self.palette_entry(entry)
      paint = entry.paint
      {
        id: entry.id,
        label: entry.label,
        role: entry.role,
        paint: paint && { id: paint.id, name: paint.name, hex: paint.hex, brand: paint.brand.name,
                          range: paint.range&.name, owned_quantity: paint.owned_stock&.quantity.to_i }
      }
    end
  end
end
