# SimpleCov configuration (started from spec/rails_helper.rb).
# PLAN.md section 10: 100% line coverage, enforced on full runs and in CI
# (see the after(:suite) hook in spec/rails_helper.rb).
# Exclusions need a one-line reason here.
SimpleCov.configure do
  load_profile "rails"
  enable_coverage :branch # reported for information; the gate is on lines
end
