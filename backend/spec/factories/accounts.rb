FactoryBot.define do
  factory :account do
    sequence(:name) { |n| "Test collection #{n}" }
  end
end
