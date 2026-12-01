// Enquanto um painel modal (teleportado para o <body>) está aberto, o resto do
// app fica inerte para teclado e leitor de tela. Os avisos globais marcados
// com data-app-notice (snackbar, aviso de rede) continuam acessíveis.
export const setAppBackgroundInert = (
  value,
  root = document.getElementById('app')
) => {
  if (!root) return;
  Array.from(root.children).forEach(child => {
    if (child.hasAttribute('data-app-notice')) return;
    child.inert = value;
  });
};
