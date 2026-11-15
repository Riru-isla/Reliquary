module Api
  module V1
    # Notes on projects, kits, miniatures and scheme parts (03-workbench, "Phase 03b-1").
    class NotesController < BaseController
      # GET /notes?q=&project_id=&kit_id=&subject_type=&subject_id=&stage=&status=
      # Newest first; with `q`, the best matches first. `kit_id` includes the notes on
      # the kit's miniatures.
      def index
        render_page(filtered(Current.account.notes.kept), Painting::NoteSerializer,
                    preload: ->(notes) { Painting::NoteSerializer.preload(notes) })
      end

      def show
        render_data(Painting::NoteSerializer.preload([ note ]).first, Painting::NoteSerializer)
      end

      # POST /notes { note: { subject_type, subject_id, body, stage, paint_ids: [], photo_ids: [] } }
      # Photos are uploaded to the subject first (POST /photos), then listed here.
      def create
        created = Current.account.notes.new(subject: subject)
        created.update!(note_params)
        render_data(Painting::NoteSerializer.preload([ created ]).first, Painting::NoteSerializer, status: :created)
      end

      # Also "Turn into recipe" ({ status: "converted", recipe_id }) and "Archive".
      def update
        note.update!(note_params)
        render_data(Painting::NoteSerializer.preload([ note ]).first, Painting::NoteSerializer)
      end

      def destroy
        discard_record(note)
      end

      private
        def note
          @note ||= Current.account.notes.kept.find(params[:id])
        end

        def subject
          klass = Painting::Note.subject_class(params.dig(:note, :subject_type).to_s)
          raise ActionController::BadRequest, "unknown subject_type" unless klass

          Current.account.public_send(klass.table_name.to_sym).find(params.dig(:note, :subject_id))
        end

        def note_params
          attributes = params.expect(note: [ :body, :stage, :status, :recipe_id, paint_ids: [], photo_ids: [] ])
          if attributes.key?(:recipe_id) && attributes[:recipe_id].present?
            attributes[:recipe] = Current.account.recipes.kept.find(attributes.delete(:recipe_id))
          end
          attributes
        end

        def filtered(scope)
          scope = scope.where(painting_project_id: params[:project_id]) if params[:project_id].present?
          scope = scope.where(stage: params[:stage]) if params[:stage].present?
          scope = scope.where(status: params[:status]) if params[:status].present?
          scope = for_subject(scope) if params[:subject_type].present?
          scope = for_kit(scope) if params[:kit_id].present?
          return scope.recent_first if params[:q].blank?

          ranked(scope.search(params[:q]))
        end

        def for_subject(scope)
          klass = Painting::Note.subject_class(params[:subject_type]) or
            raise ActionController::BadRequest, "unknown subject_type"
          scope.where(subject_type: klass.name, subject_id: params[:subject_id])
        end

        def for_kit(scope)
          kit = Current.account.project_items.find(params[:kit_id])
          scope.where(subject: kit).or(scope.where(subject_type: "Painting::Miniature", subject_id: kit.miniatures.select(:id)))
        end

        def ranked(scope)
          query = ActiveRecord::Base.sanitize_sql_array(
            [ "GREATEST(ts_rank(notes.search, websearch_to_tsquery('simple', :q)), word_similarity(:q, notes.body)) DESC",
              { q: params[:q].to_s.squish } ]
          )
          scope.reorder(Arel.sql(query)).order(created_at: :desc, id: :desc)
        end
    end
  end
end
