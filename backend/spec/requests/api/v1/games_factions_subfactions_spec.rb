require "rails_helper"

RSpec.describe "Games, factions and subfactions" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:game) { create(:game, account: account, name: "Warhammer 40,000") }
  let(:faction) { create(:faction, game: game, name: "Chaos Space Marines") }

  before { sign_in_as(user) }

  describe "games" do
    it "lists kept games by name" do
      create(:game, account: account, name: "infinity")
      create(:game, account: account, name: "Gone", discarded_at: Time.current)
      game

      get "/api/v1/games"

      expect(json["data"].pluck("name")).to eq([ "infinity", "Warhammer 40,000" ])
      expect(json["meta"]["total"]).to eq(2)
    end

    it "creates, shows, renames and removes a game" do
      post "/api/v1/games", params: { game: { name: "Warcrow", aliases: [ "WC" ] } }, as: :json
      expect(response).to have_http_status(:created)
      id = json["data"]["id"]
      expect(json["data"]).to include("name" => "Warcrow", "aliases" => [ "WC" ])

      get "/api/v1/games/#{id}"
      expect(json["data"]["name"]).to eq("Warcrow")

      patch "/api/v1/games/#{id}", params: { game: { name: "Warcrow 2" } }, as: :json
      expect(json["data"]["name"]).to eq("Warcrow 2")

      delete "/api/v1/games/#{id}"
      expect(response).to have_http_status(:no_content)
      expect(account.games.kept).to be_empty
    end

    it "rejects a duplicate name" do
      post "/api/v1/games", params: { game: { name: game.name.upcase } }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(json["error"]["details"]["name"]).to include(a_hash_including("error" => "taken"))
    end

    it "refuses to remove a game in use" do
      faction

      delete "/api/v1/games/#{game.id}"

      expect(response).to have_http_status(:unprocessable_content)
      expect(json["error"]).to include("code" => "in_use")
    end
  end

  describe "factions" do
    it "lists a game's factions" do
      faction
      create(:faction, game: create(:game, account: account))

      get "/api/v1/factions", params: { game_id: game.id }

      expect(json["data"]).to eq([ { "id" => faction.id, "name" => "Chaos Space Marines", "aliases" => [], "game_id" => game.id } ])
      get "/api/v1/factions"
      expect(json["data"].size).to eq(2)
    end

    it "creates, shows, renames and removes a faction" do
      post "/api/v1/factions", params: { faction: { name: "Space Wolves", game_id: game.id } }, as: :json
      expect(response).to have_http_status(:created)
      id = json["data"]["id"]

      get "/api/v1/factions/#{id}"
      expect(json["data"]["game_id"]).to eq(game.id)

      patch "/api/v1/factions/#{id}", params: { faction: { aliases: [ "SW" ] } }, as: :json
      expect(json["data"]["aliases"]).to eq([ "SW" ])

      delete "/api/v1/factions/#{id}"
      expect(response).to have_http_status(:no_content)
    end
  end

  describe "subfactions" do
    it "creates a subfaction under an existing faction" do
      post "/api/v1/subfactions", params: { subfaction: { name: "Black Legion", faction_id: faction.id } }, as: :json

      expect(response).to have_http_status(:created)
      expect(json["data"]).to include("name" => "Black Legion", "faction_id" => faction.id, "game_id" => game.id)
    end

    it "creates the game, faction and subfaction in one request" do
      post "/api/v1/subfactions", params: {
        subfaction: { name: "Shining Spears", faction: { name: "Aeldari", game: { name: "Warhammer 40,000 (2nd)" } } }
      }, as: :json

      expect(response).to have_http_status(:created)
      created = account.subfactions.find(json["data"]["id"])
      expect([ created.faction.name, created.game.name ]).to eq([ "Aeldari", "Warhammer 40,000 (2nd)" ])
    end

    it "reuses a faction and game typed by name" do
      faction

      post "/api/v1/subfactions", params: {
        subfaction: { name: "Word Bearers", faction: { name: "chaos space marines", game: { name: "warhammer 40,000" } } }
      }, as: :json

      expect(json["data"]["faction_id"]).to eq(faction.id)
      expect(account.games.count).to eq(1)
    end

    it "uses an existing game by id" do
      post "/api/v1/subfactions", params: {
        subfaction: { name: "Iron Warriors", faction: { name: "Heretic Astartes", game_id: game.id } }
      }, as: :json

      expect(json["data"]["game_id"]).to eq(game.id)
    end

    it "creates nothing when part of it is invalid" do
      post "/api/v1/subfactions", params: {
        subfaction: { name: "", faction: { name: "New faction", game: { name: "New game" } } }
      }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect([ account.games.count, account.factions.count ]).to eq([ 0, 0 ])
    end

    it "needs a faction or a faction_id, and a game or game_id" do
      post "/api/v1/subfactions", params: { subfaction: { name: "Orphan" } }, as: :json
      expect(json["error"]).to include("code" => "bad_request", "details" => { "param" => "faction" })

      post "/api/v1/subfactions", params: { subfaction: { name: "Orphan", faction: { name: "F" } } }, as: :json
      expect(json["error"]).to include("code" => "bad_request", "details" => { "param" => "game" })
    end

    it "lists, shows, renames and removes subfactions" do
      subfaction = create(:subfaction, faction: faction, name: "Night Lords")
      create(:subfaction, faction: create(:faction, game: game))

      get "/api/v1/subfactions", params: { faction_id: faction.id }
      expect(json["data"].pluck("name")).to eq([ "Night Lords" ])
      get "/api/v1/subfactions"
      expect(json["data"].size).to eq(2)

      get "/api/v1/subfactions/#{subfaction.id}"
      expect(json["data"]["faction_id"]).to eq(faction.id)

      patch "/api/v1/subfactions/#{subfaction.id}", params: { subfaction: { name: "Night Lords Legion" } }, as: :json
      expect(json["data"]["name"]).to eq("Night Lords Legion")

      delete "/api/v1/subfactions/#{subfaction.id}"
      expect(response).to have_http_status(:no_content)
    end
  end

  it "never reaches another account's records" do
    other_subfaction = create(:subfaction)
    other_faction = other_subfaction.faction
    other_game = other_faction.game

    expect_all_not_found([
      [ :get, "/api/v1/games/#{other_game.id}" ],
      [ :patch, "/api/v1/games/#{other_game.id}", { game: { name: "x" } } ],
      [ :delete, "/api/v1/games/#{other_game.id}" ],
      [ :get, "/api/v1/factions/#{other_faction.id}" ],
      [ :patch, "/api/v1/factions/#{other_faction.id}", { faction: { name: "x" } } ],
      [ :delete, "/api/v1/factions/#{other_faction.id}" ],
      [ :post, "/api/v1/factions", { faction: { name: "x", game_id: other_game.id } } ],
      [ :get, "/api/v1/subfactions/#{other_subfaction.id}" ],
      [ :patch, "/api/v1/subfactions/#{other_subfaction.id}", { subfaction: { name: "x" } } ],
      [ :delete, "/api/v1/subfactions/#{other_subfaction.id}" ],
      [ :post, "/api/v1/subfactions", { subfaction: { name: "x", faction_id: other_faction.id } } ],
      [ :post, "/api/v1/subfactions", { subfaction: { name: "x", faction: { name: "y", game_id: other_game.id } } } ]
    ])
    get "/api/v1/games"
    expect(json["data"]).to eq([])
  end
end
