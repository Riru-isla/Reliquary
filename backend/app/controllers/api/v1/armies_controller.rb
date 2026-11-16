module Api
  module V1
    # Armies: groups of projects with a shared concept and palette (03-workbench, "Phase 03c").
    class ArmiesController < BaseController
      def index
        render_page(Current.account.armies.kept.includes(Painting::ArmySerializer::PRELOAD).ordered,
                    Painting::ArmySerializer)
      end

      def show
        render_data(army, Painting::ArmyDetailSerializer)
      end

      # POST /armies { army: { name, concept, palette: [{ paint_id, label, role }] } }
      def create
        created = Current.account.armies.new
        created.update!(army_params)
        render_data(created, Painting::ArmyDetailSerializer, status: :created)
      end

      # The palette, when given, replaces the whole list.
      def update
        army.update!(army_params)
        render_data(army.reload, Painting::ArmyDetailSerializer)
      end

      # Its projects stay, standalone.
      def destroy
        discard_record(army)
      end

      private
        def army
          @army ||= Current.account.armies.kept.find(params[:id])
        end

        def army_params
          params.expect(army: [ :name, :concept, palette: [ [ :paint_id, :label, :role ] ] ])
        end
    end
  end
end
