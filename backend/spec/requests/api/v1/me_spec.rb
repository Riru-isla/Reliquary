require "rails_helper"

RSpec.describe "GET /api/v1/me" do
  it "returns the logged-in user and account" do
    user = create(:user)
    sign_in_as(user)

    get "/api/v1/me"

    expect(response).to have_http_status(:ok)
    expect(json["data"]).to eq(
      "id" => user.id, "email_address" => user.email_address,
      "account" => { "id" => user.account.id, "name" => user.account.name }
    )
  end

  it "returns 401 without a session" do
    get "/api/v1/me"

    expect(response).to have_http_status(:unauthorized)
    expect(json).to eq("error" => { "code" => "unauthenticated", "message" => "Unauthenticated", "details" => {} })
  end

  it "returns 401 with a cookie for a session that no longer exists" do
    user = create(:user)
    sign_in_as(user)
    user.sessions.destroy_all

    get "/api/v1/me"

    expect(response).to have_http_status(:unauthorized)
  end
end
