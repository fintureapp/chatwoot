import { mount } from '@vue/test-utils';
import Input from '../Input.vue';

describe('Input (nome acessível)', () => {
  it('usa o placeholder como nome quando não há rótulo visível', () => {
    const wrapper = mount(Input, { props: { placeholder: 'Buscar contatos' } });
    expect(wrapper.find('input').attributes('aria-label')).toBe(
      'Buscar contatos'
    );
  });

  it('não sobrescreve o aria-label recebido', () => {
    const wrapper = mount(Input, {
      props: { placeholder: 'Buscar' },
      attrs: { 'aria-label': 'Buscar leads' },
    });
    expect(wrapper.find('input').attributes('aria-label')).toBe('Buscar leads');
  });

  it('deixa o rótulo visível nomear o campo', () => {
    const wrapper = mount(Input, {
      props: { label: 'Nome', placeholder: 'Digite o nome' },
    });
    const input = wrapper.find('input');
    expect(input.attributes('aria-label')).toBeUndefined();
    expect(
      wrapper.find(`label[for="${input.attributes('id')}"]`).exists()
    ).toBe(true);
  });

  it('não cria aria-label vazio sem placeholder', () => {
    const wrapper = mount(Input);
    expect(wrapper.find('input').attributes('aria-label')).toBeUndefined();
  });
});
