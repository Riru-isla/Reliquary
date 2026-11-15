module Painting
  # A kit in a project: a model × quantity, painted with one scheme. The quantity
  # creates individual miniatures, each with its own status (03-workbench, "Miniatures").
  class ProjectItem < ApplicationRecord
    self.table_name = "project_items"

    include AccountOwned
    include Photographable
    include Notable

    belongs_to :project, class_name: "Painting::Project", foreign_key: :painting_project_id, inverse_of: :items
    belongs_to :catalog_item
    belongs_to :scheme, class_name: "Painting::Scheme", optional: true, inverse_of: :project_items
    has_many :miniatures, -> { order(:position, :id) }, class_name: "Painting::Miniature",
                                                        inverse_of: :item, dependent: :destroy

    normalizes :name, with: ->(name) { name.squish.presence }
    validates :quantity, numericality: { only_integer: true, greater_than: 0 }
    validates_same_account :project, :catalog_item, :scheme
    validate :scheme_is_for_this_model

    before_validation { self.account ||= project&.account }
    after_create { add_miniatures!(quantity, update_quantity: false) }

    # Its own name ("Command group"), or its model's.
    def display_name
      name || catalog_item.name
    end

    # Adds miniatures named "#n" after the existing ones.
    def add_miniatures!(count, update_quantity: true)
      transaction do
        start = miniatures.maximum(:position).to_i
        count.times do |i|
          miniatures.create!(account: account, name: "##{start + i + 1}", position: start + i + 1)
        end
        update!(quantity: miniatures.count) if update_quantity
      end
    end

    # A kit can leave a project only while no work has been done on it.
    def removable?
      miniatures.all? { |miniature| miniature.status == "in_box" }
    end

    private
      def scheme_is_for_this_model
        errors.add(:scheme, :wrong_model) if scheme && scheme.catalog_item_id != catalog_item_id
      end
  end
end
