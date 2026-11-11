FactoryBot.define do
  factory :user do
    account
    sequence(:email_address) { |n| "painter#{n}@example.com" }
    password { "brush-and-paint" }
  end
end
