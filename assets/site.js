(() => {
  'use strict';

  const html = document.documentElement;
  html.classList.add('js');
  const themeButton = document.querySelector('.theme-toggle');
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const applyTheme = theme => {
    html.dataset.theme = theme;
    themeButton.setAttribute('aria-pressed', String(theme === 'dark'));
    themeButton.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  };
  let hasCustomTheme = false;
  try { hasCustomTheme = ['light', 'dark'].includes(localStorage.getItem('shiwei-theme')); } catch { /* Private browsing can disable storage. */ }
  applyTheme(html.dataset.theme || (systemTheme.matches ? 'dark' : 'light'));
  themeButton.addEventListener('click', event => {
    const theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
    const commit = () => {
      applyTheme(theme);
      hasCustomTheme = true;
      try { localStorage.setItem('shiwei-theme', theme); } catch { /* Theme still works without persistence. */ }
    };
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduceMotion) {
      commit();
      return;
    }
    const rect = themeButton.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    const endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    html.classList.add('theme-switching');
    const transition = document.startViewTransition(commit);
    transition.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`] },
          { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      })
      .catch(() => {});
    transition.finished.finally(() => html.classList.remove('theme-switching'));
  });
  systemTheme.addEventListener('change', event => { if (!hasCustomTheme) applyTheme(event.matches ? 'dark' : 'light'); });

  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.main-nav');
  const closeMenu = () => {
    nav.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation');
  };
  menuButton.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', `${open ? 'Close' : 'Open'} navigation`);
  });
  nav.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('click', event => { if (!event.target.closest('.header-actions')) closeMenu(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); menuButton.focus(); } });
  window.matchMedia('(min-width: 651px)').addEventListener('change', closeMenu);

  const revealElements = [...document.querySelectorAll('.reveal')];
  let revealObserver;
  const markVisible = el => {
    el.classList.add('visible');
    revealObserver?.unobserve(el);
  };
  if ('IntersectionObserver' in window) {
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) markVisible(entry.target); });
    }, { threshold: 0.01, rootMargin: '0px 0px 60px 0px' });
    revealElements.forEach(section => revealObserver.observe(section));
  } else revealElements.forEach(markVisible);

  const navLinks = [...nav.querySelectorAll('a')];
  const anchorLinks = navLinks.filter(link => link.pathname === location.pathname && link.hash && document.querySelector(link.hash));
  const samePageNav = anchorLinks.length > 0;
  const navSections = samePageNav ? anchorLinks.map(link => document.querySelector(link.hash)) : [];
  const navIndicator = nav.querySelector('.nav-indicator');
  const progress = document.querySelector('.reading-progress');
  let hoveredLink = null;
  const moveNavIndicator = target => {
    if (!navIndicator || !target || window.innerWidth <= 650) return;
    navIndicator.style.width = `${target.offsetWidth}px`;
    navIndicator.style.transform = `translateX(${target.offsetLeft}px)`;
    nav.classList.add('nav-ready');
  };
  navLinks.forEach(link => {
    link.addEventListener('mouseenter', () => { hoveredLink = link; moveNavIndicator(link); });
  });
  nav.addEventListener('mouseleave', () => {
    hoveredLink = null;
    moveNavIndicator(navLinks.find(link => link.classList.contains('active')));
  });

  const siteHeader = document.querySelector('.site-header');
  const articleTitleEl = document.querySelector('.article-header h1');
  const tocNav = document.querySelector('.toc-nav');
  const tocLinks = tocNav ? [...tocNav.querySelectorAll('.toc-link')] : [];
  const tocSections = tocLinks.map(link => document.querySelector(link.hash)).filter(Boolean);
  const tocIndicator = tocNav?.querySelector('.toc-indicator');
  const moveTocIndicator = target => {
    if (!tocNav || !tocIndicator || !target) return;
    tocIndicator.style.height = `${Math.max(12, target.offsetHeight)}px`;
    tocIndicator.style.transform = `translateY(${target.offsetTop}px)`;
    tocNav.classList.add('ready');
  };

  let scrollFrame = 0;
  const updateScroll = () => {
    scrollFrame = 0;
    if (siteHeader) siteHeader.classList.toggle('scrolled', window.scrollY > 18);
    revealElements.forEach(el => {
      if (!el.classList.contains('visible') && el.getBoundingClientRect().top <= window.innerHeight + 40) markVisible(el);
    });
    const scrollableHeight = html.scrollHeight - window.innerHeight;
    if (progress) {
      progress.style.transform = `scaleX(${scrollableHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollableHeight)) : 0})`;
    }
    if (samePageNav && navSections.length) {
      let active = navSections[0];
      navSections.forEach(section => { if (section.getBoundingClientRect().top <= 170) active = section; });
      let activeLink = anchorLinks[0];
      anchorLinks.forEach(link => {
        const current = link.hash === `#${active.id}`;
        link.classList.toggle('active', current);
        if (current) {
          link.setAttribute('aria-current', 'location');
          activeLink = link;
        } else link.removeAttribute('aria-current');
      });
      moveNavIndicator(hoveredLink || activeLink);
    } else {
      moveNavIndicator(hoveredLink || navLinks.find(link => link.classList.contains('active')));
    }
    if (siteHeader && articleTitleEl) {
      siteHeader.classList.toggle('show-article-title', articleTitleEl.getBoundingClientRect().bottom < 74);
    }
    if (tocSections.length) {
      let activeHeading = tocSections[0];
      tocSections.forEach(sec => { if (sec.getBoundingClientRect().top <= 140) activeHeading = sec; });
      let activeTocLink = tocLinks[0];
      tocLinks.forEach(link => {
        const current = link.hash === `#${activeHeading.id}`;
        link.classList.toggle('active', current);
        if (current) activeTocLink = link;
      });
      moveTocIndicator(activeTocLink);
    }
  };
  window.addEventListener('scroll', () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll); }, { passive: true });
  window.addEventListener('resize', updateScroll, { passive: true });
  document.fonts?.ready.then(() => {
    moveNavIndicator(hoveredLink || navLinks.find(link => link.classList.contains('active')));
    if (tocLinks.length) moveTocIndicator(tocLinks.find(link => link.classList.contains('active')) || tocLinks[0]);
  });
  updateScroll();

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (!reducedMotion.matches && finePointer.matches) {
    document.querySelectorAll('.research-note, .publication, .contact-section, .writing-item, .pager-card, .habit-card, .habit-matrix-card, .shelf-item').forEach(card => {
      card.addEventListener('pointermove', event => {
        if (reducedMotion.matches) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${(event.clientX - rect.left).toFixed(1)}px`);
        card.style.setProperty('--my', `${(event.clientY - rect.top).toFixed(1)}px`);
      }, { passive: true });
    });

    const portraitWrap = document.querySelector('.portrait-wrap');
    if (portraitWrap) {
      const resetTilt = () => {
        portraitWrap.classList.remove('tilting');
        portraitWrap.style.setProperty('--rx', '0deg');
        portraitWrap.style.setProperty('--ry', '0deg');
        portraitWrap.style.setProperty('--px', '0px');
        portraitWrap.style.setProperty('--py', '0px');
      };
      portraitWrap.addEventListener('pointermove', event => {
        if (reducedMotion.matches) return;
        const rect = portraitWrap.getBoundingClientRect();
        const dx = (event.clientX - rect.left) / rect.width - 0.5;
        const dy = (event.clientY - rect.top) / rect.height - 0.5;
        portraitWrap.classList.add('tilting');
        portraitWrap.style.setProperty('--rx', `${(-dy * 8).toFixed(2)}deg`);
        portraitWrap.style.setProperty('--ry', `${(dx * 9).toFixed(2)}deg`);
        portraitWrap.style.setProperty('--px', `${(dx * 8).toFixed(2)}px`);
        portraitWrap.style.setProperty('--py', `${(dy * 8).toFixed(2)}px`);
      }, { passive: true });
      portraitWrap.addEventListener('pointerleave', resetTilt);
    }
  }

  const filterWrap = document.querySelector('.filter-pills');
  const searchInput = document.querySelector('.notes-search');
  const habitGrid = document.querySelector('.habit-grid');
  if (filterWrap && (searchInput || habitGrid)) {
    const pills = [...filterWrap.querySelectorAll('.filter-pill')];
    const filterIndicator = filterWrap.querySelector('.filter-indicator');
    const yearGroups = [...document.querySelectorAll('.year-group')];
    const noteItems = [...document.querySelectorAll('.notes-archive .writing-item')];
    const emptyState = document.querySelector('.notes-empty');
    const habitCards = [...document.querySelectorAll('.habit-card')];
    const habitCountEl = document.querySelector('.habits-count');
    let activeCategory = 'All';

    const moveFilterIndicator = target => {
      if (!filterIndicator || !target) return;
      filterIndicator.style.width = `${target.offsetWidth}px`;
      filterIndicator.style.transform = `translateX(${target.offsetLeft}px)`;
      filterWrap.classList.add('ready');
    };

    const applyFilter = () => {
      if (searchInput) {
        const query = searchInput.value.trim().toLowerCase();
        let visibleCount = 0;
        noteItems.forEach(item => {
          const catOk = activeCategory === 'All' || item.dataset.category === activeCategory;
          const searchOk = !query || (item.dataset.search || '').includes(query);
          const show = catOk && searchOk;
          item.hidden = !show;
          if (show) visibleCount++;
        });
        yearGroups.forEach(group => {
          const items = [...group.querySelectorAll('.writing-item')];
          const visibleInGroup = items.filter(item => !item.hidden).length;
          group.hidden = visibleInGroup === 0;
          const countEl = group.querySelector('.year-heading span');
          if (countEl) countEl.textContent = `${visibleInGroup} ${visibleInGroup === 1 ? 'note' : 'notes'}`;
        });
        if (emptyState) emptyState.hidden = visibleCount > 0;
      } else if (habitGrid) {
        let visibleHabits = 0;
        habitCards.forEach(card => {
          const show = activeCategory === 'All' || card.dataset.category === activeCategory;
          card.hidden = !show;
          if (show) visibleHabits++;
        });
        if (habitCountEl) habitCountEl.textContent = `${visibleHabits} HABIT ${visibleHabits === 1 ? 'SLOT' : 'SLOTS'}`;
      }
    };

    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        activeCategory = pill.dataset.filter || 'All';
        pills.forEach(p => p.classList.toggle('active', p === pill));
        moveFilterIndicator(pill);
        applyFilter();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', applyFilter);
      searchInput.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (searchInput.value) {
          searchInput.value = '';
          applyFilter();
        } else {
          searchInput.blur();
        }
      });
      document.querySelector('[data-reset-notes]')?.addEventListener('click', () => {
        activeCategory = 'All';
        searchInput.value = '';
        pills.forEach((p, idx) => p.classList.toggle('active', idx === 0));
        moveFilterIndicator(pills[0]);
        applyFilter();
      });
      document.addEventListener('keydown', event => {
        if (event.key === '/' && document.activeElement !== searchInput && !event.metaKey && !event.ctrlKey) {
          event.preventDefault();
          searchInput.focus();
        }
      });
    }
    window.addEventListener('resize', () => moveFilterIndicator(pills.find(p => p.classList.contains('active'))), { passive: true });
    document.fonts?.ready.then(() => moveFilterIndicator(pills.find(p => p.classList.contains('active'))));
    moveFilterIndicator(pills[0]);
  }

  const habitMatrix = document.querySelector('[data-habit-matrix]');
  if (habitMatrix) {
    const tracks = [...habitMatrix.querySelectorAll('.habit-track')];
    const detailTitle = habitMatrix.querySelector('[data-detail-title]');
    const detailWindow = habitMatrix.querySelector('[data-detail-window]');
    const detailSummary = habitMatrix.querySelector('[data-detail-summary]');
    tracks.forEach(track => {
      track.addEventListener('click', () => {
        tracks.forEach(t => {
          const isCurrent = t === track;
          t.classList.toggle('active', isCurrent);
          t.setAttribute('aria-pressed', String(isCurrent));
        });
        if (detailTitle) detailTitle.textContent = track.dataset.trackLabel || '';
        if (detailWindow) detailWindow.textContent = track.dataset.trackWindow || '';
        if (detailSummary) detailSummary.textContent = track.dataset.trackSummary || '';
      });
    });
  }

  document.querySelectorAll('[data-copy-code]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const codeEl = btn.closest('.code-block')?.querySelector('code');
      if (!codeEl) return;
      try {
        await navigator.clipboard?.writeText(codeEl.textContent);
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
      } catch {
        btn.textContent = 'Press ⌘C';
        setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
      }
    });
  });

  const dialog = document.querySelector('#bibtex-dialog');
  const toast = document.querySelector('.toast');
  let toastTimer;
  const announce = message => {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('show');
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  };
  const openBibtex = document.querySelector('[data-open-bibtex]');
  const closeBibtex = document.querySelector('[data-close-bibtex]');
  const copyButton = document.querySelector('[data-copy-bibtex]');
  if (dialog && openBibtex && closeBibtex && copyButton) {
    openBibtex.addEventListener('click', () => dialog.showModal());
    closeBibtex.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      const box = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
    });
    const copyStatus = dialog.querySelector('.copy-status');
    let copyTimer;
    const setCopyFeedback = (label, statusText) => {
      clearTimeout(copyTimer);
      copyButton.querySelector('span').textContent = label;
      if (copyStatus) {
        copyStatus.textContent = statusText;
        copyStatus.classList.add('show');
      }
      copyTimer = setTimeout(() => {
        copyButton.querySelector('span').textContent = 'Copy BibTeX';
        copyStatus?.classList.remove('show');
      }, 2400);
    };
    dialog.addEventListener('close', () => {
      clearTimeout(copyTimer);
      copyButton.querySelector('span').textContent = 'Copy BibTeX';
      copyStatus?.classList.remove('show');
    });
    copyButton.addEventListener('click', async () => {
      const code = document.querySelector('#bibtex-code');
      const citation = code.textContent.trim();
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(citation);
        setCopyFeedback('Copied!', 'Copied to clipboard');
        if (!dialog.open) announce('BibTeX copied to clipboard');
      } catch {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
        setCopyFeedback('Selected', 'Press ⌘C or Ctrl+C');
        if (!dialog.open) announce('Citation selected. Press ⌘C or Ctrl+C to copy.');
      }
    });
  }
})();
