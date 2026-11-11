require "rails_helper"

RSpec.describe Reliquary::UserCreator do
  let(:output) { StringIO.new }

  def run_with(*lines)
    described_class.new(input: StringIO.new(lines.join("\n") + "\n"), output: output).run
  end

  it "creates the account and the user" do
    user = run_with("Painting desk", "Painter@Example.com", "brush-and-paint", "brush-and-paint")

    expect(user).to be_persisted
    expect(user.email_address).to eq("painter@example.com")
    expect(user.account.name).to eq("Painting desk")
    expect(output.string).to include("Created painter@example.com")
  end

  it "uses the default account name, and reuses an existing account" do
    existing = create(:account, name: described_class::DEFAULT_ACCOUNT_NAME)

    user = run_with("", "painter@example.com", "brush-and-paint", "brush-and-paint")

    expect(user.account).to eq(existing)
  end

  it "creates nothing when the passwords don't match" do
    user = nil
    expect {
      user = run_with("New account", "painter@example.com", "brush-and-paint", "something-else")
    }.not_to change { [ Account.count, User.count ] }

    expect(user).to be_nil
    expect(output.string).to include("Could not create the user", "doesn't match")
  end

  it "hides the password on a real terminal" do
    terminal = StringIO.new("\npainter@example.com\nbrush-and-paint\nbrush-and-paint\n")
    def terminal.tty? = true
    def terminal.noecho = yield(self)

    user = described_class.new(input: terminal, output: output).run

    expect(user).to be_persisted
  end
end
