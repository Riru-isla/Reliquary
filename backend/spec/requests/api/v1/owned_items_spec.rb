require "rails_helper"

RSpec.describe "Owned items and the owned summary" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:game) { create(:game, account: account, name: "Test Game") }
  let(:faction) { create(:faction, game: game, name: "Test Faction") }
  let(:item) { create(:catalog_item, account: account, name: "Intercessor", kind: "infantry", game: game, faction: faction) }

  before { sign_in_as(user) }

  it "adds a purchase without a box, then edits its date and notes" do
    post "/api/v1/owned_items", params: { owned_item: { catalog_item_id: item.id, quantity: 3, acquired_at: "2026-10-10", notes: "Swap meet" } }, as: :json

    expect(response).to have_http_status(:created)
    expect(json["data"]).to include("catalog_item_id" => item.id, "product" => nil, "quantity" => 3, "discarded" => false)

    patch "/api/v1/owned_items/#{json['data']['id']}", params: { owned_item: { notes: "Club swap", quantity: 99 } }, as: :json

    expect(json["data"]).to include("notes" => "Club swap", "quantity" => 3)
  end

  it "lists and shows purchases, filtered by model" do
    first = create(:owned_item, account: account, catalog_item: item)
    create(:owned_item, account: account)

    get "/api/v1/owned_items", params: { catalog_item_id: item.id }
    expect(json["data"].pluck("id")).to eq([ first.id ])

    get "/api/v1/owned_items"
    expect(json["data"].size).to eq(2)

    get "/api/v1/owned_items/#{first.id}"
    expect(json["data"]["id"]).to eq(first.id)
  end

  describe "removing" do
    let(:owned) { create(:owned_item, account: account, catalog_item: item, quantity: 10) }

    it "removes part of a purchase with a reason" do
      post "/api/v1/owned_items/#{owned.id}/remove", params: { quantity: 3, reason: "Sold" }, as: :json

      expect(json["data"]).to include("quantity" => 7, "discarded" => false)
      expect(AuditEvent.sole).to have_attributes(reason: "Sold", subject: owned)
    end

    it "removes the whole purchase without a reason" do
      post "/api/v1/owned_items/#{owned.id}/remove", params: { quantity: 10 }, as: :json

      expect(json["data"]["discarded"]).to be(true)
      expect(item.owned_total).to eq(0)
      get "/api/v1/owned_items/#{owned.id}"
      expect(response).to have_http_status(:not_found)
    end

    it "refuses an impossible quantity" do
      post "/api/v1/owned_items/#{owned.id}/remove", params: { quantity: 11 }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(json["error"]).to include("code" => "invalid_quantity", "details" => { "max" => 10 })
    end

    it "requires a quantity" do
      post "/api/v1/owned_items/#{owned.id}/remove", params: { reason: "Sold" }, as: :json

      expect(json["error"]["code"]).to eq("bad_request")
    end
  end

  describe "GET /api/v1/owned_summary" do
    before do
      create(:owned_item, account: account, catalog_item: item, quantity: 5)
      create(:owned_item, account: account, catalog_item: item, quantity: 2)
      create(:owned_item, account: account, catalog_item: item, quantity: 4, discarded_at: Time.current)
      create(:owned_item, account: account, catalog_item: create(:catalog_item, account: account, name: "Aggressor"), quantity: 3)
      create(:catalog_item, account: account, name: "Not owned")
      create(:owned_item, quantity: 50)
    end

    it "has one row per owned model with its total" do
      get "/api/v1/owned_summary"

      expect(json["data"].map { |row| [ row["name"], row["owned_total"] ] }).to eq([ [ "Aggressor", 3 ], [ "Intercessor", 7 ] ])
      expect(json["data"].last).to include(
        "catalog_item_id" => item.id, "kind" => "infantry",
        "game" => { "id" => game.id, "name" => "Test Game" }, "faction" => { "id" => faction.id, "name" => "Test Faction" },
        "subfaction" => nil
      )
      expect(json["meta"]["total"]).to eq(2)
    end

    it "uses the same filters as the model list" do
      get "/api/v1/owned_summary", params: { faction_id: faction.id }
      expect(json["data"].pluck("name")).to eq([ "Intercessor" ])

      get "/api/v1/owned_summary", params: { q: "aggr" }
      expect(json["data"].pluck("name")).to eq([ "Aggressor" ])
    end
  end

  it "never reaches another account's purchases or models" do
    other = create(:owned_item, quantity: 4)

    expect_all_not_found([
      [ :get, "/api/v1/owned_items/#{other.id}" ],
      [ :patch, "/api/v1/owned_items/#{other.id}", { owned_item: { notes: "x" } } ],
      [ :post, "/api/v1/owned_items/#{other.id}/remove", { quantity: 1 } ],
      [ :post, "/api/v1/owned_items", { owned_item: { catalog_item_id: other.catalog_item_id, quantity: 1 } } ]
    ])
    expect(other.reload.quantity).to eq(4)
  end
end
