module Api
  module V1
    class GamesController < BaseController
      def index
        render_page(Current.account.games.kept.ordered, GameSerializer)
      end

      def show
        render_data(game, GameSerializer)
      end

      def create
        render_data(Current.account.games.create!(game_params), GameSerializer, status: :created)
      end

      def update
        game.update!(game_params)
        render_data(game, GameSerializer)
      end

      def destroy
        discard_record(game)
      end

      private
        def game
          @game ||= Current.account.games.kept.find(params[:id])
        end

        def game_params
          params.expect(game: [ :name, aliases: [] ])
        end
    end
  end
end
