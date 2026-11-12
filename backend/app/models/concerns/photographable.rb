# Records that photos can be linked to (01-collection, "Photos").
module Photographable
  extend ActiveSupport::Concern

  included do
    has_many :photo_links, -> { order(:position, :id) }, as: :subject, dependent: :destroy
    # Ordered by the links (position, id), loaded or preloaded.
    has_many :photos, -> { kept }, through: :photo_links
  end
end
