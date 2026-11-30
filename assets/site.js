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
  const snapMove = (container, readyClass, indicator, setGeometry) => {
    if (!container || !indicator) return;
    const isInit = !container.classList.contains(readyClass);
    if (isInit) indicator.style.transition = 'none';
    setGeometry();
    container.classList.add(readyClass);
    if (isInit) {
      indicator.getBoundingClientRect();
      indicator.style.transition = '';
    }
  };
  const moveNavIndicator = (target, instant = false) => {
    if (!navIndicator || !target || window.innerWidth <= 650) return;
    const navRect = nav.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    if (instant || !nav.classList.contains('nav-ready')) navIndicator.style.transition = 'none';
    navIndicator.style.width = `${targetRect.width.toFixed(2)}px`;
    navIndicator.style.transform = `translateX(${(targetRect.left - navRect.left).toFixed(2)}px)`;
    nav.classList.add('nav-ready');
    if (navIndicator.style.transition === 'none') {
      navIndicator.getBoundingClientRect();
      navIndicator.style.transition = '';
    }
  };
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => moveNavIndicator(hoveredLink || navLinks.find(link => link.classList.contains('active')), true)).observe(nav);
  }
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
    snapMove(tocNav, 'ready', tocIndicator, () => {
      tocIndicator.style.height = `${Math.max(12, target.offsetHeight)}px`;
      tocIndicator.style.transform = `translateY(${target.offsetTop}px)`;
    });
  };

  const tocRemaining = document.querySelector('[data-toc-remaining]');
  const scrollTopBtn = document.querySelector('[data-scroll-top]');
  const scrollRingArc = scrollTopBtn?.querySelector('.ring-arc');
  let scrollFrame = 0;
  const updateScroll = () => {
    scrollFrame = 0;
    if (siteHeader) siteHeader.classList.toggle('scrolled', window.scrollY > 18);
    revealElements.forEach(el => {
      if (!el.classList.contains('visible') && el.getBoundingClientRect().top <= window.innerHeight + 120) markVisible(el);
    });
    const scrollableHeight = html.scrollHeight - window.innerHeight;
    const scrollRatio = scrollableHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollableHeight)) : 0;
    if (progress) {
      progress.style.transform = `scaleX(${scrollRatio})`;
    }
    if (scrollTopBtn) {
      const showTop = window.scrollY > 360;
      scrollTopBtn.hidden = false;
      scrollTopBtn.classList.toggle('show', showTop);
      if (scrollRingArc) scrollRingArc.style.strokeDashoffset = (97.39 * (1 - scrollRatio)).toFixed(2);
    }
    if (tocRemaining) {
      const totalMins = Number(tocRemaining.dataset.totalMins) || 1;
      const minsLeft = Math.max(0, Math.ceil(totalMins * (1 - scrollRatio)));
      tocRemaining.textContent = scrollRatio > 0.94 ? 'Done' : `~${minsLeft}m left`;
    }
    if (samePageNav && navSections.length) {
      let active = navSections[0];
      navSections.forEach(section => { if (section.getBoundingClientRect().top <= 170) active = section; });
      navSections.forEach(section => section.classList.toggle('rail-active', section === active));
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
    moveNavIndicator(hoveredLink || navLinks.find(link => link.classList.contains('active')), true);
    if (tocLinks.length) moveTocIndicator(tocLinks.find(link => link.classList.contains('active')) || tocLinks[0]);
  });
  updateScroll();

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (!reducedMotion.matches && finePointer.matches) {
    document.querySelectorAll('.research-note, .research-bridge, .publication, .contact-section, .writing-item, .pager-card, .habit-card, .habit-matrix-card, .shelf-item, .track-card, .manifesto-card, .timer-card, .companion-card, .workbench-panel').forEach(card => {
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
    const trackCards = [...document.querySelectorAll('[data-track-filter]')];
    const featuredToggle = document.querySelector('[data-featured-toggle]');
    const quickTags = [...document.querySelectorAll('[data-quick-tag]')];
    let activeCategory = 'All';
    let featuredOnly = false;

    const moveFilterIndicator = target => {
      if (!filterIndicator || !target) return;
      snapMove(filterWrap, 'ready', filterIndicator, () => {
        filterIndicator.style.width = `${target.offsetWidth}px`;
        filterIndicator.style.transform = `translateX(${target.offsetLeft}px)`;
      });
    };

    const syncTrackCards = () => {
      trackCards.forEach(card => card.classList.toggle('active', card.dataset.trackFilter === activeCategory));
    };

    const syncQuickTags = () => {
      const q = (searchInput?.value || '').trim().toLowerCase();
      quickTags.forEach(btn => btn.classList.toggle('active', q === (btn.dataset.quickTag || '').toLowerCase()));
    };

    const applyFilter = () => {
      syncTrackCards();
      syncQuickTags();
      if (searchInput) {
        const query = searchInput.value.trim().toLowerCase();
        let visibleCount = 0;
        noteItems.forEach(item => {
          const catOk = activeCategory === 'All' || item.dataset.category === activeCategory;
          const featuredOk = !featuredOnly || item.dataset.featured === 'true';
          const searchOk = !query || (item.dataset.search || '').includes(query);
          const show = catOk && featuredOk && searchOk;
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
        if (habitCountEl) habitCountEl.textContent = `${visibleHabits} FIELD ${visibleHabits === 1 ? 'ANCHOR' : 'ANCHORS'}`;
      }
    };

    featuredToggle?.addEventListener('click', () => {
      featuredOnly = !featuredOnly;
      featuredToggle.classList.toggle('active', featuredOnly);
      featuredToggle.setAttribute('aria-pressed', String(featuredOnly));
      applyFilter();
    });

    quickTags.forEach(btn => {
      btn.addEventListener('click', () => {
        if (!searchInput) return;
        const tag = btn.dataset.quickTag || '';
        searchInput.value = searchInput.value.trim().toLowerCase() === tag.toLowerCase() ? '' : tag;
        applyFilter();
      });
    });

    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        activeCategory = pill.dataset.filter || 'All';
        pills.forEach(p => p.classList.toggle('active', p === pill));
        moveFilterIndicator(pill);
        applyFilter();
      });
    });

    trackCards.forEach(card => {
      card.addEventListener('click', () => {
        const targetCat = card.dataset.trackFilter;
        const nextCat = activeCategory === targetCat ? 'All' : targetCat;
        const targetPill = pills.find(p => p.dataset.filter === nextCat) || pills[0];
        targetPill?.click();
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
        featuredOnly = false;
        if (featuredToggle) {
          featuredToggle.classList.remove('active');
          featuredToggle.setAttribute('aria-pressed', 'false');
        }
        searchInput.value = '';
        pills.forEach((p, idx) => p.classList.toggle('active', idx === 0));
        moveFilterIndicator(pills[0]);
        applyFilter();
      });
      document.addEventListener('keydown', event => {
        if (event.key === '/' && document.activeElement !== searchInput && !document.querySelector('#cmd-dialog[open]') && !event.metaKey && !event.ctrlKey) {
          event.preventDefault();
          searchInput.focus();
        }
      });
    }
    window.addEventListener('resize', () => moveFilterIndicator(pills.find(p => p.classList.contains('active'))), { passive: true });
    document.fonts?.ready.then(() => moveFilterIndicator(pills.find(p => p.classList.contains('active'))));
    moveFilterIndicator(pills[0]);
  }

  const toast = document.querySelector('.toast');
  let toastTimer;
  const announce = message => {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('show');
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  };

  const copyText = async (text, successMsg, fallbackMsg) => {
    try {
      await navigator.clipboard?.writeText(text);
      if (successMsg) announce(successMsg);
      return true;
    } catch {
      if (fallbackMsg) announce(fallbackMsg);
      return false;
    }
  };

  scrollTopBtn?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  });

  document.querySelector('[data-copy-email]')?.addEventListener('click', async function () {
    const label = this.querySelector('span');
    const ok = await copyText('lsw13084725887@gmail.com', 'Email copied: lsw13084725887@gmail.com', 'Email: lsw13084725887@gmail.com');
    if (ok && label) {
      label.textContent = 'Copied!';
      setTimeout(() => { label.textContent = 'Copy address'; }, 2000);
    }
  });

  const readerShell = document.querySelector('.reader-shell');
  const articleBody = document.querySelector('.article-body');
  if (readerShell && articleBody) {
    const sizeBtns = [...document.querySelectorAll('[data-font-size]')];
    const zenBtn = document.querySelector('[data-toggle-zen]');
    const applyFontSize = size => {
      articleBody.classList.toggle('size-sm', size === 'sm');
      articleBody.classList.toggle('size-lg', size === 'lg');
      sizeBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.fontSize === size));
      try { localStorage.setItem('shiwei-reader-size', size); } catch { /* Storage optional. */ }
    };
    const applyZen = zen => {
      readerShell.classList.toggle('zen', zen);
      zenBtn?.classList.toggle('active', zen);
      zenBtn?.setAttribute('aria-pressed', String(zen));
      try { localStorage.setItem('shiwei-reader-zen', zen ? '1' : '0'); } catch { /* Storage optional. */ }
    };
    try {
      const savedSize = localStorage.getItem('shiwei-reader-size');
      if (savedSize === 'sm' || savedSize === 'md' || savedSize === 'lg') applyFontSize(savedSize);
      if (localStorage.getItem('shiwei-reader-zen') === '1') applyZen(true);
    } catch { /* Storage optional. */ }
    sizeBtns.forEach(btn => btn.addEventListener('click', () => applyFontSize(btn.dataset.fontSize || 'md')));
    zenBtn?.addEventListener('click', () => applyZen(!readerShell.classList.contains('zen')));
    document.querySelector('[data-copy-article-link]')?.addEventListener('click', () => {
      copyText(location.href.split('#')[0], 'Article link copied to clipboard', location.href.split('#')[0]);
    });
    document.querySelectorAll('.heading-anchor').forEach(anchor => {
      anchor.addEventListener('click', () => {
        const fullUrl = `${location.origin}${location.pathname}${anchor.getAttribute('href')}`;
        copyText(fullUrl, 'Section link copied', '');
      });
    });
  }

  const localTimeEl = document.querySelector('[data-local-time]');
  if (localTimeEl) {
    const updateClock = () => {
      try {
        const formatted = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/New_York',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).format(new Date());
        localTimeEl.textContent = `· ${formatted} ET`;
      } catch {
        localTimeEl.textContent = '';
      }
    };
    updateClock();
    setInterval(updateClock, 30000);
  }

  const bridge = document.querySelector('[data-research-bridge]');
  if (bridge) {
    const tabs = [...bridge.querySelectorAll('[data-pillar]')];
    const panels = [...bridge.querySelectorAll('[data-pillar-panel]')];
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.pillar;
        tabs.forEach(t => {
          const active = t === tab;
          t.classList.toggle('active', active);
          t.setAttribute('aria-selected', String(active));
        });
        panels.forEach(p => {
          const match = p.dataset.pillarPanel === target;
          p.hidden = !match;
          p.classList.toggle('active', match);
        });
      });
    });
  }

  const ragInspector = document.querySelector('[data-rag-inspector]');
  if (ragInspector) {
    const pubCard = ragInspector.closest('.publication');
    const descEl = ragInspector.querySelector('[data-rag-desc]');
    const ragBtns = [...ragInspector.querySelectorAll('[data-rag-mode]')];
    const ragNotes = {
      localize: 'Compares retrieved evidence against intermediate process steps to pinpoint where reasoning diverged.',
      revise: 'Rewrites the corrupted local step or sub-query decomposition while preserving verified facts.',
      rollback: 'Rewinds upstream to the root-cause memory state and regenerates downstream reasoning cleanly.'
    };
    if (pubCard) pubCard.dataset.ragStep = 'localize';
    ragBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.ragMode || 'localize';
        ragBtns.forEach(b => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        if (pubCard) pubCard.dataset.ragStep = mode;
        if (descEl) descEl.textContent = ragNotes[mode] || '';
      });
    });
  }

  const manifesto = document.querySelector('[data-manifesto]');
  if (manifesto) {
    const toggleBtn = manifesto.querySelector('[data-lang-toggle]');
    const quoteEl = manifesto.querySelector('[data-manifesto-quote]');
    const metaEl = manifesto.querySelector('[data-manifesto-meta]');
    let lang = 'zh';
    toggleBtn?.addEventListener('click', () => {
      lang = lang === 'zh' ? 'en' : 'zh';
      if (quoteEl) quoteEl.textContent = lang === 'en' ? quoteEl.dataset.en || '' : quoteEl.dataset.zh || '';
      if (metaEl) metaEl.textContent = lang === 'en' ? quoteEl?.dataset.enMeta || '' : quoteEl?.dataset.zhMeta || '';
    });
  }

  const moodPanel = document.querySelector('[data-mood-panel]');
  if (moodPanel) {
    const moodBtns = [...moodPanel.querySelectorAll('[data-mood-pick]')];
    const captionEl = moodPanel.querySelector('[data-mood-caption]');
    const applyMood = mood => {
      document.body.dataset.habitMood = mood;
      moodBtns.forEach(btn => {
        const active = btn.dataset.moodPick === mood;
        btn.classList.toggle('active', active);
        if (active && captionEl) captionEl.textContent = btn.dataset.moodNote || '';
      });
      try { localStorage.setItem('shiwei-habit-mood', mood); } catch { /* Storage optional. */ }
    };
    try {
      const savedMood = localStorage.getItem('shiwei-habit-mood');
      if (savedMood && moodBtns.some(b => b.dataset.moodPick === savedMood)) applyMood(savedMood);
    } catch { /* Storage optional. */ }
    moodBtns.forEach(btn => btn.addEventListener('click', () => applyMood(btn.dataset.moodPick || 'blueprint')));
  }

  const timerRoot = document.querySelector('[data-focus-timer]');
  if (timerRoot) {
    const readout = timerRoot.querySelector('[data-timer-readout]');
    const stateBadge = timerRoot.querySelector('[data-timer-state]');
    const arc = timerRoot.querySelector('.dial-arc');
    const toggleBtn = timerRoot.querySelector('[data-timer-toggle]');
    const resetBtn = timerRoot.querySelector('[data-timer-reset]');
    const presetBtns = [...timerRoot.querySelectorAll('[data-timer-preset]')];
    const circumference = 314.16;
    let totalSeconds = 25 * 60;
    let remaining = totalSeconds;
    let intervalId = 0;

    const renderTimer = () => {
      const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
      const secs = String(remaining % 60).padStart(2, '0');
      if (readout) readout.textContent = `${mins}:${secs}`;
      if (arc) {
        const ratio = totalSeconds > 0 ? 1 - remaining / totalSeconds : 0;
        arc.style.strokeDashoffset = (circumference * ratio).toFixed(2);
      }
      if (toggleBtn) {
        const running = intervalId !== 0;
        toggleBtn.querySelector('use')?.setAttribute('href', running ? '#i-pause' : '#i-play');
        toggleBtn.querySelector('span').textContent = running ? 'Pause' : 'Start';
      }
      if (stateBadge) {
        stateBadge.textContent = intervalId ? 'RUNNING' : remaining === 0 ? 'DONE' : remaining === totalSeconds ? 'READY' : 'PAUSED';
      }
    };

    const stopTimer = () => {
      clearInterval(intervalId);
      intervalId = 0;
      renderTimer();
    };

    toggleBtn?.addEventListener('click', () => {
      if (intervalId) {
        stopTimer();
        return;
      }
      if (remaining <= 0) remaining = totalSeconds;
      intervalId = window.setInterval(() => {
        remaining = Math.max(0, remaining - 1);
        renderTimer();
        if (remaining === 0) {
          stopTimer();
          announce('Focus block finished — take a breath.');
        }
      }, 1000);
      renderTimer();
    });

    resetBtn?.addEventListener('click', () => {
      remaining = totalSeconds;
      stopTimer();
    });

    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const mins = Number(btn.dataset.timerPreset) || 25;
        totalSeconds = mins * 60;
        remaining = totalSeconds;
        presetBtns.forEach(b => b.classList.toggle('active', b === btn));
        stopTimer();
      });
    });
    renderTimer();
  }

  const habitMatrix = document.querySelector('[data-habit-matrix]');
  if (habitMatrix) {
    const trackRows = [...habitMatrix.querySelectorAll('.habit-track')];
    const trackBtns = [...habitMatrix.querySelectorAll('.track-select')];
    const cells = [...habitMatrix.querySelectorAll('[data-cell]')];
    const scoreEl = document.querySelector('[data-cadence-score]');
    const resetMatrixBtn = habitMatrix.querySelector('[data-matrix-reset]');
    const detailTitle = habitMatrix.querySelector('[data-detail-title]');
    const detailWindow = habitMatrix.querySelector('[data-detail-window]');
    const detailSummary = habitMatrix.querySelector('[data-detail-summary]');
    const defaults = Object.fromEntries(cells.map(c => [c.dataset.cell, c.classList.contains('on')]));

    const updateMatrixScore = () => {
      const checked = cells.filter(c => c.classList.contains('on')).length;
      if (scoreEl) scoreEl.textContent = `${checked} / ${cells.length} CHECKED`;
    };

    const saveMatrix = () => {
      const state = Object.fromEntries(cells.map(c => [c.dataset.cell, c.classList.contains('on')]));
      try { localStorage.setItem('shiwei-habit-matrix', JSON.stringify(state)); } catch { /* Storage optional. */ }
      updateMatrixScore();
    };

    try {
      const saved = JSON.parse(localStorage.getItem('shiwei-habit-matrix') || 'null');
      if (saved && typeof saved === 'object') {
        cells.forEach(cell => {
          if (typeof saved[cell.dataset.cell] === 'boolean') {
            const on = saved[cell.dataset.cell];
            cell.classList.toggle('on', on);
            cell.setAttribute('aria-checked', String(on));
          }
        });
      }
    } catch { /* Ignore malformed storage. */ }
    updateMatrixScore();

    cells.forEach(cell => {
      const toggleCell = () => {
        const next = !cell.classList.contains('on');
        cell.classList.toggle('on', next);
        cell.setAttribute('aria-checked', String(next));
        saveMatrix();
      };
      cell.addEventListener('click', toggleCell);
      cell.addEventListener('keydown', event => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          toggleCell();
        }
      });
    });

    resetMatrixBtn?.addEventListener('click', () => {
      cells.forEach(cell => {
        const on = Boolean(defaults[cell.dataset.cell]);
        cell.classList.toggle('on', on);
        cell.setAttribute('aria-checked', String(on));
      });
      try { localStorage.removeItem('shiwei-habit-matrix'); } catch { /* Storage optional. */ }
      updateMatrixScore();
      announce('Weekly cadence reset to defaults');
    });

    habitMatrix.querySelector('[data-copy-cadence]')?.addEventListener('click', () => {
      const lines = trackRows.map(row => {
        const name = row.querySelector('.track-select strong')?.textContent || 'Track';
        const rowCells = [...row.querySelectorAll('[data-cell]')];
        const doneCount = rowCells.filter(c => c.classList.contains('on')).length;
        return `${name}: ${doneCount}/${rowCells.length}`;
      });
      const totalDone = cells.filter(c => c.classList.contains('on')).length;
      copyText(`${lines.join(' · ')} (${totalDone}/${cells.length})`, 'Weekly cadence summary copied');
    });

    trackBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        trackBtns.forEach(b => {
          const active = b === btn;
          b.setAttribute('aria-pressed', String(active));
        });
        trackRows.forEach(row => row.classList.toggle('active', row.dataset.trackRow === btn.dataset.trackId));
        if (detailTitle) detailTitle.textContent = btn.dataset.trackLabel || '';
        if (detailWindow) detailWindow.textContent = btn.dataset.trackWindow || '';
        if (detailSummary) detailSummary.textContent = btn.dataset.trackSummary || '';
      });
    });
  }

  const intentInput = document.querySelector('[data-daily-intent]');
  if (intentInput) {
    try { intentInput.value = localStorage.getItem('shiwei-daily-intent') || ''; } catch { /* Storage optional. */ }
    intentInput.addEventListener('input', () => {
      try { localStorage.setItem('shiwei-daily-intent', intentInput.value); } catch { /* Storage optional. */ }
    });
  }

  const cmdDialog = document.querySelector('#cmd-dialog');
  if (cmdDialog) {
    const cmdInput = cmdDialog.querySelector('[data-cmd-input]');
    const cmdItems = [...cmdDialog.querySelectorAll('.cmd-item')];
    const cmdHeadings = [...cmdDialog.querySelectorAll('[data-cmd-heading]')];
    const cmdEmpty = cmdDialog.querySelector('[data-cmd-empty]');
    let selectedIndex = 0;

    const getVisibleCmdItems = () => cmdItems.filter(item => !item.hidden);

    const updateSelection = nextIndex => {
      const visible = getVisibleCmdItems();
      cmdItems.forEach(item => item.classList.remove('selected'));
      if (!visible.length) {
        selectedIndex = -1;
        return;
      }
      selectedIndex = ((nextIndex % visible.length) + visible.length) % visible.length;
      const target = visible[selectedIndex];
      target.classList.add('selected');
      target.scrollIntoView({ block: 'nearest' });
    };

    const filterCommands = () => {
      const q = (cmdInput?.value || '').trim().toLowerCase();
      let anyVisible = 0;
      cmdItems.forEach(item => {
        const haystack = `${item.dataset.cmdSearch || ''} ${item.textContent || ''}`.toLowerCase();
        const show = !q || haystack.includes(q);
        item.hidden = !show;
        if (show) anyVisible++;
      });
      cmdHeadings.forEach(heading => {
        let next = heading.nextElementSibling;
        let hasItem = false;
        while (next && !next.matches('[data-cmd-heading]') && !next.matches('[data-cmd-empty]')) {
          if (next.matches('.cmd-item') && !next.hidden) {
            hasItem = true;
            break;
          }
          next = next.nextElementSibling;
        }
        heading.hidden = !hasItem;
      });
      if (cmdEmpty) cmdEmpty.hidden = anyVisible > 0;
      updateSelection(0);
    };

    const openCmd = () => {
      if (cmdDialog.open) return;
      if (cmdInput) cmdInput.value = '';
      filterCommands();
      cmdDialog.showModal();
      cmdInput?.focus();
    };

    document.querySelectorAll('[data-open-cmd]').forEach(btn => btn.addEventListener('click', openCmd));
    cmdDialog.querySelector('[data-close-cmd]')?.addEventListener('click', () => cmdDialog.close());
    cmdDialog.addEventListener('click', event => {
      const box = cmdDialog.getBoundingClientRect();
      if (event.target === cmdDialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) cmdDialog.close();
    });

    cmdInput?.addEventListener('input', filterCommands);
    cmdInput?.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        updateSelection(selectedIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        updateSelection(selectedIndex - 1);
      } else if (event.key === 'Enter') {
        const visible = getVisibleCmdItems();
        if (visible[selectedIndex]) {
          event.preventDefault();
          visible[selectedIndex].click();
        }
      }
    });

    cmdDialog.querySelectorAll('[data-cmd-action]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const action = btn.dataset.cmdAction;
        cmdDialog.close();
        if (action === 'theme') themeButton?.click();
        if (action === 'email') {
          try {
            await navigator.clipboard?.writeText('lsw13084725887@gmail.com');
            announce('Email copied: lsw13084725887@gmail.com');
          } catch {
            announce('Email: lsw13084725887@gmail.com');
          }
        }
      });
    });

    cmdDialog.querySelectorAll('a.cmd-item').forEach(link => {
      link.addEventListener('click', () => cmdDialog.close());
    });

    document.addEventListener('keydown', event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (cmdDialog.open) cmdDialog.close();
        else openCmd();
      }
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
