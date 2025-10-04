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

  /* ----------------------------- Highlighting ----------------------------- */

  const pageIdentifier = (() => {
    const path = window.location.pathname || '';
    const name = path.split('/').pop();
    return name || 'index';
  })();
  const HIGHLIGHT_KEY = `ebook-highlights:${pageIdentifier}`;

  const loadHighlightRecords = () => {
    if (!storage) {
      return [];
    }
    const raw = storage.getItem(HIGHLIGHT_KEY);
    if (!raw) {
      return [];
    }
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn('Không thể đọc highlight đã lưu:', err);
      return [];
    }
  };

  let highlightRecords = loadHighlightRecords();

  const persistHighlights = () => {
    if (!storage) {
      return;
    }
    storage.setItem(HIGHLIGHT_KEY, JSON.stringify(highlightRecords));
  };

  const ensureHighlightStyles = () => {
    if (document.getElementById('ebookHighlightStyles')) {
      return;
    }
    const style = document.createElement('style');
    style.id = 'ebookHighlightStyles';
    style.textContent = `
      .ebook-highlight {
        background: #fff59d;
        padding: 0 2px;
        border-radius: 3px;
      }
      .ebook-highlight-menu,
      .ebook-highlight-context {
        position: absolute;
        background: #fff;
        border: 1px solid rgba(0, 0, 0, 0.15);
        border-radius: 8px;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.18);
        padding: 6px;
        display: none;
        z-index: 9999;
        min-width: 140px;
      }
      .ebook-highlight-menu button,
      .ebook-highlight-context button {
        width: 100%;
        background: transparent;
        border: none;
        padding: 6px 8px;
        cursor: pointer;
        text-align: left;
        font-size: 14px;
      }
      .ebook-highlight-menu button:hover,
      .ebook-highlight-context button:hover,
      .ebook-highlight-menu button:focus-visible,
      .ebook-highlight-context button:focus-visible {
        background: rgba(0, 0, 0, 0.08);
        outline: none;
      }
    `;
    document.head.appendChild(style);
  };

  const getNodePath = (node) => {
    const path = [];
    let current = node;
    while (current && current !== document.body) {
      const parent = current.parentNode;
      if (!parent) {
        break;
      }
      const index = Array.prototype.indexOf.call(parent.childNodes, current);
      path.unshift(index);
      current = parent;
    }
    return path;
  };

  const resolvePath = (path) => {
    let current = document.body;
    for (const index of path) {
      if (!current || !current.childNodes || !current.childNodes.length) {
        return null;
      }
      current = current.childNodes[index];
      if (!current) {
        return null;
      }
    }
    return current || null;
  };

  const clampOffsetForNode = (node, offset) => {
    if (!node) {
      return 0;
    }
    const length = node.nodeType === Node.TEXT_NODE ? node.textContent.length : node.childNodes.length;
    return Math.min(Math.max(offset, 0), length);
  };

  const serializeRange = (range) => ({
    start: {
      path: getNodePath(range.startContainer),
      offset: range.startOffset
    },
    end: {
      path: getNodePath(range.endContainer),
      offset: range.endOffset
    },
    text: range.toString()
  });

  const deserializeRange = (data) => {
    if (!data || !data.start || !data.end) {
      return null;
    }
    const startNode = resolvePath(data.start.path || []);
    const endNode = resolvePath(data.end.path || []);
    if (!startNode || !endNode) {
      return null;
    }
    const range = document.createRange();
    range.setStart(startNode, clampOffsetForNode(startNode, data.start.offset));
    range.setEnd(endNode, clampOffsetForNode(endNode, data.end.offset));
    if (range.collapsed) {
      return null;
    }
    return range;
  };

  const generateHighlightId = () => `hl-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 8)}`;

  const insertHighlight = (range, id) => {
    if (!range || range.collapsed) {
      return null;
    }
    const wrapper = document.createElement('mark');
    wrapper.className = 'ebook-highlight';
    wrapper.setAttribute('data-highlight-id', id);
    const fragment = range.extractContents();
    wrapper.appendChild(fragment);
    range.insertNode(wrapper);
    wrapper.normalize();
    const parent = wrapper.parentNode;
    if (parent) {
      parent.normalize();
    }
    return wrapper;
  };

  const restoreHighlights = () => {
    if (!Array.isArray(highlightRecords) || !highlightRecords.length) {
      return;
    }
    const failedIds = [];
    highlightRecords.forEach((record) => {
      const range = deserializeRange(record);
      if (!range) {
        failedIds.push(record.id);
        return;
      }
      insertHighlight(range, record.id);
    });
    if (failedIds.length) {
      highlightRecords = highlightRecords.filter((record) => !failedIds.includes(record.id));
      persistHighlights();
    }
  };

  let highlightMenu;
  let highlightMenuButton;
  let pendingSelection = null;

  const hideHighlightMenu = () => {
    if (highlightMenu) {
      highlightMenu.style.display = 'none';
    }
    pendingSelection = null;
  };

  const ensureHighlightMenu = () => {
    if (highlightMenu) {
      return;
    }
    highlightMenu = document.createElement('div');
    highlightMenu.className = 'ebook-highlight-menu';
    highlightMenu.setAttribute('role', 'menu');
    highlightMenuButton = document.createElement('button');
    highlightMenuButton.type = 'button';
    highlightMenuButton.textContent = 'Đánh dấu';
    highlightMenuButton.addEventListener('mousedown', (event) => {
      event.preventDefault();
    });
    highlightMenuButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!pendingSelection) {
        hideHighlightMenu();
        return;
      }
      const id = generateHighlightId();
      const record = {
        id,
        start: pendingSelection.start,
        end: pendingSelection.end,
        text: pendingSelection.text
      };
      const highlightElement = insertHighlight(pendingSelection.range, id);
      if (highlightElement) {
        highlightRecords.push(record);
        persistHighlights();
      }
      window.getSelection().removeAllRanges();
      hideHighlightMenu();
    });
    highlightMenu.appendChild(highlightMenuButton);
    highlightMenu.addEventListener('mousedown', (event) => {
      event.preventDefault();
    });
    document.body.appendChild(highlightMenu);
  };

  const showHighlightMenu = (range) => {
    ensureHighlightMenu();
    if (!highlightMenu) {
      return;
    }
    const rect = range.getBoundingClientRect();
    const top = rect.bottom + window.scrollY + 8;
    const left = rect.left + window.scrollX;
    highlightMenu.style.left = `${Math.max(left, 8)}px`;
    highlightMenu.style.top = `${Math.max(top, 8)}px`;
    highlightMenu.style.display = 'block';
  };

  const captureCurrentSelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }
    const range = selection.getRangeAt(0);
    if (range.collapsed) {
      return null;
    }
    const ancestor = range.commonAncestorContainer;
    if (!document.body.contains(ancestor)) {
      return null;
    }
    if ((highlightMenu && highlightMenu.contains(ancestor)) || (contextMenu && contextMenu.contains(ancestor))) {
      return null;
    }
    const clone = range.cloneRange();
    return {
      range: clone,
      ...serializeRange(clone)
    };
  };

  const scheduleSelectionCheck = () => {
    setTimeout(() => {
      const captured = captureCurrentSelection();
      if (!captured) {
        hideHighlightMenu();
        return;
      }
      pendingSelection = captured;
      showHighlightMenu(captured.range);
    }, 0);
  };

  let contextMenu;
  let contextMenuButton;
  let contextHighlight = null;

  const hideContextMenu = () => {
    if (contextMenu) {
      contextMenu.style.display = 'none';
    }
    contextHighlight = null;
  };

  const ensureContextMenu = () => {
    if (contextMenu) {
      return;
    }
    contextMenu = document.createElement('div');
    contextMenu.className = 'ebook-highlight-context';
    contextMenu.setAttribute('role', 'menu');
    contextMenuButton = document.createElement('button');
    contextMenuButton.type = 'button';
    contextMenuButton.textContent = 'Bỏ đánh dấu';
    contextMenuButton.addEventListener('mousedown', (event) => {
      event.preventDefault();
    });
    contextMenuButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!contextHighlight) {
        hideContextMenu();
        return;
      }
      const highlightId = contextHighlight.getAttribute('data-highlight-id');
      const parent = contextHighlight.parentNode;
      while (contextHighlight.firstChild) {
        parent.insertBefore(contextHighlight.firstChild, contextHighlight);
      }
      parent.removeChild(contextHighlight);
      parent.normalize();
      if (highlightId) {
        highlightRecords = highlightRecords.filter((record) => record.id !== highlightId);
        persistHighlights();
      }
      hideContextMenu();
    });
    contextMenu.appendChild(contextMenuButton);
    contextMenu.addEventListener('mousedown', (event) => {
      event.preventDefault();
    });
    document.body.appendChild(contextMenu);
  };

  const showContextMenu = (event, highlightElement) => {
    ensureContextMenu();
    if (!contextMenu) {
      return;
    }
    contextHighlight = highlightElement;
    contextMenu.style.left = `${event.pageX + 4}px`;
    contextMenu.style.top = `${event.pageY + 4}px`;
    contextMenu.style.display = 'block';
  };

  const initHighlightFeature = () => {
    ensureHighlightStyles();
    restoreHighlights();

    document.addEventListener('mouseup', scheduleSelectionCheck);
    document.addEventListener('keyup', (event) => {
      if (event.key === 'Escape') {
        hideHighlightMenu();
        hideContextMenu();
        return;
      }
      scheduleSelectionCheck();
    });
    document.addEventListener('selectionchange', () => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        hideHighlightMenu();
      }
    });
    document.addEventListener('contextmenu', (event) => {
      const highlightElement = event.target && event.target.closest ? event.target.closest('.ebook-highlight') : null;
      if (highlightElement) {
        event.preventDefault();
        hideHighlightMenu();
        showContextMenu(event, highlightElement);
      } else {
        hideContextMenu();
      }
    });
    document.addEventListener('click', (event) => {
      if (highlightMenu && !highlightMenu.contains(event.target)) {
        hideHighlightMenu();
      }
      if (contextMenu && !contextMenu.contains(event.target)) {
        hideContextMenu();
      }
    });
    window.addEventListener('scroll', () => {
      hideHighlightMenu();
      hideContextMenu();
    }, true);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        hideHighlightMenu();
        hideContextMenu();
      }
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHighlightFeature);
  } else {
    initHighlightFeature();
  }
})();
