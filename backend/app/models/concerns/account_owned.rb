# Every domain record belongs to an account (PLAN.md principle 5), and may only
# point at records of the same account.
module AccountOwned
  extend ActiveSupport::Concern

  included do
    belongs_to :account
  end

  class_methods do
    def validates_same_account(*associations)
      validate do
        associations.each do |name|
          record = public_send(name)
          errors.add(name, :other_account) if record && record.account_id != account_id
        end
      end
    end
  end
end
