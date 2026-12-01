import { mount, flushPromises } from '@vue/test-utils';
import { computed, defineComponent, h, reactive } from 'vue';
import KanbanBoard from '../KanbanBoard.vue';
import KanbanColumn from '../KanbanColumn.vue';

const store = vi.hoisted(() => ({ dispatch: vi.fn() }));

vi.mock('dashboard/composables/store', () => ({ useStore: () => store }));
vi.mock('dashboard/composables', async importOriginal => ({
  ...(await importOriginal()),
  useAlert: vi.fn(),
}));
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { accountId: 1 } }),
  useRouter: () => ({ push: vi.fn() }),
}));

const stages = [
  { slug: 'lead_identificado', name: 'Lead Identificado' },
  { slug: 'primeiro_contato', name: 'Primeiro Contato' },
  { slug: 'proposta_enviada', name: 'Proposta Enviada' },
];

const conversa = (id, stage) => ({
  id,
  inbox_id: 1,
  custom_attributes: { sdr_stage: stage },
  meta: { sender: { name: `Cliente Exemplo ${id}` }, assignee: null },
});

// Como a página: o store muda o atributo da conversa e o board recebe uma
// lista recalculada (objetos novos, mesmos ids, mesma ordem).
const montar = () => {
  const source = reactive([
    conversa(101, 'lead_identificado'),
    conversa(102, 'primeiro_contato'),
  ]);
  store.dispatch.mockImplementation(async (action, payload) => {
    if (action !== 'kanban/changeStage') return;
    const record = source.find(item => item.id === payload.conversationId);
    record.custom_attributes = {
      ...record.custom_attributes,
      sdr_stage: payload.stage,
    };
  });
  const Pagina = defineComponent({
    setup() {
      const records = computed(() => source.map(item => ({ ...item })));
      return () => h(KanbanBoard, { records: records.value, stages });
    },
  });
  return mount(Pagina, {
    attachTo: document.body,
    global: {
      directives: { onClickaway: {} },
      stubs: { KanbanCardDrawer: true, LostReasonDialog: true },
    },
  });
};

const idsPorColuna = wrapper =>
  wrapper
    .findAllComponents(KanbanColumn)
    .map(column => column.props('cards').map(card => card.id));

describe('KanbanBoard: "Mover para etapa…"', () => {
  beforeAll(() => {
    // O jsdom não implementa scrollIntoView (o navegador implementa).
    Element.prototype.scrollIntoView = () => {};
  });

  it('leva o card para a coluna da etapa escolhida e devolve o foco a ele', async () => {
    const wrapper = montar();
    expect(idsPorColuna(wrapper)).toEqual([[101], [102], []]);

    const [primeiraColuna] = wrapper.findAllComponents(KanbanColumn);
    primeiraColuna.vm.$emit('move', {
      conversation: primeiraColuna.props('cards')[0],
      stage: 'proposta_enviada',
    });
    await flushPromises();

    expect(store.dispatch).toHaveBeenCalledWith('kanban/changeStage', {
      conversationId: 101,
      stage: 'proposta_enviada',
    });
    expect(idsPorColuna(wrapper)).toEqual([[], [102], [101]]);
    expect(document.activeElement?.getAttribute('data-kanban-card')).toBe(
      '101'
    );
    wrapper.unmount();
  });
});
