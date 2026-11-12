module FactionSerializer
  def self.call(faction)
    { id: faction.id, name: faction.name, aliases: faction.aliases, game_id: faction.game_id }
  end
end
