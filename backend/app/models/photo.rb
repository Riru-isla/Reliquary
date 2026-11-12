# A photo is its own record and can be linked to several records (01-collection, "Photos").
# Uploads go through PhotoUpload, which strips location data before storing anything.
class Photo < ApplicationRecord
  include AccountOwned
  include Discardable

  # The painting status a photo shows (Workbench statuses, module 03).
  STAGES = %w[in_box assembled primed wip done].freeze

  has_one_attached :file do |attachable|
    attachable.variant :thumb, resize_to_fill: [ 320, 320 ]
    attachable.variant :medium, resize_to_limit: [ 1024, 1024 ]
    attachable.variant :full, resize_to_limit: [ 2048, 2048 ]
  end
  has_many :photo_links, dependent: :destroy

  validates :stage, inclusion: { in: STAGES }, allow_nil: true
  validates :file, presence: true
end
