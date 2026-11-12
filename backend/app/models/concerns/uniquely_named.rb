# A name unique within a scope (ignoring case and extra spaces) among kept records.
module UniquelyNamed
  extend ActiveSupport::Concern

  included do
    normalizes :name, with: ->(name) { name.squish }
    validates :name, presence: true
    scope :ordered, -> { order(Arel.sql("lower(#{table_name}.name)")) }
  end

  class_methods do
    def validates_unique_name_within(parent_column)
      validates :name, uniqueness: { scope: parent_column, case_sensitive: false,
                                     conditions: -> { where(discarded_at: nil) } }
    end
  end
end
