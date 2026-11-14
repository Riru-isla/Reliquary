require "rails_helper"

RSpec.describe "Attention (the bell)" do
  let(:user) { create(:user) }
  let(:account) { user.account }

  before { sign_in_as(user) }

  it "lists my stub models, newest first, with what each one is missing" do
    older = create(:catalog_item, account: account, name: "Dragon rider", created_at: 2.days.ago)
    newer = create(:catalog_item, :classified, account: account, name: "Farseer", created_at: 1.hour.ago)
    reviewed = create(:catalog_item, :classified, account: account)
    reviewed.update!(status: "reviewed", reviewed_at: Time.current)
    create(:catalog_item, account: account).discard
    create(:catalog_item) # another account's stub

    get "/api/v1/attention"

    expect(response).to have_http_status(:ok)
    expect(json["data"]).to eq(
      "total" => 2,
      "sections" => [ {
        "key" => "models", "total" => 2,
        "items" => [
          { "id" => newer.id, "name" => "Farseer", "missing_fields" => [ "photo" ] },
          { "id" => older.id, "name" => "Dragon rider", "missing_fields" => %w[photo game faction] }
        ]
      } ]
    )
  end

  it "lists up to #{Attention::LIMIT} entries per section but counts them all" do
    create_list(:catalog_item, Attention::LIMIT + 2, account: account)

    get "/api/v1/attention"

    section = json["data"]["sections"].first
    expect(section["items"].size).to eq(Attention::LIMIT)
    expect(section["total"]).to eq(Attention::LIMIT + 2)
    expect(json["data"]["total"]).to eq(Attention::LIMIT + 2)
  end

  it "is empty when nothing needs attention" do
    get "/api/v1/attention"

    expect(json["data"]).to eq("total" => 0, "sections" => [ { "key" => "models", "total" => 0, "items" => [] } ])
  end

  it "needs a session" do
    delete "/api/v1/session"
    get "/api/v1/attention"

    expect(response).to have_http_status(:unauthorized)
  end
end
