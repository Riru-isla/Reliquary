require "rails_helper"

RSpec.describe Painting::Stock do
  let(:paint) { create(:paint) }

  it "adds owned bottles, creating the row when needed" do
    described_class.add_owned!(paint)
    stock = described_class.add_owned!(paint, quantity: 2)

    expect(stock).to have_attributes(state: "owned", quantity: 3, account: paint.account)
    expect(paint.stocks.count).to eq(1)
  end

  it "adds to the wishlist once, keeping the first notes" do
    first = described_class.add_to_wishlist!(paint, notes: "for the cloaks")
    again = described_class.add_to_wishlist!(paint, notes: "ignored")

    expect(again).to eq(first)
    expect(again.notes).to eq("for the cloaks")
  end

  it "can be owned and wishlisted at the same time" do
    described_class.add_owned!(paint)

    expect(described_class.add_to_wishlist!(paint)).to be_persisted
  end

  describe "#bought!" do
    it "removes the wishlist row and adds one owned, atomically" do
      described_class.add_owned!(paint, quantity: 2)
      wish = described_class.add_to_wishlist!(paint)

      owned = wish.bought!

      expect(owned.quantity).to eq(3)
      expect(described_class.exists?(wish.id)).to be(false)
    end

    it "creates the owned row when it didn't exist" do
      expect(described_class.add_to_wishlist!(paint).bought!).to have_attributes(state: "owned", quantity: 1)
    end

    it "only works on wishlist rows" do
      expect { described_class.add_owned!(paint).bought! }.to raise_error(Painting::Stock::NotOnWishlist)
    end
  end

  it "rejects unknown states and negative quantities" do
    expect(build(:paint_stock, state: "lent")).not_to be_valid
    expect(build(:paint_stock, quantity: -1)).not_to be_valid
    expect(build(:paint_stock, quantity: 0)).to be_valid
  end
end
