# Synthetic demo data only. Real users are created with `bin/rails reliquary:create_user`.
if Rails.env.development?
  account = Account.find_or_create_by!(name: "Demo collection")
  User.find_or_create_by!(email_address: "demo@example.com") do |user|
    user.account = account
    user.password = "reliquary-demo"
  end
  puts "Demo login: demo@example.com / reliquary-demo"
end
