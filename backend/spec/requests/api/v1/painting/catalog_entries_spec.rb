require "rails_helper"

RSpec.describe "Paint brands, ranges and types API" do
  let(:user) { create(:user) }
  let(:account) { user.account }

  before { sign_in_as(user) }

  it "creates, lists, renames and removes brands and types" do
    { "paint_brands" => :paint_brand, "paint_types" => :paint_type }.each do |path, key|
      post "/api/v1/#{path}", params: { key => { name: "Second" } }, as: :json
      expect(response).to have_http_status(:created)
      id = json["data"]["id"]
      post "/api/v1/#{path}", params: { key => { name: "first" } }, as: :json

      get "/api/v1/#{path}"
      expect(json["data"].pluck("name")).to eq(%w[first Second])

      patch "/api/v1/#{path}/#{id}", params: { key => { name: "Renamed" } }, as: :json
      expect(json["data"]).to eq("id" => id, "name" => "Renamed")

      delete "/api/v1/#{path}/#{id}"
      expect(response).to have_http_status(:no_content)
    end
  end

  it "creates ranges under a brand and lists them by brand" do
    brand = create(:paint_brand, account: account)
    create(:paint_range, brand: create(:paint_brand, account: account))

    post "/api/v1/paint_ranges", params: { paint_range: { name: "Core", paint_brand_id: brand.id } }, as: :json
    expect(json["data"]).to include("name" => "Core", "brand_id" => brand.id)

    patch "/api/v1/paint_ranges/#{json['data']['id']}", params: { paint_range: { name: "Core II", paint_brand_id: 0 } }, as: :json
    expect(json["data"]).to include("name" => "Core II", "brand_id" => brand.id)

    get "/api/v1/paint_ranges", params: { brand_id: brand.id }
    expect(json["data"].pluck("name")).to eq([ "Core II" ])
    get "/api/v1/paint_ranges"
    expect(json["data"].size).to eq(2)
  end

  it "rejects duplicates and refuses to remove entries in use" do
    brand = create(:paint_brand, account: account, name: "Acme Paints")
    create(:paint, brand: brand)

    post "/api/v1/paint_brands", params: { paint_brand: { name: "ACME PAINTS" } }, as: :json
    expect(json["error"]["details"]["name"]).to include(a_hash_including("error" => "taken"))

    delete "/api/v1/paint_brands/#{brand.id}"
    expect(json["error"]["code"]).to eq("in_use")
  end

  it "never reaches another account's entries" do
    other_range = create(:paint_range)
    other_type = create(:paint_type)

    expect_all_not_found([
      [ :patch, "/api/v1/paint_brands/#{other_range.paint_brand_id}", { paint_brand: { name: "x" } } ],
      [ :delete, "/api/v1/paint_brands/#{other_range.paint_brand_id}" ],
      [ :patch, "/api/v1/paint_ranges/#{other_range.id}", { paint_range: { name: "x" } } ],
      [ :delete, "/api/v1/paint_ranges/#{other_range.id}" ],
      [ :post, "/api/v1/paint_ranges", { paint_range: { name: "x", paint_brand_id: other_range.paint_brand_id } } ],
      [ :patch, "/api/v1/paint_types/#{other_type.id}", { paint_type: { name: "x" } } ],
      [ :delete, "/api/v1/paint_types/#{other_type.id}" ]
    ])
    get "/api/v1/paint_brands"
    expect(json["data"]).to eq([])
  end
end
