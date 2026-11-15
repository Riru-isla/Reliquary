require "rails_helper"

RSpec.describe "Painting projects, kits and miniatures API" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:outrider) { create(:catalog_item, account: account, name: "Outrider") }
  let(:intercessor) { create(:catalog_item, account: account, name: "Intercessor") }

  before { sign_in_as(user) }

  def create_project(**attributes)
    post "/api/v1/painting_projects", params: { painting_project: { name: "White Scars 1000 pts", **attributes } }, as: :json
    expect(response).to have_http_status(:created)
    json["data"]
  end

  describe "projects" do
    it "creates a planned project with tags, then starts and finishes it" do
      project = create_project(notes: "Weekend goal", tag_names: [ "white-scars" ])
      expect(project).to include("status" => "planned", "notes" => "Weekend goal", "started_at" => nil,
                                 "miniatures_count" => 0, "done_count" => 0, "items" => [], "cover_url" => nil)
      expect(project["tags"].pluck("name")).to eq([ "white-scars" ])

      patch "/api/v1/painting_projects/#{project['id']}", params: { painting_project: { status: "started" } }, as: :json
      expect(json["data"]["started_at"]).to eq(Date.current.iso8601)

      patch "/api/v1/painting_projects/#{project['id']}", params: { painting_project: { status: "done", started_at: "2026-10-20" } }, as: :json
      expect(json["data"]).to include("status" => "done", "started_at" => "2026-10-20", "finished_at" => Date.current.iso8601)
    end

    it "starts from a box: its contents become squad kits" do
      box = create(:product, account: account)
      create(:product_content, product: box, catalog_item: outrider, quantity: 3)
      create(:product_content, product: box, catalog_item: intercessor, quantity: 5)

      post "/api/v1/painting_projects", params: { painting_project: { name: "Battlebox" }, from_product_id: box.id }, as: :json

      expect(json["data"]["items"].map { |i| [ i["catalog_item"]["name"], i["quantity"] ] }).to eq([ [ "Outrider", 3 ], [ "Intercessor", 5 ] ])
      expect(json["data"]).to include("miniatures_count" => 8, "done_count" => 0)
    end

    it "lists each kit's miniatures, in order, with status and photo" do
      project = create(:painting_project, account: account)
      item = create(:project_item, project: project, catalog_item: outrider, quantity: 2)
      first, second = item.miniatures.to_a
      second.change_status!("primed")
      PhotoLink.create!(photo: create(:photo, account: account), subject: first)

      get "/api/v1/painting_projects/#{project.id}"

      miniatures = json["data"]["items"].first["miniatures"]
      expect(miniatures.map { |m| m.slice("id", "name", "status") }).to eq([
        { "id" => first.id, "name" => first.name, "status" => "in_box" },
        { "id" => second.id, "name" => second.name, "status" => "primed" }
      ])
      expect(miniatures.first["thumbnail_url"]).to include("/rails/active_storage/")
      expect(miniatures.last["thumbnail_url"]).to be_nil
    end

    it "lists by status (active = started), most recently worked on first, with progress" do
      planned = create(:painting_project, account: account, name: "Planned")
      started = create(:painting_project, account: account, name: "Started", status: "started", last_activity_at: 1.day.ago)
      fresh = create(:painting_project, account: account, name: "Fresh", status: "started")
      create(:painting_project, account: account, name: "Gone", discarded_at: Time.current)
      item = create(:project_item, project: started, catalog_item: outrider, quantity: 2)
      item.miniatures.first.change_status!("done")

      get "/api/v1/painting_projects"
      expect(json["data"].pluck("name")).to eq(%w[Fresh Planned Started])

      get "/api/v1/painting_projects", params: { status: "active" }
      expect(json["data"].map { |p| [ p["name"], p["miniatures_count"], p["done_count"] ] }).to eq([ [ "Fresh", 0, 0 ], [ "Started", 2, 1 ] ])

      get "/api/v1/painting_projects", params: { status: "planned" }
      expect(json["data"].pluck("id")).to eq([ planned.id ])
      expect(fresh).to be_persisted
    end

    it "uses a model photo as the cover until one is chosen" do
      model_photo = create(:photo, account: account)
      PhotoLink.create!(photo: model_photo, subject: outrider)
      project = create(:painting_project, account: account)
      create(:project_item, project: project, catalog_item: intercessor)
      create(:project_item, project: project, catalog_item: outrider)

      get "/api/v1/painting_projects/#{project.id}"
      expect(json["data"]["cover_url"]).to include("/rails/active_storage/")

      chosen = create(:photo, account: account)
      patch "/api/v1/painting_projects/#{project.id}", params: { painting_project: { cover_photo_id: chosen.id } }, as: :json
      expect(json["data"]["cover_photo_id"]).to eq(chosen.id)
    end

    it "removes a project" do
      project = create(:painting_project, account: account)

      delete "/api/v1/painting_projects/#{project.id}"
      expect(response).to have_http_status(:no_content)
      get "/api/v1/painting_projects/#{project.id}"
      expect(response).to have_http_status(:not_found)
    end
  end

  describe "kits" do
    let(:project) { create(:painting_project, account: account) }

    it "adds a squad (one card ×N) or individual models (N cards ×1)" do
      post "/api/v1/painting_projects/#{project.id}/items", params: { catalog_item_id: outrider.id, quantity: 3 }, as: :json
      expect(json["data"].map { |i| i["quantity"] }).to eq([ 3 ])
      expect(json["data"].first["status_counts"]).to include("in_box" => 3)

      post "/api/v1/painting_projects/#{project.id}/items", params: { catalog_item_id: intercessor.id, quantity: 2, mode: "individual" }, as: :json
      expect(json["data"].map { |i| i["quantity"] }).to eq([ 1, 1 ])

      get "/api/v1/painting_projects/#{project.id}"
      expect(json["data"]["items"].size).to eq(3)
    end

    it "adds a kit with a scheme, and refuses a bad quantity" do
      scheme = create(:scheme, account: account, catalog_item: outrider)

      post "/api/v1/painting_projects/#{project.id}/items", params: { catalog_item_id: outrider.id, quantity: 1, scheme_id: scheme.id }, as: :json
      expect(json["data"].first["scheme"]).to eq("id" => scheme.id, "name" => scheme.name)

      post "/api/v1/painting_projects/#{project.id}/items", params: { catalog_item_id: outrider.id, quantity: 0 }, as: :json
      expect(json["error"]["code"]).to eq("invalid_quantity")
    end

    it "gives a kit its own name, or shows its model's; the model keeps its name" do
      item = create(:project_item, project: project, catalog_item: outrider, quantity: 1)
      expect(Painting::ProjectItemSerializer.call(item)).to include(name: "Outrider", own_name: nil)

      patch "/api/v1/project_items/#{item.id}", params: { project_item: { name: "  Command group " } }, as: :json
      expect(json["data"]).to include("name" => "Command group", "own_name" => "Command group")
      get "/api/v1/project_miniatures/#{item.miniatures.first.id}"
      expect(json["data"]["kit"]["name"]).to eq("Command group")
      expect(outrider.reload.name).to eq("Outrider")

      patch "/api/v1/project_items/#{item.id}", params: { project_item: { name: "" } }, as: :json
      expect(json["data"]).to include("name" => "Outrider", "own_name" => nil)
    end

    it "shows the painting view, changes the scheme, adds miniatures and removes untouched kits" do
      item = create(:project_item, project: project, catalog_item: outrider, quantity: 2)
      scheme = create(:scheme, account: account, catalog_item: outrider, name: "White Scars")
      create(:scheme, account: account, catalog_item: intercessor)

      get "/api/v1/project_items/#{item.id}"
      expect(json["data"]).to include("project" => { "id" => project.id, "name" => project.name }, "scheme" => nil)
      expect(json["data"]["available_schemes"].pluck("name")).to eq([ "White Scars" ])
      expect(json["data"]["miniatures"].pluck("name")).to eq(%w[#1 #2])

      patch "/api/v1/project_items/#{item.id}", params: { project_item: { scheme_id: scheme.id } }, as: :json
      expect(json["data"]["scheme"]["name"]).to eq("White Scars")
      get "/api/v1/project_items/#{item.id}"
      expect(json["data"]["scheme"]["parts"].pluck("name")).to eq([ "Outrider" ])
      patch "/api/v1/project_items/#{item.id}", params: { project_item: { scheme_id: nil, position: 3 } }, as: :json
      expect(json["data"]["scheme"]).to be_nil

      post "/api/v1/project_items/#{item.id}/miniatures", params: { count: 2 }, as: :json
      expect(json["data"]["quantity"]).to eq(4)
      post "/api/v1/project_items/#{item.id}/miniatures", params: { count: 0 }, as: :json
      expect(json["error"]["code"]).to eq("invalid_quantity")

      item.miniatures.first.change_status!("primed")
      delete "/api/v1/project_items/#{item.id}"
      expect(json["error"]["code"]).to eq("in_use")

      untouched = create(:project_item, project: project, catalog_item: intercessor)
      delete "/api/v1/project_items/#{untouched.id}"
      expect(response).to have_http_status(:no_content)
    end

    it "refuses a scheme made for another model" do
      item = create(:project_item, project: project, catalog_item: outrider)
      other = create(:scheme, account: account, catalog_item: intercessor)

      patch "/api/v1/project_items/#{item.id}", params: { project_item: { scheme_id: other.id } }, as: :json

      expect(json["error"]["details"]["scheme"]).to include("error" => "wrong_model")
    end
  end

  describe "miniatures" do
    let(:project) { create(:painting_project, account: account, last_activity_at: 2.days.ago) }
    let(:item) { create(:project_item, project: project, catalog_item: outrider, quantity: 3) }
    let(:ids) { item.miniatures.ids }

    it "changes the status of several at once, recording history and project activity" do
      post "/api/v1/project_miniatures/status", params: { ids: ids.first(2), status: "primed" }, as: :json

      expect(json["data"].pluck("status")).to eq(%w[primed primed])
      expect(item.miniatures.reload.map(&:status)).to eq(%w[primed primed in_box])
      expect(project.reload.last_activity_at).to be > 1.minute.ago

      get "/api/v1/project_miniatures/#{ids.first}"
      expect(json["data"]["history"]).to contain_exactly(a_hash_including("from_status" => "in_box", "to_status" => "primed"))
    end

    it "shows a miniature with where it belongs and the schemes it could use" do
      own = create(:scheme, account: account, catalog_item: outrider, name: "Champion")
      create(:scheme, account: account, name: "Other model")
      item.update!(scheme: own)

      get "/api/v1/project_miniatures/#{ids.first}"

      expect(json["data"]).to include(
        "kit" => { "id" => item.id, "name" => "Outrider", "scheme" => { "id" => own.id, "name" => "Champion" } },
        "project" => { "id" => project.id, "name" => project.name }
      )
      expect(json["data"]["available_schemes"].pluck("name")).to eq([ "Champion" ])
    end

    it "refuses unknown statuses and empty selections" do
      post "/api/v1/project_miniatures/status", params: { ids: ids, status: "melted" }, as: :json
      expect(json["error"]["code"]).to eq("bad_request")

      post "/api/v1/project_miniatures/status", params: { ids: [ 0 ], status: "done" }, as: :json
      expect(response).to have_http_status(:not_found)
    end

    it "renames a miniature and gives it its own scheme" do
      sergeant = create(:scheme, account: account, catalog_item: outrider, name: "Sergeant")

      patch "/api/v1/project_miniatures/#{ids.first}", params: { project_miniature: { name: "Sergeant", scheme_id: sergeant.id } }, as: :json
      expect(json["data"]).to include("name" => "Sergeant", "scheme" => { "id" => sergeant.id, "name" => "Sergeant" })

      patch "/api/v1/project_miniatures/#{ids.first}", params: { project_miniature: { scheme_id: "" } }, as: :json
      expect(json["data"]["scheme"]).to be_nil
    end

    it "removes untouched miniatures, and the kit with the last one" do
      single = create(:project_item, project: project, catalog_item: intercessor)
      Painting::Miniature.find(ids.first).change_status!("wip")

      delete "/api/v1/project_miniatures/#{ids.first}"
      expect(json["error"]["code"]).to eq("in_use")

      delete "/api/v1/project_miniatures/#{ids.last}"
      expect(item.reload.quantity).to eq(2)

      delete "/api/v1/project_miniatures/#{single.miniatures.first.id}"
      expect(Painting::ProjectItem.exists?(single.id)).to be(false)
    end
  end

  it "takes photos on projects, kits and miniatures, counting as activity" do
    project = create(:painting_project, account: account, last_activity_at: 3.days.ago)
    item = create(:project_item, project: project, catalog_item: outrider)

    { "Project" => project.id, "ProjectItem" => item.id, "Miniature" => item.miniatures.first.id }.each do |type, id|
      post "/api/v1/photos", params: { file: ExifJpeg.upload, subject_type: type, subject_id: id }
      expect(response).to have_http_status(:created)
    end

    expect(project.reload.last_activity_at).to be > 1.minute.ago
    get "/api/v1/painting_projects/#{project.id}"
    expect(json["data"]["photos"].size).to eq(1)
    get "/api/v1/project_items/#{item.id}"
    expect(json["data"]["photos"].size).to eq(1)
    expect(json["data"]["miniatures"].first["photos"].size).to eq(1)
  end

  it "never reaches another account's projects, kits or miniatures" do
    other_item = create(:project_item)
    other_project = other_item.project
    other_mini = other_item.miniatures.first
    project = create(:painting_project, account: account)

    expect_all_not_found([
      [ :get, "/api/v1/painting_projects/#{other_project.id}" ],
      [ :patch, "/api/v1/painting_projects/#{other_project.id}", { painting_project: { name: "x" } } ],
      [ :delete, "/api/v1/painting_projects/#{other_project.id}" ],
      [ :post, "/api/v1/painting_projects/#{other_project.id}/items", { catalog_item_id: outrider.id, quantity: 1 } ],
      [ :post, "/api/v1/painting_projects/#{project.id}/items", { catalog_item_id: other_item.catalog_item_id, quantity: 1 } ],
      [ :post, "/api/v1/painting_projects", { painting_project: { name: "x" }, from_product_id: create(:product).id } ],
      [ :patch, "/api/v1/painting_projects/#{project.id}", { painting_project: { cover_photo_id: create(:photo).id } } ],
      [ :get, "/api/v1/project_items/#{other_item.id}" ],
      [ :patch, "/api/v1/project_items/#{other_item.id}", { project_item: { position: 1 } } ],
      [ :delete, "/api/v1/project_items/#{other_item.id}" ],
      [ :post, "/api/v1/project_items/#{other_item.id}/miniatures", { count: 1 } ],
      [ :get, "/api/v1/project_miniatures/#{other_mini.id}" ],
      [ :patch, "/api/v1/project_miniatures/#{other_mini.id}", { project_miniature: { name: "x" } } ],
      [ :delete, "/api/v1/project_miniatures/#{other_mini.id}" ],
      [ :post, "/api/v1/project_miniatures/status", { ids: [ other_mini.id ], status: "done" } ],
      [ :post, "/api/v1/photos", { subject_type: "Miniature", subject_id: other_mini.id, file: "x" } ]
    ])
    expect(other_mini.reload.status).to eq("in_box")
  end
end
