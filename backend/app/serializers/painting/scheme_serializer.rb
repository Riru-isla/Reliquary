module Painting
  # A scheme with its parts as a flat list (parent_id builds the tree), each with its
  # recipe and photos, and each photo with its pins.
  module SchemeSerializer
    PRELOAD = [ :catalog_item, { parts: [ { recipe: RecipeSerializer::PRELOAD },
                                          { photos: [ { file_attachment: :blob } ] }, :pins ] } ].freeze

    def self.call(scheme)
      pins_by_photo = scheme.parts.flat_map(&:pins).group_by(&:photo_id)
      {
        id: scheme.id,
        name: scheme.name,
        notes: scheme.notes,
        version_number: scheme.version_number,
        catalog_item: ReferenceSerializer.call(scheme.catalog_item),
        root_part_id: scheme.root_part&.id,
        parts: scheme.parts.map do |part|
          {
            id: part.id,
            parent_id: part.parent_id,
            name: part.name,
            position: part.position,
            notes: part.notes,
            recipe: part.recipe && RecipeSerializer.call(part.recipe),
            photos: part.photos.map do |photo|
              PhotoSerializer.call(photo).merge(
                pins: (pins_by_photo[photo.id] || []).map { |pin| { id: pin.id, scheme_part_id: pin.scheme_part_id, x: pin.x.to_f, y: pin.y.to_f } }
              )
            end
          }
        end
      }
    end

    def self.summary(scheme)
      { id: scheme.id, name: scheme.name, version_number: scheme.version_number,
        catalog_item: ReferenceSerializer.call(scheme.catalog_item) }
    end
  end
end
