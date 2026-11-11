require "rails_helper"

RSpec.describe "Unknown API paths" do
  it "returns the JSON not_found error, even without a session" do
    get "/api/v1/no-such-thing"

    expect(response).to have_http_status(:not_found)
    expect(json["error"]).to include("code" => "not_found")
  end
end
