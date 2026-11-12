# One error shape for the whole API: { error: { code, message, details } }.
# `code` is stable and translated by the frontend; `message` is an English
# hint for developers, never shown to the user as is.
module ErrorRendering
  extend ActiveSupport::Concern

  included do
    rescue_from ActiveRecord::RecordNotFound do
      render_error(:not_found, status: :not_found)
    end

    rescue_from ActiveRecord::RecordInvalid, ActiveRecord::RecordNotDestroyed do |error|
      render_validation_errors(error.record)
    end

    rescue_from ActionController::BadRequest do
      render_error(:bad_request, status: :bad_request)
    end

    rescue_from ActionController::ParameterMissing do |error|
      render_error(:bad_request, status: :bad_request, details: { param: error.param })
    end
  end

  private
    def render_error(code, status:, message: nil, details: {})
      render json: { error: { code: code.to_s, message: message || code.to_s.humanize, details: details } },
             status: status
    end

    # details: { field => [ { error: :blank }, ... ] }, so the frontend can translate each one.
    def render_validation_errors(record)
      render_error(:validation_failed, status: :unprocessable_content, details: record.errors.details)
    end
end
