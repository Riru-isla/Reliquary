# Serializers are plain objects with .call(record) returning a Hash.
module MeSerializer
  def self.call(user)
    {
      id: user.id,
      email_address: user.email_address,
      account: { id: user.account.id, name: user.account.name }
    }
  end
end
