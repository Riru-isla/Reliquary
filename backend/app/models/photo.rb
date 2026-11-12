# A photo is its own record and can be linked to several records (01-collection, "Photos").
class Photo < ApplicationRecord
  include AccountOwned
  include Discardable

  # The painting status a photo shows (Workbench statuses, module 03).
  STAGES = %w[in_box assembled primed wip done].freeze

  has_one_attached :file
  has_many :photo_links, dependent: :destroy

  validates :stage, inclusion: { in: STAGES }, allow_nil: true
end
