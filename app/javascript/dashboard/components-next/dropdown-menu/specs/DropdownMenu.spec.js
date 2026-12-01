import { mount } from '@vue/test-utils';
import DropdownMenu from '../DropdownMenu.vue';

const menuItems = [
  { label: 'Primeiro', action: 'a', value: 'a' },
  { label: 'Segundo', action: 'b', value: 'b' },
  { label: 'Terceiro', action: 'c', value: 'c' },
];

describe('DropdownMenu (teclado e semântica)', () => {
  it('expõe role=menu e menuitem no menu simples', () => {
    const wrapper = mount(DropdownMenu, { props: { menuItems } });
    expect(wrapper.find('[role="menu"]').exists()).toBe(true);
    expect(wrapper.findAll('[role="menuitem"]')).toHaveLength(3);
  });

  it('não usa role=menu sem itens (estado vazio)', () => {
    const wrapper = mount(DropdownMenu, { props: { menuItems: [] } });
    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
  });

  it('move o foco com setas, Home e End', async () => {
    const wrapper = mount(DropdownMenu, {
      props: { menuItems },
      attachTo: document.body,
    });
    const itens = wrapper.findAll('[role="menuitem"]');
    const menu = wrapper.find('[role="menu"]');
    itens[0].element.focus();
    await menu.trigger('keydown', { key: 'ArrowDown' });
    expect(document.activeElement).toBe(itens[1].element);
    await menu.trigger('keydown', { key: 'End' });
    expect(document.activeElement).toBe(itens[2].element);
    await menu.trigger('keydown', { key: 'ArrowDown' });
    expect(document.activeElement).toBe(itens[0].element);
    await menu.trigger('keydown', { key: 'ArrowUp' });
    expect(document.activeElement).toBe(itens[2].element);
    wrapper.unmount();
  });

  it('pede para fechar com Esc', async () => {
    const wrapper = mount(DropdownMenu, { props: { menuItems } });
    await wrapper.find('[role="menu"]').trigger('keydown', { key: 'Escape' });
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('mantém o clique emitindo a ação', async () => {
    const wrapper = mount(DropdownMenu, { props: { menuItems } });
    await wrapper.findAll('[role="menuitem"]')[1].trigger('click');
    expect(wrapper.emitted('action')[0][0]).toMatchObject({
      action: 'b',
      value: 'b',
    });
  });
});
