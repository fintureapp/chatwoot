import { useKbd, getModifierKey } from '../useKbd';

const comPlataforma = (plataforma, fn) => {
  const original = Object.getOwnPropertyDescriptor(
    window.navigator,
    'platform'
  );
  Object.defineProperty(window.navigator, 'platform', {
    value: plataforma,
    configurable: true,
  });
  try {
    fn();
  } finally {
    if (original) Object.defineProperty(window.navigator, 'platform', original);
    else delete window.navigator.platform;
  }
};

describe('useKbd (atalhos conforme o sistema)', () => {
  it('mostra os nomes das teclas no Windows', () => {
    comPlataforma('Win32', () => {
      expect(useKbd(['$mod', 'k']).value).toBe('CTRL K');
      expect(useKbd(['alt', 'shift', 'o']).value).toBe('ALT SHIFT O');
      expect(getModifierKey()).toBe('Ctrl');
    });
  });

  it('mantém os símbolos no macOS', () => {
    comPlataforma('MacIntel', () => {
      expect(useKbd(['$mod', 'k']).value).toBe('⌘ K');
      expect(useKbd(['alt', 'shift']).value).toBe('⌥ ⇧');
      expect(getModifierKey()).toBe('⌘');
    });
  });
});
