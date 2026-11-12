module Api
  module V1
    class SessionsController < BaseController
      allow_unauthenticated_access only: :create
      rate_limit to: Rails.configuration.x.login_attempts_per_3_minutes, within: 3.minutes, only: :create,
                 with: -> { render_error(:rate_limited, status: :too_many_requests) }

      # POST /api/v1/session  { email_address, password }
      def create
        email_address, password = params.require(%i[email_address password])

        if (user = User.authenticate_by(email_address: email_address, password: password))
          start_new_session_for(user)
          render json: { data: MeSerializer.call(user) }, status: :created
        else
          render_error(:invalid_credentials, status: :unauthorized)
        end
      end

      # DELETE /api/v1/session
      def destroy
        terminate_session
        head :no_content
      end
    end
  end
end
