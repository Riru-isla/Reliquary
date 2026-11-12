# Proves endpoints never reach another account's records (00-foundation, business rules).
module CrossAccountHelpers
  # Each request is [verb, path] or [verb, path, params]; every one must answer 404.
  def expect_all_not_found(requests)
    requests.each do |verb, path, params|
      send(verb, path, params: params, as: :json)
      expect(response).to have_http_status(:not_found), "#{verb.upcase} #{path} answered #{response.status}"
      expect(json["error"]["code"]).to eq("not_found")
    end
  end
end

RSpec.configure do |config|
  config.include CrossAccountHelpers, type: :request
end
