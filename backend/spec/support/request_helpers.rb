module RequestHelpers
  def json
    response.parsed_body
  end

  # Logs in through the real endpoint, so the session cookie is set like in the browser.
  def sign_in_as(user, password: "brush-and-paint")
    post "/api/v1/session", params: { email_address: user.email_address, password: password }, as: :json
    expect(response).to have_http_status(:created)
  end
end

RSpec.configure do |config|
  config.include RequestHelpers, type: :request
end
