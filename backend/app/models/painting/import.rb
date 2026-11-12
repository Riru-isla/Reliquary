module Painting
  # One CSV import and its report (decision 9).
  class Import < ApplicationRecord
    self.table_name = "paint_imports"

    include AccountOwned

    validates :filename, presence: true
  end
end
