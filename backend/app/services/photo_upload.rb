# Stores an uploaded photo and links it to the record on screen (01-collection, "Photos").
#
# Privacy: the image is re-encoded with *no* metadata, so GPS location (and
# everything else in EXIF) never reaches storage. The date it was taken is read
# first and kept in `taken_at`; the EXIF orientation is applied to the pixels.
class PhotoUpload
  CONTENT_TYPES = %w[image/jpeg image/png image/webp image/heic image/heif].freeze
  MAX_BYTES = 25.megabytes
  MAX_DIMENSION = 4096
  EXIF_DATE_FIELDS = %w[exif-ifd2-DateTimeOriginal exif-ifd0-DateTime].freeze

  class InvalidFile < StandardError; end

  def initialize(account:, subject:, file:, caption: nil, stage: nil)
    @account = account
    @subject = subject
    @file = file
    @caption = caption
    @stage = stage
  end

  def call
    image = load_image
    taken_at = read_taken_at(image)
    jpeg = clean_jpeg(image)

    ActiveRecord::Base.transaction do
      photo = account.photos.create!(caption: caption.presence, stage: stage.presence, taken_at: taken_at,
                                     file: { io: StringIO.new(jpeg), filename: "#{SecureRandom.uuid}.jpg",
                                             content_type: "image/jpeg" })
      position = subject.photo_links.maximum(:position).to_i + 1
      subject.photo_links.create!(account: account, photo: photo, position: position)
      subject.refresh_status! if subject.respond_to?(:refresh_status!)
      photo
    end
  end

  private
    attr_reader :account, :subject, :file, :caption, :stage

    def load_image
      raise InvalidFile unless file.respond_to?(:path) && CONTENT_TYPES.include?(file.content_type)
      raise InvalidFile if file.size > MAX_BYTES

      Vips::Image.new_from_file(file.path)
    rescue Vips::Error
      raise InvalidFile
    end

    def read_taken_at(image)
      field = EXIF_DATE_FIELDS.find { |name| image.get_fields.include?(name) }
      return unless field

      Time.zone.strptime(image.get(field).to_s[0, 19], "%Y:%m:%d %H:%M:%S")
    rescue ArgumentError
      nil
    end

    def clean_jpeg(image)
      image = image.autorot
      longest = [ image.width, image.height ].max
      image = image.resize(MAX_DIMENSION.to_f / longest) if longest > MAX_DIMENSION
      image = image.flatten(background: [ 255, 255, 255 ]) if image.has_alpha?
      image = image.colourspace(:srgb) unless %i[srgb b_w].include?(image.interpretation)
      image.write_to_buffer(".jpg", Q: 88, keep: :none)
    end
end
