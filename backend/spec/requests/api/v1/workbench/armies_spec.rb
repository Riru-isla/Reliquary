require "rails_helper"

RSpec.describe "Armies (03c)" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:brand) { create(:paint_brand, account: account, name: "Kestrel") }
  let(:black) { create(:paint, brand: brand, name: "Abyss Black") }
  let(:yellow) { create(:paint, brand: brand, name: "Sun Yellow") }
  let(:exodites) { create(:painting_project, account: account, name: "Exodite box") }

  before { sign_in_as(user) }

  def create_army(**attributes)
    post "/api/v1/armies", params: { army: attributes }, as: :json
    json["data"]
  end

  it "creates an army with its concept and a palette of paints and free colour names" do
    create(:paint_stock, paint: yellow, quantity: 2)

    army = create_army(name: " Black Iyanden ", concept: "Black and yellow is the thread.  ",
                       palette: [ { paint_id: black.id, role: "main" }, { paint_id: yellow.id, role: " main " },
                                  { label: " cream ", role: "armour (Exodites)" } ])

    expect(response).to have_http_status(:created)
    expect(army).to include("name" => "Black Iyanden", "concept" => "Black and yellow is the thread.",
                            "projects_count" => 0, "miniatures_count" => 0, "done_count" => 0, "projects" => [],
                            "photos" => [], "cover_url" => nil)
    expect(army["palette"].map { |e| [ e["paint"]&.dig("name"), e["label"], e["role"] ] }).to eq([
      [ "Abyss Black", nil, "main" ], [ "Sun Yellow", nil, "main" ], [ nil, "cream", "armour (Exodites)" ]
    ])
    expect(army["palette"][1]["paint"]).to include("brand" => "Kestrel", "owned_quantity" => 2)
  end

  it "needs a name, and a paint or a colour name for every palette entry" do
    create_army(name: "")
    expect(json["error"]["details"]).to include("name")

    create_army(name: "Black Iyanden", palette: [ { role: "main" } ])
    expect(response).to have_http_status(:unprocessable_content)
    expect(account.armies.count).to eq(0)

    create_army(name: "Black Iyanden", palette: [ { paint_id: create(:paint).id } ])
    expect(response).to have_http_status(:not_found)
  end

  it "gathers projects, with progress across them, and shows the army on its projects, kits and miniatures" do
    army = account.armies.create!(name: "Black Iyanden")
    kit = create(:project_item, project: exodites, quantity: 3)
    kit.miniatures.first.change_status!("done")
    other = create(:painting_project, account: account, name: "Test colours")

    patch "/api/v1/painting_projects/#{exodites.id}", params: { painting_project: { army_id: army.id } }, as: :json
    expect(json["data"]["army"]).to eq("id" => army.id, "name" => "Black Iyanden")

    get "/api/v1/armies/#{army.id}"
    expect(json["data"]).to include("projects_count" => 1, "miniatures_count" => 3, "done_count" => 1)
    expect(json["data"]["projects"].pluck("name")).to eq([ "Exodite box" ])

    get "/api/v1/project_items/#{kit.id}"
    expect(json["data"]["army"]).to eq("id" => army.id, "name" => "Black Iyanden")
    get "/api/v1/project_miniatures/#{kit.miniatures.first.id}"
    expect(json["data"]["army"]).to eq("id" => army.id, "name" => "Black Iyanden")
    get "/api/v1/painting_projects/#{other.id}"
    expect(json["data"]["army"]).to be_nil

    patch "/api/v1/painting_projects/#{exodites.id}", params: { painting_project: { army_id: "" } }, as: :json
    expect(json["data"]["army"]).to be_nil
    patch "/api/v1/painting_projects/#{exodites.id}", params: { painting_project: { army_id: create(:army_record).id } }, as: :json
    expect(response).to have_http_status(:not_found)
  end

  it "lists armies by name with a cover, edits the palette, and deletes leaving projects standalone" do
    army = account.armies.create!(name: "Black Iyanden", palette: [ { label: "cream" } ])
    account.armies.create!(name: "Arctic Orks")
    create(:army_record) # someone else's
    exodites.update!(army: army)
    photo = create(:photo, account: account)
    PhotoLink.create!(photo: photo, subject: army)

    get "/api/v1/armies"
    expect(json["data"].pluck("name")).to eq([ "Arctic Orks", "Black Iyanden" ])
    expect(json["data"].last["cover_url"]).to eq(PhotoSerializer.thumb_url(photo))

    patch "/api/v1/armies/#{army.id}", params: { army: { palette: [ { paint_id: black.id } ] } }, as: :json
    expect(json["data"]["palette"].map { |e| e["paint"]["name"] }).to eq([ "Abyss Black" ])
    patch "/api/v1/armies/#{army.id}", params: { army: { concept: "Changed" } }, as: :json
    expect(json["data"]).to include("concept" => "Changed")
    expect(json["data"]["palette"].size).to eq(1) # untouched without `palette`

    delete "/api/v1/armies/#{army.id}"
    expect(response).to have_http_status(:no_content)
    expect(exodites.reload.army_id).to be_nil
    get "/api/v1/armies/#{army.id}"
    expect(response).to have_http_status(:not_found)
  end

  it "uses a project's cover when the army has no photo of its own" do
    army = account.armies.create!(name: "Black Iyanden")
    exodites.update!(army: army)
    cover = create(:photo, account: account)
    exodites.update!(cover_photo: cover)

    get "/api/v1/armies"
    expect(json["data"].first["cover_url"]).to eq(PhotoSerializer.thumb_url(cover))
  end

  it "takes notes and photos, and notes on its projects say which army they're in" do
    army = account.armies.create!(name: "Black Iyanden")
    exodites.update!(army: army)

    post "/api/v1/notes", params: { note: { subject_type: "army", subject_id: army.id, body: "One Harlequin leg in diamonds" } }, as: :json
    expect(json["data"]["place"]).to include("army" => { "id" => army.id, "name" => "Black Iyanden" }, "project" => nil)

    post "/api/v1/notes", params: { note: { subject_type: "project", subject_id: exodites.id, body: "Cream armour" } }, as: :json
    expect(json["data"]["place"]["army"]).to eq("id" => army.id, "name" => "Black Iyanden")

    post "/api/v1/photos", params: { file: ExifJpeg.upload, subject_type: "Army", subject_id: army.id }
    expect(response).to have_http_status(:created)
    expect(army.photos.count).to eq(1)
  end
end
