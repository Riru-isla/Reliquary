module Painting
  # A paint linked from a note, in the order written (used by "Turn into recipe").
  class NotePaint < ApplicationRecord
    self.table_name = "note_paints"

    include AccountOwned

    belongs_to :note, class_name: "Painting::Note", inverse_of: :note_paints
    belongs_to :paint, class_name: "Painting::Paint"

    validates_same_account :note, :paint

    before_validation { self.account ||= note&.account }
  end
end
