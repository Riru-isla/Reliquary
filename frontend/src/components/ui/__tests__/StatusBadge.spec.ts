import { describe, expect, it } from 'vitest'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { mountWithPlugins } from '@/test/helpers'

describe('StatusBadge', () => {
  it('shows the label with a neutral tone by default', () => {
    const { wrapper } = mountWithPlugins(StatusBadge, { props: { label: 'Stub' } })

    expect(wrapper.text()).toBe('Stub')
    expect(wrapper.classes()).toContain('p-tag-secondary')
  })

  it.each([
    ['success', 'p-tag-success'],
    ['warn', 'p-tag-warn'],
    ['danger', 'p-tag-danger'],
    ['info', 'p-tag-info'],
  ] as const)('maps the %s tone to the theme', (tone, cssClass) => {
    const { wrapper } = mountWithPlugins(StatusBadge, { props: { label: 'X', tone } })

    expect(wrapper.classes()).toContain(cssClass)
  })
})
