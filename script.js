document.addEventListener('DOMContentLoaded', () => {
  const app = document.getElementById('app');
  const collapse = document.getElementById('collapse');
  const expand = document.getElementById('expand');
  const contentFrame = document.querySelector('iframe[name="contentFrame"]');
  const prevBtn = document.querySelector('[data-nav="prev"]');
  const nextBtn = document.querySelector('[data-nav="next"]');
  const navLinks = Array.from(document.querySelectorAll('.sidebar a[target="contentFrame"]'));
  const navContainer = document.querySelector('.content');
  const settingsToggle = document.getElementById('settingsToggle');
  const settingsModal = document.getElementById('settingsModal');
  const settingsBackdrop = document.getElementById('settingsBackdrop');
  const settingsClose = document.getElementById('settingsClose');
  const settingsReset = document.getElementById('settingsReset');
  const fontSizeInput = document.getElementById('fontSizeInput');
  const fontSizeValue = document.getElementById('fontSizeValue');
  const fontFamilySelect = document.getElementById('fontFamilySelect');

  const FONT_SIZE_DEFAULT = fontSizeInput ? Number.parseInt(fontSizeInput.getAttribute('value') || '18', 10) : 18;
  const FONT_SIZE_MIN = fontSizeInput ? Number.parseInt(fontSizeInput.getAttribute('min') || '14', 10) : 14;
  const FONT_SIZE_MAX = fontSizeInput ? Number.parseInt(fontSizeInput.getAttribute('max') || '26', 10) : 26;

  const FONT_FAMILY_OPTIONS = {
    system: 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    times: '"Times New Roman", Times, serif',
    roboto: '"Roboto", system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif',
    montserrat: '"Montserrat", system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif'
  };
  const FONT_FAMILY_DEFAULT_KEY = 'system';
  const FONT_FAMILY_DEFAULT = FONT_FAMILY_OPTIONS[FONT_FAMILY_DEFAULT_KEY];

  let lastFocusedElement = null;

  const resolveStorage = () => {
    try {
      const testKey = '__ebook-fontsize-test__';
      localStorage.setItem(testKey, '1');
      localStorage.removeItem(testKey);
      return localStorage;
    } catch (err) {
      console.warn('Không thể truy cập localStorage:', err);
      return null;
    }
  };

  const storage = resolveStorage();

  const normalizePath = (url) => {
    if (!url) return '';
    const [path] = url.split('#');
    return path.trim();
  };

  const parseOrder = () => {
    if (!navContainer) return [];
    const list = navContainer.getAttribute('data-nav-order');
    if (!list) return [];
    return list.split(',').map((item) => item.trim()).filter(Boolean);
  };

  const unique = (items) => {
    const seen = new Set();
    return items.filter((item) => {
      if (seen.has(item)) {
        return false;
      }
      seen.add(item);
      return true;
    });
  };

  const declaredOrder = parseOrder();
  const discoveredOrder = unique(
    navLinks.map((link) => normalizePath(link.getAttribute('href')))
  ).filter(Boolean);
  const pages = unique([...declaredOrder, ...discoveredOrder]);

  let currentPage = normalizePath(contentFrame ? contentFrame.getAttribute('src') : '');
  if (currentPage && !pages.includes(currentPage)) {
    pages.push(currentPage);
  }

  const setActiveLink = (targetHref) => {
    let matched = false;
    navLinks.forEach((link) => {
      const linkHref = link.getAttribute('href');
      const isMatch = linkHref === targetHref || (!matched && normalizePath(linkHref) === normalizePath(targetHref));
      if (isMatch) {
        link.classList.add('active');
        matched = true;
      } else {
        link.classList.remove('active');
      }
    });
  };

  const updateButtons = () => {
    if (!prevBtn || !nextBtn) return;
    const idx = pages.indexOf(currentPage);
    const hasIndex = idx !== -1;
    prevBtn.disabled = !hasIndex || idx === 0;
    nextBtn.disabled = !hasIndex || idx === pages.length - 1;
  };

  const clampFontSize = (value) => {
    const numeric = Number.parseInt(String(value), 10);
    if (!Number.isFinite(numeric)) {
      return FONT_SIZE_DEFAULT;
    }
    return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, numeric));
  };

  const storageKeyForFontSize = () => 'ebook-font-size';
  const storageKeyForFontFamily = () => 'ebook-font-family';

  const normalizeFontFamilyKey = (key) => (key && FONT_FAMILY_OPTIONS[key]) ? key : FONT_FAMILY_DEFAULT_KEY;

  const loadFontSize = () => {
    if (!storage) {
      return FONT_SIZE_DEFAULT;
    }
    const stored = storage.getItem(storageKeyForFontSize());
    if (stored === null) {
      return FONT_SIZE_DEFAULT;
    }
    return clampFontSize(stored);
  };

  const saveFontSize = (size) => {
    if (!storage) {
      return;
    }
    storage.setItem(storageKeyForFontSize(), String(clampFontSize(size)));
  };

  const clearFontSize = () => {
    if (!storage) {
      return;
    }
    storage.removeItem(storageKeyForFontSize());
  };

  const loadFontFamilyKey = () => {
    if (!storage) {
      return FONT_FAMILY_DEFAULT_KEY;
    }
    const stored = storage.getItem(storageKeyForFontFamily());
    return normalizeFontFamilyKey(stored);
  };

  const saveFontFamily = (key) => {
    if (!storage) {
      return;
    }
    const normalized = normalizeFontFamilyKey(key);
    storage.setItem(storageKeyForFontFamily(), normalized);
  };

  const clearFontFamily = () => {
    if (!storage) {
      return;
    }
    storage.removeItem(storageKeyForFontFamily());
  };

  const syncFontControls = (page) => {
    if (!fontSizeInput) {
      return;
    }
    const size = clampFontSize(loadFontSize());
    if (String(fontSizeInput.value) !== String(size)) {
      fontSizeInput.value = String(size);
    }
    if (fontSizeValue) {
      fontSizeValue.textContent = `${size}px`;
    }
    if (fontFamilySelect) {
      const familyKey = loadFontFamilyKey();
      if (fontFamilySelect.value !== familyKey) {
        fontFamilySelect.value = familyKey;
      }
    }
  };

  const applyFontSettingsToFrame = (explicitSize, explicitFamilyKey) => {
    if (!contentFrame) {
      return;
    }
    const doc = contentFrame.contentDocument || (contentFrame.contentWindow && contentFrame.contentWindow.document);
    if (!doc) {
      return;
    }
    const size = clampFontSize(explicitSize ?? loadFontSize());
    const pixels = `${size}px`;
    const familyKey = normalizeFontFamilyKey(explicitFamilyKey ?? loadFontFamilyKey());
    const familyValue = FONT_FAMILY_OPTIONS[familyKey] || FONT_FAMILY_DEFAULT;
    if (doc.documentElement) {
      doc.documentElement.style.setProperty('--ebook-font-size', pixels);
      doc.documentElement.style.setProperty('--ebook-font-family', familyValue);
      doc.documentElement.style.fontSize = pixels;
      doc.documentElement.style.fontFamily = familyValue;
    }
    if (doc.body) {
      doc.body.style.fontSize = pixels;
      doc.body.style.fontFamily = familyValue;
    }
    if (fontSizeValue) {
      fontSizeValue.textContent = pixels;
    }
    if (fontFamilySelect && fontFamilySelect.value !== familyKey) {
      fontFamilySelect.value = familyKey;
    }
  };

  const closeSettingsModal = () => {
    if (!settingsModal || settingsModal.hasAttribute('hidden')) {
      return;
    }
    settingsModal.setAttribute('hidden', '');
    if (settingsBackdrop) {
      settingsBackdrop.setAttribute('hidden', '');
    }
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
    }
  };

  const openSettingsModal = () => {
    if (!settingsModal || !settingsBackdrop) {
      return;
    }
    syncFontControls(currentPage);
    settingsModal.removeAttribute('hidden');
    settingsBackdrop.removeAttribute('hidden');
    lastFocusedElement = document.activeElement;
    const focusTarget = fontSizeInput || settingsModal.querySelector('button, [href], input, select, textarea, [tabindex]');
    if (focusTarget) {
      focusTarget.focus({ preventScroll: true });
    }
  };

  const navigateFrame = (direction) => {
    if (!contentFrame) return;
    const idx = pages.indexOf(currentPage);
    if (idx === -1) return;
    const offset = direction === 'next' ? 1 : -1;
    const nextIdx = idx + offset;
    if (nextIdx < 0 || nextIdx >= pages.length) return;
    const nextPage = pages[nextIdx];
    contentFrame.src = nextPage;
    currentPage = nextPage;
    setActiveLink(nextPage);
    updateButtons();
    syncFontControls(nextPage);
  };

  if (collapse && app) {
    collapse.addEventListener('click', () => {
      app.classList.add('collapsed');
    });
  }

  if (expand && app) {
    expand.addEventListener('click', () => {
      app.classList.remove('collapsed');
    });
  }

  document.querySelectorAll('.sidebar .h1').forEach((h1) => {
    h1.addEventListener('click', () => {
      const sub = h1.nextElementSibling;
      const open = sub && sub.style.display === 'block';
      if (sub) {
        sub.style.display = open ? 'none' : 'block';
      }
    });
  });

  if (prevBtn) {
    prevBtn.addEventListener('click', () => navigateFrame('prev'));
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => navigateFrame('next'));
  }

  if (settingsToggle) {
    settingsToggle.addEventListener('click', () => {
      openSettingsModal();
    });
  }

  if (settingsClose) {
    settingsClose.addEventListener('click', () => {
      closeSettingsModal();
    });
  }

  if (settingsBackdrop) {
    settingsBackdrop.addEventListener('click', () => {
      closeSettingsModal();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeSettingsModal();
    }
  });

  if (fontSizeInput) {
    fontSizeInput.addEventListener('input', () => {
      const size = clampFontSize(fontSizeInput.value);
      fontSizeInput.value = String(size);
      if (fontSizeValue) {
        fontSizeValue.textContent = `${size}px`;
      }
      saveFontSize(size);
      applyFontSettingsToFrame(size);
    });
  }

  if (fontFamilySelect) {
    fontFamilySelect.addEventListener('change', () => {
      const selectedKey = normalizeFontFamilyKey(fontFamilySelect.value);
      fontFamilySelect.value = selectedKey;
      saveFontFamily(selectedKey);
      applyFontSettingsToFrame(undefined, selectedKey);
    });
  }

  if (settingsReset) {
    settingsReset.addEventListener('click', () => {
      clearFontSize();
      clearFontFamily();
      const size = clampFontSize(loadFontSize());
      const familyKey = loadFontFamilyKey();
      if (fontSizeInput) {
        fontSizeInput.value = String(size);
      }
      if (fontSizeValue) {
        fontSizeValue.textContent = `${size}px`;
      }
      if (fontFamilySelect) {
        fontFamilySelect.value = familyKey;
      }
      applyFontSettingsToFrame(size, familyKey);
    });
  }

  navLinks.forEach((link) => {
    link.addEventListener('click', () => {
      const href = link.getAttribute('href');
      currentPage = normalizePath(href);
      setActiveLink(href);
      updateButtons();
      syncFontControls(currentPage);
    });
  });

  if (contentFrame) {
    contentFrame.addEventListener('load', () => {
      try {
        const frameLocation = contentFrame.contentWindow.location;
        if (frameLocation && frameLocation.pathname) {
          const pathParts = frameLocation.pathname.split('/');
          const filename = pathParts[pathParts.length - 1] || '';
          if (filename) {
            currentPage = filename;
          }
        }
      } catch (err) {
        // Ignore cross-origin issues; fall back to original src attribute.
      }

      if (!currentPage) {
        currentPage = normalizePath(contentFrame.getAttribute('src'));
      }

      setActiveLink(currentPage);
      updateButtons();
      syncFontControls(currentPage);
      applyFontSettingsToFrame();
    });
  }

  updateButtons();
  setActiveLink(contentFrame ? contentFrame.getAttribute('src') : '');
  syncFontControls(currentPage);
  applyFontSettingsToFrame();
});
