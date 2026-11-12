require "rails_helper"

RSpec.describe Product do
  let(:account) { create(:account) }
  let(:box) { create(:product, account: account, name: "Champions of the Test") }
  let(:hero) { create(:catalog_item, account: account, name: "Hero") }
  let(:trooper) { create(:catalog_item, account: account, name: "Trooper") }

  before do
    create(:product_content, product: box, catalog_item: hero, quantity: 1)
    create(:product_content, product: box, catalog_item: trooper, quantity: 15)
  end

  describe "#acquire!" do
    it "creates one owned item per content line" do
      owned = box.acquire!(acquired_at: Date.new(2026, 11, 1))

      expect(owned.map { |o| [ o.catalog_item, o.quantity, o.product, o.acquired_at ] }).to contain_exactly(
        [ hero, 1, box, Date.new(2026, 11, 1) ], [ trooper, 15, box, Date.new(2026, 11, 1) ]
      )
    end

    it "is a snapshot: later changes to the box don't touch what I own" do
      owned = box.acquire!
      box.product_contents.find_by(catalog_item: trooper).update!(quantity: 5)

      expect(owned.find { |o| o.catalog_item == trooper }.reload.quantity).to eq(15)
    end

    it "refuses an empty box" do
      expect { create(:product, account: account).acquire! }.to raise_error(Product::EmptyBox)
    end
  end

  it "keeps one content line per model" do
    duplicate = build(:product_content, product: box, catalog_item: hero)

    expect(duplicate).not_to be_valid
    expect(duplicate.errors.details[:catalog_item_id]).to include(a_hash_including(error: :taken))
  end

  it "requires a positive whole quantity" do
    expect(build(:product_content, product: box, quantity: 0)).not_to be_valid
    expect(build(:product_content, product: box, quantity: 1.5)).not_to be_valid
  end

  it "only contains models of its own account" do
    content = build(:product_content, product: box, catalog_item: create(:catalog_item))

    expect(content).not_to be_valid
    expect(content.errors.details[:catalog_item]).to include(error: :other_account)
  end

  it "searches by name" do
    expect(described_class.search("champions")).to contain_exactly(box)
  end

  it "can be removed; purchases keep their origin" do
    owned = box.acquire!

    expect(box.discard).to be(true)
    expect(owned.first.reload.product).to eq(box)
  end
end
