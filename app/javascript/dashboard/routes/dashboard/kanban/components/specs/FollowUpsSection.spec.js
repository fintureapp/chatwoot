import { mount, flushPromises } from '@vue/test-utils';
import { computed } from 'vue';
import FollowUpsSection from '../FollowUpsSection.vue';

const dispatch = vi.fn(() => Promise.resolve());
const getters = {
  'kanban/getFollowUps': () => [],
  'kanban/getFollowUpsUIFlags': { isSaving: false, isFetching: false },
};

vi.mock('dashboard/composables/store', () => ({
  useStore: () => ({ dispatch }),
  useMapGetter: key => computed(() => getters[key]),
}));

vi.mock('dashboard/composables', () => ({
  useAlert: vi.fn(),
}));

const buttonByText = (wrapper, text) =>
  wrapper.findAll('button').find(button => button.text() === text);

describe('FollowUpsSection', () => {
  beforeEach(() => {
    dispatch.mockClear();
  });

  it('cria o follow-up com o mesmo payload pelos botões do DS', async () => {
    const wrapper = mount(FollowUpsSection, { props: { conversationId: 7 } });

    await buttonByText(wrapper, 'Adicionar').trigger('click');

    const title = wrapper.find('input[type="text"]');
    const dueAt = wrapper.find('input[type="datetime-local"]');
    const save = buttonByText(wrapper, 'Salvar');
    expect(save.attributes('disabled')).toBeDefined();

    await title.setValue('  Ligar para o cliente  ');
    await dueAt.setValue('2026-12-01T10:00');
    expect(save.attributes('disabled')).toBeUndefined();

    await save.trigger('click');
    await flushPromises();

    expect(dispatch).toHaveBeenCalledWith('kanban/createFollowUp', {
      conversationId: 7,
      followUp: {
        title: 'Ligar para o cliente',
        due_at: new Date('2026-12-01T10:00').toISOString(),
      },
    });
    expect(wrapper.find('input[type="text"]').exists()).toBe(false);
  });

  it('cancela sem gravar nada', async () => {
    const wrapper = mount(FollowUpsSection, { props: { conversationId: 7 } });

    await buttonByText(wrapper, 'Adicionar').trigger('click');
    await wrapper.find('input[type="text"]').setValue('Rascunho');
    await buttonByText(wrapper, 'Cancelar').trigger('click');

    expect(wrapper.find('input[type="text"]').exists()).toBe(false);
    expect(dispatch).not.toHaveBeenCalledWith(
      'kanban/createFollowUp',
      expect.anything()
    );
  });

  it('dá nome acessível aos dois campos do formulário', async () => {
    const wrapper = mount(FollowUpsSection, { props: { conversationId: 7 } });

    await buttonByText(wrapper, 'Adicionar').trigger('click');

    expect(
      wrapper.find('input[type="text"]').attributes('aria-label')
    ).toBeTruthy();
    const labelledBy = wrapper
      .find('input[type="datetime-local"]')
      .attributes('aria-labelledby');
    expect(wrapper.find(`#${labelledBy}`).text()).toContain('Follow-ups');
  });
});
