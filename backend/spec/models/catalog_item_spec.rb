require "rails_helper"

RSpec.describe CatalogItem do
  let(:account) { create(:account) }
  let(:game) { create(:game, account: account) }
  let(:faction) { create(:faction, game: game) }
  let(:subfaction) { create(:subfaction, faction: faction) }

  def link_photo(item)
    PhotoLink.create!(photo: create(:photo, account: account), subject: item)
  end

  it "starts as a manual stub with just a name" do
    item = create(:catalog_item, account: account, name: "  Logan   Grimnar ")

    expect(item).to have_attributes(name: "Logan Grimnar", status: "stub", created_via: "manual")
  end

  it "allows only known kinds" do
    expect(build(:catalog_item, kind: "infantry")).to be_valid
    expect(build(:catalog_item, kind: "dragon")).not_to be_valid
  end

  describe "game, faction and subfaction" do
    it "requires the faction to belong to the model's game" do
      other_game_faction = create(:faction, game: create(:game, account: account))
      item = build(:catalog_item, account: account, game: game, faction: other_game_faction)

      expect(item).not_to be_valid
      expect(item.errors.details[:faction]).to include(error: :wrong_game)
    end

    it "requires the subfaction to belong to the model's faction" do
      other = create(:subfaction, faction: create(:faction, game: game))
      item = build(:catalog_item, account: account, game: game, faction: faction, subfaction: other)

      expect(item).not_to be_valid
      expect(item.errors.details[:subfaction]).to include(error: :wrong_faction)
    end

    it "accepts a consistent hierarchy" do
      expect(build(:catalog_item, account: account, game: game, faction: faction, subfaction: subfaction)).to be_valid
    end

    it "rejects another account's game" do
      item = build(:catalog_item, account: account, game: create(:game))

      expect(item.errors.details[:game]).to be_empty
      expect(item).not_to be_valid
      expect(item.errors.details[:game]).to include(error: :other_account)
    end
  end

  describe "completeness" do
    it "lists what is missing: name, photo, game, faction" do
      expect(create(:catalog_item, account: account).missing_fields).to eq(%w[photo game faction])
      expect(build(:catalog_item, name: "").missing_fields).to eq(%w[name photo game faction])
    end

    it "uses preloaded photos when they are loaded" do
      item = create(:catalog_item, account: account, game: game, faction: faction)
      link_photo(item)

      expect(described_class.includes(:photos).find(item.id).missing_fields).to eq([])
    end

    it "promotes a stub to reviewed when an update completes it" do
      item = create(:catalog_item, account: account)
      link_photo(item)

      item.update!(game: game, faction: faction)

      expect(item).to have_attributes(status: "reviewed", reviewed_at: be_present)
    end

    it "promotes a stub when the last missing piece is a photo" do
      item = create(:catalog_item, account: account, game: game, faction: faction)
      link_photo(item)

      item.refresh_status!

      expect(item.reload.status).to eq("reviewed")
    end

    it "stays a stub while something is missing" do
      item = create(:catalog_item, account: account)
      item.update!(game: game, faction: faction)
      item.refresh_status!

      expect(item.reload.status).to eq("stub")
    end

    it "never goes back to stub on its own" do
      item = create(:catalog_item, account: account, status: "reviewed")

      item.update!(name: "Renamed")

      expect(item.status).to eq("reviewed")
    end
  end

  describe "search" do
    let!(:wolf) { create(:catalog_item, account: account, name: "Wolf Guard Terminator") }
    let!(:chaos) do
      csm = create(:faction, game: game, name: "Chaos Space Marines", aliases: [ "CSM" ])
      create(:catalog_item, account: account, name: "Chosen", game: game, faction: csm)
    end

    it "matches part of the name, ignoring case" do
      expect(described_class.search("guard term")).to contain_exactly(wolf)
    end

    it "matches the faction's name or an alias" do
      expect(described_class.search("chaos")).to contain_exactly(chaos)
      expect(described_class.search("csm")).to contain_exactly(chaos)
    end

    it "treats % and _ literally" do
      expect(described_class.search("%")).to be_empty
    end
  end

  it "filters by tag, and creates missing tags by name" do
    item = create(:catalog_item, account: account)
    create(:tag, account: account, name: "Kill-Team")

    item.update!(tag_names: [ "kill-team", " New tag ", "", "new TAG" ])

    expect(item.tags.map(&:name)).to eq([ "Kill-Team", "New tag" ])
    expect(account.tags.count).to eq(2)
    expect(described_class.tagged_with(item.tags.first.id)).to contain_exactly(item)
  end

  it "totals the owned quantity over kept purchases" do
    item = create(:catalog_item, account: account)
    create(:owned_item, account: account, catalog_item: item, quantity: 5)
    create(:owned_item, account: account, catalog_item: item, quantity: 2, discarded_at: Time.current)

    expect(item.owned_total).to eq(5)
  end

  it "can't be removed while owned" do
    item = create(:catalog_item, account: account)
    create(:owned_item, account: account, catalog_item: item)

    expect(item.discard).to be(false)
    expect(item.errors.details[:base]).to include(error: :in_use)
    expect(create(:catalog_item, account: account).discard).to be(true)
  end
end

RSpec.describe CatalogItem, "tag names on create" do
  it "work whatever the attribute order" do
    account = create(:account)

    item = account.catalog_items.create!(tag_names: [ "first" ], name: "Ordered differently")

    expect(item.reload.tags.map(&:name)).to eq([ "first" ])
  end
end
