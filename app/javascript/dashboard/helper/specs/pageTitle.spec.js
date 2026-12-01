import { sectionLabelKey, buildPageTitle } from '../pageTitle';

describe('pageTitle', () => {
  it('mapeia a seção da rota para o rótulo da sidebar', () => {
    expect(sectionLabelKey('/app/accounts/1/kanban-sdr-ai')).toBe(
      'SIDEBAR.KANBAN'
    );
    expect(sectionLabelKey('/app/accounts/1/inicio?tipo=whatsapp')).toBe(
      'SIDEBAR.FINTURE_HOME'
    );
    expect(sectionLabelKey('/app/accounts/1/conversations/42')).toBe(
      'SIDEBAR.CONVERSATIONS'
    );
    expect(sectionLabelKey('/app/accounts/1/settings/inboxes/list')).toBe(
      'SIDEBAR.SETTINGS'
    );
  });

  it('não inventa rótulo para seções desconhecidas', () => {
    expect(sectionLabelKey('/app/accounts/1/desconhecida')).toBeNull();
    expect(sectionLabelKey('/app/login')).toBeNull();
    expect(sectionLabelKey(undefined)).toBeNull();
  });

  it('monta "<Página> · <Produto>" e cai no produto sem página', () => {
    expect(buildPageTitle('Acompanhamento', 'Finture Chat')).toBe(
      'Acompanhamento · Finture Chat'
    );
    expect(buildPageTitle('', 'Finture Chat')).toBe('Finture Chat');
  });
});
