import { mount } from '@vue/test-utils';
import KanbanCard from '../KanbanCard.vue';

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { accountId: 1 } }),
  useRouter: () => ({ push: vi.fn() }),
}));

const stages = [
  { slug: 'lead_identificado', name: 'Lead Identificado' },
  { slug: 'primeiro_contato', name: 'Primeiro Contato' },
  { slug: 'proposta_enviada', name: 'Proposta Enviada' },
];

const conversation = {
  id: 101,
  inbox_id: 1,
  custom_attributes: { sdr_stage: 'primeiro_contato' },
  meta: { sender: { name: 'Cliente Exemplo 01' }, assignee: null },
};

const montar = () =>
  mount(KanbanCard, {
    props: { conversation, stages },
    attachTo: document.body,
    global: { directives: { onClickaway: {} } },
  });

const itens = wrapper =>
  wrapper.findAll('[role="menuitem"]').map(i => i.text());

describe('KanbanCard (teclado e "Mover para etapa…")', () => {
  it('abre o detalhe com Enter e com Espaço no próprio card', async () => {
    const wrapper = montar();
    const card = wrapper.find('[data-kanban-card]');
    await card.trigger('keydown', { key: 'Enter' });
    await card.trigger('keydown', { key: ' ' });
    expect(wrapper.emitted('open')).toHaveLength(2);
    expect(wrapper.emitted('open')[0][0]).toMatchObject({ intent: 'detail' });
    wrapper.unmount();
  });

  it('cancela o padrão do Enter (o keypress não ativa o botão que recebe o foco no drawer)', () => {
    const wrapper = montar();
    const evento = new KeyboardEvent('keydown', {
      key: 'Enter',
      cancelable: true,
    });
    wrapper.find('[data-kanban-card]').element.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    expect(wrapper.emitted('open')).toHaveLength(1);
    wrapper.unmount();
  });

  it('não abre o detalhe quando Enter/Espaço vêm do botão do menu', async () => {
    const wrapper = montar();
    const gatilho = wrapper.find('button[aria-haspopup="menu"]');
    await gatilho.trigger('keydown', { key: 'Enter' });
    await gatilho.trigger('keydown', { key: ' ' });
    expect(wrapper.emitted('open')).toBeUndefined();
    wrapper.unmount();
  });

  it('move para outra etapa pelo menu, sem a etapa atual', async () => {
    const wrapper = montar();
    await wrapper.find('button[aria-haspopup="menu"]').trigger('click');
    expect(itens(wrapper)).toContain('Mover para etapa…');

    const mover = wrapper
      .findAll('[role="menuitem"]')
      .find(i => i.text() === 'Mover para etapa…');
    await mover.trigger('click');
    expect(itens(wrapper)).toEqual([
      'Voltar',
      'Lead Identificado',
      'Proposta Enviada',
    ]);

    const alvo = wrapper
      .findAll('[role="menuitem"]')
      .find(i => i.text() === 'Proposta Enviada');
    await alvo.trigger('click');
    expect(wrapper.emitted('move')[0][0]).toEqual({
      conversation,
      stage: 'proposta_enviada',
    });
    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('fecha o menu com Esc e devolve o foco ao gatilho', async () => {
    const wrapper = montar();
    const gatilho = wrapper.find('button[aria-haspopup="menu"]');
    await gatilho.trigger('click');
    expect(gatilho.attributes('aria-expanded')).toBe('true');
    await wrapper.find('[role="menu"]').trigger('keydown', { key: 'Escape' });
    expect(wrapper.find('[role="menu"]').exists()).toBe(false);
    expect(document.activeElement).toBe(gatilho.element);
    wrapper.unmount();
  });
});
