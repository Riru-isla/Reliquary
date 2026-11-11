# The tenant. All data access goes through Current.account.<association>,
# never a global Model.find (PLAN.md principle 5).
class Account < ApplicationRecord
  has_many :users, dependent: :restrict_with_error

  validates :name, presence: true
end
