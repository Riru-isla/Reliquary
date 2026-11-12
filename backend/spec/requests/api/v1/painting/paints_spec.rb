require "rails_helper"

RSpec.describe "Paints API" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:brand) { create(:paint_brand, account: account, name: "Acme Paints") }
  let(:range) { create(:paint_range, brand: brand, name: "Core") }
  let(:type) { create(:paint_type, account: account, name: "Layer") }

  before { sign_in_as(user) }

  it "creates a paint and shows it with brand, range, type and empty stock" do
    post "/api/v1/paints", params: { paint: {
      name: "Bone White", manufacturer_code: "ac-01", hex: "#f0e8d8", barcode: "0001",
      paint_brand_id: brand.id, paint_range_id: range.id, paint_type_id: type.id
    } }, as: :json

    expect(response).to have_http_status(:created)
    expect(json["data"]).to include(
      "name" => "Bone White", "manufacturer_code" => "AC-01", "hex" => "#F0E8D8", "barcode" => "0001",
      "brand" => { "id" => brand.id, "name" => "Acme Paints" }, "range" => { "id" => range.id, "name" => "Core" },
      "type" => { "id" => type.id, "name" => "Layer" }, "owned" => nil, "wishlist" => nil
    )

    get "/api/v1/paints/#{json['data']['id']}"
    expect(json["data"]["name"]).to eq("Bone White")
  end

  it "rejects a duplicate identity and a range from another brand" do
    create(:paint, brand: brand, range: range, manufacturer_code: "AC-01")

    post "/api/v1/paints", params: { paint: { name: "Again", manufacturer_code: "AC-01", paint_brand_id: brand.id, paint_range_id: range.id } }, as: :json
    expect(json["error"]["details"]["manufacturer_code"]).to include("error" => "taken")

    other_range = create(:paint_range, brand: create(:paint_brand, account: account))
    post "/api/v1/paints", params: { paint: { name: "X", paint_brand_id: brand.id, paint_range_id: other_range.id } }, as: :json
    expect(json["error"]["details"]["range"]).to include("error" => "wrong_brand")
  end

  describe "search-first listing" do
    let!(:white) { create(:paint, brand: brand, range: range, type: type, name: "Bone White", manufacturer_code: "AC-01") }
    let!(:red) { create(:paint, brand: create(:paint_brand, account: account), name: "Ember Red", manufacturer_code: "ZZ-9") }

    before do
      create(:paint_stock, paint: white, state: "owned", quantity: 2)
      create(:paint_stock, paint: red, state: "wishlist")
      create(:paint, brand: brand, discarded_at: Time.current)
    end

    it "shows owned quantity and wishlist status on every result" do
      get "/api/v1/paints", params: { q: "white" }

      expect(json["data"].sole).to include("name" => "Bone White",
                                           "owned" => a_hash_including("quantity" => 2), "wishlist" => nil)
      get "/api/v1/paints", params: { q: "zz-9" }
      expect(json["data"].sole["wishlist"]).to include("stock_id")
    end

    it "filters by brand, range, type and state" do
      {
        { brand_id: brand.id } => [ "Bone White" ],
        { range_id: range.id } => [ "Bone White" ],
        { type_id: type.id } => [ "Bone White" ],
        { state: "owned" } => [ "Bone White" ],
        { state: "wishlist" } => [ "Ember Red" ],
        {} => [ "Bone White", "Ember Red" ]
      }.each do |filters, names|
        get "/api/v1/paints", params: filters
        expect(json["data"].pluck("name")).to eq(names), "filters #{filters}"
      end
    end
  end

  it "edits and removes a paint" do
    paint = create(:paint, brand: brand)

    patch "/api/v1/paints/#{paint.id}", params: { paint: { name: "Renamed", paint_range_id: range.id } }, as: :json
    expect(json["data"]).to include("name" => "Renamed", "range" => { "id" => range.id, "name" => "Core" })

    delete "/api/v1/paints/#{paint.id}"
    expect(response).to have_http_status(:no_content)
    get "/api/v1/paints/#{paint.id}"
    expect(response).to have_http_status(:not_found)
  end

  it "never reaches another account's paints, or uses their brands" do
    other = create(:paint)

    expect_all_not_found([
      [ :get, "/api/v1/paints/#{other.id}" ],
      [ :patch, "/api/v1/paints/#{other.id}", { paint: { name: "x" } } ],
      [ :delete, "/api/v1/paints/#{other.id}" ]
    ])
    post "/api/v1/paints", params: { paint: { name: "x", paint_brand_id: other.paint_brand_id } }, as: :json
    expect(json["error"]["details"]["brand"]).to include("error" => "other_account")
  end
end
