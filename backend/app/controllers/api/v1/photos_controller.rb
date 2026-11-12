module Api
  module V1
    class PhotosController < BaseController
      # Records a photo can be linked to, and how to find them in the account.
      # Module 03 adds projects, kits, scheme parts and miniatures.
      SUBJECTS = { "CatalogItem" => :catalog_items }.freeze

      # POST /photos (multipart): file, subject_type, subject_id, caption, stage
      def create
        photo = PhotoUpload.new(account: Current.account, subject: subject, file: params.require(:file),
                                caption: params[:caption], stage: params[:stage]).call
        render_data(photo, PhotoSerializer, status: :created)
      rescue PhotoUpload::InvalidFile
        render_error(:invalid_file, status: :unprocessable_content,
                     details: { content_types: PhotoUpload::CONTENT_TYPES, max_bytes: PhotoUpload::MAX_BYTES })
      end

      def show
        render_data(photo, PhotoSerializer)
      end

      def update
        photo.update!(params.expect(photo: [ :caption, :stage ]))
        render_data(photo, PhotoSerializer)
      end

      def destroy
        discard_record(photo)
      end

      private
        def photo
          @photo ||= Current.account.photos.kept.find(params[:id])
        end

        def subject
          association = SUBJECTS.fetch(params.require(:subject_type)) do
            raise ActionController::BadRequest, "unknown subject_type"
          end
          Current.account.public_send(association).kept.find(params.require(:subject_id))
        end
    end
  end
end
