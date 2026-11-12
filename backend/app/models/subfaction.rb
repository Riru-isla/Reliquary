class Subfaction < ApplicationRecord
  include AccountOwned
  include Discardable
  include NamedWithAliases

  belongs_to :faction
  has_many :catalog_items, dependent: :restrict_with_error

  validates_unique_name_within :faction_id
  validates_same_account :faction

  delegate :game, to: :faction

  private
    def discardable?
      return true unless catalog_items.kept.exists?

      errors.add(:base, :in_use)
      false
    end
end
