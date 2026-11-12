module Api
  module V1
    # Numbered pins on a part's photo, each pointing to a child part (the pin editor).
    class PartPinsController < BaseController
      # POST /part_pins { photo_id, scheme_part_id, x, y }: places the pin, or moves it
      # if that part already has one on this photo.
      def create
        attributes = params.expect(part_pin: [ :photo_id, :scheme_part_id, :x, :y ])
        photo = Current.account.photos.kept.find(attributes[:photo_id])
        part = Current.account.scheme_parts.find(attributes[:scheme_part_id])
        pin = Current.account.part_pins.find_or_initialize_by(photo: photo, part: part)
        pin.update!(x: attributes[:x], y: attributes[:y])
        render_data(pin, ->(record) { pin_data(record) }, status: :created)
      end

      def update
        pin.update!(params.expect(part_pin: [ :x, :y ]))
        render_data(pin, ->(record) { pin_data(record) })
      end

      def destroy
        pin.destroy!
        head :no_content
      end

      private
        def pin
          @pin ||= Current.account.part_pins.find(params[:id])
        end

        def pin_data(record)
          { id: record.id, photo_id: record.photo_id, scheme_part_id: record.scheme_part_id, x: record.x.to_f, y: record.y.to_f }
        end
    end
  end
end
