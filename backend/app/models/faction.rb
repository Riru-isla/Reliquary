class Faction < ApplicationRecord
  include AccountOwned
  include Discardable
  include NamedWithAliases

  belongs_to :game
  has_many :subfactions, dependent: :restrict_with_error
  has_many :catalog_items, dependent: :restrict_with_error

  validates_unique_name_within :game_id
  validates_same_account :game

  private
    def discardable?
      return true unless subfactions.kept.exists? || catalog_items.kept.exists?

      errors.add(:base, :in_use)
      false
    end
end
