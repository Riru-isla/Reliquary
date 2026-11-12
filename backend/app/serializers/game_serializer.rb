module GameSerializer
  def self.call(game)
    { id: game.id, name: game.name, aliases: game.aliases }
  end
end
