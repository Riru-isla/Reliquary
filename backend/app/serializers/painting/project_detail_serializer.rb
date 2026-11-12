module Painting
  # A project with its kits (photo, quantity, status summary) and photos.
  module ProjectDetailSerializer
    def self.call(project)
      ProjectSerializer.call(project).merge(
        notes: project.notes,
        cover_photo_id: project.cover_photo_id,
        photos: project.photos.map { |photo| PhotoSerializer.call(photo) },
        items: project.items.map { |item| ProjectItemSerializer.call(item) }
      )
    end
  end
end
