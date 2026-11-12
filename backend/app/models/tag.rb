class Tag < ApplicationRecord
  include AccountOwned

  has_many :taggings, dependent: :restrict_with_error

  normalizes :name, with: ->(name) { name.squish }

  validates :name, presence: true, uniqueness: { scope: :account_id, case_sensitive: false }

  scope :ordered, -> { order(Arel.sql("lower(name)")) }
end
