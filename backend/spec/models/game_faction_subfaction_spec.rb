require "rails_helper"

RSpec.describe "Game, Faction and Subfaction" do
  let(:account) { create(:account) }
  let(:game) { create(:game, account: account, name: "Warhammer 40,000") }

  describe "names" do
    it "are unique per parent, ignoring case and spaces" do
      create(:faction, game: game, name: "Chaos Space Marines")
      duplicate = build(:faction, game: game, name: "  chaos   space marines ")

      expect(duplicate).not_to be_valid
      expect(duplicate.errors.details[:name]).to include(a_hash_including(error: :taken))
      expect(build(:faction, game: create(:game, account: account), name: "Chaos Space Marines")).to be_valid
    end

    it "can be reused once the old record is discarded" do
      old = create(:game, account: account, name: "Kill Team")
      old.discard

      expect(build(:game, account: account, name: "Kill Team")).to be_valid
    end

    it "is unique per account, not globally" do
      create(:game, account: account, name: "Infinity")

      expect(build(:game, name: "Infinity")).to be_valid
    end

    it "requires a name" do
      expect(build(:game, name: " ")).not_to be_valid
    end
  end

  it "cleans up aliases" do
    faction = create(:faction, game: game, aliases: [ " CSM ", "csm", "", "Chaos" ])

    expect(faction.aliases).to eq(%w[CSM Chaos])
  end

  it "only links records of the same account" do
    faction = build(:faction, game: game, account: create(:account))

    expect(faction).not_to be_valid
    expect(faction.errors.details[:game]).to include(error: :other_account)
  end

  describe "removal" do
    let(:faction) { create(:faction, game: game) }
    let(:subfaction) { create(:subfaction, faction: faction) }

    it "is a soft delete" do
      expect(subfaction.discard).to be(true)
      expect(subfaction.reload).to be_discarded
      expect(Subfaction.kept).not_to include(subfaction)
      expect(Subfaction.discarded).to include(subfaction)
    end

    it "is blocked while a game has factions, or a faction has subfactions" do
      subfaction

      expect(game.discard).to be(false)
      expect(game.errors.details[:base]).to include(error: :in_use)
      expect(faction.discard).to be(false)
    end

    it "is blocked while models use it" do
      create(:catalog_item, account: account, game: game, faction: faction, subfaction: subfaction)

      expect(subfaction.discard).to be(false)
      expect(subfaction.reload).not_to be_discarded
    end

    it "is allowed once nothing uses it" do
      subfaction.discard

      expect(faction.discard).to be(true)
      expect(game.discard).to be(true)
    end
  end

  it "lets a subfaction reach its game" do
    expect(create(:subfaction, faction: create(:faction, game: game)).game).to eq(game)
  end
end
