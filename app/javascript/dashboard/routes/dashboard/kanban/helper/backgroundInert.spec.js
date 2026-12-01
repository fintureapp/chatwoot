import { setAppBackgroundInert } from './backgroundInert';

const montarApp = () => {
  const root = document.createElement('div');
  root.innerHTML =
    '<main></main><div data-app-notice>Erro ao mover</div><aside></aside>';
  return root;
};

describe('setAppBackgroundInert', () => {
  it('deixa o conteúdo inerte e mantém os avisos globais acessíveis', () => {
    const root = montarApp();
    setAppBackgroundInert(true, root);
    expect(root.querySelector('main').inert).toBe(true);
    expect(root.querySelector('aside').inert).toBe(true);
    expect(root.querySelector('[data-app-notice]').inert).toBeFalsy();
  });

  it('desfaz ao fechar o painel', () => {
    const root = montarApp();
    setAppBackgroundInert(true, root);
    setAppBackgroundInert(false, root);
    expect(root.querySelector('main').inert).toBe(false);
    expect(root.querySelector('aside').inert).toBe(false);
  });

  it('não falha sem o #app', () => {
    expect(() => setAppBackgroundInert(true, null)).not.toThrow();
  });
});
