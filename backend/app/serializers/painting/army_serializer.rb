module Painting
  # An army in lists: name, cover (its first photo, or a project's cover), how many
  # projects and miniatures, and how many are done (03-workbench, "Phase 03c").
  module ArmySerializer
    PRELOAD = [ { photos: { file_attachment: :blob } }, { projects: ProjectSerializer::PRELOAD } ].freeze

    def self.call(army)
      miniatures = army.projects.flat_map { |project| project.items.flat_map(&:miniatures) }
      {
        id: army.id,
        name: army.name,
        cover_url: PhotoSerializer.thumb_url(army.photos.first) || army.projects.lazy.filter_map { |p| ProjectSerializer.cover_url(p) }.first,
        projects_count: army.projects.size,
        miniatures_count: miniatures.size,
        done_count: miniatures.count { |miniature| miniature.status == "done" }
      }
    end
  end
end
