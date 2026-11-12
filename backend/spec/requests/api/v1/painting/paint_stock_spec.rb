require "rails_helper"

RSpec.describe "Paint stock API (owned and wishlist)" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:paint) { create(:paint, brand: create(:paint_brand, account: account), name: "Bone White") }

  before { sign_in_as(user) }

  def add(state, **extra)
    post "/api/v1/paint_stock", params: { paint_stock: { paint_id: paint.id, state: state, **extra } }, as: :json
    expect(response).to have_http_status(:created)
    json
  end

  it "adds owned bottles, one by default" do
    add("owned")
    result = add("owned", quantity: 2)

    expect(result["data"]).to include("state" => "owned", "quantity" => 3)
    expect(result["data"]["paint"]["owned"]).to include("quantity" => 3)
  end

  it "treats a non-number quantity as one bottle" do
    expect(add("owned", quantity: "lots")["data"]["quantity"]).to eq(1)
  end

  it "adds to the wishlist and reports how many I already own" do
    add("owned", quantity: 2)

    result = add("wishlist", notes: "second bottle")

    expect(result["data"]).to include("state" => "wishlist", "notes" => "second bottle")
    expect(result["meta"]).to eq("already_owned" => 2)
    expect(add("wishlist")["meta"]).to eq("already_owned" => 2)
  end

  it "reports 0 owned for a new wishlist paint, and rejects unknown states" do
    expect(add("wishlist")["meta"]).to eq("already_owned" => 0)

    post "/api/v1/paint_stock", params: { paint_stock: { paint_id: paint.id, state: "lent" } }, as: :json
    expect(json["error"]["code"]).to eq("bad_request")
  end

  it "lists the wishlist, and everything" do
    add("owned")
    other = create(:paint, brand: paint.brand, name: "Acid Green")
    create(:paint_stock, paint: other, state: "wishlist")
    create(:paint_stock, paint: create(:paint, brand: paint.brand, discarded_at: Time.current), state: "wishlist")

    get "/api/v1/paint_stock", params: { state: "wishlist" }
    expect(json["data"].map { |s| s["paint"]["name"] }).to eq([ "Acid Green" ])

    get "/api/v1/paint_stock"
    expect(json["data"].map { |s| s["paint"]["name"] }).to eq([ "Acid Green", "Bone White" ])
  end

  it "buys a wishlist paint: wishlist row gone, owned +1" do
    add("owned")
    wish = add("wishlist")["data"]["id"]

    post "/api/v1/paint_stock/#{wish}/bought"

    expect(json["data"]).to include("state" => "owned", "quantity" => 2)
    expect(json["data"]["paint"]["wishlist"]).to be_nil
    post "/api/v1/paint_stock/#{wish}/bought"
    expect(response).to have_http_status(:not_found)
  end

  it "refuses to 'buy' an owned row" do
    owned = add("owned")["data"]["id"]

    post "/api/v1/paint_stock/#{owned}/bought"

    expect(json["error"]["code"]).to eq("not_on_wishlist")
  end

  it "edits quantity and notes; owned can go to 0 but isn't deleted" do
    owned = add("owned")["data"]["id"]

    patch "/api/v1/paint_stock/#{owned}", params: { paint_stock: { quantity: 0, notes: "empty pot" } }, as: :json
    expect(json["data"]).to include("quantity" => 0, "notes" => "empty pot")

    delete "/api/v1/paint_stock/#{owned}"
    expect(json["error"]["code"]).to eq("owned_stock")
  end

  it "removes a paint from the wishlist" do
    wish = add("wishlist")["data"]["id"]

    delete "/api/v1/paint_stock/#{wish}"

    expect(response).to have_http_status(:no_content)
    expect(paint.stocks).to be_empty
  end

  it "never reaches another account's stock or paints" do
    other = create(:paint_stock, state: "wishlist")

    expect_all_not_found([
      [ :patch, "/api/v1/paint_stock/#{other.id}", { paint_stock: { quantity: 5 } } ],
      [ :delete, "/api/v1/paint_stock/#{other.id}" ],
      [ :post, "/api/v1/paint_stock/#{other.id}/bought" ],
      [ :post, "/api/v1/paint_stock", { paint_stock: { paint_id: other.paint_id, state: "owned" } } ]
    ])
    get "/api/v1/paint_stock"
    expect(json["data"]).to eq([])
  end
end
