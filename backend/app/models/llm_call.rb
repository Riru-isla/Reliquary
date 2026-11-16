# A logged call to an AI provider, reported by the llm_kit gem (see
# config/initializers/llm_kit.rb). Metadata only: no prompt or answer content.
class LlmCall < ApplicationRecord
  include AccountOwned

  enum :status, { success: 0, error: 1 }, validate: true

  validates :task, :provider, :latency_ms, presence: true
  validates :error, length: { maximum: 255 }

  # llm_kit's on_call hook. The account is the one passed to LlmKit::Client as
  # context:, or else the signed-in one.
  def self.record(call)
    create!(account: call[:context] || Current.account, **call.except(:context))
  end
end
