import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import TabsItem from '../TabsItem.vue';

const mountTab = ({ index = 1, activeIndex = 0 } = {}) => {
  const updateActiveIndex = vi.fn();
  const wrapper = mount(TabsItem, {
    props: { index, name: 'Todos', count: 2 },
    global: {
      provide: { activeIndex: ref(activeIndex), updateActiveIndex },
    },
  });
  return { wrapper, updateActiveIndex };
};

describe('TabsItem (acessibilidade)', () => {
  it('expõe a aba ao teclado com role e estado', () => {
    const { wrapper } = mountTab({ index: 0, activeIndex: 0 });
    const tab = wrapper.find('[role="tab"]');
    expect(tab.attributes('tabindex')).toBe('0');
    expect(tab.attributes('aria-selected')).toBe('true');
  });

  it('ativa com Enter e Espaço, como no clique', async () => {
    const { wrapper, updateActiveIndex } = mountTab();
    const tab = wrapper.find('[role="tab"]');
    await tab.trigger('keydown', { key: 'Enter' });
    await tab.trigger('keydown', { key: ' ' });
    await tab.trigger('click');
    expect(updateActiveIndex).toHaveBeenCalledTimes(3);
    expect(updateActiveIndex).toHaveBeenCalledWith(1);
  });
});
