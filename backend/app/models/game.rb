class Game < ApplicationRecord
  include AccountOwned
  include Discardable
  include NamedWithAliases

  has_many :factions, dependent: :restrict_with_error
  has_many :catalog_items, dependent: :restrict_with_error

  validates_unique_name_within :account_id

  private
    # A game with factions or models can't be removed (01-collection, business rules).
    def discardable?
      return true unless factions.kept.exists? || catalog_items.kept.exists?

      errors.add(:base, :in_use)
      false
    end
end
