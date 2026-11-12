# Generic audit log, reusable by every module.
class AuditEvent < ApplicationRecord
  include AccountOwned

  belongs_to :subject, polymorphic: true

  validates :action, presence: true
end
