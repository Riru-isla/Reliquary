module Reliquary
  # A small, made-up collection for the demo account, so the app can be used and
  # tested with realistic-looking data. Every name is invented (PLAN.md: synthetic
  # data only). Real accounts always start empty (01-collection, decision 7).
  #
  # Safe to run again: it does nothing when the demo collection already exists.
  class DemoSeed
    ACCOUNT_NAME = "Demo collection".freeze
    EMAIL = "demo@example.com".freeze
    PASSWORD = "reliquary-demo".freeze
    MARKER_GAME = "Ironvale Skirmish".freeze

    GAMES = {
      "Ironvale Skirmish" => {
        aliases: [ "IVS" ],
        factions: {
          "Brass Legion" => { aliases: [ "BL" ], subfactions: [ "Third Cohort", "Gearwrights" ] },
          "Moss Wardens" => { aliases: [], subfactions: [ "Thornguard" ] }
        }
      },
      "Starfall Tactics" => {
        aliases: [ "SFT" ],
        factions: {
          "Orbital Concord" => { aliases: [ "OC" ], subfactions: [ "Vanguard Fleet" ] },
          "Void Reavers" => { aliases: [ "VR" ], subfactions: [] }
        }
      },
      "Hollow Crown" => {
        aliases: [],
        factions: {
          "Ember Court" => { aliases: [], subfactions: [] },
          "Grave Choir" => { aliases: [], subfactions: [ "Bell Ringers" ] }
        }
      }
    }.freeze

    # name => [kind, game, faction, subfaction, tags, photo color (nil: no photo)]
    MODELS = {
      "Cohort Marshal" => [ "character", "Ironvale Skirmish", "Brass Legion", "Third Cohort", [ "display" ], [ 196, 140, 60 ] ],
      "Cohort Pikeman" => [ "infantry", "Ironvale Skirmish", "Brass Legion", "Third Cohort", [], [ 170, 120, 70 ] ],
      "Gearwright Engineer" => [ "infantry", "Ironvale Skirmish", "Brass Legion", "Gearwrights", [ "converted" ], [ 150, 110, 90 ] ],
      "Steam Strider" => [ "vehicle", "Ironvale Skirmish", "Brass Legion", nil, [], nil ],
      "Warden Archer" => [ "infantry", "Ironvale Skirmish", "Moss Wardens", "Thornguard", [], [ 80, 130, 70 ] ],
      "Elder Treant" => [ "monster", "Ironvale Skirmish", "Moss Wardens", nil, [ "display" ], [ 60, 110, 60 ] ],
      "Concord Trooper" => [ "infantry", "Starfall Tactics", "Orbital Concord", "Vanguard Fleet", [ "skirmish" ], [ 70, 110, 170 ] ],
      "Concord Captain" => [ "character", "Starfall Tactics", "Orbital Concord", "Vanguard Fleet", [ "skirmish" ], nil ],
      "Reaver Raider" => [ "infantry", "Starfall Tactics", "Void Reavers", nil, [ "skirmish" ], [ 130, 60, 150 ] ],
      "Reaver Skiff" => [ "vehicle", "Starfall Tactics", "Void Reavers", nil, [], nil ],
      "Ember Knight" => [ "cavalry", "Hollow Crown", "Ember Court", nil, [], [ 190, 70, 50 ] ],
      "Ember Standard Bearer" => [ "infantry", "Hollow Crown", "Ember Court", nil, [], [ 200, 90, 60 ] ],
      "Bell Ringer" => [ "infantry", "Hollow Crown", "Grave Choir", "Bell Ringers", [], nil ],
      # Stubs: names only, the way the box editor and the assistant create them.
      "Unknown Sentry" => [ nil, nil, nil, nil, [], nil ],
      "Ruined Watchtower" => [ "terrain", nil, nil, nil, [], nil ]
    }.freeze

    # name => [contents, acquired_on (nil: not bought yet)]
    BOXES = {
      "Brass Legion Starter" => [ { "Cohort Marshal" => 1, "Cohort Pikeman" => 10, "Gearwright Engineer" => 2 }, "2026-03-14" ],
      "Moss Wardens Patrol" => [ { "Warden Archer" => 8, "Elder Treant" => 1 }, "2026-05-02" ],
      "Starfall Boarding Action" => [ { "Concord Trooper" => 6, "Concord Captain" => 1, "Reaver Raider" => 6 }, "2026-08-21" ],
      "Ember Court Lance" => [ { "Ember Knight" => 3, "Ember Standard Bearer" => 1 }, "2026-10-05" ],
      "Ruins of the Sentry" => [ { "Unknown Sentry" => 2, "Ruined Watchtower" => 1 }, "2026-10-30" ],
      "Grave Choir Chapel" => [ { "Bell Ringer" => 5 }, nil ]
    }.freeze

    # Paint Vault (module 02): invented brands and paints.
    # [brand, range (nil: none), type, code, name, hex, owned quantity (0: catalog only), wishlist?]
    PAINT_MARKER_BRAND = "Acme Paints".freeze
    PAINTS = [
      [ "Acme Paints", "Core", "Base", "AC-001", "Bone White", "#EDE6D6", 2, false ],
      [ "Acme Paints", "Core", "Base", "AC-002", "Coal Black", "#1C1C1E", 1, false ],
      [ "Acme Paints", "Core", "Layer", "AC-014", "Ember Red", "#C0392B", 1, true ],
      [ "Acme Paints", "Core", "Layer", "AC-015", "Moss Green", "#4E7D3A", 0, true ],
      [ "Acme Paints", "Core", "Layer", "AC-021", "Sky Blue", "#5DADE2", 1, false ],
      [ "Acme Paints", "Wash", "Shade", "AC-102", "Umber Wash", "#5B4636", 3, false ],
      [ "Acme Paints", "Wash", "Shade", "AC-105", "Night Wash", "#22303F", 0, true ],
      [ "Northwind Hobby", "Metallics", "Metallic", "NW-55", "Old Brass", "#B5A642", 1, false ],
      [ "Northwind Hobby", "Metallics", "Metallic", "NW-56", "Gunmetal", "#5E6366", 0, true ],
      [ "Northwind Hobby", "Air", "Base", "NWA-10", "Ivory Air", "#F3EEDB", 1, false ],
      [ "Northwind Hobby", "Air", "Contrast", "NWA-31", "Blood Glaze", "#8E1B1B", 0, false ],
      [ "Kestrel Colour", nil, "Primer", "KC-P1", "Grey Primer", "#8A8D8F", 1, false ],
      [ "Kestrel Colour", nil, "Layer", nil, "Parchment", "#E8D9B5", 0, true ]
    ].freeze

    # Workbench (module 03): one started project with a scheme and recipes.
    PROJECT_NAME = "Brass Legion starter".freeze

    def initialize(output: $stdout)
      @output = output
    end

    # Returns the demo account. Creates the login, then the collection if missing.
    def run
      account = Account.find_or_create_by!(name: ACCOUNT_NAME)
      User.find_or_create_by!(email_address: EMAIL) do |user|
        user.account = account
        user.password = PASSWORD
      end

      if account.games.exists?(name: MARKER_GAME)
        say "Demo collection already present, nothing to add."
      else
        ActiveRecord::Base.transaction { seed_collection(account) }
        say "Demo collection created."
      end
      if account.paint_brands.exists?(name: PAINT_MARKER_BRAND)
        say "Demo paints already present, nothing to add."
      else
        ActiveRecord::Base.transaction { seed_paints(account) }
        say "Demo paints created."
      end
      if account.painting_projects.exists?(name: PROJECT_NAME)
        say "Demo project already present, nothing to add."
      else
        ActiveRecord::Base.transaction { seed_workbench(account) }
        say "Demo project created."
      end
      say "Demo login: #{EMAIL} / #{PASSWORD}"
      account
    end

    # Development only: deletes the demo account's collection (never its login, never
    # other accounts) and seeds it again. For when test runs have cluttered it.
    def reset
      raise "The demo reset only runs in development or test" unless Rails.env.local?

      account = Account.find_by(name: ACCOUNT_NAME)
      clear(account) if account
      run
    end

    private
      attr_reader :output

      # Children before parents, so foreign keys are never violated. Plain queries:
      # `account.<association>.delete_all` would nullify account_id instead.
      CLEAR_ORDER = [ Painting::NotePaint, Painting::Note, Painting::MiniatureStatusChange, Painting::Miniature, Painting::ProjectItem, Painting::Project,
                      Painting::ArmyPaletteEntry, Painting::Army,
                      Painting::PartPin, AuditEvent, PhotoLink, Photo, Tagging, Tag,
                      Painting::SchemePart, Painting::Scheme, Painting::RecipeStepPaint, Painting::RecipeStep, Painting::Recipe,
                      OwnedItem, ProductContent, Product, CatalogItem, Subfaction, Faction, Game,
                      Painting::Stock, Painting::Import, Painting::Paint, Painting::PaintType,
                      Painting::PaintRange, Painting::Brand ].freeze

      def clear(account)
        ActiveRecord::Base.transaction do
          Photo.where(account: account).find_each { |photo| photo.file.purge }
          CLEAR_ORDER.each { |model| model.where(account: account).delete_all }
        end
        say "Demo collection cleared."
      end

      def say(message)
        output.puts(message)
      end

      def seed_collection(account)
        hierarchy = seed_hierarchy(account)
        models = seed_models(account, hierarchy)
        seed_boxes(account, models)
        seed_loose_purchases(account, models)
      end

      def seed_hierarchy(account)
        GAMES.each_with_object({}) do |(game_name, game_data), index|
          game = account.games.create!(name: game_name, aliases: game_data[:aliases])
          index[game_name] = game
          game_data[:factions].each do |faction_name, faction_data|
            faction = game.factions.create!(account: account, name: faction_name, aliases: faction_data[:aliases])
            index[faction_name] = faction
            faction_data[:subfactions].each do |subfaction_name|
              index[subfaction_name] = faction.subfactions.create!(account: account, name: subfaction_name)
            end
          end
        end
      end

      def seed_models(account, hierarchy)
        MODELS.to_h do |name, (kind, game, faction, subfaction, tags, color)|
          item = account.catalog_items.create!(name: name, kind: kind, game: hierarchy[game],
                                               faction: hierarchy[faction], subfaction: hierarchy[subfaction],
                                               tag_names: tags)
          add_photo(account, item, color) if color
          [ name, item ]
        end
      end

      def seed_boxes(account, models)
        BOXES.each do |name, (contents, acquired_on)|
          box = account.products.create!(name: name)
          contents.each { |model, quantity| box.product_contents.create!(catalog_item: models.fetch(model), quantity: quantity) }
          box.acquire!(acquired_at: Date.parse(acquired_on)) if acquired_on
        end
      end

      def seed_loose_purchases(account, models)
        account.owned_items.create!(catalog_item: models.fetch("Cohort Pikeman"), quantity: 5,
                                    acquired_at: Date.new(2026, 6, 9), notes: "Swap meet bundle")
        account.owned_items.create!(catalog_item: models.fetch("Reaver Skiff"), quantity: 1,
                                    acquired_at: Date.new(2026, 9, 12), notes: "Gift")
        # A partial removal, so the audit log has something in it.
        archers = models.fetch("Warden Archer").owned_items.kept.first
        archers.remove!(quantity: 2, reason: "Traded to a friend")
      end

      def seed_paints(account)
        brands = Hash.new { |hash, name| hash[name] = account.paint_brands.create!(name: name) }
        types = Hash.new { |hash, name| hash[name] = account.paint_types.create!(name: name) }
        ranges = {}
        PAINTS.each do |brand_name, range_name, type_name, code, name, hex, owned, wishlist|
          brand = brands[brand_name]
          range = range_name && (ranges[[ brand_name, range_name ]] ||= brand.ranges.create!(account: account, name: range_name))
          paint = account.paints.create!(brand: brand, range: range, type: types[type_name],
                                         manufacturer_code: code, name: name, hex: hex)
          Painting::Stock.add_owned!(paint, quantity: owned) if owned.positive?
          Painting::Stock.add_to_wishlist!(paint) if wishlist
        end
      end

      def seed_workbench(account)
        paint = ->(name) { account.paints.find_by!(name: name) }
        recipe = lambda do |name, steps|
          account.recipes.create!(name: name).tap do |created|
            Painting::RecipeStepsReplacement.new(created, steps).call
          end
        end

        brass = recipe.("Brass armour", [
          { description: "Base", paints: [ { paint_id: paint.("Old Brass").id } ] },
          { description: "Shade", paints: [ { paint_id: paint.("Umber Wash").id } ] },
          { description: "Highlight mix", mix_unit: "drops",
            paints: [ { paint_id: paint.("Old Brass").id, amount: 2 }, { paint_id: paint.("Bone White").id, amount: 1 } ] }
        ])
        cloak = recipe.("Ember cloak", [
          { description: "Base", paints: [ { paint_id: paint.("Ember Red").id } ] },
          { description: "Recess shade", paints: [ { paint_id: paint.("Night Wash").id } ] }
        ])
        ground = recipe.("Muddy ground", [
          { paints: [ { paint_id: paint.("Coal Black").id } ] },
          { description: "Drybrush", paints: [ { paint_id: paint.("Parchment").id } ] }
        ])

        pikeman = account.catalog_items.find_by!(name: "Cohort Pikeman")
        scheme = account.schemes.create!(catalog_item: pikeman, name: "Third Cohort colours")
        root = scheme.root_part
        { "Armour" => brass, "Cloak" => cloak, "Base" => ground }.each.with_index(1) do |(name, used), position|
          scheme.parts.create!(account: account, parent: root, name: name, recipe: used, position: position)
        end

        project = account.painting_projects.create!(name: PROJECT_NAME, status: "started", started_at: Date.new(2026, 10, 1),
                                                    notes: "Ten pikemen and their marshal.")
        pikemen = project.items.create!(account: account, catalog_item: pikeman, quantity: 10, scheme: scheme, position: 1)
        project.items.create!(account: account, catalog_item: account.catalog_items.find_by!(name: "Cohort Marshal"),
                              quantity: 1, position: 2)
        pikemen.miniatures.first.update!(name: "Sergeant")
        pikemen.miniatures.first(2).each { |miniature| miniature.change_status!("done") }
        pikemen.miniatures.offset(2).limit(5).each { |miniature| miniature.change_status!("primed") }

        # An army (03c) around the project, with its idea and palette.
        army = account.armies.create!(
          name: "Brass Legion", concept: "Brass and deep red across every cohort; bases in muddy ochre.",
          palette: [ { paint_id: paint.("Parchment").id, role: "highlights" }, { label: "deep red", role: "cloaks" } ]
        )
        project.update!(army: army)

        # Notes (03b-1): a build choice on the Sergeant, a painting trial on the kit.
        sergeant = pikemen.miniatures.first
        account.notes.create!(subject: sergeant, stage: "assembled",
                              body: "Crested helmet (head 12) and the long sword from sprue B #7, instead of a pike.")
        account.notes.create!(subject: pikemen, stage: "wip",
                              body: "Cloak: Blood Glaze over a Parchment base, two thin coats. Too pink on #3, fine on the rest.",
                              paint_ids: [ paint.("Blood Glaze").id, paint.("Parchment").id ])
      end

      # A plain colored placeholder, stored through the normal upload path.
      def add_photo(account, item, color)
        file = Tempfile.new([ "demo", ".jpg" ], binmode: true)
        image = (Vips::Image.black(480, 480) + color).cast(:uchar)
        file.write(image.write_to_buffer(".jpg"))
        file.rewind
        upload = ActionDispatch::Http::UploadedFile.new(tempfile: file, type: "image/jpeg", filename: "demo.jpg")
        PhotoUpload.new(account: account, subject: item, file: upload).call
      ensure
        file&.close!
      end
  end
end
