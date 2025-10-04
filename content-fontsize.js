(() => {
  const storage = (() => {
    try {
      const testKey = '__ebook-fontsize-test__';
      localStorage.setItem(testKey, '1');
      localStorage.removeItem(testKey);
      console.info('[ebook-fontsize] localStorage available inside iframe');
      return localStorage;
    } catch (err) {
      console.warn('Không thể truy cập localStorage trong iframe:', err);
      return null;
    }
  })();

  if (!storage) {
    return;
  }

  const DEFAULT_SIZE = 18;
  const MIN_SIZE = 14;
  const MAX_SIZE = 26;

  const clamp = (value) => {
    const numeric = Number.parseInt(String(value), 10);
    if (!Number.isFinite(numeric)) {
      return DEFAULT_SIZE;
    }
    return Math.min(MAX_SIZE, Math.max(MIN_SIZE, numeric));
  };

  const key = 'ebook-font-size';
  let appliedSize = null;

  const apply = (size) => {
    const pixels = `${size}px`;
    if (document.documentElement) {
      document.documentElement.style.setProperty('--ebook-font-size', pixels);
      document.documentElement.style.fontSize = pixels;
    }
    if (document.body) {
      document.body.style.fontSize = pixels;
    }
    appliedSize = size;
    console.info('[ebook-fontsize] Applied size', { key, size: pixels });
  };

  const sync = () => {
    const stored = storage.getItem(key);
    const nextSize = stored === null ? DEFAULT_SIZE : clamp(stored);
    if (nextSize !== appliedSize) {
      apply(nextSize);
    } else {
      console.debug('[ebook-fontsize] Size unchanged', { key, size: `${nextSize}px` });
    }
  };

  document.addEventListener('DOMContentLoaded', sync, { once: true });
  window.addEventListener('storage', (event) => {
    if (event.key === key) {
      sync();
    }
  });

  setInterval(sync, 1000);
})();
