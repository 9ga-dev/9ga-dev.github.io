(() => {
  'use strict';

  /* =========================================================================
     1. スクロール連動フェードイン（IntersectionObserver）
        prefers-reduced-motion: reduce 有効時は無効化
     ========================================================================= */
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealTargets = document.querySelectorAll('.reveal');

  if (!prefersReducedMotion && 'IntersectionObserver' in window && revealTargets.length > 0) {
    document.documentElement.classList.add('js-reveal-ready');

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        rootMargin: '0px 0px -4% 0px',
        threshold: 0.01,
      }
    );

    revealTargets.forEach((el) => revealObserver.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('is-visible'));
  }

  /* =========================================================================
     2. モバイル向けドロワーメニュー（アクセシブルな開閉・キーボード対応）
     ========================================================================= */
  const menuToggle = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  const drawerClose = document.getElementById('drawer-close');
  const backdrop = document.getElementById('drawer-backdrop');

  if (menuToggle && drawer && drawerClose && backdrop) {
    const drawerLinks = drawer.querySelectorAll('a');

    const openDrawer = () => {
      drawer.hidden = false;
      backdrop.hidden = false;
      menuToggle.setAttribute('aria-expanded', 'true');
      menuToggle.setAttribute('aria-label', 'メニューを閉じる');
      document.body.style.overflow = 'hidden';
      drawerClose.focus();
    };

    const closeDrawer = ({ restoreFocus = true } = {}) => {
      drawer.hidden = true;
      backdrop.hidden = true;
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'メニューを開く');
      document.body.style.overflow = '';
      if (restoreFocus) {
        menuToggle.focus();
      }
    };

    menuToggle.addEventListener('click', () => {
      if (drawer.hidden) {
        openDrawer();
      } else {
        closeDrawer();
      }
    });

    drawerClose.addEventListener('click', () => closeDrawer());
    backdrop.addEventListener('click', () => closeDrawer());

    drawerLinks.forEach((link) => {
      link.addEventListener('click', () => closeDrawer({ restoreFocus: false }));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !drawer.hidden) {
        closeDrawer();
      }
    });
  }

  /* =========================================================================
     3. 現在閲覧中セクションのナビゲーション強調（aria-current）
     ========================================================================= */
  const navLinks = Array.from(document.querySelectorAll('.header-nav .nav-link[href^="#"]'));
  const observedSections = navLinks
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && observedSections.length > 0) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const activeHref = `#${entry.target.id}`;
            navLinks.forEach((link) => {
              if (link.getAttribute('href') === activeHref) {
                link.setAttribute('aria-current', 'location');
              } else {
                link.removeAttribute('aria-current');
              }
            });
          }
        });
      },
      {
        rootMargin: '-30% 0px -55% 0px',
        threshold: 0,
      }
    );

    observedSections.forEach((sec) => navObserver.observe(sec));
  }
})();
