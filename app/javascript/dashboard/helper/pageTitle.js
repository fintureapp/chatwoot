// Título da aba por página (DS White-Label, WCAG 2.4.2): "<Página> · <Produto>".
// Usa os rótulos que a sidebar já mostra (sem chaves i18n novas) e o primeiro
// segmento da rota depois de /accounts/:id/.
const SECTION_LABEL_KEYS = {
  inicio: 'SIDEBAR.FINTURE_HOME',
  'inbox-view': 'SIDEBAR.NOTIFICATIONS',
  'kanban-sdr-ai': 'SIDEBAR.KANBAN',
  'gestao-clientes': 'SIDEBAR.CUSTOMERS',
  dashboard: 'SIDEBAR.CONVERSATIONS',
  conversations: 'SIDEBAR.CONVERSATIONS',
  inbox: 'SIDEBAR.CONVERSATIONS',
  label: 'SIDEBAR.CONVERSATIONS',
  team: 'SIDEBAR.CONVERSATIONS',
  custom_view: 'SIDEBAR.CONVERSATIONS',
  mentions: 'SIDEBAR.CONVERSATIONS',
  participating: 'SIDEBAR.CONVERSATIONS',
  unattended: 'SIDEBAR.CONVERSATIONS',
  contacts: 'SIDEBAR.CONTACTS',
  companies: 'SIDEBAR.COMPANIES',
  reports: 'SIDEBAR.REPORTS',
  campaigns: 'SIDEBAR.CAMPAIGNS',
  portals: 'SIDEBAR.HELP_CENTER.TITLE',
  captain: 'SIDEBAR.CAPTAIN',
  settings: 'SIDEBAR.SETTINGS',
};

export const sectionLabelKey = path => {
  const match = /\/accounts\/[^/]+\/([^/?#]+)/.exec(path || '');
  return match ? SECTION_LABEL_KEYS[match[1]] || null : null;
};

export const buildPageTitle = (pageLabel, productName) =>
  pageLabel ? `${pageLabel} · ${productName}` : productName;
