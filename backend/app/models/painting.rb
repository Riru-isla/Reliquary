# The painting side of the app: Paint Vault (module 02) and the Workbench (module 03).
# The UI calls them Paint Vault and Workbench; the code is namespaced Painting::.
module Painting
  # One general list for every miniature (03-workbench, "Status (decided)"),
  # also used for a photo's `stage`. Editable in module 07 later.
  MINIATURE_STATUSES = %w[in_box assembled primed wip done].freeze
end
