module Painting
  # One miniature in a kit, with its own status, history and photos. It can be
  # renamed ("Sergeant") and use a different scheme than its kit.
  class Miniature < ApplicationRecord
    self.table_name = "project_miniatures"

    include AccountOwned
    include Photographable
    include Notable

    belongs_to :item, class_name: "Painting::ProjectItem", foreign_key: :project_item_id, inverse_of: :miniatures
    belongs_to :scheme, class_name: "Painting::Scheme", optional: true, inverse_of: :miniatures
    has_many :status_changes, -> { order(:changed_at, :id) }, class_name: "Painting::MiniatureStatusChange",
                                                              foreign_key: :project_miniature_id, inverse_of: :miniature,
                                                              dependent: :destroy

    normalizes :name, with: ->(name) { name.squish }
    validates :name, presence: true
    validates :status, inclusion: { in: MINIATURE_STATUSES }
    validates_same_account :item, :scheme
    validate :scheme_is_for_this_model

    before_validation { self.account ||= item&.account }

    def effective_scheme
      scheme || item.scheme
    end

    # Records the change in the history; `finished_at` follows the done status.
    def change_status!(new_status)
      return if new_status == status

      transaction do
        previous = status
        update!(status: new_status, finished_at: new_status == "done" ? Time.current : nil)
        status_changes.create!(account: account, from_status: previous, to_status: new_status, changed_at: Time.current)
      end
    end

    private
      def scheme_is_for_this_model
        errors.add(:scheme, :wrong_model) if scheme && item && scheme.catalog_item_id != item.catalog_item_id
      end
  end
end
