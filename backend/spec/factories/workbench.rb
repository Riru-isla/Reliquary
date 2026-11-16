FactoryBot.define do
  factory :recipe, class: "Painting::Recipe" do
    account
    sequence(:name) { |n| "Test Recipe #{n}" }
  end

  factory :scheme, class: "Painting::Scheme" do
    account
    catalog_item { association :catalog_item, account: account }
    sequence(:name) { |n| "Test Scheme #{n}" }
  end

  factory :painting_project, class: "Painting::Project" do
    account
    sequence(:name) { |n| "Test Project #{n}" }
  end

  factory :project_item, class: "Painting::ProjectItem" do
    project factory: :painting_project
    account { project.account }
    catalog_item { association :catalog_item, account: account }
    quantity { 1 }
  end
end

FactoryBot.define do
  factory :army_record, class: "Painting::Army" do
    account
    sequence(:name) { |n| "Test Army #{n}" }
  end
end
