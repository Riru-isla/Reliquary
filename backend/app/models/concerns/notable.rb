# Records that notes can be attached to (03-workbench, "Phase 03b-1"). Notes go
# when a record is really deleted; soft-deleted records keep theirs. Called
# `sticky_notes` because projects and scheme parts already have a `notes` text field.
module Notable
  extend ActiveSupport::Concern

  included do
    has_many :sticky_notes, -> { kept.order(created_at: :desc, id: :desc) }, class_name: "Painting::Note",
                                                                             as: :subject, inverse_of: :subject
    # Every note, soft-deleted ones included, for a real delete.
    has_many :all_sticky_notes, class_name: "Painting::Note", as: :subject, dependent: :destroy
  end
end
