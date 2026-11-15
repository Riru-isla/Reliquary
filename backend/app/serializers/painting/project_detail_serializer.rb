module Painting
  # A project with its kits (photo, quantity, status summary, and each miniature as a
  # small card that opens it on the painting screen) and photos.
  module ProjectDetailSerializer
    def self.call(project)
      ProjectSerializer.call(project).merge(
        notes: project.notes,
        cover_photo_id: project.cover_photo_id,
        photos: project.photos.map { |photo| PhotoSerializer.call(photo) },
        items: project.items.map { |item| ProjectItemSerializer.call(item).merge(miniatures: miniatures(item)) }
      )
    end

    def self.miniatures(item)
      item.miniatures.map do |miniature|
        { id: miniature.id, name: miniature.name, status: miniature.status,
          thumbnail_url: PhotoSerializer.thumb_url(miniature.photos.first) }
      end
    end
  end
end
