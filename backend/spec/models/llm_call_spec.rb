require "rails_helper"

RSpec.describe LlmCall do
  let(:account) { create(:account) }
  let(:call) do
    { task: "chat", provider: "local", model: "local-test", status: :success, latency_ms: 812,
      input_tokens: 100, output_tokens: 20, error: nil }
  end

  it "records a call reported by llm_kit under the account passed as context" do
    described_class.record(call.merge(context: account))

    expect(described_class.sole).to have_attributes(account: account, task: "chat", provider: "local", model: "local-test",
                                                    status: "success", latency_ms: 812, input_tokens: 100, output_tokens: 20)
  end

  it "falls back to the signed-in account" do
    Current.session = create(:user, account: account).sessions.create!

    described_class.record(call.merge(context: nil))

    expect(described_class.sole.account).to eq(account)
  end

  it "needs an account, a task, a provider, a latency and a known status, and keeps errors short" do
    record = described_class.new(status: :error, error: "x" * 256)

    expect(record).not_to be_valid
    expect(record.errors.attribute_names).to include(:account, :task, :provider, :latency_ms, :error)
    expect(described_class.new(account: account, task: "chat", provider: "local", latency_ms: 1, status: "lost"))
      .not_to be_valid
  end
end
