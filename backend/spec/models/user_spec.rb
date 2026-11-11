require "rails_helper"

RSpec.describe User do
  it "normalizes the email address" do
    user = create(:user, email_address: "  Painter@Example.COM ")

    expect(user.email_address).to eq("painter@example.com")
  end

  it "requires a unique email address, ignoring case" do
    create(:user, email_address: "painter@example.com")
    user = build(:user, email_address: "PAINTER@example.com")

    expect(user).not_to be_valid
    expect(user.errors.details[:email_address]).to include(a_hash_including(error: :taken))
  end

  it "requires a well-formed email address" do
    user = build(:user, email_address: "not-an-email")

    expect(user).not_to be_valid
    expect(user.errors.details[:email_address]).to include(a_hash_including(error: :invalid))
  end

  it "requires a password of at least #{User::MIN_PASSWORD_LENGTH} characters" do
    user = build(:user, password: "short")

    expect(user).not_to be_valid
    expect(user.errors.details[:password]).to include(a_hash_including(error: :too_short))
  end

  it "belongs to an account" do
    expect(build(:user, account: nil)).not_to be_valid
  end
end
