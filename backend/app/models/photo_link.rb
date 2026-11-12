class PhotoLink < ApplicationRecord
  include AccountOwned

  belongs_to :photo
  belongs_to :subject, polymorphic: true

  validates :photo_id, uniqueness: { scope: %i[subject_type subject_id] }
  validates_same_account :photo, :subject

  before_validation { self.account ||= photo&.account }
end
