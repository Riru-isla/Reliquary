require "rails_helper"

RSpec.describe Reliquary::DemoSeed do
  let(:output) { StringIO.new }

  def run
    described_class.new(output: output).run
  end

  it "creates the demo login and an invented collection that exercises the app" do
    account = run

    expect(User.find_by(email_address: "demo@example.com").authenticate("reliquary-demo")).to be_truthy
    expect(account.games.pluck(:name)).to contain_exactly("Ironvale Skirmish", "Starfall Tactics", "Hollow Crown")
    expect(account.factions.find_by(name: "Void Reavers").aliases).to eq([ "VR" ])
    expect(account.subfactions.count).to eq(5)
    expect(account.catalog_items.count).to eq(described_class::MODELS.size)
    expect(account.catalog_items.where(status: "reviewed").count).to eq(9)
    expect(account.catalog_items.stubs.pluck(:name)).to include("Unknown Sentry", "Steam Strider")
    expect(account.photos.count).to eq(9)
    expect(account.products.count).to eq(6)
    expect(account.catalog_items.find_by(name: "Cohort Pikeman").owned_total).to eq(15)
    expect(account.catalog_items.find_by(name: "Warden Archer").owned_total).to eq(6)
    expect(account.catalog_items.find_by(name: "Bell Ringer").owned_total).to eq(0)
    expect(account.audit_events.sole.reason).to eq("Traded to a friend")
    expect(account.tags.pluck(:name)).to contain_exactly("display", "converted", "skirmish")
    expect(output.string).to include("Demo collection created.", "Demo login: demo@example.com")
  end

  it "adds invented paints: owned, wishlisted, and one both owned and wishlisted" do
    account = run

    expect(account.paint_brands.pluck(:name)).to contain_exactly("Acme Paints", "Northwind Hobby", "Kestrel Colour")
    expect(account.paints.count).to eq(described_class::PAINTS.size)
    expect(account.paints.find_by!(name: "Parchment")).to have_attributes(range: nil, manufacturer_code: nil)
    expect(account.paints.by_state("owned").count).to eq(8)
    expect(account.paints.by_state("wishlist").count).to eq(5)
    expect(account.paints.by_state("owned").by_state("wishlist").pluck(:name)).to eq([ "Ember Red" ])
    expect(output.string).to include("Demo paints created.")
  end

  it "adds a started project with a scheme, recipes (one a mix) and some progress" do
    account = run
    project = account.painting_projects.find_by!(name: "Brass Legion starter")

    expect(project.status).to eq("started")
    expect(project.items.map { |item| [ item.catalog_item.name, item.quantity ] }).to eq([ [ "Cohort Pikeman", 10 ], [ "Cohort Marshal", 1 ] ])
    statuses = project.miniatures.map(&:status)
    expect([ statuses.count("done"), statuses.count("primed"), statuses.count("in_box") ]).to eq([ 2, 5, 4 ])
    expect(project.items.first.scheme.parts.map(&:name)).to eq([ "Cohort Pikeman", "Armour", "Cloak", "Base" ])
    expect(account.recipes.find_by!(name: "Brass armour").steps.last.mix_unit).to eq("drops")
    expect(account.notes.map { |note| [ note.subject_key, note.stage, note.paints.map(&:name) ] }).to contain_exactly(
      [ "miniature", "assembled", [] ], [ "kit", "wip", [ "Blood Glaze", "Parchment" ] ]
    )
    army = account.armies.find_by!(name: "Brass Legion")
    expect(army.projects).to eq([ project ])
    expect(army.palette_entries.map { |entry| entry.paint&.name || entry.label }).to eq([ "Parchment", "deep red" ])
    expect(output.string).to include("Demo project created.")
  end

  it "can run again without duplicating anything" do
    run
    expect { run }.not_to change { [ Account.count, User.count, CatalogItem.count, OwnedItem.count, Photo.count, Painting::Paint.count, Painting::Project.count ] }
    expect(output.string).to include("Demo collection already present", "Demo paints already present", "Demo project already present")
  end

  it "uses the existing demo account and login when they exist" do
    account = create(:account, name: "Demo collection")
    create(:user, account: account, email_address: "demo@example.com")

    expect(run).to eq(account)
    expect(account.users.count).to eq(1)
  end

  describe "#reset" do
    it "clears only the demo collection and seeds it again" do
      account = run
      clutter = create(:catalog_item, account: account, name: "E2E leftover")
      create(:owned_item, account: account, catalog_item: clutter)
      other = create(:catalog_item, name: "Someone else's model")

      described_class.new(output: output).reset

      expect(account.catalog_items.pluck(:name)).not_to include("E2E leftover")
      expect(account.catalog_items.count).to eq(described_class::MODELS.size)
      expect(account.paints.count).to eq(described_class::PAINTS.size)
      expect(account.painting_projects.count).to eq(1)
      expect(account.users.count).to eq(1)
      expect(other.reload).to be_persisted
      expect(output.string).to include("Demo collection cleared.")
    end

    it "seeds from scratch when there is no demo account yet" do
      described_class.new(output: output).reset

      expect(Account.find_by(name: "Demo collection").catalog_items.count).to eq(described_class::MODELS.size)
    end

    it "refuses to run in production" do
      allow(Rails.env).to receive(:local?).and_return(false)

      expect { described_class.new(output: output).reset }.to raise_error(RuntimeError, /only runs in development/)
    end
  end
end
