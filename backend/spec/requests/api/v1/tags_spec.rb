require "rails_helper"

RSpec.describe "Tags" do
  let(:user) { create(:user) }

  before { sign_in_as(user) }

  it "lists tags by name, filtered by prefix" do
    %w[kill-team Converted killzone].each { |name| create(:tag, account: user.account, name: name) }

    get "/api/v1/tags"
    expect(json["data"].pluck("name")).to eq(%w[Converted kill-team killzone])

    get "/api/v1/tags", params: { q: "KILL" }
    expect(json["data"].pluck("name")).to eq(%w[kill-team killzone])
  end

  it "creates and renames a tag" do
    post "/api/v1/tags", params: { tag: { name: "display" } }, as: :json
    expect(response).to have_http_status(:created)

    patch "/api/v1/tags/#{json['data']['id']}", params: { tag: { name: "Display piece" } }, as: :json
    expect(json["data"]["name"]).to eq("Display piece")
  end

  it "deletes only unused tags" do
    unused = create(:tag, account: user.account)
    used = create(:tag, account: user.account)
    create(:catalog_item, account: user.account).update!(tag_names: [ used.name ])

    delete "/api/v1/tags/#{used.id}"
    expect(json["error"]["code"]).to eq("in_use")

    delete "/api/v1/tags/#{unused.id}"
    expect(response).to have_http_status(:no_content)
    expect(user.account.tags).to eq([ used ])
  end

  it "never reaches another account's tags" do
    other = create(:tag)

    expect_all_not_found([
      [ :patch, "/api/v1/tags/#{other.id}", { tag: { name: "x" } } ],
      [ :delete, "/api/v1/tags/#{other.id}" ]
    ])
  end
end
