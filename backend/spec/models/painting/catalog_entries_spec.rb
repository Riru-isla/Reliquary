require "rails_helper"

RSpec.describe "Paint brands, ranges and types" do
  let(:account) { create(:account) }

  it "keeps names unique per account (brands, types) or per brand (ranges), ignoring case" do
    brand = create(:paint_brand, account: account, name: "Acme Paints")
    create(:paint_type, account: account, name: "Shade")
    create(:paint_range, brand: brand, name: "Core")

    expect(build(:paint_brand, account: account, name: "acme  paints")).not_to be_valid
    expect(build(:paint_type, account: account, name: "SHADE")).not_to be_valid
    expect(build(:paint_range, brand: brand, name: "core")).not_to be_valid
    expect(build(:paint_range, brand: create(:paint_brand, account: account), name: "Core")).to be_valid
    expect(build(:paint_brand, name: "Acme Paints")).to be_valid
  end

  it "can't be removed while in use" do
    brand = create(:paint_brand, account: account)
    range = create(:paint_range, brand: brand)
    type = create(:paint_type, account: account)
    paint = create(:paint, brand: brand, range: range, type: type)

    [ brand, range, type ].each do |entry|
      expect(entry.discard).to be(false)
      expect(entry.errors.details[:base]).to include(error: :in_use)
    end

    paint.discard
    expect([ type.discard, range.discard, brand.discard ]).to eq([ true, true, true ])
  end

  it "lets an empty brand go, and a range only within its own account" do
    expect(create(:paint_brand).discard).to be(true)
    expect(build(:paint_range, brand: create(:paint_brand), account: account)).not_to be_valid
  end
end
