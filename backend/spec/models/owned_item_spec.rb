require "rails_helper"

RSpec.describe OwnedItem do
  let(:owned) { create(:owned_item, quantity: 10) }

  it "requires a positive quantity" do
    expect(build(:owned_item, quantity: 0)).not_to be_valid
  end

  describe "#remove!" do
    it "removes part of a purchase and audits it" do
      owned.remove!(quantity: 3, reason: "Sold")

      expect(owned.reload).to have_attributes(quantity: 7, discarded?: false)
      event = owned.audit_events.sole
      expect(event).to have_attributes(action: "removed", reason: "Sold", account: owned.account)
      expect(event.data).to include("quantity_removed" => 3, "quantity_before" => 10,
                                    "catalog_item_id" => owned.catalog_item_id)
    end

    it "discards the purchase when all of it is removed, with no reason" do
      owned.remove!(quantity: "10", reason: "")

      expect(owned.reload).to be_discarded
      expect(owned.quantity).to eq(10)
      expect(owned.audit_events.sole.reason).to be_nil
      expect(owned.catalog_item.owned_total).to eq(0)
    end

    it "refuses quantities outside 1..current" do
      [ 0, 11, "abc", nil ].each do |quantity|
        expect { owned.remove!(quantity: quantity) }.to raise_error(OwnedItem::InvalidRemoval)
      end
      expect(AuditEvent.count).to eq(0)
    end
  end
end
