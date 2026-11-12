# Synthetic demo data only, and only in development: the "Demo collection" account
# with an invented collection (lib/reliquary/demo_seed.rb). Safe to run again.
# Real users are created with `bin/rails reliquary:create_user` and start empty.
Reliquary::DemoSeed.new.run if Rails.env.development?
