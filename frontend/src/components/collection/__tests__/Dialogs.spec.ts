import { describe, expect, it } from 'vitest'
import AcquireDialog from '@/components/collection/AcquireDialog.vue'
import AddPurchaseDialog from '@/components/collection/AddPurchaseDialog.vue'
import RemovePurchaseDialog from '@/components/collection/RemovePurchaseDialog.vue'
import { DialogStub, mountWithPlugins } from '@/test/helpers'
import { toIsoDate } from '@/utils/dates'

const global = { stubs: { Dialog: DialogStub } }

describe('collection dialogs', () => {
  it('remove: proposes the whole purchase and sends the reason', async () => {
    const { wrapper } = mountWithPlugins(RemovePurchaseDialog, {
      props: { visible: false, max: 4 },
      global,
    })
    await wrapper.setProps({ visible: true })

    expect(wrapper.text()).toContain('This purchase has 4.')
    await wrapper.get('#remove-reason').setValue('  Sold ')
    await wrapper.get('[data-test="remove-form"]').trigger('submit')

    expect(wrapper.emitted('submit')).toEqual([[{ quantity: 4, reason: 'Sold' }]])
  })

  it('remove: leaves the reason out when empty', async () => {
    const { wrapper } = mountWithPlugins(RemovePurchaseDialog, {
      props: { visible: false, max: 2 },
      global,
    })
    await wrapper.setProps({ visible: true })
    await wrapper.get('[data-test="remove-form"]').trigger('submit')

    expect(wrapper.emitted('submit')).toEqual([[{ quantity: 2, reason: undefined }]])
  })

  it('add purchase: one miniature, bought today, by default', async () => {
    const { wrapper } = mountWithPlugins(AddPurchaseDialog, { props: { visible: false }, global })
    await wrapper.setProps({ visible: true })
    await wrapper.get('#purchase-notes').setValue('Swap meet')
    await wrapper.get('[data-test="purchase-form"]').trigger('submit')

    expect(wrapper.emitted('submit')).toEqual([
      [{ quantity: 1, acquired_at: toIsoDate(new Date()), notes: 'Swap meet' }],
    ])
  })

  it('acquire: sends the date', async () => {
    const { wrapper } = mountWithPlugins(AcquireDialog, { props: { visible: false }, global })
    await wrapper.setProps({ visible: true })
    await wrapper.get('[data-test="acquire-form"]').trigger('submit')

    expect(wrapper.emitted('submit')).toEqual([[toIsoDate(new Date())]])
  })

  it('cancel closes each dialog', async () => {
    for (const component of [AcquireDialog, AddPurchaseDialog, RemovePurchaseDialog]) {
      const { wrapper } = mountWithPlugins(component, { props: { visible: true, max: 1 }, global })
      await wrapper
        .findAll('button')
        .find((button) => button.text() === 'Cancel')!
        .trigger('click')
      expect(wrapper.emitted('update:visible')).toEqual([[false]])
    }
  })
})
