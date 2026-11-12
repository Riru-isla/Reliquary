require "rails_helper"

RSpec.describe "Products (boxes)" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:cavalry) { create(:catalog_item, account: account, name: "Rider") }
  let(:banner) { create(:catalog_item, account: account, name: "Banner bearer") }

  before { sign_in_as(user) }

  def create_box(contents)
    post "/api/v1/products", params: { product: { name: "Mixed box", sku: "MB-1", contents: contents } }, as: :json
    expect(response).to have_http_status(:created)
    json["data"]
  end

  it "creates a box with two different models, then acquires it" do
    box = create_box([ { catalog_item_id: cavalry.id, quantity: 1 }, { catalog_item_id: banner.id, quantity: 2 } ])
    expect(box).to include("name" => "Mixed box", "sku" => "MB-1", "models_count" => 3)
    expect(box["contents"].map { |c| [ c["catalog_item"]["name"], c["quantity"] ] }).to eq([ [ "Rider", 1 ], [ "Banner bearer", 2 ] ])

    post "/api/v1/products/#{box['id']}/acquire", params: { acquired_at: "2026-11-01" }, as: :json

    expect(response).to have_http_status(:created)
    expect(json["data"].map { |o| [ o["catalog_item_id"], o["quantity"], o["acquired_at"] ] }).to contain_exactly(
      [ cavalry.id, 1, "2026-11-01" ], [ banner.id, 2, "2026-11-01" ]
    )
    expect([ cavalry.owned_total, banner.owned_total ]).to eq([ 1, 2 ])
  end

  it "acquires with today's date by default" do
    box = create_box([ { catalog_item_id: cavalry.id, quantity: 1 } ])

    post "/api/v1/products/#{box['id']}/acquire"

    expect(json["data"].first["acquired_at"]).to eq(Date.current.iso8601)
  end

  it "refuses to acquire an empty box" do
    box = create(:product, account: account)

    post "/api/v1/products/#{box.id}/acquire"

    expect(response).to have_http_status(:unprocessable_content)
    expect(json["error"]["code"]).to eq("empty_box")
  end

  it "replaces the contents on update, leaving earlier purchases alone" do
    box = create_box([ { catalog_item_id: cavalry.id, quantity: 1 }, { catalog_item_id: banner.id, quantity: 2 } ])
    post "/api/v1/products/#{box['id']}/acquire"

    patch "/api/v1/products/#{box['id']}", params: { product: { contents: [ { catalog_item_id: banner.id, quantity: 4 } ] } }, as: :json

    expect(json["data"]["contents"].map { |c| [ c["catalog_item"]["id"], c["quantity"] ] }).to eq([ [ banner.id, 4 ] ])
    expect([ cavalry.owned_total, banner.owned_total ]).to eq([ 1, 2 ])
  end

  it "keeps the contents when an update doesn't mention them" do
    box = create_box([ { catalog_item_id: cavalry.id, quantity: 1 } ])

    patch "/api/v1/products/#{box['id']}", params: { product: { name: "Renamed" } }, as: :json

    expect(json["data"]).to include("name" => "Renamed", "models_count" => 1)
  end

  it "rolls back the box when a content line is invalid" do
    post "/api/v1/products", params: { product: { name: "Bad", contents: [ { catalog_item_id: cavalry.id, quantity: 0 } ] } }, as: :json

    expect(response).to have_http_status(:unprocessable_content)
    expect(account.products.count).to eq(0)
  end

  it "lists, searches, shows and removes boxes" do
    create(:product, account: account, name: "Combat Patrol")
    gone = create(:product, account: account, name: "Starter")

    get "/api/v1/products", params: { q: "patrol" }
    expect(json["data"].pluck("name")).to eq([ "Combat Patrol" ])

    get "/api/v1/products/#{gone.id}"
    expect(json["data"]["name"]).to eq("Starter")

    delete "/api/v1/products/#{gone.id}"
    expect(response).to have_http_status(:no_content)
    get "/api/v1/products"
    expect(json["data"].pluck("name")).to eq([ "Combat Patrol" ])
  end

  describe "content lines" do
    let(:box) { create(:product, account: account) }

    it "adds, changes and removes a line" do
      post "/api/v1/product_contents", params: { product_content: { product_id: box.id, catalog_item_id: cavalry.id, quantity: 3 } }, as: :json
      expect(response).to have_http_status(:created)
      id = json["data"]["id"]
      expect(json["data"]).to include("product_id" => box.id, "catalog_item_id" => cavalry.id, "quantity" => 3)

      patch "/api/v1/product_contents/#{id}", params: { product_content: { quantity: 5 } }, as: :json
      expect(json["data"]["quantity"]).to eq(5)

      delete "/api/v1/product_contents/#{id}"
      expect(response).to have_http_status(:no_content)
      expect(box.product_contents).to be_empty
    end
  end

  it "never reaches another account's boxes, lines or models" do
    other_box = create(:product)
    other_line = create(:product_content, product: other_box)
    mine = create(:product, account: account)

    expect_all_not_found([
      [ :get, "/api/v1/products/#{other_box.id}" ],
      [ :patch, "/api/v1/products/#{other_box.id}", { product: { name: "x" } } ],
      [ :delete, "/api/v1/products/#{other_box.id}" ],
      [ :post, "/api/v1/products/#{other_box.id}/acquire" ],
      [ :patch, "/api/v1/products/#{mine.id}", { product: { contents: [ { catalog_item_id: other_line.catalog_item_id, quantity: 1 } ] } } ],
      [ :post, "/api/v1/product_contents", { product_content: { product_id: other_box.id, catalog_item_id: cavalry.id, quantity: 1 } } ],
      [ :post, "/api/v1/product_contents", { product_content: { product_id: mine.id, catalog_item_id: other_line.catalog_item_id, quantity: 1 } } ],
      [ :patch, "/api/v1/product_contents/#{other_line.id}", { product_content: { quantity: 9 } } ],
      [ :delete, "/api/v1/product_contents/#{other_line.id}" ]
    ])
  end
end
