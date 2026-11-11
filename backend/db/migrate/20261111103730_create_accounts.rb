# The tenant. Every domain table belongs to an account (PLAN.md principle 5).
class CreateAccounts < ActiveRecord::Migration[8.1]
  def change
    create_table :accounts do |t|
      t.string :name, null: false

      t.timestamps
    end
  end
end
