# Creates a subfaction with an existing or new faction, and an existing or new
# game, in one transaction (01-collection, decision 8). Typing the name of a
# faction or game that already exists reuses it instead of failing.
class SubfactionCreation
  def initialize(account, attributes)
    @account = account
    @attributes = attributes
  end

  def call
    ActiveRecord::Base.transaction do
      faction = resolve_faction
      faction.subfactions.create!(account: account, name: attributes[:name], aliases: attributes[:aliases] || [])
    end
  end

  private
    attr_reader :account, :attributes

    def resolve_faction
      return account.factions.kept.find(attributes[:faction_id]) if attributes[:faction_id].present?

      faction_attributes = attributes.fetch(:faction) { raise ActionController::ParameterMissing, :faction }
      game = resolve_game(faction_attributes)
      find_by_name(game.factions, faction_attributes[:name]) ||
        game.factions.create!(account: account, name: faction_attributes[:name])
    end

    def resolve_game(faction_attributes)
      return account.games.kept.find(faction_attributes[:game_id]) if faction_attributes[:game_id].present?

      game_attributes = faction_attributes.fetch(:game) { raise ActionController::ParameterMissing, :game }
      find_by_name(account.games, game_attributes[:name]) || account.games.create!(name: game_attributes[:name])
    end

    def find_by_name(scope, name)
      scope.kept.find_by("lower(name) = ?", name.to_s.squish.downcase)
    end
end
