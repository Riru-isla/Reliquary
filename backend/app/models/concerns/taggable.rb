# Shared, account-wide tags. `tag_names = [...]` creates missing tags by name.
# The names are resolved during validation, once the record's account is known
# (attribute order in `create!(...)` doesn't matter).
module Taggable
  extend ActiveSupport::Concern

  included do
    has_many :taggings, as: :taggable, dependent: :destroy
    has_many :tags, -> { order(:name) }, through: :taggings
    scope :tagged_with, ->(tag_id) { where(id: Tagging.where(taggable_type: name, tag_id: tag_id).select(:taggable_id)) }

    before_validation :apply_tag_names, if: -> { @pending_tag_names }
  end

  def tag_names=(names)
    @pending_tag_names = Array(names).map(&:to_s).map(&:strip).compact_blank.uniq(&:downcase)
  end

  private
    def apply_tag_names
      self.tags = @pending_tag_names.map do |name|
        account.tags.where("lower(name) = ?", name.downcase).first || account.tags.new(name: name)
      end
      @pending_tag_names = nil
    end
end
