# A "Model" in the UI: one individual miniature type (01-collection, glossary).
class CatalogItem < ApplicationRecord
  include AccountOwned
  include Discardable
  include Taggable
  include Photographable

  KINDS = %w[character infantry cavalry vehicle monster terrain other].freeze
  STATUSES = %w[stub reviewed].freeze
  CREATED_VIA = %w[wizard manual import].freeze
  COMPLETENESS_FIELDS = %w[name photo game faction].freeze

  belongs_to :game, optional: true
  belongs_to :faction, optional: true
  belongs_to :subfaction, optional: true
  has_many :owned_items, dependent: :restrict_with_error
  has_many :product_contents, dependent: :restrict_with_error
  has_many :products, -> { kept }, through: :product_contents

  normalizes :name, with: ->(name) { name.squish }

  validates :name, presence: true
  validates :kind, inclusion: { in: KINDS }, allow_nil: true
  validates :status, inclusion: { in: STATUSES }
  validates :created_via, inclusion: { in: CREATED_VIA }
  validates_same_account :game, :faction, :subfaction
  validate :hierarchy_is_consistent

  before_save :promote_when_complete

  scope :by_game, ->(id) { where(game_id: id) }
  scope :by_faction, ->(id) { where(faction_id: id) }
  scope :by_subfaction, ->(id) { where(subfaction_id: id) }
  scope :by_kind, ->(kind) { where(kind: kind) }
  scope :by_status, ->(status) { where(status: status) }
  scope :stubs, -> { where(status: "stub") }
  scope :ordered, -> { order(Arel.sql("lower(catalog_items.name)"), :id) }

  # Matches the model's name, or the name/aliases of its game, faction or subfaction.
  scope :search, lambda { |query|
    term = query.to_s.squish.downcase
    like = "%#{sanitize_sql_like(term)}%"
    left_joins(:game, :faction, :subfaction).where(<<~SQL.squish, like: like, term: term)
      lower(catalog_items.name) LIKE :like
      OR lower(games.name) LIKE :like OR lower(factions.name) LIKE :like OR lower(subfactions.name) LIKE :like
      OR :term = ANY (SELECT lower(a) FROM unnest(games.aliases || factions.aliases || subfactions.aliases) AS a)
    SQL
  }

  # Completeness is computed, never stored (PLAN.md principle 3).
  def missing_fields
    present = {
      "name" => name.present?,
      "photo" => association(:photos).loaded? ? photos.any? : photos.exists?,
      "game" => game_id.present?,
      "faction" => faction_id.present?
    }
    COMPLETENESS_FIELDS.reject { |field| present[field] }
  end

  def owned_total
    owned_items.kept.sum(:quantity)
  end

  # Called after a photo is linked: a complete stub becomes reviewed.
  def refresh_status!
    save! if status == "stub" && missing_fields.empty?
  end

  private
    def hierarchy_is_consistent
      errors.add(:faction, :wrong_game) if faction && faction.game_id != game_id
      errors.add(:subfaction, :wrong_faction) if subfaction && subfaction.faction_id != faction_id
    end

    # A stub becomes reviewed automatically once nothing is missing. It never goes
    # back to stub on its own (decided 2026-11-12).
    def promote_when_complete
      return unless status == "stub" && persisted? && missing_fields.empty?

      self.status = "reviewed"
      self.reviewed_at = Time.current
    end

    def discardable?
      return true unless owned_items.kept.exists?

      errors.add(:base, :in_use)
      false
    end
end
