require "rails_helper"

# config/llm.yml and config/initializers/llm_kit.rb: the test providers are
# fake hosts, and every call made through LlmKit::Client lands in llm_calls.
RSpec.describe "llm_kit setup" do
  let(:account) { create(:account) }

  it "reads the providers from config/llm.yml, skipping unconfigured ones" do
    expect(LlmKit.config.providers_for(:chat).map(&:name)).to eq(%w[local gemini])
    expect(LlmKit.config.choices_for(:chat).map(&:model)).to eq(%w[local-test gemini-test])
  end

  it "logs each call's metadata in llm_calls, falling back to the next provider" do
    stub_request(:post, "http://local.example.test/v1/chat/completions").to_return(status: 503)
    stub_request(:post, "https://gemini.example.test/v1/chat/completions").to_return(
      status: 200, body: { model: "gemini-test", choices: [ { message: { content: "Twelve" }, finish_reason: "stop" } ],
                           usage: { prompt_tokens: 50, completion_tokens: 3 } }.to_json
    )

    reply = LlmKit::Client.new(task: :chat, context: account).run do |provider|
      provider.chat(system: "s", messages: [ { role: :user, text: "How many models?" } ])
    end

    expect(reply.text).to eq("Twelve")
    expect(LlmCall.order(:id).pluck(:account_id, :provider, :status, :error))
      .to eq([ [ account.id, "local", "error", "local: HTTP 503" ], [ account.id, "gemini", "success", nil ] ])
  end

  it "offers scripted providers to specs" do
    provider = LlmKit::Testing::FakeProvider.new(llm_response(tool_calls: [ tool_call("count_models") ]), llm_response("3"))

    reply = LlmKit::ToolLoop.new(system: "s", tools: []).run(provider, [ { role: :user, text: "?" } ]) { { content: "3" } }

    expect(reply.text).to eq("3")
  end
end
