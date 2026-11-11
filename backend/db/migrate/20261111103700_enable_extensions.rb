# pgvector (embeddings, module 05) and pg_trgm (fuzzy name search).
class EnableExtensions < ActiveRecord::Migration[8.1]
  def change
    enable_extension "vector"
    enable_extension "pg_trgm"
  end
end
