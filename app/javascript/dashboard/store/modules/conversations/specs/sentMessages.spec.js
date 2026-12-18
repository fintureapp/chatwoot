import { createStore } from 'vuex';
import types from '../../../mutation-types';
import conversations from '../index';
import { mergeLatestMessages } from '../helpers';
import MessageApi from '../../../../api/inbox/message';

vi.mock('../../../../api/inbox/message', () => ({
  default: { getPreviousMessages: vi.fn(), create: vi.fn(), retry: vi.fn() },
}));

const CONVERSATION_ID = 10;
const ECHO_ID = 'c5f0-temp';

const serverMessage = id => ({
  id,
  content: `message ${id}`,
  conversation_id: CONVERSATION_ID,
  created_at: 1000 + id,
});

const conversation = (id, messages) => ({
  id,
  messages,
  meta: { sender: { id } },
});

const pendingMessage = {
  id: ECHO_ID,
  echo_id: ECHO_ID,
  content: 'message 6',
  conversation_id: CONVERSATION_ID,
  created_at: 1006,
};

const deferred = () => {
  const result = {};
  result.promise = new Promise((resolve, reject) => {
    Object.assign(result, { resolve, reject });
  });
  return result;
};

describe('messages sent by the agent', () => {
  let store;
  let savedMessages;

  const chat = () =>
    store.state.allConversations.find(c => c.id === CONVERSATION_ID);
  const messageIds = () => chat().messages.map(({ id }) => id);
  const open = id =>
    store.dispatch('setActiveChat', {
      data: store.state.allConversations.find(c => c.id === id),
    });
  const send = () =>
    store.dispatch('sendMessageWithData', pendingMessage).catch(() => {});
  const listRequestedBeforeSending = () => [
    conversation(CONVERSATION_ID, [serverMessage(5)]),
    conversation(20, [{ ...serverMessage(90), conversation_id: 20 }]),
  ];

  beforeEach(async () => {
    savedMessages = [1, 2, 3, 4, 5].map(serverMessage);
    // Same rules as MessageFinder, with ids in chronological order
    MessageApi.getPreviousMessages.mockImplementation(
      async ({ conversationId, after, before }) => {
        let payload = conversationId === CONVERSATION_ID ? savedMessages : [];
        if (before) payload = payload.filter(({ id }) => id < before);
        payload = after
          ? payload.filter(({ id }) => id >= after)
          : payload.slice(-20);
        return { data: { meta: {}, payload: payload.map(m => ({ ...m })) } };
      }
    );
    MessageApi.create.mockImplementation(async () => {
      savedMessages.push(serverMessage(6));
      return { data: { ...serverMessage(6), echo_id: ECHO_ID } };
    });

    store = createStore({
      ...conversations,
      state: {
        ...conversations.state,
        allConversations: [],
        attachments: {},
        unsentMessages: {},
        selectedChatId: null,
      },
      modules: {
        conversationMetadata: {
          namespaced: true,
          mutations: { [types.SET_CONVERSATION_METADATA]: () => {} },
        },
      },
    });
    store.commit(types.SET_ALL_CONVERSATION, listRequestedBeforeSending());
    await open(CONVERSATION_ID);
  });

  it('loads the conversation history when it is opened', () => {
    expect(messageIds()).toEqual([1, 2, 3, 4, 5]);
    expect(chat().dataFetched).toBe(true);
  });

  it('stay after an outdated list arrives with another conversation open', async () => {
    await send();
    await open(20);
    store.commit(types.SET_ALL_CONVERSATION, listRequestedBeforeSending());
    await open(CONVERSATION_ID);

    expect(messageIds()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('stay when the filter changes while the message is being sent', async () => {
    const sending = send();
    store.commit(types.EMPTY_ALL_CONVERSATION);
    await sending;
    store.commit(types.SET_ALL_CONVERSATION, listRequestedBeforeSending());
    await open(CONVERSATION_ID);

    expect(messageIds()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it.each([
    ['filter', () => store.commit(types.EMPTY_ALL_CONVERSATION)],
    ['conversation', () => open(20)],
  ])(
    'keep showing the failure when the %s changes before it fails',
    async (_, leave) => {
      const request = deferred();
      MessageApi.create.mockReturnValue(request.promise);

      const sending = send();
      await leave();
      request.reject(new Error('Network Error'));
      await sending;
      store.commit(types.SET_ALL_CONVERSATION, listRequestedBeforeSending());
      await open(CONVERSATION_ID);

      expect(messageIds()).toEqual([1, 2, 3, 4, 5, ECHO_ID]);
      expect(chat().messages.at(-1).status).toBe('failed');
    }
  );

  it('are shown once when a failed message is sent again', async () => {
    MessageApi.create.mockRejectedValueOnce(new Error('Network Error'));
    await send();
    await send();
    await open(20);
    store.commit(types.SET_ALL_CONVERSATION, listRequestedBeforeSending());
    await open(CONVERSATION_ID);

    expect(messageIds()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('are shown once when the history loads before the send response', async () => {
    const request = deferred();
    MessageApi.create.mockReturnValue(request.promise);

    const sending = send();
    await open(20);
    store.commit(types.SET_ALL_CONVERSATION, listRequestedBeforeSending());
    savedMessages.push(serverMessage(6));
    await open(CONVERSATION_ID);
    request.resolve({ data: { ...serverMessage(6), echo_id: ECHO_ID } });
    await sending;

    expect(messageIds()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('are not marked as failed when only the response was lost', async () => {
    const request = deferred();
    MessageApi.create.mockReturnValue(request.promise);

    const sending = send();
    store.commit(types.ADD_MESSAGE, { ...serverMessage(6), echo_id: ECHO_ID });
    request.reject(new Error('Network Error'));
    await sending;

    expect(messageIds()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('loads everything from a linked older message', async () => {
    savedMessages = Array.from({ length: 60 }, (_, i) => serverMessage(i + 1));
    store.commit(types.EMPTY_ALL_CONVERSATION);
    store.commit(types.SET_ALL_CONVERSATION, [
      conversation(CONVERSATION_ID, [serverMessage(60)]),
    ]);
    await store.dispatch('setActiveChat', { data: chat(), after: '15' });

    expect(messageIds()).toEqual(Array.from({ length: 46 }, (_, i) => i + 15));
  });

  it('tries again on reopening when the messages could not be loaded', async () => {
    await open(20);
    store.commit(types.SET_ALL_CONVERSATION, listRequestedBeforeSending());
    MessageApi.getPreviousMessages.mockRejectedValueOnce(new Error('network'));
    await open(CONVERSATION_ID);
    expect(chat().dataFetched).toBeUndefined();

    await open(20);
    await open(CONVERSATION_ID);
    expect(messageIds()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('#mergeLatestMessages', () => {
  it('prefers the server copy and keeps newer local messages', () => {
    const current = [serverMessage(4), serverMessage(5), serverMessage(6)];
    const latest = [{ ...serverMessage(5), content: 'edited' }];

    expect(mergeLatestMessages(current, latest)).toEqual([
      latest[0],
      serverMessage(6),
    ]);
  });

  it('does not leave a gap between old messages and the latest ones', () => {
    const merged = mergeLatestMessages(
      [serverMessage(5)],
      [serverMessage(30), serverMessage(31)]
    );
    expect(merged.map(({ id }) => id)).toEqual([30, 31]);
  });

  it('keeps the current messages when the server returns none', () => {
    expect(mergeLatestMessages([serverMessage(5)], [])).toEqual([
      serverMessage(5),
    ]);
  });
});
