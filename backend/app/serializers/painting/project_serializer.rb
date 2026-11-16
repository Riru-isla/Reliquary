module Painting
  # A project in lists: name, status, cover, and progress (done / total miniatures).
  module ProjectSerializer
    PRELOAD = [ :tags, :army, { cover_photo: { file_attachment: :blob } },
                { items: [ :miniatures, { catalog_item: { photos: { file_attachment: :blob } } } ] } ].freeze

    def self.call(project)
      miniatures = project.items.flat_map(&:miniatures)
      {
        id: project.id,
        name: project.name,
        status: project.status,
        army: ReferenceSerializer.call(project.army),
        started_at: project.started_at,
        finished_at: project.finished_at,
        last_activity_at: project.last_activity_at,
        cover_url: cover_url(project),
        miniatures_count: miniatures.size,
        done_count: miniatures.count { |miniature| miniature.status == "done" },
        tags: project.tags.map { |tag| TagSerializer.call(tag) }
      }
    end

    # The chosen cover photo, or the photo of one of its models (03-workbench,
    # "Project cover photo").
    def self.cover_url(project)
      photo = project.cover_photo || project.items.lazy.filter_map { |item| item.catalog_item.photos.first }.first
      PhotoSerializer.thumb_url(photo)
    end
  end
end
