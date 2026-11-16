module Painting
  # A note: optional text, photos and a stage, attached to a project, kit, miniature
  # or scheme part (03-workbench, "Phase 03b-1"). Build choices ("head 45, power
  # fist"), painting trials ("Agrax on top, Nuln Oil below"), the bit that was used…
  class Note < ApplicationRecord
    self.table_name = "notes"

    include AccountOwned
    include Discardable
    include Photographable

    # API names ↔ record classes. New record types get notes by adding a line here
    # and `include Notable` in the model; the table doesn't change.
    SUBJECTS = {
      "project" => "Painting::Project",
      "kit" => "Painting::ProjectItem",
      "miniature" => "Painting::Miniature",
      "scheme_part" => "Painting::SchemePart",
      "army" => "Painting::Army"
    }.freeze
    STATUSES = %w[open converted archived].freeze

    belongs_to :subject, polymorphic: true
    belongs_to :project, class_name: "Painting::Project", foreign_key: :painting_project_id, optional: true
    belongs_to :recipe, class_name: "Painting::Recipe", optional: true
    has_many :note_paints, -> { order(:position, :id) }, class_name: "Painting::NotePaint",
                                                         inverse_of: :note, dependent: :destroy
    has_many :paints, through: :note_paints

    validates :subject_type, inclusion: { in: SUBJECTS.values }
    validates :stage, inclusion: { in: MINIATURE_STATUSES }, allow_nil: true
    validates :status, inclusion: { in: STATUSES }
    validates_same_account :subject, :recipe
    validate :has_text_or_photos

    normalizes :body, with: ->(body) { body.strip.presence }
    normalizes :stage, with: ->(stage) { stage.presence }

    before_validation { self.account ||= subject&.account }
    before_save :copy_project

    scope :recent_first, -> { order(created_at: :desc, id: :desc) }
    # Full text (any order of words, "-word" to exclude) or a close spelling ("boltr").
    scope :search, lambda { |text|
      where("notes.search @@ websearch_to_tsquery('simple', :q) OR :q <% notes.body", q: text.to_s.squish)
    }

    def self.subject_class(key)
      SUBJECTS[key]&.constantize
    end

    def subject_key
      SUBJECTS.key(subject_type)
    end

    # The linked paints, in order (replaces them all).
    def paint_ids=(ids)
      @paint_ids = Array(ids).compact_blank.map(&:to_i).uniq
    end

    # The note's photos (replaces the links; the photos themselves stay on their record).
    def photo_ids=(ids)
      @photo_ids = Array(ids).compact_blank.map(&:to_i).uniq
    end

    after_save :save_paints, if: -> { @paint_ids }
    after_save :save_photos, if: -> { @photo_ids }

    private
      def copy_project
        self.project = case subject
        when Painting::Project then subject
        when Painting::ProjectItem then subject.project
        when Painting::Miniature then subject.item.project
        end
      end

      def has_text_or_photos
        return if body.present? || (@photo_ids || photo_links.map(&:photo_id)).any?

        errors.add(:body, :blank)
      end

      def save_paints
        found = account.paints.kept.where(id: @paint_ids).index_by(&:id)
        note_paints.destroy_all
        @paint_ids.each_with_index do |id, position|
          note_paints.create!(paint: found.fetch(id) { raise ActiveRecord::RecordNotFound }, position: position)
        end
        @paint_ids = nil
      end

      def save_photos
        found = account.photos.kept.where(id: @photo_ids).index_by(&:id)
        photo_links.destroy_all
        @photo_ids.each_with_index do |id, position|
          photo = found.fetch(id) { raise ActiveRecord::RecordNotFound }
          photo_links.create!(photo: photo, position: position)
          # Also a photo of the note's record (its gallery, the cover picker).
          if subject.respond_to?(:photo_links) && !subject.photo_links.exists?(photo_id: photo.id)
            subject.photo_links.create!(photo: photo, position: subject.photo_links.count)
          end
        end
        @photo_ids = nil
        photo_links.reset
        photos.reset
      end
  end
end
