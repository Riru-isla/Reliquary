require "rails_helper"

RSpec.describe "Tags and photos" do
  it "keeps tag names unique per account, ignoring case" do
    tag = create(:tag, name: "Kill-Team")

    expect(build(:tag, account: tag.account, name: "kill-team")).not_to be_valid
    expect(build(:tag, name: "kill-team")).to be_valid
  end

  it "only tags records of the same account" do
    tagging = Tagging.new(tag: create(:tag), taggable: create(:catalog_item))

    expect(tagging).not_to be_valid
    expect(tagging.errors.details[:taggable]).to include(error: :other_account)
  end

  it "only accepts known photo stages" do
    expect(build(:photo, stage: "primed")).to be_valid
    expect(build(:photo, stage: "melted")).not_to be_valid
  end

  it "links a photo once per record, in position order" do
    item = create(:catalog_item)
    second = create(:photo, account: item.account)
    first = create(:photo, account: item.account)
    PhotoLink.create!(photo: second, subject: item, position: 2)
    PhotoLink.create!(photo: first, subject: item, position: 1)

    expect(item.photos).to eq([ first, second ])
    expect(PhotoLink.new(photo: first, subject: item)).not_to be_valid
  end

  it "doesn't let an account with data be destroyed" do
    account = create(:catalog_item).account

    expect(account.destroy).to be(false)
  end
end

RSpec.describe "Photo order when preloaded" do
  it "follows the link positions too" do
    item = create(:catalog_item)
    second = create(:photo, account: item.account)
    first = create(:photo, account: item.account)
    PhotoLink.create!(photo: second, subject: item, position: 2)
    PhotoLink.create!(photo: first, subject: item, position: 1)

    expect(CatalogItem.includes(:photos).find(item.id).photos).to eq([ first, second ])
  end
end
