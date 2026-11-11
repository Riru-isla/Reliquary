import { describe, expect, it } from 'vitest'
import ListItem from '@/components/ui/ListItem.vue'
import { mountWithPlugins } from '@/test/helpers'

describe('ListItem', () => {
  it('renders a plain row with title and subtitle', () => {
    const { wrapper } = mountWithPlugins(ListItem, {
      props: { title: 'Logan', subtitle: 'Space Wolves' },
    })

    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.get('.list-item__title').text()).toBe('Logan')
    expect(wrapper.get('.list-item__subtitle').text()).toBe('Space Wolves')
  })

  it('renders a link with leading and trailing content', async () => {
    const { wrapper, router } = mountWithPlugins(ListItem, {
      props: { title: 'Logan', to: { name: 'more' } },
      slots: { leading: '<img alt="">', trailing: '<span>×3</span>' },
    })
    await router.isReady()

    expect(wrapper.element.tagName).toBe('A')
    expect(wrapper.attributes('href')).toBe('/more')
    expect(wrapper.find('.list-item__subtitle').exists()).toBe(false)
    expect(wrapper.find('.list-item__leading img').exists()).toBe(true)
    expect(wrapper.get('.list-item__trailing').text()).toBe('×3')
  })
})
