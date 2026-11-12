# Shared CRUD for brands, ranges and types (01-style management: create, rename,
# soft-delete when unused). Each controller defines `scope` and `permitted`.
module PaintCatalogEntryActions
  extend ActiveSupport::Concern

  def index
    render_page(filtered(scope.kept.ordered), Painting::CatalogEntrySerializer)
  end

  def create
    render_data(scope.create!(permitted), Painting::CatalogEntrySerializer, status: :created)
  end

  def update
    entry.update!(permitted.except(:paint_brand_id))
    render_data(entry, Painting::CatalogEntrySerializer)
  end

  def destroy
    discard_record(entry)
  end

  private
    def entry
      @entry ||= scope.kept.find(params[:id])
    end

    def filtered(relation)
      relation
    end
end
