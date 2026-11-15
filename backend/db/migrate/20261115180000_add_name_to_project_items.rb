# A kit can have its own name ("Command group"); without one it shows its model's
# name (03-workbench, review 2026-11-15). The model in the collection isn't renamed.
class AddNameToProjectItems < ActiveRecord::Migration[8.1]
  def change
    add_column :project_items, :name, :string
  end
end
