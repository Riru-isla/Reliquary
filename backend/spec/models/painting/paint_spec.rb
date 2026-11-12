require "rails_helper"

RSpec.describe Painting::Paint do
  let(:account) { create(:account) }
  let(:brand) { create(:paint_brand, account: account, name: "Acme Paints") }
  let(:range) { create(:paint_range, brand: brand, name: "Core") }

  it "cleans up the code, barcode and hex" do
    paint = create(:paint, brand: brand, manufacturer_code: " ac-01 ", barcode: " ", hex: "f0e0d0")

    expect(paint).to have_attributes(manufacturer_code: "AC-01", barcode: nil, hex: "#F0E0D0")
    expect(build(:paint, brand: brand, hex: "#123").tap(&:valid?).errors.details[:hex]).to include(a_hash_including(error: :invalid))
    expect(build(:paint, brand: brand, hex: "").hex).to be_nil
  end

  describe "identity" do
    it "is brand + range + code: the same code in another range or brand is fine" do
      create(:paint, brand: brand, range: range, manufacturer_code: "AC-01")

      duplicate = build(:paint, brand: brand, range: range, manufacturer_code: "ac-01", name: "Other name")
      expect(duplicate).not_to be_valid
      expect(duplicate.errors.details[:manufacturer_code]).to include(error: :taken)

      expect(build(:paint, brand: brand, range: create(:paint_range, brand: brand), manufacturer_code: "AC-01")).to be_valid
      expect(build(:paint, brand: brand, range: nil, manufacturer_code: "AC-01")).to be_valid
      expect(build(:paint, manufacturer_code: "AC-01")).to be_valid
    end

    it "falls back to brand + range + name when there is no code" do
      create(:paint, brand: brand, range: nil, manufacturer_code: nil, name: "Bone White")

      duplicate = build(:paint, brand: brand, range: nil, manufacturer_code: nil, name: "bone white")
      expect(duplicate).not_to be_valid
      expect(duplicate.errors.details[:name]).to include(error: :taken)
      expect(build(:paint, brand: brand, range: nil, manufacturer_code: "X-1", name: "Bone White")).to be_valid
    end

    it "ignores discarded paints" do
      old = create(:paint, brand: brand, manufacturer_code: "AC-09")
      old.discard

      expect(build(:paint, brand: brand, manufacturer_code: "AC-09")).to be_valid
    end
  end

  it "requires the range to belong to the paint's brand" do
    paint = build(:paint, brand: brand, range: create(:paint_range, brand: create(:paint_brand, account: account)))

    expect(paint).not_to be_valid
    expect(paint.errors.details[:range]).to include(error: :wrong_brand)
  end

  it "only uses brands, ranges and types of its own account" do
    paint = build(:paint, brand: brand, type: create(:paint_type))

    expect(paint).not_to be_valid
    expect(paint.errors.details[:type]).to include(error: :other_account)
  end

  describe "search and filters" do
    let!(:white) { create(:paint, brand: brand, range: range, name: "Bone White", manufacturer_code: "AC-01") }
    let!(:red) { create(:paint, brand: brand, name: "Ember Red", manufacturer_code: "AC-77") }

    it "searches the name and the code" do
      expect(described_class.search("bone")).to contain_exactly(white)
      expect(described_class.search("ac-7")).to contain_exactly(red)
      expect(described_class.search("%")).to be_empty
    end

    it "filters by owned (quantity above 0) and wishlist" do
      create(:paint_stock, paint: white, state: "owned", quantity: 2)
      create(:paint_stock, paint: red, state: "owned", quantity: 0)
      create(:paint_stock, paint: red, state: "wishlist")

      expect(described_class.by_state("owned")).to contain_exactly(white)
      expect(described_class.by_state("wishlist")).to contain_exactly(red)
    end
  end
end
