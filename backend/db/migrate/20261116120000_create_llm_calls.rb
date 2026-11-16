# One row per call to an AI provider: which task, provider and model, how long
# it took, tokens, and whether it worked. No prompt or answer content is stored.
# A log: rows are never edited or discarded.
class CreateLlmCalls < ActiveRecord::Migration[8.1]
  def change
    create_table :llm_calls do |t|
      t.references :account, null: false, foreign_key: true
      t.string :task, null: false
      t.string :provider, null: false
      t.string :model
      t.integer :status, null: false
      t.integer :latency_ms, null: false
      t.integer :input_tokens
      t.integer :output_tokens
      t.string :error

      t.timestamps
    end
    add_index :llm_calls, %i[provider created_at]
  end
end
