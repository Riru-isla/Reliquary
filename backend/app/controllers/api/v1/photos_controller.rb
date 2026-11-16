module Api
  module V1
    class PhotosController < BaseController
      # Records a photo can be linked to, and how to find them in the account
      # (01-collection "Photos": models, boxes, projects, kits, scheme parts, miniatures, armies).
      SUBJECTS = {
        "CatalogItem" => :catalog_items,
        "Product" => :products,
        "Project" => :painting_projects,
        "ProjectItem" => :project_items,
        "SchemePart" => :scheme_parts,
        "Miniature" => :project_miniatures,
        "Army" => :armies
      }.freeze

      # POST /photos (multipart): file, subject_type, subject_id, caption, stage
      def create
        target = subject
        photo = PhotoUpload.new(account: Current.account, subject: target, file: params.require(:file),
                                caption: params[:caption], stage: params[:stage]).call
        project_of(target)&.touch_activity!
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
          scope = Current.account.public_send(association)
          scope = scope.kept if scope.respond_to?(:kept)
          scope.find(params.require(:subject_id))
        end

        # Photos count as "worked on" for the projects list order.
        def project_of(target)
          case target
          when Painting::Project then target
          when Painting::ProjectItem then target.project
          when Painting::Miniature then target.item.project
          end
        end
    end
  end
end
