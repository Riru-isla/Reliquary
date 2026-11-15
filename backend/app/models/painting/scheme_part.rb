module Painting
  # A part of a scheme: sub-assemblies and paint areas are the same thing, a tree of
  # any depth (Rider → Armour / Undersuit…). A part can have photos and a recipe;
  # pins on its photos point to its child parts.
  class SchemePart < ApplicationRecord
    self.table_name = "scheme_parts"

    include AccountOwned
    include Taggable
    include Photographable
    include Notable

    belongs_to :scheme, class_name: "Painting::Scheme", inverse_of: :parts
    belongs_to :parent, class_name: "Painting::SchemePart", optional: true, inverse_of: :children
    belongs_to :recipe, class_name: "Painting::Recipe", optional: true, inverse_of: :parts
    has_many :children, -> { order(:position, :id) }, class_name: "Painting::SchemePart",
                                                      foreign_key: :parent_id, inverse_of: :parent, dependent: :destroy
    has_many :pins, class_name: "Painting::PartPin", foreign_key: :scheme_part_id, inverse_of: :part, dependent: :destroy

    normalizes :name, with: ->(name) { name.squish }
    validates :name, presence: true
    validates_same_account :scheme, :recipe
    validate :parent_is_valid

    before_validation { self.account ||= scheme&.account }

    def root?
      parent_id.nil?
    end

    def descendant_ids
      children.flat_map { |child| [ child.id, *child.descendant_ids ] }
    end

    private
      # Only the automatic root has no parent; a parent must be in the same scheme
      # and can't be the part itself or one of its descendants.
      def parent_is_valid
        if parent.nil?
          errors.add(:parent, :blank) if scheme && scheme.parts.where(parent_id: nil).where.not(id: id).exists?
        elsif parent.scheme_id != scheme_id
          errors.add(:parent, :wrong_scheme)
        elsif persisted? && (parent_id == id || descendant_ids.include?(parent_id))
          errors.add(:parent, :cycle)
        end
      end
  end
end
