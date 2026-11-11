require "rails_helper"

# A test-only endpoint built on BaseController, following the rule every module
# uses: data is reached only through Current.account.<association>. Module 00
# has no domain tables yet, so it reads the account's users.
module Api
  module V1
    class ScopingProbesController < BaseController
      def index
        render_page(Current.account.users.order(:id), ->(user) { { id: user.id } })
      end

      def show
        render json: { data: { id: Current.account.users.find(params[:id]).id } }
      end

      def create
        Current.account.users.create!(email_address: params.require(:email_address), password: "too-short"[0, 3])
      end
    end
  end
end

RSpec.describe Api::V1::BaseController, type: :request do
  let(:account_a) { create(:account) }
  let(:account_b) { create(:account) }
  let(:user_a) { create(:user, account: account_a) }
  let(:user_b) { create(:user, account: account_b) }

  around do |example|
    with_routing do |routes|
      routes.draw do
        namespace(:api) { namespace(:v1) { resources :scoping_probes, only: %i[index show create] } }
        post "/api/v1/session", to: "api/v1/sessions#create"
      end
      example.run
    end
  end

  before { sign_in_as(user_a) }

  describe "account scoping" do
    it "reads records from the current account" do
      get "/api/v1/scoping_probes/#{user_a.id}"

      expect(response).to have_http_status(:ok)
      expect(json["data"]).to eq("id" => user_a.id)
    end

    it "can't read another account's records, even by id" do
      get "/api/v1/scoping_probes/#{user_b.id}"

      expect(response).to have_http_status(:not_found)
      expect(json["error"]).to include("code" => "not_found")
    end

    it "lists only the current account's records" do
      user_b
      create(:user, account: account_a)

      get "/api/v1/scoping_probes"

      expect(json["data"].pluck("id")).to match_array(account_a.users.ids)
      expect(json["data"].pluck("id")).not_to include(user_b.id)
    end
  end

  describe "pagination" do
    before { create_list(:user, 4, account: account_a) }

    it "returns data with page, per_page, total and next" do
      get "/api/v1/scoping_probes", params: { per_page: 2, page: 2 }

      expect(json["data"].size).to eq(2)
      expect(json["meta"]).to eq("page" => 2, "per_page" => 2, "total" => 5, "next" => 3)
    end

    it "caps per_page" do
      get "/api/v1/scoping_probes", params: { per_page: 10_000 }

      expect(json["meta"]["per_page"]).to eq(Paginated::MAX_PER_PAGE)
    end

    it "returns an empty page past the end" do
      get "/api/v1/scoping_probes", params: { page: 99 }

      expect(json["data"]).to eq([])
      expect(json["meta"]).to include("total" => 5, "next" => nil)
    end
  end

  describe "validation errors" do
    it "returns validation_failed with per-field error codes" do
      post "/api/v1/scoping_probes", params: { email_address: "not-an-email" }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(json["error"]["code"]).to eq("validation_failed")
      expect(json["error"]["details"]).to include(
        "email_address" => [ a_hash_including("error" => "invalid") ],
        "password" => [ a_hash_including("error" => "too_short") ]
      )
    end
  end
end
