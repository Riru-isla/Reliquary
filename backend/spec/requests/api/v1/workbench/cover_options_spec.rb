require "rails_helper"

RSpec.describe "Project cover options" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:rider) { create(:catalog_item, account: account, name: "Dragon rider") }
  let(:scenery) { create(:catalog_item, account: account, name: "Ruins") }
  let(:project) { create(:painting_project, account: account, name: "Eldar") }

  before { sign_in_as(user) }

  def photo_of(subject, caption)
    create(:photo, account: account, caption: caption).tap { |photo| PhotoLink.create!(photo: photo, subject: subject) }
  end

  it "suggests the project's, kits', models' and boxes' photos, each once, in that order" do
    kit = create(:project_item, project: project, catalog_item: rider)
    box = create(:product, account: account, name: "Exodite")
    create(:product_content, product: box, catalog_item: rider)
    unrelated_box = create(:product, account: account, name: "Other")
    create(:product_content, product: unrelated_box, catalog_item: scenery)
    photo_of(unrelated_box, "not this one")
    discarded_box = create(:product, account: account, discarded_at: Time.current)
    create(:product_content, product: discarded_box, catalog_item: rider)
    photo_of(discarded_box, "nor this one")

    finished = photo_of(project, "finished")
    wip = photo_of(kit, "wip")
    sergeant = kit.miniatures.first.tap { |m| m.update!(name: "Sergeant") }
    bits = photo_of(sergeant, "bits")
    model = photo_of(rider, "model")
    front = photo_of(box, "front")
    back = photo_of(box, "back")
    PhotoLink.create!(photo: model, subject: box) # also on the box: listed once, as the model's

    get "/api/v1/painting_projects/#{project.id}/cover_options"

    expect(json["data"].map { |o| [ o["source"], o["source_name"], o["photo"]["id"] ] }).to eq([
      [ "project", "Eldar", finished.id ],
      [ "kit", "Dragon rider", wip.id ],
      [ "miniature", "Sergeant", bits.id ],
      [ "model", "Dragon rider", model.id ],
      [ "box", "Exodite", front.id ],
      [ "box", "Exodite", back.id ]
    ])
    expect(json["data"].first["photo"]["urls"].keys).to eq(%w[thumb medium full])
  end

  it "is empty without photos, and only for my projects" do
    create(:project_item, project: project, catalog_item: rider)

    get "/api/v1/painting_projects/#{project.id}/cover_options"
    expect(json["data"]).to eq([])

    get "/api/v1/painting_projects/#{create(:painting_project).id}/cover_options"
    expect(response).to have_http_status(:not_found)
  end

  it "sets any of them as the cover, and goes back to automatic" do
    create(:project_item, project: project, catalog_item: rider)
    model = photo_of(rider, "model")
    box = create(:product, account: account)
    front = photo_of(box, "front")

    patch "/api/v1/painting_projects/#{project.id}", params: { painting_project: { cover_photo_id: front.id } }, as: :json
    expect(json["data"]["cover_photo_id"]).to eq(front.id)
    expect(json["data"]["cover_url"]).to eq(PhotoSerializer.thumb_url(front))

    patch "/api/v1/painting_projects/#{project.id}", params: { painting_project: { cover_photo_id: nil } }, as: :json
    expect(json["data"]["cover_photo_id"]).to be_nil
    expect(json["data"]["cover_url"]).to eq(PhotoSerializer.thumb_url(model))
  end
end
