FactoryBot.define do
  factory :paint_brand, class: "Painting::Brand" do
    account
    sequence(:name) { |n| "Test Brand #{n}" }
  end

  factory :paint_range, class: "Painting::PaintRange" do
    brand factory: :paint_brand
    account { brand.account }
    sequence(:name) { |n| "Test Range #{n}" }
  end

  factory :paint_type, class: "Painting::PaintType" do
    account
    sequence(:name) { |n| "Test Type #{n}" }
  end

  factory :paint, class: "Painting::Paint" do
    brand factory: :paint_brand
    account { brand.account }
    sequence(:name) { |n| "Test Paint #{n}" }
    sequence(:manufacturer_code) { |n| "TP-#{n}" }
  end

  factory :paint_stock, class: "Painting::Stock" do
    paint
    account { paint.account }
    state { "owned" }
    quantity { 1 }
  end
end
