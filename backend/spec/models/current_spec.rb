require "rails_helper"

RSpec.describe Current do
  it "exposes the session's user and account" do
    user = create(:user)
    described_class.session = user.sessions.create!

    expect(described_class.user).to eq(user)
    expect(described_class.account).to eq(user.account)
  end

  it "has no account without a session" do
    described_class.session = nil

    expect(described_class.account).to be_nil
  end
end
