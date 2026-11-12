# { id, name } for a related record, or nil.
module ReferenceSerializer
  def self.call(record)
    record && { id: record.id, name: record.name }
  end
end
