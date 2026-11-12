module Api
  module V1
    class FactionsController < BaseController
      def index
        scope = Current.account.factions.kept.ordered
        scope = scope.where(game_id: params[:game_id]) if params[:game_id].present?
        render_page(scope, FactionSerializer)
      end

      def show
        render_data(faction, FactionSerializer)
      end

      def create
        attributes = params.expect(faction: [ :name, :game_id, aliases: [] ])
        game = Current.account.games.kept.find(attributes.delete(:game_id))
        render_data(game.factions.create!(attributes.merge(account: Current.account)), FactionSerializer, status: :created)
      end

      def update
        faction.update!(params.expect(faction: [ :name, aliases: [] ]))
        render_data(faction, FactionSerializer)
      end

      def destroy
        discard_record(faction)
      end

      private
        def faction
          @faction ||= Current.account.factions.kept.find(params[:id])
        end
    end
  end
end
