FactoryBot.define do
  factory :game do
    account
    sequence(:name) { |n| "Test Game #{n}" }
  end

  factory :faction do
    game
    account { game.account }
    sequence(:name) { |n| "Test Faction #{n}" }
  end

  factory :subfaction do
    faction
    account { faction.account }
    sequence(:name) { |n| "Test Subfaction #{n}" }
  end

  factory :tag do
    account
    sequence(:name) { |n| "tag-#{n}" }
  end

  factory :catalog_item do
    account
    sequence(:name) { |n| "Test Model #{n}" }

    trait :classified do
      game { association :game, account: account }
      faction { association :faction, game: game, account: account }
    end
  end

  factory :product do
    account
    sequence(:name) { |n| "Test Box #{n}" }
  end

  factory :product_content do
    product
    account { product.account }
    catalog_item { association :catalog_item, account: account }
    quantity { 1 }
  end

  factory :owned_item do
    account
    catalog_item { association :catalog_item, account: account }
    quantity { 1 }
    acquired_at { Date.new(2026, 1, 15) }
  end

  factory :photo do
    account
    after(:build) do |photo|
      photo.file.attach(io: Rails.root.join("spec/fixtures/files/mini.jpg").open, filename: "mini.jpg",
                        content_type: "image/jpeg")
    end
  end
end
