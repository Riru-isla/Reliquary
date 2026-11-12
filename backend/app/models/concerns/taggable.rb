# Shared, account-wide tags. `tag_names = [...]` creates missing tags by name.
module Taggable
  extend ActiveSupport::Concern

  included do
    has_many :taggings, as: :taggable, dependent: :destroy
    has_many :tags, -> { order(:name) }, through: :taggings
    scope :tagged_with, ->(tag_id) { where(id: Tagging.where(taggable_type: name, tag_id: tag_id).select(:taggable_id)) }
  end

  def tag_names=(names)
    self.tags = Array(names).map(&:to_s).map(&:strip).compact_blank.uniq(&:downcase).map do |name|
      account.tags.where("lower(name) = ?", name.downcase).first || account.tags.new(name: name)
    end
  end
end
