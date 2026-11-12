module Painting
  module MiniatureSerializer
    def self.call(miniature)
      {
        id: miniature.id,
        project_item_id: miniature.project_item_id,
        name: miniature.name,
        status: miniature.status,
        finished_at: miniature.finished_at,
        scheme: ReferenceSerializer.call(miniature.scheme),
        photos: miniature.photos.map { |photo| PhotoSerializer.call(photo) }
      }
    end
  end
end
