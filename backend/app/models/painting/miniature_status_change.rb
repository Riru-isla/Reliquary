module Painting
  # Status history: date, old and new status (03-workbench, "Moved here from Collection").
  class MiniatureStatusChange < ApplicationRecord
    self.table_name = "miniature_status_changes"

    include AccountOwned

    belongs_to :miniature, class_name: "Painting::Miniature", foreign_key: :project_miniature_id, inverse_of: :status_changes

    validates :to_status, inclusion: { in: MINIATURE_STATUSES }
  end
end
