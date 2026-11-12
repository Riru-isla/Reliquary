require "rails_helper"
require "rake"

RSpec.describe "rake reliquary:create_user" do
  before(:all) { Rails.application.load_tasks if Rake::Task.tasks.empty? }

  let(:task) { Rake::Task["reliquary:create_user"] }

  after { task.reenable }

  it "runs the user creator" do
    creator = instance_double(Reliquary::UserCreator, run: build(:user))
    allow(Reliquary::UserCreator).to receive(:new).and_return(creator)

    task.invoke

    expect(creator).to have_received(:run)
  end

  it "exits with an error when the user could not be created" do
    allow(Reliquary::UserCreator).to receive(:new).and_return(instance_double(Reliquary::UserCreator, run: nil))

    expect { task.invoke }.to raise_error(SystemExit) { |error| expect(error.status).to eq(1) }
  end

  it "has a demo reset task" do
    seed = instance_double(Reliquary::DemoSeed, reset: nil)
    allow(Reliquary::DemoSeed).to receive(:new).and_return(seed)

    Rake::Task["reliquary:demo_reset"].invoke

    expect(seed).to have_received(:reset)
  end
end
