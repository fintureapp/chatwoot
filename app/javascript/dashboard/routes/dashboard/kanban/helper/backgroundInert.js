// Enquanto um painel modal (teleportado para o <body>) está aberto, o resto do
// app fica inerte para teclado e leitor de tela. Os avisos globais marcados
// com data-app-notice (snackbar, aviso de rede) continuam acessíveis.

// O Vue monta no <div id="app"> do vueapp.html.erb e a raiz do App.vue também
// tem id="app". Os blocos do app (conteúdo, snackbar, aviso de rede) são
// filhos do #app interno.
const appRoot = () => {
  const mount = document.getElementById('app');
  return mount?.querySelector(':scope > #app') || mount;
};

export const setAppBackgroundInert = (value, root = appRoot()) => {
  if (!root) return;
  Array.from(root.children).forEach(child => {
    if (child.hasAttribute('data-app-notice')) return;
    child.inert = value;
  });
};
