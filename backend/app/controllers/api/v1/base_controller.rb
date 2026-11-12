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

      private
        def render_data(record, serializer, status: :ok)
          render json: { data: serializer.call(record) }, status: status
        end

        # Soft delete; records still in use answer 422 `in_use`.
        def discard_record(record)
          if record.discard
            head :no_content
          else
            render_error(:in_use, status: :unprocessable_content, details: record.errors.details)
          end
        end
    end
  end
end
