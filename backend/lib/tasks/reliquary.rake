namespace :reliquary do
  desc "Create a login user (asks for the account name, email and password)"
  task create_user: :environment do
    Reliquary::UserCreator.new.run || exit(1)
  end
end
