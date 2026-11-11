import { describe, expect, it } from 'vitest'
import PageHeader from '@/components/ui/PageHeader.vue'
import { mountWithPlugins } from '@/test/helpers'

describe('PageHeader', () => {
  it('shows the title as the page heading', () => {
    const { wrapper } = mountWithPlugins(PageHeader, { props: { title: 'Collection' } })

    expect(wrapper.get('h1').text()).toBe('Collection')
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('shows a labelled back link and actions when given', async () => {
    const { wrapper, router } = mountWithPlugins(PageHeader, {
      props: { title: 'Model', backTo: { name: 'collection' } },
      slots: { actions: '<button>Edit</button>' },
    })
    await router.isReady()

    const back = wrapper.get('a')
    expect(back.attributes('aria-label')).toBe('Back')
    expect(back.attributes('href')).toBe('/collection')
    expect(wrapper.get('.page-header__actions').text()).toBe('Edit')
  })
})
