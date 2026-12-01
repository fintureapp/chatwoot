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

  it('pede para fechar com Esc e consome a tecla quando trata o fechamento', async () => {
    const onClose = vi.fn();
    const wrapper = mount(DropdownMenu, {
      props: { menuItems, onClose },
      attachTo: document.body,
    });
    const doDocumento = vi.fn();
    document.addEventListener('keydown', doDocumento);
    await wrapper.find('[role="menu"]').trigger('keydown', { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(doDocumento).not.toHaveBeenCalled();
    document.removeEventListener('keydown', doDocumento);
    wrapper.unmount();
  });

  it('deixa o Esc seguir para modais e atalhos quando ninguém trata o fechamento', async () => {
    const wrapper = mount(DropdownMenu, {
      props: { menuItems },
      attachTo: document.body,
    });
    const doDocumento = vi.fn();
    document.addEventListener('keydown', doDocumento);
    await wrapper.find('[role="menu"]').trigger('keydown', { key: 'Escape' });
    expect(doDocumento).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', doDocumento);
    wrapper.unmount();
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
