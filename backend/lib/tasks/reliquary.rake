namespace :reliquary do
  desc "Create a login user (asks for the account name, email and password)"
  task create_user: :environment do
    Reliquary::UserCreator.new.run || exit(1)
  end

  desc "Development only: clear the demo account's collection and seed it again"
  task demo_reset: :environment do
    Reliquary::DemoSeed.new.reset
  end
end
