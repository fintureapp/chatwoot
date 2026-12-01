import { mount } from '@vue/test-utils';
import MetricTile from '../MetricTile.vue';

const numero = wrapper => wrapper.find('span.font-heading.tabular-nums');

describe('MetricTile: tamanho do número', () => {
  it.each(['35%', 126, '6,4 d', '12345678'])(
    'mantém o tamanho original (28px) em "%s"',
    value => {
      const wrapper = mount(MetricTile, { props: { label: 'Leads', value } });
      expect(numero(wrapper).classes()).toContain('text-[1.75rem]');
    }
  );

  it('só valores longos (R$ milhões) reduzem com a largura do card', () => {
    const wrapper = mount(MetricTile, {
      props: { label: 'Volume', value: 'R$ 1.234.567' },
    });
    expect(numero(wrapper).classes()).toContain(
      'text-[clamp(1.125rem,13cqi,1.75rem)]'
    );
    expect(numero(wrapper).classes()).not.toContain('text-[1.75rem]');
  });
});
