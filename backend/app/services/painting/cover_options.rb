module Painting
  # Photos that could be a project's cover, in order: the project's own, its kits',
  # its miniatures' (photos from notes included), its models', and those of any box containing one of its models (projects keep
  # no link to the box they started from, so every box with those models counts).
  # Each photo appears once, under the first place it was found.
  class CoverOptions
    PHOTOS = { photos: { file_attachment: :blob } }.freeze

    def initialize(project)
      @project = project
    end

    def call
      seen = Set.new
      sources.flat_map do |source, records|
        records.flat_map do |record|
          record.photos.filter_map do |photo|
            next unless seen.add?(photo.id)

            { source: source, source_name: label(record), photo: PhotoSerializer.call(photo) }
          end
        end
      end
    end

    private
      def label(record)
        record.is_a?(ProjectItem) ? record.catalog_item.name : record.name
      end

      def sources
        items = @project.items.includes(:catalog_item, PHOTOS, miniatures: PHOTOS).to_a
        models = items.map(&:catalog_item).uniq
        boxes = @project.account.products.kept.ordered.includes(PHOTOS)
                        .where(id: ProductContent.where(catalog_item_id: models.map(&:id)).select(:product_id))
        {
          "project" => [ @project ],
          "kit" => items.select { |item| item.photos.any? },
          "miniature" => items.flat_map(&:miniatures).select { |miniature| miniature.photos.any? },
          "model" => CatalogItem.where(id: models.map(&:id)).includes(PHOTOS).sort_by { |m| models.index(m) },
          "box" => boxes
        }
      end
  end
end
