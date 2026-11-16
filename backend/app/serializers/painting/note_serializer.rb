module Painting
  # A note with where it belongs (project › kit › miniature, or scheme › part), so
  # lists and, later, the assistant can say "Sergeant · Intercessors · assembled".
  module NoteSerializer
    PRELOAD = [ { project: :army }, :subject, { note_paints: { paint: [ :brand, :range, :stocks ] } },
                { photos: { file_attachment: :blob } } ].freeze
    # What each kind of subject needs to describe its place.
    SUBJECT_PRELOAD = {
      Painting::Miniature => { item: :catalog_item },
      Painting::ProjectItem => :catalog_item,
      Painting::SchemePart => :scheme
    }.freeze

    # Loads everything `call` uses for a page of notes in a few queries.
    def self.preload(notes)
      ActiveRecord::Associations::Preloader.new(records: notes, associations: PRELOAD).call
      subjects = notes.map(&:subject)
      SUBJECT_PRELOAD.each do |klass, associations|
        records = subjects.grep(klass)
        ActiveRecord::Associations::Preloader.new(records: records, associations: associations).call if records.any?
      end
      notes
    end

    def self.call(note)
      {
        id: note.id,
        subject: { type: note.subject_key, id: note.subject_id },
        place: place(note),
        stage: note.stage,
        body: note.body,
        status: note.status,
        recipe_id: note.recipe_id,
        paints: note.note_paints.map { |link| paint(link.paint) },
        photos: note.photos.map { |photo| PhotoSerializer.call(photo) },
        created_at: note.created_at,
        updated_at: note.updated_at
      }
    end

    def self.place(note)
      subject = note.subject
      kit = case subject
      when Painting::ProjectItem then subject
      when Painting::Miniature then subject.item
      end
      army = subject.is_a?(Painting::Army) ? subject : note.project&.army
      {
        army: army && { id: army.id, name: army.name },
        project: note.project && { id: note.project.id, name: note.project.name },
        kit: kit && { id: kit.id, name: kit.display_name },
        miniature: subject.is_a?(Painting::Miniature) ? { id: subject.id, name: subject.name } : nil,
        scheme_part: if subject.is_a?(Painting::SchemePart)
                       { id: subject.id, name: subject.name, scheme_id: subject.scheme_id, scheme_name: subject.scheme.name }
                     end
      }
    end

    def self.paint(paint)
      { id: paint.id, name: paint.name, hex: paint.hex, brand: paint.brand.name, range: paint.range&.name,
        owned_quantity: paint.owned_stock&.quantity.to_i }
    end
  end
end
