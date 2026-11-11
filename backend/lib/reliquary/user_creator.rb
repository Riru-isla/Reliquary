module Reliquary
  # Interactive user creation for `rake reliquary:create_user`. There is no
  # sign-up screen, so this is the only way to create a real login, and the
  # credentials never end up in code or seeds.
  class UserCreator
    DEFAULT_ACCOUNT_NAME = "My collection".freeze

    def initialize(input: $stdin, output: $stdout)
      @input = input
      @output = output
    end

    # Returns the created user, or nil when the input was invalid.
    def run
      account_name = ask("Account name [#{DEFAULT_ACCOUNT_NAME}]: ").presence || DEFAULT_ACCOUNT_NAME
      email_address = ask("Email: ")
      password = ask_secret("Password (min. #{User::MIN_PASSWORD_LENGTH} characters): ")
      confirmation = ask_secret("Repeat password: ")

      user = nil
      ActiveRecord::Base.transaction do
        account = Account.find_or_create_by!(name: account_name)
        user = account.users.create(email_address: email_address, password: password,
                                    password_confirmation: confirmation)
        raise ActiveRecord::Rollback unless user.persisted?
      end

      report(user)
    end

    private
      attr_reader :input, :output

      def ask(prompt)
        output.print(prompt)
        input.gets.to_s.strip
      end

      # Hides typing on a real terminal.
      def ask_secret(prompt)
        output.print(prompt)
        secret = input.tty? ? input.noecho(&:gets) : input.gets
        output.puts if input.tty?
        secret.to_s.chomp
      end

      def report(user)
        if user.persisted?
          output.puts("Created #{user.email_address} in account \"#{user.account.name}\".")
          user
        else
          output.puts("Could not create the user: #{user.errors.full_messages.to_sentence}.")
          nil
        end
      end
  end
end
