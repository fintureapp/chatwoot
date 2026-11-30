import { setBaseTitle, setUnreadBadge } from '../faviconHelper';

describe('faviconHelper (título)', () => {
  it('mantém o contador de não lidas ao trocar o nome da página', () => {
    setBaseTitle('Acompanhamento · Finture Chat');
    expect(document.title).toBe('Acompanhamento · Finture Chat');

    setUnreadBadge(3);
    expect(document.title).toBe('(3) Acompanhamento · Finture Chat');

    setBaseTitle('Início · Finture Chat');
    expect(document.title).toBe('(3) Início · Finture Chat');

    setUnreadBadge(0);
    expect(document.title).toBe('Início · Finture Chat');
  });
});
