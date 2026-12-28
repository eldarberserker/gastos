// Se carga en <head>, antes de pintar, para no mostrar un instante el tema equivocado.
(() => {
  const CLAVE = 'tema';
  const sistema = matchMedia('(prefers-color-scheme: dark)');
  const leer = () => {
    try { const t = localStorage.getItem(CLAVE); return ['light', 'dark'].includes(t) ? t : 'auto'; } catch { return 'auto'; }
  };
  function aplicar(tema = leer()) {
    const raiz = document.documentElement;
    raiz.dataset.theme = tema === 'auto' ? (sistema.matches ? 'dark' : 'light') : tema;
    let meta = document.querySelector('meta[name=theme-color]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
    meta.content = getComputedStyle(raiz).getPropertyValue('--bg-canvas').trim();
  }
  window.tema = {
    leer,
    guardar(t) {
      try { if (t === 'auto') localStorage.removeItem(CLAVE); else localStorage.setItem(CLAVE, t); } catch { /* sin almacenamiento: vale para esta visita */ }
      aplicar(t);
    },
  };
  sistema.addEventListener('change', () => aplicar());
  aplicar();
})();
