require "rails_helper"

RSpec.describe "Catalog items (models)" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:game) { create(:game, account: account) }
  let(:faction) { create(:faction, game: game) }
  let(:subfaction) { create(:subfaction, faction: faction) }

  before { sign_in_as(user) }

  it "creates a stub from just a name" do
    post "/api/v1/catalog_items", params: { catalog_item: { name: "Logan Grimnar" } }, as: :json

    expect(response).to have_http_status(:created)
    expect(json["data"]).to include("name" => "Logan Grimnar", "status" => "stub", "created_via" => "manual",
                                    "missing_fields" => %w[photo game faction], "owned_total" => 0,
                                    "purchases" => [], "boxes" => [])
  end

  it "creates a classified, tagged model" do
    post "/api/v1/catalog_items", params: { catalog_item: {
      name: "Chosen", kind: "infantry", game_id: game.id, faction_id: faction.id, subfaction_id: subfaction.id,
      properties: { base_size: "32mm" }, tag_names: [ "kill-team" ]
    } }, as: :json

    expect(json["data"]).to include(
      "kind" => "infantry", "game" => { "id" => game.id, "name" => game.name },
      "faction" => { "id" => faction.id, "name" => faction.name },
      "subfaction" => { "id" => subfaction.id, "name" => subfaction.name },
      "properties" => { "base_size" => "32mm" }, "missing_fields" => [ "photo" ]
    )
    expect(json["data"]["tags"].pluck("name")).to eq([ "kill-team" ])
  end

  it "rejects a faction from another game" do
    other_faction = create(:faction, game: create(:game, account: account))

    post "/api/v1/catalog_items", params: { catalog_item: { name: "Mixed", game_id: game.id, faction_id: other_faction.id } }, as: :json

    expect(response).to have_http_status(:unprocessable_content)
    expect(json["error"]["details"]["faction"]).to include("error" => "wrong_game")
  end

  describe "listing" do
    let!(:chosen) { create(:catalog_item, account: account, name: "Chosen", kind: "infantry", game: game, faction: faction, subfaction: subfaction) }
    let!(:lord) { create(:catalog_item, account: account, name: "Chaos Lord", kind: "character", game: game, faction: faction) }
    let!(:stub) { create(:catalog_item, account: account, name: "Unknown thing") }

    before { create(:catalog_item, account: account, name: "Gone", discarded_at: Time.current) }

    it "lists kept models by name" do
      get "/api/v1/catalog_items"

      expect(json["data"].pluck("name")).to eq([ "Chaos Lord", "Chosen", "Unknown thing" ])
    end

    it "filters by game, faction, subfaction, kind, status, tag and text" do
      lord.update!(tag_names: [ "hq" ])
      {
        { game_id: game.id } => [ "Chaos Lord", "Chosen" ],
        { faction_id: faction.id } => [ "Chaos Lord", "Chosen" ],
        { subfaction_id: subfaction.id } => [ "Chosen" ],
        { kind: "character" } => [ "Chaos Lord" ],
        { status: "stub" } => [ "Chaos Lord", "Chosen", "Unknown thing" ],
        { tag: lord.tags.first.id } => [ "Chaos Lord" ],
        { q: "unknown" } => [ "Unknown thing" ],
        { game_id: game.id, kind: "infantry" } => [ "Chosen" ]
      }.each do |filters, names|
        get "/api/v1/catalog_items", params: filters
        expect(json["data"].pluck("name")).to eq(names), "filters #{filters}"
      end
    end

    it "lists pending stubs with their missing fields" do
      lord.update_columns(status: "reviewed")

      get "/api/v1/catalog_items/pending"

      expect(json["data"].map { |item| [ item["name"], item["missing_fields"] ] }).to eq([
        [ "Chosen", [ "photo" ] ], [ "Unknown thing", %w[photo game faction] ]
      ])
    end
  end

  it "shows a model with its purchases and the boxes that contain it" do
    item = create(:catalog_item, account: account, name: "Intercessor")
    box = create(:product, account: account, name: "Starter set")
    create(:product_content, product: box, catalog_item: item, quantity: 5)
    create(:product_content, product: create(:product, account: account, discarded_at: Time.current), catalog_item: item)
    box.acquire!(acquired_at: Date.new(2026, 3, 1))
    create(:owned_item, account: account, catalog_item: item, quantity: 2, acquired_at: Date.new(2026, 5, 1), notes: "eBay")

    get "/api/v1/catalog_items/#{item.id}"

    expect(json["data"]["owned_total"]).to eq(7)
    expect(json["data"]["boxes"]).to eq([ { "id" => box.id, "name" => "Starter set", "quantity" => 5 } ])
    expect(json["data"]["purchases"].map { |p| [ p["quantity"], p["product"], p["notes"] ] }).to eq([
      [ 2, nil, "eBay" ], [ 5, { "id" => box.id, "name" => "Starter set" }, nil ]
    ])
  end

  it "updates a model, clearing its tags" do
    item = create(:catalog_item, account: account, tag_names: [])
    item.update!(tag_names: [ "old" ])

    patch "/api/v1/catalog_items/#{item.id}", params: { catalog_item: { name: "Renamed", tag_names: [] } }, as: :json

    expect(json["data"]).to include("name" => "Renamed", "tags" => [])
  end

  it "removes a model unless it is owned" do
    owned = create(:catalog_item, account: account)
    create(:owned_item, account: account, catalog_item: owned)
    free = create(:catalog_item, account: account)

    delete "/api/v1/catalog_items/#{owned.id}"
    expect(json["error"]["code"]).to eq("in_use")

    delete "/api/v1/catalog_items/#{free.id}"
    expect(response).to have_http_status(:no_content)
    get "/api/v1/catalog_items/#{free.id}"
    expect(response).to have_http_status(:not_found)
  end

  it "never reaches another account's models, or links to their data" do
    other = create(:catalog_item)

    expect_all_not_found([
      [ :get, "/api/v1/catalog_items/#{other.id}" ],
      [ :patch, "/api/v1/catalog_items/#{other.id}", { catalog_item: { name: "x" } } ],
      [ :delete, "/api/v1/catalog_items/#{other.id}" ]
    ])

    post "/api/v1/catalog_items", params: { catalog_item: { name: "x", game_id: create(:game).id } }, as: :json
    expect(json["error"]["details"]["game"]).to include("error" => "other_account")

    get "/api/v1/catalog_items"
    expect(json["data"]).to eq([])
  end
end
