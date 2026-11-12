require "rails_helper"

RSpec.describe "Workbench models" do
  let(:account) { create(:account) }
  let(:model) { create(:catalog_item, account: account, name: "Outrider") }
  let(:scheme) { create(:scheme, account: account, catalog_item: model, name: "White Scars") }

  def paint(name, owned: 0)
    created = create(:paint, brand: create(:paint_brand, account: account), name: name)
    Painting::Stock.add_owned!(created, quantity: owned) if owned.positive?
    created
  end

  def recipe_with(*paints, name: "Recipe")
    recipe = create(:recipe, account: account, name: name)
    step = recipe.steps.create!(position: 1)
    paints.each_with_index { |p, i| step.step_paints.create!(paint: p, position: i) }
    recipe
  end

  describe Painting::Scheme do
    it "gets a root part named after the kit, and starts its own version family" do
      expect(scheme.parts.map(&:name)).to eq([ "Outrider" ])
      expect(scheme.root_part).to be_root
      expect(scheme.reload).to have_attributes(family_id: scheme.id, version_number: 1)
    end

    it "lists the paints its recipes use that I don't own" do
      white = paint("Corax White", owned: 1)
      wash = paint("Apothecary Wash")
      empty = paint("Old pot")
      Painting::Stock.add_owned!(empty, quantity: 0)
      scheme.root_part.children.create!(scheme: scheme, name: "Armour", recipe: recipe_with(white, wash, empty))
      recipe_with(paint("Unused elsewhere"))

      expect(scheme.missing_paints.pluck(:name)).to contain_exactly("Apothecary Wash", "Old pot")
    end

    it "can't be removed while kits or miniatures use it" do
      create(:project_item, project: create(:painting_project, account: account), catalog_item: model, scheme: scheme)

      expect(scheme.discard).to be(false)
      expect(scheme.errors.details[:base]).to include(error: :in_use)
      expect(create(:scheme, account: account, catalog_item: model).discard).to be(true)
    end
  end

  describe Painting::SchemePart do
    let(:root) { scheme.root_part }
    let(:rider) { root.children.create!(scheme: scheme, name: "Rider") }
    let(:armour) { rider.children.create!(scheme: scheme, name: "Armour") }

    it "keeps one root per scheme" do
      part = scheme.parts.new(name: "Second root")

      expect(part).not_to be_valid
      expect(part.errors.details[:parent]).to include(error: :blank)
    end

    it "refuses a parent from another scheme, itself, or its own descendant" do
      other = create(:scheme, account: account, catalog_item: model)
      expect(build_part(parent: other.root_part)).to have_error(:parent, :wrong_scheme)

      armour
      rider.parent = armour
      expect(rider).not_to be_valid
      expect(rider.errors.details[:parent]).to include(error: :cycle)
      rider.parent = rider
      expect(rider).not_to be_valid
    end

    it "moves a branch under another part, and deletes a part with its children" do
      bike = root.children.create!(scheme: scheme, name: "Bike")
      armour.update!(parent: bike)

      expect(bike.children).to eq([ armour ])
      expect { rider.destroy }.to change(Painting::SchemePart, :count).by(-1)
      expect { bike.destroy }.to change(Painting::SchemePart, :count).by(-2)
    end

    def build_part(**attributes)
      scheme.parts.new(name: "Part", **attributes).tap(&:valid?)
    end

    matcher :have_error do |field, code|
      match { |record| record.errors.details[field].include?(error: code) }
    end
  end

  describe Painting::PartPin do
    let(:rider) { scheme.root_part.children.create!(scheme: scheme, name: "Rider") }
    let(:photo) { create(:photo, account: account) }

    it "sits on a photo of the parent part, with normalized coordinates" do
      PhotoLink.create!(photo: photo, subject: scheme.root_part)

      pin = Painting::PartPin.create!(photo: photo, part: rider, x: 0.25, y: 0.75)
      expect(pin.account).to eq(account)
      expect(Painting::PartPin.new(photo: photo, part: rider, x: 0.5, y: 0.5)).not_to be_valid
      expect(Painting::PartPin.new(photo: photo, part: rider, x: 1.5, y: 0)).not_to be_valid
    end

    it "can't point to a part whose parent doesn't have that photo, or to the root" do
      pin = Painting::PartPin.new(photo: photo, part: rider, x: 0.5, y: 0.5)
      expect(pin).not_to be_valid
      expect(pin.errors.details[:photo]).to include(error: :not_on_parent)

      expect(Painting::PartPin.new(photo: photo, part: scheme.root_part, x: 0, y: 0)).not_to be_valid
    end
  end

  describe Painting::Recipe do
    it "searches by name and by the paints it uses" do
      flesh = recipe_with(paint("Rosy Pink"), name: "Horror flesh")
      recipe_with(paint("Coal Black"), name: "Cloak")

      expect(Painting::Recipe.search("horror")).to contain_exactly(flesh)
      expect(Painting::Recipe.search("rosy")).to contain_exactly(flesh)
      expect(flesh.paints.pluck(:name)).to eq([ "Rosy Pink" ])
    end

    it "only accepts known mix units and positive amounts" do
      step = create(:recipe, account: account).steps.create!
      expect(step.update(mix_unit: "spoons")).to be(false)
      expect(step.step_paints.new(paint: paint("X"), amount: 0)).not_to be_valid
    end

    it "can't be removed while a part uses it" do
      used = create(:recipe, account: account)
      scheme.root_part.update!(recipe: used)

      expect(used.discard).to be(false)
      expect(create(:recipe, account: account).discard).to be(true)
    end
  end

  describe Painting::ProjectItem do
    let(:project) { create(:painting_project, account: account) }

    it "creates one miniature per unit, named #1, #2…, and can add more" do
      item = create(:project_item, project: project, catalog_item: model, quantity: 3)
      expect(item.miniatures.map(&:name)).to eq(%w[#1 #2 #3])

      item.add_miniatures!(2)
      expect(item.reload.quantity).to eq(5)
      expect(item.miniatures.map(&:name).last).to eq("#5")
    end

    it "only uses a scheme made for its model" do
      item = build(:project_item, project: project, catalog_item: model, scheme: create(:scheme, account: account))

      expect(item).not_to be_valid
      expect(item.errors.details[:scheme]).to include(error: :wrong_model)
    end

    it "is removable only while all its miniatures are still in the box" do
      item = create(:project_item, project: project, catalog_item: model, quantity: 2)
      expect(item.removable?).to be(true)

      item.miniatures.first.change_status!("primed")
      expect(item.reload.removable?).to be(false)
    end
  end

  describe Painting::Miniature do
    let(:item) { create(:project_item, project: create(:painting_project, account: account), catalog_item: model, scheme: scheme) }
    let(:miniature) { item.miniatures.first }

    it "records every status change, and the finish date while done" do
      miniature.change_status!("primed")
      miniature.change_status!("primed")
      miniature.change_status!("done")
      expect(miniature.finished_at).to be_present

      miniature.change_status!("wip")
      expect(miniature.finished_at).to be_nil
      expect(miniature.status_changes.map { |c| [ c.from_status, c.to_status ] }).to eq([
        %w[in_box primed], %w[primed done], %w[done wip]
      ])
    end

    it "uses its kit's scheme unless it has its own, for the same model" do
      expect(miniature.effective_scheme).to eq(scheme)
      variant = create(:scheme, account: account, catalog_item: model, name: "Sergeant")
      miniature.update!(scheme: variant)
      expect(miniature.effective_scheme).to eq(variant)

      expect(miniature.update(scheme: create(:scheme, account: account))).to be(false)
      expect { miniature.change_status!("melted") }.to raise_error(ActiveRecord::RecordInvalid)
    end
  end

  describe Painting::Project do
    it "records start and finish dates when the status changes, keeping edited ones" do
      project = create(:painting_project, account: account)
      expect(project).to have_attributes(status: "planned", started_at: nil, last_activity_at: be_present)

      project.update!(status: "started")
      expect(project.started_at).to eq(Date.current)
      project.update!(started_at: Date.new(2026, 1, 1), status: "done")
      expect(project).to have_attributes(started_at: Date.new(2026, 1, 1), finished_at: Date.current)

      expect(build(:painting_project, status: "abandoned")).not_to be_valid
    end

    it "filters active (started) projects and sorts by recent activity" do
      old = create(:painting_project, account: account, status: "started", last_activity_at: 2.days.ago)
      fresh = create(:painting_project, account: account, status: "started")
      planned = create(:painting_project, account: account)
      old.touch_activity!

      expect(Painting::Project.by_status("active").recent_first).to eq([ old, fresh ])
      expect(Painting::Project.by_status("planned")).to eq([ planned ])
    end
  end
end
