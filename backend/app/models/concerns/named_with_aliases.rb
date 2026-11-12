# Games, factions and subfactions: a name unique per parent (ignoring case) plus
# aliases ("CSM") for search and AI matching.
module NamedWithAliases
  extend ActiveSupport::Concern

  included do
    normalizes :name, with: ->(name) { name.squish }
    normalizes :aliases, with: ->(aliases) { Array(aliases).map { |a| a.to_s.squish }.compact_blank.uniq(&:downcase) }

    validates :name, presence: true
    scope :ordered, -> { order(Arel.sql("lower(name)")) }
  end

  class_methods do
    def validates_unique_name_within(parent_column)
      validates :name, uniqueness: { scope: parent_column, case_sensitive: false,
                                     conditions: -> { where(discarded_at: nil) } }
    end
  end
end
