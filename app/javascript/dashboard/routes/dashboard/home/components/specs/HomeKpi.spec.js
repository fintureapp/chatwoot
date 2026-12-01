import { mount } from '@vue/test-utils';
import HomeKpi from '../HomeKpi.vue';

const numero = wrapper => wrapper.find('span.font-heading.tabular-nums');

describe('HomeKpi: tamanho do número', () => {
  it('mantém o tamanho original (32px) em números curtos', () => {
    const wrapper = mount(HomeKpi, {
      props: { label: 'Chegaram no período', value: 159 },
    });
    expect(numero(wrapper).text()).toBe('159');
    expect(numero(wrapper).classes()).toContain('text-[2rem]');
  });

  it('mantém o tamanho original em moeda de até 9 caracteres', () => {
    const wrapper = mount(HomeKpi, {
      props: { label: 'Volume ganho', value: 95000, format: 'currency' },
    });
    expect(numero(wrapper).text()).toMatch(/^R\$\s95\.000$/);
    expect(numero(wrapper).classes()).toContain('text-[2rem]');
  });

  it('só valores longos (R$ milhões) reduzem com a largura do card', () => {
    const wrapper = mount(HomeKpi, {
      props: { label: 'Volume ganho', value: 12345678, format: 'currency' },
    });
    expect(numero(wrapper).text()).toMatch(/^R\$\s12\.345\.678$/);
    expect(numero(wrapper).classes()).toContain(
      'text-[clamp(1.25rem,13.5cqi,2rem)]'
    );
    expect(numero(wrapper).classes()).not.toContain('text-[2rem]');
  });
});
