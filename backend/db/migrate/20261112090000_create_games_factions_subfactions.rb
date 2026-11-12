# Game → Faction → optional Subfaction (01-collection, decision 5). Names are
# unique per parent, ignoring case, among records that aren't discarded.
class CreateGamesFactionsSubfactions < ActiveRecord::Migration[8.1]
  def change
    create_table :games do |t|
      t.references :account, null: false, foreign_key: true
      t.string :name, null: false
      t.string :aliases, array: true, null: false, default: []
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :games, "account_id, lower(name)", unique: true, where: "discarded_at IS NULL",
                                                  name: "index_games_on_account_and_name"

    create_table :factions do |t|
      t.references :account, null: false, foreign_key: true
      t.references :game, null: false, foreign_key: true
      t.string :name, null: false
      t.string :aliases, array: true, null: false, default: []
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :factions, "game_id, lower(name)", unique: true, where: "discarded_at IS NULL",
                                                 name: "index_factions_on_game_and_name"

    create_table :subfactions do |t|
      t.references :account, null: false, foreign_key: true
      t.references :faction, null: false, foreign_key: true
      t.string :name, null: false
      t.string :aliases, array: true, null: false, default: []
      t.datetime :discarded_at
      t.timestamps
    end
    add_index :subfactions, "faction_id, lower(name)", unique: true, where: "discarded_at IS NULL",
                                                       name: "index_subfactions_on_faction_and_name"
  end
end
