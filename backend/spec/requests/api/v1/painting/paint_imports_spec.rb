require "rails_helper"

RSpec.describe "Paint CSV import" do
  let(:user) { create(:user) }
  let(:account) { user.account }

  before { sign_in_as(user) }

  def csv_file(text, name: "paints.csv", encoding: nil)
    io = StringIO.new(encoding ? text.encode(encoding) : text)
    Rack::Test::UploadedFile.new(io, "text/csv", original_filename: name)
  end

  def import(text, **options)
    post "/api/v1/paint_imports", params: { file: csv_file(text, **options) }
    json
  end

  # The earlier iOS app's format: ";"-separated, camelCase headers, UTF-8 BOM.
  IOS_FILE = "﻿brand;range;type;manufacturerCode;name;barcode;collectionQuantity\n" \
             "Acme Paints;Core;Base;ac-001;Bone White;8400001;1\n" \
             "Acme Paints;Core;Shade;AC-102;Umber Wash;;0\n" \
             "Northwind Hobby;;Metallic;NW-55;Old Brass;;2\n"

  it "imports an iOS PaintVault file: paints, missing brands/ranges/types, owned quantities" do
    report = import(IOS_FILE, name: "export.csv")["data"]

    expect(response).to have_http_status(:created)
    expect(report).to include("filename" => "export.csv", "rows_total" => 3, "paints_created" => 3,
                               "paints_updated" => 0, "owned_set" => 2, "row_errors" => [])
    expect(account.paint_brands.pluck(:name)).to contain_exactly("Acme Paints", "Northwind Hobby")
    expect(account.paint_ranges.pluck(:name)).to eq([ "Core" ])
    expect(account.paint_types.pluck(:name)).to contain_exactly("Base", "Shade", "Metallic")

    white = account.paints.find_by!(manufacturer_code: "AC-001")
    expect(white).to have_attributes(name: "Bone White", barcode: "8400001")
    expect(white.owned_stock.quantity).to eq(1)
    expect(account.paints.find_by!(name: "Old Brass").range).to be_nil
    expect(account.paints.find_by!(name: "Umber Wash").stocks).to be_empty
  end

  it "updates instead of duplicating when the same file comes twice, and sets quantities exactly" do
    import(IOS_FILE)
    report = import(IOS_FILE.sub("Bone White;8400001;1", "Bone White Mk2;8400001;4"))["data"]

    expect(report).to include("paints_created" => 0, "paints_updated" => 3, "owned_set" => 2)
    expect(account.paints.count).to eq(3)
    white = account.paints.find_by!(manufacturer_code: "AC-001")
    expect(white.name).to eq("Bone White Mk2")
    expect(white.owned_stock.quantity).to eq(4)
  end

  it "reads comma-separated files with any header case, and an optional hex column" do
    report = import("BRAND,Name,Range,manufacturer_code,HEX\nAcme Paints,Ember Red,Core,AC-7,c0392b\n")["data"]

    expect(report["paints_created"]).to eq(1)
    expect(account.paints.sole).to have_attributes(name: "Ember Red", hex: "#C0392B", manufacturer_code: "AC-7")
  end

  it "uses the name as identity when there is no code, so duplicate rows merge" do
    report = import("brand,name\nAcme Paints,Matt Varnish\nAcme Paints,matt varnish\n")["data"]

    expect(report).to include("rows_total" => 2, "paints_created" => 1, "paints_updated" => 1)
    expect(account.paints.count).to eq(1)
  end

  it "reports bad rows by line and imports the rest" do
    report = import(<<~CSV)["data"]
      brand,name,collectionQuantity,hex
      ,No brand,1,
      Acme Paints,,1,
      Acme Paints,Lots,many,
      Acme Paints,Minus,-1,
      Acme Paints,Bad colour,1,#12
      Acme Paints,Good,3,

      Acme Paints,Also good,,
    CSV

    expect(report).to include("rows_total" => 7, "paints_created" => 2, "owned_set" => 1)
    expect(report["row_errors"]).to eq([
      { "line" => 2, "code" => "missing_brand" },
      { "line" => 3, "code" => "missing_name" },
      { "line" => 4, "code" => "invalid_quantity" },
      { "line" => 5, "code" => "invalid_quantity" },
      { "line" => 6, "code" => "validation_failed", "details" => { "hex" => [ { "error" => "invalid", "value" => "#12" } ] } }
    ])
    expect(account.paints.pluck(:name)).to contain_exactly("Good", "Also good")
  end

  it "keeps accents from files saved as Windows-1252" do
    import("brand,name\nPinturas Ñandú,Blanco Hueso\n", encoding: Encoding::Windows_1252)

    expect(account.paint_brands.sole.name).to eq("Pinturas Ñandú")
  end

  it "refuses files without the required columns, broken quoting, empty or too large files" do
    import("marca,nombre\nAcme,Bone\n")
    expect(response).to have_http_status(:unprocessable_content)
    expect(json["error"]).to include("code" => "invalid_csv", "details" => { "reason" => "missing_columns", "missing" => %w[brand name] })

    import("brand,name\nAcme,\"Bone White\nNorthwind,Brass\n")
    expect(json["error"]["details"]).to include("reason" => "malformed")

    import("﻿   \n")
    expect(json["error"]["details"]).to eq("reason" => "empty")

    stub_const("Painting::CsvImport::MAX_BYTES", 10)
    import(IOS_FILE)
    expect(json["error"]["details"]).to include("reason" => "too_large")
    expect(account.paint_imports.count).to eq(0)
  end

  it "requires a file upload" do
    post "/api/v1/paint_imports"
    expect(json["error"]).to include("code" => "bad_request", "details" => { "param" => "file" })

    post "/api/v1/paint_imports", params: { file: "brand,name\nAcme,Bone\n" }
    expect(json["error"]).to include("code" => "invalid_csv", "details" => { "reason" => "not_a_file" })
  end

  it "keeps a history of imports, newest first" do
    import(IOS_FILE, name: "first.csv")
    import(IOS_FILE, name: "second.csv")

    get "/api/v1/paint_imports"

    expect(json["data"].pluck("filename")).to eq(%w[second.csv first.csv])
  end

  it "serves a sample file the importer accepts" do
    get "/api/v1/paint_imports/sample.csv"

    expect(response.media_type).to eq("text/csv")
    expect(response.headers["Content-Disposition"]).to include("reliquary-paints-sample.csv")
    sample = response.body

    report = import(sample)["data"]
    expect(report).to include("paints_created" => 3, "owned_set" => 2, "row_errors" => [])
    expect(account.paints.find_by!(name: "Bone White").hex).to eq("#EDE6D6")
  end

  it "only ever imports into the signed-in account" do
    other = create(:paint, name: "Bone White", manufacturer_code: "AC-001", brand: create(:paint_brand, name: "Acme Paints"))

    import(IOS_FILE)

    expect(other.reload.name).to eq("Bone White")
    expect(account.paints.count).to eq(3)
    get "/api/v1/paint_imports"
    expect(json["data"].size).to eq(1)
  end
end
