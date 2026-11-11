module Api
  module V1
    class MeController < BaseController
      # GET /api/v1/me
      def show
        render json: { data: MeSerializer.call(Current.user) }
      end
    end
  end
end
