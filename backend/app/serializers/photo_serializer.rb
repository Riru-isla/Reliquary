# Photo URLs go through Rails (/rails/active_storage/...), same origin as the API.
module PhotoSerializer
  VARIANTS = %i[thumb medium full].freeze

  def self.call(photo)
    {
      id: photo.id,
      caption: photo.caption,
      stage: photo.stage,
      taken_at: photo.taken_at,
      urls: VARIANTS.index_with { |name| variant_path(photo, name) }
    }
  end

  def self.thumb_url(photo)
    photo && variant_path(photo, :thumb)
  end

  def self.variant_path(photo, name)
    Rails.application.routes.url_helpers.rails_storage_proxy_path(photo.file.variant(name), only_path: true)
  end
end
