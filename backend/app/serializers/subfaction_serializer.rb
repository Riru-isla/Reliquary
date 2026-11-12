module SubfactionSerializer
  def self.call(subfaction)
    {
      id: subfaction.id, name: subfaction.name, aliases: subfaction.aliases,
      faction_id: subfaction.faction_id, game_id: subfaction.faction.game_id
    }
  end
end
