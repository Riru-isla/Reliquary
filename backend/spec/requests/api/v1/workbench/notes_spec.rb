require "rails_helper"

RSpec.describe "Notes (03b-1)" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:intercessor) { create(:catalog_item, account: account, name: "Intercessor") }
  let(:project) { create(:painting_project, account: account, name: "Ultramarines") }
  let(:kit) { create(:project_item, project: project, catalog_item: intercessor, quantity: 2) }
  let(:sergeant) { kit.miniatures.first.tap { |m| m.update!(name: "Sergeant") } }
  let(:brand) { create(:paint_brand, account: account) }
  let(:agrax) { create(:paint, brand: brand, name: "Agrax Earthshade") }
  let(:nuln) { create(:paint, brand: brand, name: "Nuln Oil") }

  before { sign_in_as(user) }

  def photo_on(subject)
    create(:photo, account: account).tap { |photo| PhotoLink.create!(photo: photo, subject: subject) }
  end

  def create_note(subject_type, subject_id, **attributes)
    post "/api/v1/notes", params: { note: { subject_type: subject_type, subject_id: subject_id, **attributes } }, as: :json
    json["data"]
  end

  describe "writing notes" do
    it "notes a build choice on a miniature, with a photo and paints, and says where it belongs" do
      before_wash = photo_on(sergeant)
      after_wash = create(:photo, account: account) # uploaded elsewhere: becomes the sergeant's too

      note = create_note("miniature", sergeant.id, body: "  Agrax on top, Nuln Oil below  ", stage: "wip",
                                                   paint_ids: [ agrax.id, nuln.id ], photo_ids: [ before_wash.id, after_wash.id ])

      expect(response).to have_http_status(:created)
      expect(note).to include("subject" => { "type" => "miniature", "id" => sergeant.id }, "stage" => "wip",
                              "body" => "Agrax on top, Nuln Oil below", "status" => "open", "recipe_id" => nil)
      expect(note["place"]).to eq(
        "army" => nil,
        "project" => { "id" => project.id, "name" => "Ultramarines" },
        "kit" => { "id" => kit.id, "name" => "Intercessor" },
        "miniature" => { "id" => sergeant.id, "name" => "Sergeant" },
        "scheme_part" => nil
      )
      expect(note["paints"].pluck("name")).to eq([ "Agrax Earthshade", "Nuln Oil" ])
      expect(note["paints"].pluck("owned_quantity")).to eq([ 0, 0 ])
      expect(note["photos"].pluck("id")).to eq([ before_wash.id, after_wash.id ])
      expect(sergeant.photos.reload.pluck(:id)).to eq([ before_wash.id, after_wash.id ])
    end

    it "notes on a project, a kit and a scheme part; only the project ones carry a project" do
      part = create(:scheme, account: account, catalog_item: intercessor, name: "Ultramarine blue").parts.first

      on_project = create_note("project", project.id, body: "Magnetise the weapons")
      on_kit = create_note("kit", kit.id, body: "Squad with plasma")
      on_part = create_note("scheme_part", part.id, body: "Thin the blue twice")

      expect(on_project["place"]["project"]["id"]).to eq(project.id)
      expect(on_kit["place"].slice("project", "kit")).to eq("project" => { "id" => project.id, "name" => "Ultramarines" },
                                                            "kit" => { "id" => kit.id, "name" => "Intercessor" })
      expect(on_part["place"]).to include("project" => nil, "kit" => nil,
                                          "scheme_part" => { "id" => part.id, "name" => part.name,
                                                             "scheme_id" => part.scheme_id, "scheme_name" => "Ultramarine blue" })
      expect(account.notes.pluck(:painting_project_id)).to contain_exactly(project.id, project.id, nil)
    end

    it "needs text or a photo, a known stage and subject, and my own records" do
      create_note("miniature", sergeant.id, body: "  ")
      expect(response).to have_http_status(:unprocessable_content)
      expect(json["error"]["details"]).to include("body")

      create_note("miniature", sergeant.id, body: "x", stage: "flying")
      expect(json["error"]["details"]).to include("stage")

      create_note("paint", agrax.id, body: "x")
      expect(json["error"]["code"]).to eq("bad_request")

      create_note("miniature", create(:project_item).miniatures.first.id, body: "x")
      expect(response).to have_http_status(:not_found)

      create_note("miniature", sergeant.id, body: "x", paint_ids: [ create(:paint).id ])
      expect(response).to have_http_status(:not_found)
      create_note("miniature", sergeant.id, body: "x", photo_ids: [ create(:photo).id ])
      expect(response).to have_http_status(:not_found)
      expect(account.notes.count).to eq(0)
    end
  end

  describe "changing notes" do
    let!(:note) { account.notes.create!(subject: sergeant, body: "Head 45", stage: "assembled", photo_ids: [ photo_on(sergeant).id ]) }

    it "edits the text, stage, paints and photos; removed photos stay on the miniature" do
      kept = note.photos.first
      added = photo_on(sergeant)

      patch "/api/v1/notes/#{note.id}", params: { note: { body: "Head 45, power fist", stage: "", paint_ids: [ nuln.id ],
                                                          photo_ids: [ added.id ] } }, as: :json

      expect(json["data"]).to include("body" => "Head 45, power fist", "stage" => nil)
      expect(json["data"]["paints"].pluck("id")).to eq([ nuln.id ])
      expect(json["data"]["photos"].pluck("id")).to eq([ added.id ])
      expect(sergeant.photos.reload.pluck(:id)).to include(kept.id, added.id)

      get "/api/v1/notes/#{note.id}"
      expect(json["data"]["photos"].pluck("id")).to eq([ added.id ])
    end

    it "keeps a photo-only note, but not an empty one" do
      patch "/api/v1/notes/#{note.id}", params: { note: { body: "" } }, as: :json
      expect(response).to have_http_status(:ok)

      patch "/api/v1/notes/#{note.id}", params: { note: { photo_ids: [] } }, as: :json
      expect(response).to have_http_status(:unprocessable_content)
    end

    it "turns into a recipe, archives, and deletes (softly)" do
      recipe = create(:recipe, account: account)
      patch "/api/v1/notes/#{note.id}", params: { note: { status: "converted", recipe_id: recipe.id } }, as: :json
      expect(json["data"]).to include("status" => "converted", "recipe_id" => recipe.id)

      patch "/api/v1/notes/#{note.id}", params: { note: { recipe_id: create(:recipe).id } }, as: :json
      expect(response).to have_http_status(:not_found)
      patch "/api/v1/notes/#{note.id}", params: { note: { status: "archived" } }, as: :json
      expect(json["data"]["status"]).to eq("archived")

      delete "/api/v1/notes/#{note.id}"
      expect(response).to have_http_status(:no_content)
      get "/api/v1/notes/#{note.id}"
      expect(response).to have_http_status(:not_found)
      expect(Painting::Note.unscoped.find(note.id).discarded_at).to be_present
    end

    it "goes away with a miniature removed from the box, deleted notes included" do
      account.notes.create!(subject: sergeant, body: "old").discard
      delete "/api/v1/project_miniatures/#{sergeant.id}"
      expect(response).to have_http_status(:no_content)
      expect(account.notes.count).to eq(0)
    end

    it "stays with a deleted (soft) project" do
      delete "/api/v1/painting_projects/#{project.id}"
      expect(account.notes.kept.pluck(:id)).to eq([ note.id ])
    end
  end

  describe "finding notes" do
    let(:other_kit) { create(:project_item, project: project, catalog_item: create(:catalog_item, account: account)) }
    let(:other_project) { create(:painting_project, account: account) }
    let!(:bolter) { account.notes.create!(subject: sergeant, body: "Bolter from the Terminator box, sprue 42", stage: "assembled") }
    let!(:wash) { account.notes.create!(subject: kit, body: "Agrax on top, Nuln Oil below", stage: "wip", status: "archived") }
    let!(:squad) { account.notes.create!(subject: other_kit, body: "Squad colours for the bolter shells") }
    let!(:elsewhere) { account.notes.create!(subject: other_project, body: "Nothing to see") }

    before { create(:painting_project).then { |p| p.account.notes.create!(subject: p, body: "Bolter, someone else's") } }

    def found(params = {})
      get "/api/v1/notes", params: params
      json["data"].pluck("id")
    end

    it "lists newest first, by project, kit (with its miniatures), record, stage and status" do
      expect(found).to eq([ elsewhere.id, squad.id, wash.id, bolter.id ])
      expect(found(project_id: project.id)).to eq([ squad.id, wash.id, bolter.id ])
      expect(found(kit_id: kit.id)).to eq([ wash.id, bolter.id ])
      expect(found(subject_type: "miniature", subject_id: sergeant.id)).to eq([ bolter.id ])
      expect(found(stage: "wip")).to eq([ wash.id ])
      expect(found(status: "open", project_id: project.id)).to eq([ squad.id, bolter.id ])
      expect(json["meta"]).to include("total" => 2)
    end

    it "searches words in any order, newest first among equal matches, and forgives typos" do
      expect(found(q: "bolter")).to eq([ squad.id, bolter.id ])
      expect(found(q: "terminator sprue")).to eq([ bolter.id ])
      expect(found(q: "boltr")).to contain_exactly(bolter.id, squad.id)
      expect(found(q: "nuln")).to eq([ wash.id ])
      expect(found(q: "plasma")).to eq([])
    end

    it "rejects unknown filters" do
      get "/api/v1/notes", params: { subject_type: "paint", subject_id: 1 }
      expect(json["error"]["code"]).to eq("bad_request")
      get "/api/v1/notes", params: { kit_id: create(:project_item).id }
      expect(response).to have_http_status(:not_found)
    end
  end
end
