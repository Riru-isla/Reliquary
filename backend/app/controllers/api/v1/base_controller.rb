module Api
  module V1
    # Base for every /api/v1 endpoint: authentication, account scoping,
    # error shape and pagination. Controllers reach data only through
    # Current.account.<association>.
    class BaseController < ApplicationController
      include ErrorRendering
      include Authentication
      include Paginated

      allow_unauthenticated_access only: :route_not_found

      def route_not_found
        render_error(:not_found, status: :not_found)
      end
    end
  end
end
