require "rails_helper"

RSpec.describe Account do
  it "requires a name" do
    account = described_class.new(name: "")

    expect(account).not_to be_valid
    expect(account.errors.details[:name]).to include(error: :blank)
  end

  it "can't be destroyed while it has users" do
    account = create(:user).account

    expect(account.destroy).to be(false)
    expect(account.errors.details[:base]).to include(a_hash_including(error: :"restrict_dependent_destroy.has_many"))
  end
end
