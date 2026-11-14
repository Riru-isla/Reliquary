module Api
  module V1
    # GET /attention: what needs my attention, for the bell in the navigation.
    class AttentionController < BaseController
      def show
        render json: { data: Attention.new(Current.account).call }
      end
    end
  end
end
