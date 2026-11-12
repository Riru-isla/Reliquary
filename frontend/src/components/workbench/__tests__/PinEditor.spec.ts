import { describe, expect, it } from 'vitest'
import PinEditor from '@/components/workbench/PinEditor.vue'
import { mountWithPlugins } from '@/test/helpers'

const PINS = [
  { key: 11, label: '1', x: 0.25, y: 0.5 },
  { key: 12, label: '2', x: 0.75, y: 0.1 },
]

function mountEditor(props: Record<string, unknown> = {}) {
  const { wrapper } = mountWithPlugins(PinEditor, {
    props: { src: '/p.jpg', alt: 'Kit', pins: PINS, ...props },
  })
  // A 400×200 frame at (100, 50).
  wrapper.get('[data-test="pin-frame"]').element.getBoundingClientRect = () =>
    ({ left: 100, top: 50, width: 400, height: 200 }) as DOMRect
  return wrapper
}

describe('PinEditor', () => {
  it('draws numbered pins at their normalized positions', () => {
    const wrapper = mountEditor()

    const pin = wrapper.get('[data-test="pin-11"]')
    expect(pin.text()).toBe('1')
    expect(pin.attributes('style')).toContain('left: 25%')
    expect(pin.attributes('style')).toContain('top: 50%')
    expect(wrapper.get('img').attributes('alt')).toBe('Kit')
  })

  it('places the selected part where the photo is tapped, in 0–1 coordinates', async () => {
    const wrapper = mountEditor({ editable: true, selectedKey: 12 })

    await wrapper.get('[data-test="pin-frame"]').trigger('click', { clientX: 200, clientY: 100 })
    await wrapper.get('[data-test="pin-frame"]').trigger('click', { clientX: 900, clientY: -20 })

    expect(wrapper.emitted('place')).toEqual([
      [{ key: 12, x: 0.25, y: 0.25 }],
      [{ key: 12, x: 1, y: 0 }],
    ])
    expect(wrapper.get('[data-test="pin-12"]').classes()).toContain('pin-editor__pin--selected')
  })

  it('does nothing on tap without a selected part, or when read-only', async () => {
    const editable = mountEditor({ editable: true, selectedKey: null })
    await editable.get('[data-test="pin-frame"]').trigger('click', { clientX: 200, clientY: 100 })
    expect(editable.emitted('place')).toBeUndefined()

    const readOnly = mountEditor({ selectedKey: 11 })
    await readOnly.get('[data-test="pin-frame"]').trigger('click', { clientX: 200, clientY: 100 })
    await readOnly.get('[data-test="pin-11"]').trigger('pointerdown')
    expect(readOnly.emitted('place')).toBeUndefined()
  })

  it('drags a pin to a new place', async () => {
    const wrapper = mountEditor({ editable: true })
    const pin = wrapper.get('[data-test="pin-11"]')

    // jsdom has no PointerEvent with coordinates; a MouseEvent with the same type works.
    const pointer = async (type: string, init: MouseEventInit = {}) => {
      pin.element.dispatchEvent(new MouseEvent(type, { bubbles: true, ...init }))
      await wrapper.vm.$nextTick()
    }
    await pointer('pointerdown')
    await pointer('pointermove', { clientX: 300, clientY: 150 })
    expect(pin.attributes('style')).toContain('left: 50%')
    await pointer('pointerup')
    await pointer('pointermove', { clientX: 0, clientY: 0 })
    await pointer('pointerup')

    expect(wrapper.emitted('place')).toEqual([[{ key: 11, x: 0.5, y: 0.5 }]])
  })

  it('tapping a pin selects its part', async () => {
    const wrapper = mountEditor()

    await wrapper.get('[data-test="pin-12"]').trigger('click')

    expect(wrapper.emitted('select')).toEqual([[12]])
    expect(wrapper.emitted('place')).toBeUndefined()
  })
})
