require "rails_helper"

RSpec.describe "Schemes, parts, pins and recipes API" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:outrider) { create(:catalog_item, account: account, name: "Outrider") }
  let(:brand) { create(:paint_brand, account: account, name: "Acme Paints") }
  let(:white) { create(:paint, brand: brand, name: "Corax White", hex: "#F2F2F2") }
  let(:wash) { create(:paint, brand: brand, name: "Grey Wash") }

  before do
    sign_in_as(user)
    Painting::Stock.add_owned!(white)
  end

  def create_recipe(**attributes)
    post "/api/v1/recipes", params: { recipe: {
      name: "White Scars armour",
      steps: [
        { description: "Base", paints: [ { paint_id: white.id } ] },
        { description: "Mix", mix_unit: "drops", paints: [ { paint_id: white.id, amount: 3 }, { paint_id: wash.id, amount: 2 } ] }
      ],
      **attributes
    } }, as: :json
    expect(response).to have_http_status(:created)
    json["data"]
  end

  describe "recipes" do
    it "creates a recipe with plain steps and a mix" do
      recipe = create_recipe(tag_names: [ "white" ], notes: "Thin coats")

      expect(recipe).to include("name" => "White Scars armour", "notes" => "Thin coats", "version_number" => 1)
      expect(recipe["tags"].pluck("name")).to eq([ "white" ])
      expect(recipe["steps"].map { |s| [ s["position"], s["description"], s["mix_unit"] ] }).to eq([ [ 1, "Base", nil ], [ 2, "Mix", "drops" ] ])
      expect(recipe["steps"].last["paints"]).to match([
        { "amount" => 3.0, "paint" => { "id" => white.id, "name" => "Corax White", "hex" => "#F2F2F2", "manufacturer_code" => white.manufacturer_code,
                                         "brand" => "Acme Paints", "range" => nil, "owned_quantity" => 1 } },
        { "amount" => 2.0, "paint" => a_hash_including("name" => "Grey Wash", "owned_quantity" => 0) }
      ])
    end

    it "lists the paints it uses that I don't own" do
      recipe = create_recipe

      get "/api/v1/recipes/#{recipe['id']}/missing_paints"

      expect(json["data"].pluck("name")).to eq([ "Grey Wash" ])
    end

    it "replaces the steps on update, and keeps them when not given" do
      recipe = create_recipe

      patch "/api/v1/recipes/#{recipe['id']}", params: { recipe: { name: "Renamed" } }, as: :json
      expect(json["data"]["steps"].size).to eq(2)

      patch "/api/v1/recipes/#{recipe['id']}", params: { recipe: { steps: [ { description: "Only step", paints: [] } ] } }, as: :json
      expect(json["data"]["steps"].map { |s| s["description"] }).to eq([ "Only step" ])
      expect(Painting::RecipeStep.count).to eq(1)
    end

    it "rejects bad mixes and rolls back" do
      post "/api/v1/recipes", params: { recipe: { name: "Bad", steps: [ { mix_unit: "spoons", paints: [ { paint_id: white.id } ] } ] } }, as: :json
      expect(response).to have_http_status(:unprocessable_content)

      post "/api/v1/recipes", params: { recipe: { name: "Bad", steps: [ { paints: [ { paint_id: white.id, amount: -1 } ] } ] } }, as: :json
      expect(response).to have_http_status(:unprocessable_content)
      expect(account.recipes.count).to eq(0)
    end

    it "searches by name or paint, and removes unused recipes" do
      recipe = create_recipe
      create(:recipe, account: account, name: "Leather")

      get "/api/v1/recipes", params: { q: "grey wash" }
      expect(json["data"].pluck("name")).to eq([ "White Scars armour" ])
      get "/api/v1/recipes"
      expect(json["data"].pluck("name")).to eq([ "Leather", "White Scars armour" ])
      get "/api/v1/recipes/#{recipe['id']}"
      expect(json["data"]["id"]).to eq(recipe["id"])

      delete "/api/v1/recipes/#{recipe['id']}"
      expect(response).to have_http_status(:no_content)
    end
  end

  describe "schemes and parts" do
    def create_scheme
      post "/api/v1/schemes", params: { scheme: { catalog_item_id: outrider.id, name: "White Scars", notes: "v1" } }, as: :json
      expect(response).to have_http_status(:created)
      json["data"]
    end

    it "creates a scheme with its root part, builds a tree, and assigns recipes" do
      scheme = create_scheme
      root = scheme["root_part_id"]
      expect(scheme["parts"]).to eq([ { "id" => root, "parent_id" => nil, "name" => "Outrider", "position" => 0, "notes" => nil, "recipe" => nil, "photos" => [] } ])

      post "/api/v1/scheme_parts", params: { scheme_part: { scheme_id: scheme["id"], name: "Rider" } }, as: :json
      rider = json["data"]
      expect(rider).to include("parent_id" => root, "position" => 1)

      recipe = create_recipe
      post "/api/v1/scheme_parts", params: { scheme_part: { scheme_id: scheme["id"], parent_id: rider["id"], name: "Armour", recipe_id: recipe["id"] } }, as: :json
      armour = json["data"]
      expect(armour).to include("parent_id" => rider["id"], "recipe_id" => recipe["id"])

      get "/api/v1/schemes/#{scheme['id']}"
      expect(json["data"]["parts"].map { |p| [ p["name"], p["recipe"]&.dig("name") ] }).to eq([ [ "Outrider", nil ], [ "Rider", nil ], [ "Armour", "White Scars armour" ] ])

      get "/api/v1/schemes/#{scheme['id']}/missing_paints"
      expect(json["data"].pluck("name")).to eq([ "Grey Wash" ])

      delete "/api/v1/recipes/#{recipe['id']}"
      expect(json["error"]["code"]).to eq("in_use")
    end

    it "moves, renames and unassigns parts; deletes branches but never the root" do
      scheme = create_scheme
      root = scheme["root_part_id"]
      post "/api/v1/scheme_parts", params: { scheme_part: { scheme_id: scheme["id"], name: "Rider" } }, as: :json
      rider = json["data"]["id"]
      post "/api/v1/scheme_parts", params: { scheme_part: { scheme_id: scheme["id"], name: "Bike" } }, as: :json
      bike = json["data"]["id"]

      patch "/api/v1/scheme_parts/#{rider}", params: { scheme_part: { name: "Pilot", parent_id: bike, position: 5, recipe_id: nil } }, as: :json
      expect(json["data"]).to include("name" => "Pilot", "parent_id" => bike, "position" => 5, "recipe_id" => nil)

      patch "/api/v1/scheme_parts/#{bike}", params: { scheme_part: { parent_id: rider } }, as: :json
      expect(json["error"]["details"]["parent"]).to include("error" => "cycle")

      delete "/api/v1/scheme_parts/#{root}"
      expect(json["error"]["code"]).to eq("root_part")
      delete "/api/v1/scheme_parts/#{bike}"
      expect(response).to have_http_status(:no_content)
      expect(Painting::SchemePart.where(scheme_id: scheme["id"]).count).to eq(1)
    end

    it "lists schemes for a model, renames and removes them" do
      scheme = create_scheme
      create(:scheme, account: account)

      get "/api/v1/schemes", params: { catalog_item_id: outrider.id }
      expect(json["data"]).to eq([ { "id" => scheme["id"], "name" => "White Scars", "version_number" => 1,
                                     "catalog_item" => { "id" => outrider.id, "name" => "Outrider" } } ])
      get "/api/v1/schemes"
      expect(json["data"].size).to eq(2)

      patch "/api/v1/schemes/#{scheme['id']}", params: { scheme: { name: "White Scars v1" } }, as: :json
      expect(json["data"]["name"]).to eq("White Scars v1")

      delete "/api/v1/schemes/#{scheme['id']}"
      expect(response).to have_http_status(:no_content)
    end
  end

  describe "pins" do
    it "places, moves and removes numbered pins on a part's photo" do
      scheme = create(:scheme, account: account, catalog_item: outrider)
      rider = scheme.root_part.children.create!(scheme: scheme, name: "Rider")
      post "/api/v1/photos", params: { file: ExifJpeg.upload, subject_type: "SchemePart", subject_id: scheme.root_part.id }
      photo = json["data"]["id"]

      post "/api/v1/part_pins", params: { part_pin: { photo_id: photo, scheme_part_id: rider.id, x: 0.2, y: 0.3 } }, as: :json
      pin = json["data"]
      expect(pin).to include("photo_id" => photo, "scheme_part_id" => rider.id, "x" => 0.2, "y" => 0.3)

      post "/api/v1/part_pins", params: { part_pin: { photo_id: photo, scheme_part_id: rider.id, x: 0.6, y: 0.6 } }, as: :json
      expect(json["data"]["id"]).to eq(pin["id"])

      patch "/api/v1/part_pins/#{pin['id']}", params: { part_pin: { x: 0.9 } }, as: :json
      expect(json["data"]["x"]).to eq(0.9)
      patch "/api/v1/part_pins/#{pin['id']}", params: { part_pin: { x: 2 } }, as: :json
      expect(response).to have_http_status(:unprocessable_content)

      get "/api/v1/schemes/#{scheme.id}"
      expect(json["data"]["parts"].first["photos"].first["pins"]).to eq([ { "id" => pin["id"], "scheme_part_id" => rider.id, "x" => 0.9, "y" => 0.6 } ])

      delete "/api/v1/part_pins/#{pin['id']}"
      expect(response).to have_http_status(:no_content)
    end
  end

  it "adds missing paints to the wishlist in one go" do
    on_list = create(:paint, brand: brand)
    Painting::Stock.add_to_wishlist!(on_list)

    post "/api/v1/paint_stock/wishlist", params: { paint_ids: [ wash.id, on_list.id ] }, as: :json

    expect(json["data"]).to eq("added" => 1, "already_on_wishlist" => 1)
    expect(wash.stocks.wishlist).to exist
  end

  it "never reaches another account's schemes, parts, pins or recipes" do
    other_scheme = create(:scheme)
    other_part = other_scheme.root_part
    other_recipe = create(:recipe)
    other_photo = create(:photo, account: other_scheme.account)
    PhotoLink.create!(photo: other_photo, subject: other_part)
    child = other_part.children.create!(scheme: other_scheme, name: "Child")
    other_pin = Painting::PartPin.create!(photo: other_photo, part: child, x: 0.1, y: 0.1)
    scheme = create(:scheme, account: account, catalog_item: outrider)

    expect_all_not_found([
      [ :get, "/api/v1/schemes/#{other_scheme.id}" ],
      [ :patch, "/api/v1/schemes/#{other_scheme.id}", { scheme: { name: "x" } } ],
      [ :delete, "/api/v1/schemes/#{other_scheme.id}" ],
      [ :get, "/api/v1/schemes/#{other_scheme.id}/missing_paints" ],
      [ :post, "/api/v1/schemes", { scheme: { catalog_item_id: other_scheme.catalog_item_id, name: "x" } } ],
      [ :post, "/api/v1/scheme_parts", { scheme_part: { scheme_id: other_scheme.id, name: "x" } } ],
      [ :post, "/api/v1/scheme_parts", { scheme_part: { scheme_id: scheme.id, parent_id: other_part.id, name: "x" } } ],
      [ :post, "/api/v1/scheme_parts", { scheme_part: { scheme_id: scheme.id, name: "x", recipe_id: other_recipe.id } } ],
      [ :patch, "/api/v1/scheme_parts/#{other_part.id}", { scheme_part: { name: "x" } } ],
      [ :delete, "/api/v1/scheme_parts/#{child.id}" ],
      [ :post, "/api/v1/part_pins", { part_pin: { photo_id: other_photo.id, scheme_part_id: child.id, x: 0, y: 0 } } ],
      [ :patch, "/api/v1/part_pins/#{other_pin.id}", { part_pin: { x: 0.5 } } ],
      [ :delete, "/api/v1/part_pins/#{other_pin.id}" ],
      [ :get, "/api/v1/recipes/#{other_recipe.id}" ],
      [ :patch, "/api/v1/recipes/#{other_recipe.id}", { recipe: { name: "x" } } ],
      [ :delete, "/api/v1/recipes/#{other_recipe.id}" ],
      [ :get, "/api/v1/recipes/#{other_recipe.id}/missing_paints" ],
      [ :post, "/api/v1/recipes", { recipe: { name: "x", steps: [ { paints: [ { paint_id: create(:paint).id } ] } ] } } ],
      [ :post, "/api/v1/paint_stock/wishlist", { paint_ids: [ create(:paint).id ] } ]
    ])
  end
end
