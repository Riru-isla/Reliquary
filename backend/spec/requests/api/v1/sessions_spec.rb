require "rails_helper"

RSpec.describe "Sessions" do
  let!(:user) { create(:user, email_address: "painter@example.com") }

  describe "POST /api/v1/session" do
    it "logs in and sets an HttpOnly, SameSite=Lax session cookie" do
      post "/api/v1/session", params: { email_address: "Painter@example.com", password: "brush-and-paint" }, as: :json

      expect(response).to have_http_status(:created)
      expect(json["data"]).to include("email_address" => "painter@example.com")
      expect(json["data"]["account"]).to eq("id" => user.account.id, "name" => user.account.name)

      cookie = response.headers["Set-Cookie"]
      expect(cookie).to include("session_id=", "httponly").and(match(/samesite=lax/i))
      expect(user.sessions.count).to eq(1)
    end

    it "rejects a wrong password with an error code" do
      post "/api/v1/session", params: { email_address: user.email_address, password: "wrong-password" }, as: :json

      expect(response).to have_http_status(:unauthorized)
      expect(json["error"]).to include("code" => "invalid_credentials")
      expect(response.headers["Set-Cookie"]).to be_nil
    end

    it "rejects a request without a password" do
      post "/api/v1/session", params: { email_address: user.email_address }, as: :json

      expect(response).to have_http_status(:bad_request)
      expect(json["error"]).to include("code" => "bad_request", "details" => { "param" => "password" })
    end

    it "is rate limited" do
      allow(Rails.cache).to receive(:increment).and_return(11)

      post "/api/v1/session", params: { email_address: user.email_address, password: "brush-and-paint" }, as: :json

      expect(response).to have_http_status(:too_many_requests)
      expect(json["error"]).to include("code" => "rate_limited")
    end
  end

  describe "DELETE /api/v1/session" do
    it "logs out and ends the session" do
      sign_in_as(user)

      delete "/api/v1/session"

      expect(response).to have_http_status(:no_content)
      expect(user.sessions.count).to eq(0)

      get "/api/v1/me"
      expect(response).to have_http_status(:unauthorized)
    end

    it "requires a session" do
      delete "/api/v1/session"

      expect(response).to have_http_status(:unauthorized)
      expect(json["error"]).to include("code" => "unauthenticated")
    end
  end
end
