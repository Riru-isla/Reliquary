class Tagging < ApplicationRecord
  include AccountOwned

  belongs_to :tag
  belongs_to :taggable, polymorphic: true

  validates_same_account :tag, :taggable

  before_validation { self.account ||= tag&.account }
end
