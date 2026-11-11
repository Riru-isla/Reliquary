import { describe, expect, it } from 'vitest'
import { Boxes } from 'lucide-vue-next'
import EmptyState from '@/components/ui/EmptyState.vue'
import { mountWithPlugins } from '@/test/helpers'

describe('EmptyState', () => {
  it('shows the title only', () => {
    const { wrapper } = mountWithPlugins(EmptyState, { props: { title: 'Nothing here' } })

    expect(wrapper.get('h2').text()).toBe('Nothing here')
    expect(wrapper.find('p').exists()).toBe(false)
    expect(wrapper.find('svg').exists()).toBe(false)
  })

  it('shows an icon, a description and an action', () => {
    const { wrapper } = mountWithPlugins(EmptyState, {
      props: { title: 'Nothing here', description: 'Add something', icon: Boxes },
      slots: { default: '<button>Add</button>' },
    })

    expect(wrapper.find('svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('p').text()).toBe('Add something')
    expect(wrapper.get('button').text()).toBe('Add')
  })
})
