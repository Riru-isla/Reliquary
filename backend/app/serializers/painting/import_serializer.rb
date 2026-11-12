module Painting
  # The import report (decision 9). Row errors carry a line number and a code the
  # frontend translates.
  module ImportSerializer
    def self.call(import)
      {
        id: import.id,
        filename: import.filename,
        rows_total: import.rows_total,
        paints_created: import.paints_created,
        paints_updated: import.paints_updated,
        owned_set: import.owned_set,
        row_errors: import.row_errors,
        created_at: import.created_at
      }
    end
  end
end
