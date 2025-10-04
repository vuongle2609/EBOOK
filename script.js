document.addEventListener('DOMContentLoaded', () => {
  const app = document.getElementById('app');
  const collapse = document.getElementById('collapse');
  const expand = document.getElementById('expand');
  const contentFrame = document.querySelector('iframe[name="contentFrame"]');
  const prevBtn = document.querySelector('[data-nav="prev"]');
  const nextBtn = document.querySelector('[data-nav="next"]');
  const navLinks = Array.from(document.querySelectorAll('.sidebar a[target="contentFrame"]'));
  const navContainer = document.querySelector('.content');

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

  navLinks.forEach((link) => {
    link.addEventListener('click', () => {
      const href = link.getAttribute('href');
      currentPage = normalizePath(href);
      setActiveLink(href);
      updateButtons();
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
    });
  }

  updateButtons();
  setActiveLink(contentFrame ? contentFrame.getAttribute('src') : '');
});
