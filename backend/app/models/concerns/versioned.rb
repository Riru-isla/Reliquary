# Schemes and recipes are versioned records (03-workbench, "Versioning"). Phase 03a
# only creates first versions: each record starts its own family. Locking, new
# versions and family views come in phase 03b.
module Versioned
  extend ActiveSupport::Concern

  included do
    belongs_to :family, class_name: name, optional: true
    belongs_to :derived_from, class_name: name, optional: true
    after_create { update_column(:family_id, id) if family_id.nil? }
  end
end
