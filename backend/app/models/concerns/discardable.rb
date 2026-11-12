# Soft delete (PLAN.md principle 6): records get `discarded_at` instead of being deleted.
module Discardable
  extend ActiveSupport::Concern

  included do
    scope :kept, -> { where(discarded_at: nil) }
    scope :discarded, -> { where.not(discarded_at: nil) }
  end

  def discarded?
    discarded_at.present?
  end

  # Returns false (with errors) when a model's `discardable?` check refuses.
  def discard
    return false unless discardable?

    update_column(:discarded_at, Time.current)
    true
  end

  private
    # Override to block discarding records that are still in use.
    def discardable?
      true
    end
end
