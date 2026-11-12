module Api
  module V1
    class SubfactionsController < BaseController
      def index
        scope = Current.account.subfactions.kept.includes(:faction).ordered
        scope = scope.where(faction_id: params[:faction_id]) if params[:faction_id].present?
        render_page(scope, SubfactionSerializer)
      end

      def show
        render_data(subfaction, SubfactionSerializer)
      end

      # Accepts an existing faction_id, or a new faction (and new game) in the same
      # request, for the one-form creation flow (01-collection, decision 8).
      def create
        created = SubfactionCreation.new(Current.account, params.expect(subfaction: [
          :name, :faction_id, aliases: [], faction: [ :name, :game_id, game: [ :name ] ]
        ])).call
        render_data(created, SubfactionSerializer, status: :created)
      end

      def update
        subfaction.update!(params.expect(subfaction: [ :name, aliases: [] ]))
        render_data(subfaction, SubfactionSerializer)
      end

      def destroy
        discard_record(subfaction)
      end

      private
        def subfaction
          @subfaction ||= Current.account.subfactions.kept.find(params[:id])
        end
    end
  end
end
