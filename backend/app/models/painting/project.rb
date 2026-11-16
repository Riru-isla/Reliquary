module Painting
  # A named folder for a painting goal of any size ("Space Marines battlebox").
  # Its status is set by hand only (03-workbench, "Decisions on screens").
  class Project < ApplicationRecord
    self.table_name = "painting_projects"

    include AccountOwned
    include Discardable
    include Taggable
    include Photographable
    include Notable

    STATUSES = %w[planned started done].freeze

    has_many :items, -> { order(:position, :id) }, class_name: "Painting::ProjectItem",
                                                   foreign_key: :painting_project_id, inverse_of: :project, dependent: :destroy
    has_many :miniatures, through: :items
    belongs_to :cover_photo, class_name: "Photo", optional: true
    belongs_to :army, class_name: "Painting::Army", optional: true, inverse_of: :projects

    normalizes :name, with: ->(name) { name.squish }
    validates :name, presence: true
    validates :status, inclusion: { in: STATUSES }
    validates_same_account :cover_photo, :army

    before_validation { self.last_activity_at ||= Time.current }
    before_save :record_dates

    scope :by_status, ->(status) { status == "active" ? where(status: "started") : where(status: status) }
    scope :recent_first, -> { order(last_activity_at: :desc, id: :desc) }

    def touch_activity!
      update_column(:last_activity_at, Time.current)
    end

    private
      # The start date is recorded when the project starts, and the finish date when
      # it's done; both stay editable (03-workbench, "Open questions").
      def record_dates
        self.started_at ||= Date.current if status_changed? && status.in?(%w[started done])
        self.finished_at ||= Date.current if status_changed? && status == "done"
      end
  end
end
