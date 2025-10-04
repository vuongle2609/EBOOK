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

  const SIZE_KEY = 'ebook-font-size';
  const FAMILY_KEY = 'ebook-font-family';
  const FONT_FAMILY_OPTIONS = {
    system: 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    times: '"Times New Roman", Times, serif',
    roboto: '"Roboto", system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif',
    montserrat: '"Montserrat", system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif'
  };
  const FONT_FAMILY_DEFAULT_KEY = 'system';

  const normalizeFamilyKey = (key) => (key && FONT_FAMILY_OPTIONS[key]) ? key : FONT_FAMILY_DEFAULT_KEY;

  let appliedSize = null;
  let appliedFamilyKey = null;

  const apply = (size, familyKey) => {
    const pixels = `${size}px`;
    const family = FONT_FAMILY_OPTIONS[normalizeFamilyKey(familyKey)];
    if (document.documentElement) {
      document.documentElement.style.setProperty('--ebook-font-size', pixels);
      document.documentElement.style.setProperty('--ebook-font-family', family);
      document.documentElement.style.fontSize = pixels;
      document.documentElement.style.fontFamily = family;
    }
    if (document.body) {
      document.body.style.fontSize = pixels;
      document.body.style.fontFamily = family;
    }
    appliedSize = size;
    appliedFamilyKey = normalizeFamilyKey(familyKey);
    console.info('[ebook-fontsize] Applied settings', { size: pixels, familyKey: appliedFamilyKey, family });
  };

  const sync = () => {
    const storedSize = storage.getItem(SIZE_KEY);
    const nextSize = storedSize === null ? DEFAULT_SIZE : clamp(storedSize);
    const storedFamily = storage.getItem(FAMILY_KEY);
    const nextFamilyKey = normalizeFamilyKey(storedFamily);
    if (nextSize !== appliedSize || nextFamilyKey !== appliedFamilyKey) {
      apply(nextSize, nextFamilyKey);
    } else {
      console.debug('[ebook-fontsize] Settings unchanged', {
        size: `${nextSize}px`,
        familyKey: nextFamilyKey
      });
    }
  };

  document.addEventListener('DOMContentLoaded', sync, { once: true });
  window.addEventListener('storage', (event) => {
    if (event.key === SIZE_KEY || event.key === FAMILY_KEY) {
      sync();
    }
  });

  setInterval(sync, 1000);
})();
