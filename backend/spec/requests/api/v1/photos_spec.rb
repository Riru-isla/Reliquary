require "rails_helper"

RSpec.describe "Photos" do
  let(:user) { create(:user) }
  let(:account) { user.account }
  let(:item) { create(:catalog_item, account: account) }

  before { sign_in_as(user) }

  def upload(file: ExifJpeg.upload, subject: item, **extra)
    post "/api/v1/photos", params: { file: file, subject_type: "CatalogItem", subject_id: subject.id, **extra }
  end

  def stored_image(photo_id)
    Vips::Image.new_from_buffer(account.photos.find(photo_id).file.download, "")
  end

  it "stores the photo, linked to the model, with the date it was taken" do
    upload(caption: "Front", stage: "primed")

    expect(response).to have_http_status(:created)
    expect(json["data"]).to include("caption" => "Front", "stage" => "primed",
                                    "taken_at" => Time.zone.local(2026, 10, 31, 18, 45).iso8601(3))
    expect(json["data"]["urls"].keys).to eq(%w[thumb medium full])
    expect(item.photos.pluck(:id)).to eq([ json["data"]["id"] ])
  end

  it "strips the location and all other metadata before storing" do
    original = Vips::Image.new_from_buffer(ExifJpeg.build, "")
    expect(original.get_fields).to include("exif-ifd3-GPSLatitude", "exif-ifd3-GPSLongitude")

    upload

    image = stored_image(json["data"]["id"])
    expect(image.get_fields.grep(/exif|gps|xmp|iptc/i)).to be_empty
  end

  it "applies the EXIF orientation to the pixels" do
    upload(file: ExifJpeg.upload(width: 40, height: 20, orientation: 6))

    image = stored_image(json["data"]["id"])
    expect([ image.width, image.height ]).to eq([ 20, 40 ])
  end

  it "accepts photos without EXIF, and PNGs with transparency" do
    png = Tempfile.new([ "shot", ".png" ], binmode: true)
    png.write(Vips::Image.black(30, 30, bands: 4).write_to_buffer(".png"))
    png.rewind

    upload(file: Rack::Test::UploadedFile.new(png.path, "image/png", true))

    expect(response).to have_http_status(:created)
    expect(json["data"]["taken_at"]).to be_nil
    expect(stored_image(json["data"]["id"]).bands).to eq(3)
  end

  it "shrinks very large photos and keeps them in sRGB" do
    stub_const("PhotoUpload::MAX_DIMENSION", 32)
    cmyk = Tempfile.new([ "print", ".jpg" ], binmode: true)
    cmyk.write(Vips::Image.black(64, 16, bands: 4).copy(interpretation: :cmyk).write_to_buffer(".jpg"))
    cmyk.rewind

    upload(file: Rack::Test::UploadedFile.new(cmyk.path, "image/jpeg", true))

    image = stored_image(json["data"]["id"])
    expect([ image.width, image.height, image.interpretation ]).to eq([ 32, 8, :srgb ])
  end

  it "ignores an unreadable date" do
    upload(file: ExifJpeg.upload(taken_at: "not a date at all!!"))

    expect(json["data"]["taken_at"]).to be_nil
  end

  it "adds later photos after earlier ones" do
    upload
    first = json["data"]["id"]
    upload

    expect(item.photos.pluck(:id)).to eq([ first, json["data"]["id"] ])
  end

  it "turns a complete stub into a reviewed model" do
    game = create(:game, account: account)
    item.update!(game: game, faction: create(:faction, game: game))

    upload

    expect(item.reload.status).to eq("reviewed")
  end

  it "serves the resized versions" do
    upload

    get json["data"]["urls"]["thumb"]
    follow_redirect! while response.redirect?

    expect(response).to have_http_status(:ok)
    expect(response.media_type).to eq("image/jpeg")
  end

  it "shows thumbnails in the model lists" do
    upload
    create(:owned_item, account: account, catalog_item: item)

    get "/api/v1/catalog_items"
    expect(json["data"].first["thumbnail_url"]).to start_with("/rails/active_storage/")
    get "/api/v1/owned_summary"
    expect(json["data"].first["thumbnail_url"]).to start_with("/rails/active_storage/")
    get "/api/v1/catalog_items/#{item.id}"
    expect(json["data"]["photos"].size).to eq(1)
  end

  it "adds photos to a box (box art, contents), shown on the box and as its list thumbnail" do
    box = create(:product, account: account, name: "Exodite box")
    post "/api/v1/photos", params: { file: ExifJpeg.upload, subject_type: "Product", subject_id: box.id, caption: "Box art" }
    expect(response).to have_http_status(:created)
    create(:product, account: account, name: "Plain box")

    get "/api/v1/products/#{box.id}"
    expect(json["data"]["photos"].map { |photo| photo["caption"] }).to eq([ "Box art" ])
    get "/api/v1/products"
    expect(json["data"].to_h { |b| [ b["name"], b["thumbnail_url"]&.start_with?("/rails/active_storage/") ] })
      .to eq("Exodite box" => true, "Plain box" => nil)

    other_box = create(:product)
    post "/api/v1/photos", params: { file: ExifJpeg.upload, subject_type: "Product", subject_id: other_box.id }
    expect(response).to have_http_status(:not_found)
  end

  it "rejects files that aren't images, or are too big" do
    text = Rack::Test::UploadedFile.new(StringIO.new("hello"), "text/plain", original_filename: "notes.txt")
    upload(file: text)
    expect(response).to have_http_status(:unprocessable_content)
    expect(json["error"]["code"]).to eq("invalid_file")

    fake = Rack::Test::UploadedFile.new(StringIO.new("not really a jpeg"), "image/jpeg", original_filename: "x.jpg")
    upload(file: fake)
    expect(json["error"]["code"]).to eq("invalid_file")

    stub_const("PhotoUpload::MAX_BYTES", 10)
    upload
    expect(json["error"]["code"]).to eq("invalid_file")
    expect(account.photos.count).to eq(0)
  end

  it "requires a known subject type and a file" do
    post "/api/v1/photos", params: { file: ExifJpeg.upload, subject_type: "User", subject_id: user.id }
    expect(json["error"]["code"]).to eq("bad_request")

    post "/api/v1/photos", params: { subject_type: "CatalogItem", subject_id: item.id }
    expect(json["error"]).to include("code" => "bad_request", "details" => { "param" => "file" })
  end

  it "shows, edits and removes a photo" do
    upload
    id = json["data"]["id"]

    get "/api/v1/photos/#{id}"
    expect(json["data"]["id"]).to eq(id)

    patch "/api/v1/photos/#{id}", params: { photo: { caption: "Back", stage: "done" } }, as: :json
    expect(json["data"]).to include("caption" => "Back", "stage" => "done")

    delete "/api/v1/photos/#{id}"
    expect(response).to have_http_status(:no_content)
    expect(item.photos).to be_empty
  end

  it "never reaches another account's photos or models" do
    other_item = create(:catalog_item)
    other_photo = create(:photo, account: other_item.account)

    expect_all_not_found([
      [ :get, "/api/v1/photos/#{other_photo.id}" ],
      [ :patch, "/api/v1/photos/#{other_photo.id}", { photo: { caption: "x" } } ],
      [ :delete, "/api/v1/photos/#{other_photo.id}" ]
    ])
    upload(subject: other_item)
    expect(response).to have_http_status(:not_found)
  end
end
