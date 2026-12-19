(() => {
  'use strict';

  const init = () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* =========================================================================
     0. ユーティリティ：トースト通知・クリップボードコピー
     ========================================================================= */
  const toastContainer = document.getElementById('toast-container');

  const showToast = (message) => {
    if (!toastContainer) return;

    toastContainer.innerHTML = '';
    const item = document.createElement('div');
    item.className = 'toast-item';

    const text = document.createElement('span');
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.textContent = '閉じる';
    closeBtn.setAttribute('aria-label', '通知を閉じる');

    let timerId = null;
    const dismiss = () => {
      if (timerId) clearTimeout(timerId);
      if (item.parentNode === toastContainer) {
        toastContainer.removeChild(item);
      }
    };

    closeBtn.addEventListener('click', dismiss);
    item.addEventListener('mouseenter', () => {
      if (timerId) clearTimeout(timerId);
    });
    item.addEventListener('mouseleave', () => {
      timerId = setTimeout(dismiss, 2400);
    });

    item.append(text, closeBtn);
    toastContainer.appendChild(item);
    timerId = setTimeout(dismiss, 3600);
  };

  const copyToClipboard = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  };

  /* =========================================================================
     1. スクロール進捗バー（Reading Progress Bar）
     ========================================================================= */
  const progressBar = document.getElementById('reading-progress-bar');

  if (progressBar) {
    let ticking = false;
    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(Math.max(window.scrollY / scrollable, 0), 1) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
      ticking = false;
    };

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          window.requestAnimationFrame(updateProgress);
          ticking = true;
        }
      },
      { passive: true }
    );
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
  }

  /* =========================================================================
     2. スクロール連動フェードイン（IntersectionObserver）
        prefers-reduced-motion: reduce 有効時は無効化
     ========================================================================= */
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
     3. ダークモード切替（Theme Toggle + localStorage 保存）
     ========================================================================= */
  const themeToggleBtn = document.getElementById('theme-toggle');
  const themeToggleLabel = document.getElementById('theme-toggle-label');
  const THEME_KEY = 'dads-portfolio-theme';

  const getCurrentTheme = () =>
    document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

  const syncThemeUI = (theme) => {
    if (!themeToggleBtn) return;
    const isDark = theme === 'dark';
    themeToggleBtn.setAttribute('aria-pressed', String(isDark));
    themeToggleBtn.setAttribute(
      'aria-label',
      isDark ? 'ライトモードへ切り替え' : 'ダークモードへ切り替え'
    );
    if (themeToggleLabel) {
      themeToggleLabel.textContent = isDark ? 'ライト' : 'ダーク';
    }
  };

  const toggleTheme = () => {
    const nextTheme = getCurrentTheme() === 'dark' ? 'light' : 'dark';
    if (nextTheme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem(THEME_KEY, nextTheme);
    } catch (e) {}
    syncThemeUI(nextTheme);
    showToast(nextTheme === 'dark' ? 'ダーク表示に切り替えました' : 'ライト表示に切り替えました');
  };

  syncThemeUI(getCurrentTheme());
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', toggleTheme);
  }

  /* =========================================================================
     4. ワンクリックコピー（Click to Copy: 1.5秒間「✓ コピー済み」＋トースト）
     ========================================================================= */
  const bindCopyButton = (btn) => {
    const labelEl = btn.querySelector('.copy-btn-text');
    const originalText = labelEl ? labelEl.textContent : '';
    let resetTimer = null;

    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-text');
      const label = btn.getAttribute('data-copy-label') || 'テキスト';
      if (!text) return;

      try {
        await copyToClipboard(text);
        if (resetTimer) clearTimeout(resetTimer);
        btn.classList.add('is-copied');
        if (labelEl) labelEl.textContent = 'コピー済み';
        showToast(`${label}をコピーしました`);
        resetTimer = setTimeout(() => {
          btn.classList.remove('is-copied');
          if (labelEl) labelEl.textContent = originalText;
          resetTimer = null;
        }, 1500);
      } catch (e) {
        showToast('コピーに失敗しました');
      }
    });
  };

  document.querySelectorAll('.copy-btn').forEach(bindCopyButton);

  /* =========================================================================
     4.5 アコーディオンの滑らかな開閉アニメーション（prefers-reduced-motion 対応）
     ========================================================================= */
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.dads-accordion').forEach((details) => {
    const summary = details.querySelector('.dads-accordion-summary');
    const body = details.querySelector('.dads-accordion-body');
    if (!summary || !body || typeof body.animate !== 'function') return;

    let currentAnim = null;

    summary.addEventListener('click', (event) => {
      if (reducedMotionQuery.matches) return;
      event.preventDefault();

      if (currentAnim) {
        currentAnim.cancel();
        currentAnim = null;
      }

      const isClosing = details.open;
      const computed = window.getComputedStyle(body);
      const padTop = computed.paddingTop;
      const padBottom = computed.paddingBottom;

      if (isClosing) {
        const startHeight = body.offsetHeight;
        currentAnim = body.animate(
          [
            { height: `${startHeight}px`, paddingTop: padTop, paddingBottom: padBottom, opacity: 1 },
            { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 },
          ],
          { duration: 220, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
        );
        currentAnim.onfinish = () => {
          details.open = false;
          currentAnim = null;
        };
        currentAnim.oncancel = () => {
          currentAnim = null;
        };
      } else {
        details.open = true;
        const endHeight = body.scrollHeight;
        currentAnim = body.animate(
          [
            { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 },
            { height: `${endHeight}px`, paddingTop: padTop, paddingBottom: padBottom, opacity: 1 },
          ],
          { duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
        );
        currentAnim.onfinish = () => {
          currentAnim = null;
        };
        currentAnim.oncancel = () => {
          currentAnim = null;
        };
      }
    });
  });

  /* =========================================================================
     5. モバイル向けドロワーメニュー
     ========================================================================= */
  const menuToggle = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  const drawerClose = document.getElementById('drawer-close');
  const backdrop = document.getElementById('drawer-backdrop');
  const drawerCmdBtn = document.getElementById('drawer-cmd-btn');
  const drawerCopyUrlBtn = document.getElementById('drawer-copy-url-btn');

  const closeDrawer = ({ restoreFocus = true } = {}) => {
    if (!drawer || !backdrop || !menuToggle || drawer.hidden) return;
    drawer.hidden = true;
    backdrop.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'メニューを開く');
    document.body.style.overflow = '';
    if (restoreFocus) {
      menuToggle.focus();
    }
  };

  const openDrawer = () => {
    if (!drawer || !backdrop || !menuToggle || !drawerClose) return;
    drawer.hidden = false;
    backdrop.hidden = false;
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', 'メニューを閉じる');
    document.body.style.overflow = 'hidden';
    drawerClose.focus();
  };

  if (menuToggle && drawer && drawerClose && backdrop) {
    menuToggle.addEventListener('click', () => {
      if (drawer.hidden) {
        openDrawer();
      } else {
        closeDrawer();
      }
    });

    drawerClose.addEventListener('click', () => closeDrawer());
    backdrop.addEventListener('click', () => closeDrawer());

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeDrawer({ restoreFocus: false }));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !drawer.hidden) {
        closeDrawer();
      }
    });
  }

  if (drawerCopyUrlBtn) {
    drawerCopyUrlBtn.addEventListener('click', async () => {
      try {
        await copyToClipboard('https://9ga-dev.github.io/');
        closeDrawer({ restoreFocus: false });
        showToast('サイトURLをコピーしました');
      } catch (e) {
        showToast('コピーに失敗しました');
      }
    });
  }

  /* =========================================================================
     6. スクロールスパイ（左INDEXカード＋上部ヘッダーナビ連動）
     ========================================================================= */
  const navLinks = Array.from(document.querySelectorAll('.header-nav .nav-link[href^="#"]'));
  const indexLinks = Array.from(document.querySelectorAll('.sidebar-index .index-link[data-spy-target]'));

  const spyTargets = [
    { id: 'profile', navId: 'profile' },
    { id: 'projects', navId: 'projects' },
    { id: 'certifications', navId: 'certifications' },
    { id: 'certifications-list', navId: 'certifications' },
    { id: 'study-materials', navId: 'certifications' },
  ]
    .map((item) => ({ ...item, el: document.getElementById(item.id) }))
    .filter((item) => item.el);

  const setActiveSpy = (targetId) => {
    const matched = spyTargets.find((t) => t.id === targetId);
    const activeNavId = matched ? matched.navId : targetId;

    indexLinks.forEach((link) => {
      const isCurrent = link.getAttribute('data-spy-target') === targetId;
      link.classList.toggle('is-active', isCurrent);
      if (isCurrent) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    navLinks.forEach((link) => {
      if (link.getAttribute('href') === `#${activeNavId}`) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  if ('IntersectionObserver' in window && spyTargets.length > 0) {
    const syncActiveSpy = () => {
      if (window.scrollY < 80) {
        setActiveSpy(spyTargets[0].id);
        return;
      }
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
      if (nearBottom) {
        setActiveSpy(spyTargets[spyTargets.length - 1].id);
        return;
      }

      const thresholdY = 140;
      let currentId = spyTargets[0].id;
      for (const item of spyTargets) {
        if (item.el.getBoundingClientRect().top <= thresholdY) {
          currentId = item.id;
        }
      }
      setActiveSpy(currentId);
    };

    const spyObserver = new IntersectionObserver(
      () => {
        syncActiveSpy();
      },
      {
        rootMargin: '-12% 0px -65% 0px',
        threshold: [0, 0.1, 0.5],
      }
    );

    spyTargets.forEach((item) => spyObserver.observe(item.el));

    let spyTicking = false;
    window.addEventListener(
      'scroll',
      () => {
        if (!spyTicking) {
          window.requestAnimationFrame(() => {
            syncActiveSpy();
            spyTicking = false;
          });
          spyTicking = true;
        }
      },
      { passive: true }
    );

    indexLinks.forEach((link) => {
      link.addEventListener('click', () => {
        const id = link.getAttribute('data-spy-target');
        if (id) setActiveSpy(id);
      });
    });

    syncActiveSpy();
  }

  /* =========================================================================
     7. 制作物詳細モーダル（PC）／ボトムシート（スマホ）
     ========================================================================= */
  const PROJECTS = {
    rpg: {
      category: 'Webアプリ / ブラウザゲーム',
      title: '2D生化学RPG（ブラウザゲーム）',
      summary:
        '生化学の概念をモチーフに制作した、ブラウザ上でそのままプレイできる2D RPGのデモ作品です。インストール不要ですぐに動かせる設計にしています。',
      tech: ['JavaScript', 'HTML', 'CSS'],
      points: [
        '環境構築なしでブラウザから即座に起動・確認できる静的構成',
        '状態表示や操作メニューが見やすく整理されるようUI配置を調整',
        '大学の専攻分野である生化学の要素をゲームシステムへ取り込んだ試作',
      ],
      primaryUrl: 'https://9ga-dev.github.io/anti-ability-demo/',
      primaryLabel: 'デモをプレイする',
      copyUrl: 'https://9ga-dev.github.io/anti-ability-demo/',
      copyLabel: 'デモURLをコピー',
    },
    automation: {
      category: '業務効率化 / 自動化ツール',
      title: '業務・日常の自動化スクリプト',
      summary:
        'Python や Google Apps Script（GAS）、Discord Webhook を活用した通知自動化や、日常の定型手作業を減らすためのローカルツール群です。',
      tech: ['Python', 'Google Apps Script (GAS)', 'Linux (WSL Ubuntu)', 'Discord Webhook'],
      points: [
        '手作業による確認漏れ・転記ミスを防ぐための定期通知の自動化',
        '就職後の財務管理部門での応用も見据え、設定と処理を分けた保守しやすい構成',
        'Antigravity を活用しながら実務を想定したスクリプト設計を継続学習中',
      ],
      primaryUrl: 'https://github.com/9ga-dev',
      primaryLabel: 'GitHubを見る',
      copyUrl: 'https://github.com/9ga-dev',
      copyLabel: 'GitHub URLをコピー',
    },
    minecraft: {
      category: 'ゲームMod / Java',
      title: 'Minecraft Mod 開発（Fabric / Java）',
      summary:
        'プレイ中に「あると便利」と感じた補助機能やHUD表示などを Java（Fabric）で自作している個人開発プロジェクトです。',
      tech: ['Java', 'Fabric API', 'Git & GitHub'],
      points: [
        'ゲーム本来の視界や操作感を邪魔しない、簡潔で視認性の高いHUDレイアウト',
        'Fabric の軽量なイベント構造に沿ったクライアント側の補助機能実装',
        'バージョン更新時に追いやすいシンプルなコード整理を心がけている',
      ],
      primaryUrl: 'https://github.com/9ga-dev',
      primaryLabel: 'GitHubを見る',
      copyUrl: 'https://github.com/9ga-dev',
      copyLabel: 'GitHub URLをコピー',
    },
  };

  const projectDialog = document.getElementById('project-dialog');
  const projectDialogCategory = document.getElementById('project-dialog-category');
  const projectDialogTitle = document.getElementById('project-dialog-title');
  const projectDialogSummary = document.getElementById('project-dialog-summary');
  const projectDialogTech = document.getElementById('project-dialog-tech');
  const projectDialogPoints = document.getElementById('project-dialog-points');
  const projectDialogActions = document.getElementById('project-dialog-actions');
  const projectDialogClose = document.getElementById('project-dialog-close');

  let lastProjectTrigger = null;

  const openProjectDialog = (projectId, triggerEl) => {
    const data = PROJECTS[projectId];
    if (!projectDialog || !data) return;

    lastProjectTrigger = triggerEl || null;
    projectDialogCategory.textContent = data.category;
    projectDialogTitle.textContent = data.title;
    projectDialogSummary.textContent = data.summary;

    projectDialogTech.innerHTML = '';
    data.tech.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'chip-label';
      li.textContent = item;
      projectDialogTech.appendChild(li);
    });

    projectDialogPoints.innerHTML = '';
    data.points.forEach((point) => {
      const li = document.createElement('li');
      li.textContent = point;
      projectDialogPoints.appendChild(li);
    });

    projectDialogActions.innerHTML = '';

    if (data.copyUrl) {
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'dads-btn dads-btn-secondary';
      copyBtn.textContent = data.copyLabel;
      copyBtn.addEventListener('click', async () => {
        try {
          await copyToClipboard(data.copyUrl);
          showToast('URLをコピーしました');
        } catch (e) {
          showToast('コピーに失敗しました');
        }
      });
      projectDialogActions.appendChild(copyBtn);
    }

    if (data.primaryUrl) {
      const link = document.createElement('a');
      link.className = 'dads-btn dads-btn-primary';
      link.href = data.primaryUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.innerHTML = `<span>${data.primaryLabel}</span><span class="visually-hidden">（新しいタブで開きます）</span>`;
      projectDialogActions.appendChild(link);
    }

    projectDialog.showModal();
  };

  if (projectDialog) {
    document.querySelectorAll('[data-project-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openProjectDialog(btn.getAttribute('data-project-id'), btn);
      });
    });

    if (projectDialogClose) {
      projectDialogClose.addEventListener('click', () => projectDialog.close());
    }

    projectDialog.addEventListener('click', (event) => {
      if (event.target === projectDialog) {
        projectDialog.close();
      }
    });

    projectDialog.addEventListener('close', () => {
      if (lastProjectTrigger) {
        lastProjectTrigger.focus();
        lastProjectTrigger = null;
      }
    });
  }

  /* =========================================================================
     8. コマンドパレット（Command Palette: Ctrl+K / Cmd+K）
     ========================================================================= */
  const commandDialog = document.getElementById('command-dialog');
  const commandInput = document.getElementById('command-input');
  const commandList = document.getElementById('command-list');
  const commandEmpty = document.getElementById('command-empty');
  const commandOpenBtn = document.getElementById('cmd-open-btn');
  const commandCloseBtn = document.getElementById('command-close-btn');
  const footerCmdBtn = document.getElementById('footer-cmd-btn');

  let lastCommandTrigger = null;
  let activeCommandIndex = 0;

  const jumpTo = (selector) => {
    const target = document.querySelector(selector);
    if (!target) return;
    target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const getCommands = () => [
    {
      id: 'cmd-profile',
      title: '自己紹介（Profile）へ移動',
      desc: '専攻・配属予定・技術スタックを見る',
      badge: '移動',
      keywords: 'profile 自己紹介 プロフィール スキル 技術スタック in silico',
      run: () => jumpTo('#profile'),
    },
    {
      id: 'cmd-projects',
      title: '制作物（Projects）へ移動',
      desc: '2D生化学RPG・自動化スクリプト・Minecraft Mod',
      badge: '移動',
      keywords: 'projects 制作物 ポートフォリオ rpg 自動化 minecraft fabric',
      run: () => jumpTo('#projects'),
    },
    {
      id: 'cmd-certifications',
      title: '資格・教材（Certifications）へ移動',
      desc: '保有資格一覧と資格別の使用教材を見る',
      badge: '移動',
      keywords: 'certifications 資格 教材 簿記 1級 2級 統計検定 3級 itパスポート mos excel cpa',
      run: () => jumpTo('#certifications'),
    },
    {
      id: 'cmd-rpg',
      title: '2D生化学RPG デモを開く',
      desc: 'https://9ga-dev.github.io/anti-ability-demo/',
      badge: '外部',
      keywords: 'rpg game ゲーム デモ 生化学 anti-ability-demo play',
      run: () => window.open('https://9ga-dev.github.io/anti-ability-demo/', '_blank', 'noopener,noreferrer'),
    },
    {
      id: 'cmd-github',
      title: 'GitHub プロフィールを開く',
      desc: 'https://github.com/9ga-dev',
      badge: '外部',
      keywords: 'github 9ga-dev リポジトリ プロフィール',
      run: () => window.open('https://github.com/9ga-dev', '_blank', 'noopener,noreferrer'),
    },
    {
      id: 'cmd-copy-url',
      title: 'このサイトのURLをコピー',
      desc: 'https://9ga-dev.github.io/',
      badge: '操作',
      keywords: 'copy コピー url リンク 共有',
      run: async () => {
        try {
          await copyToClipboard('https://9ga-dev.github.io/');
          showToast('サイトURLをコピーしました');
        } catch (e) {
          showToast('コピーに失敗しました');
        }
      },
    },
    {
      id: 'cmd-theme',
      title: getCurrentTheme() === 'dark' ? 'ライトモードへ切り替え' : 'ダークモードへ切り替え',
      desc: '画面の配色テーマを切り替えて保存します',
      badge: '表示',
      keywords: 'theme dark light ダーク ライト テーマ 配色 切り替え',
      run: () => toggleTheme(),
    },
    {
      id: 'cmd-top',
      title: 'ページの先頭へ戻る',
      desc: '画面の最上部へスクロールします',
      badge: '移動',
      keywords: 'top 先頭 上へ 戻る scroll',
      run: () => window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' }),
    },
  ];

  let filteredCommands = [];

  const renderCommands = (query = '') => {
    if (!commandList || !commandEmpty) return;
    const normalized = query.trim().toLowerCase();
    const all = getCommands();

    filteredCommands = normalized
      ? all.filter((cmd) => `${cmd.title} ${cmd.desc} ${cmd.keywords}`.toLowerCase().includes(normalized))
      : all;

    activeCommandIndex = 0;
    commandList.innerHTML = '';

    if (filteredCommands.length === 0) {
      commandEmpty.hidden = false;
      commandInput.removeAttribute('aria-activedescendant');
      return;
    }

    commandEmpty.hidden = true;

    filteredCommands.forEach((cmd, index) => {
      const li = document.createElement('li');
      li.id = cmd.id;
      li.className = index === activeCommandIndex ? 'command-item is-active' : 'command-item';
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(index === activeCommandIndex));

      const main = document.createElement('div');
      main.className = 'command-item-main';

      const title = document.createElement('span');
      title.className = 'command-item-title';
      title.textContent = cmd.title;

      const desc = document.createElement('span');
      desc.className = 'command-item-desc';
      desc.textContent = cmd.desc;

      const badge = document.createElement('span');
      badge.className = 'command-item-badge';
      badge.textContent = cmd.badge;

      main.append(title, desc);
      li.append(main, badge);

      li.addEventListener('mouseenter', () => setActiveCommand(index));
      li.addEventListener('click', () => executeCommand(index));

      commandList.appendChild(li);
    });

    commandInput.setAttribute('aria-activedescendant', filteredCommands[0].id);
  };

  const setActiveCommand = (index) => {
    if (!commandList || filteredCommands.length === 0) return;
    activeCommandIndex = (index + filteredCommands.length) % filteredCommands.length;
    const items = commandList.querySelectorAll('.command-item');
    items.forEach((el, idx) => {
      const isCurrent = idx === activeCommandIndex;
      el.classList.toggle('is-active', isCurrent);
      el.setAttribute('aria-selected', String(isCurrent));
      if (isCurrent) {
        commandInput.setAttribute('aria-activedescendant', el.id);
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  };

  const executeCommand = (index) => {
    const cmd = filteredCommands[index];
    if (!cmd || !commandDialog) return;
    commandDialog.close();
    cmd.run();
  };

  const openCommandPalette = (triggerEl) => {
    if (!commandDialog || !commandInput) return;
    if (projectDialog && projectDialog.open) {
      projectDialog.close();
    }
    closeDrawer({ restoreFocus: false });
    lastCommandTrigger = triggerEl || document.activeElement;
    commandInput.value = '';
    renderCommands('');
    commandDialog.showModal();
    commandInput.focus();
  };

  if (commandDialog && commandInput) {
    if (commandOpenBtn) {
      commandOpenBtn.addEventListener('click', () => openCommandPalette(commandOpenBtn));
    }
    if (drawerCmdBtn) {
      drawerCmdBtn.addEventListener('click', () => openCommandPalette(menuToggle));
    }
    if (footerCmdBtn) {
      footerCmdBtn.addEventListener('click', () => openCommandPalette(footerCmdBtn));
    }
    if (commandCloseBtn) {
      commandCloseBtn.addEventListener('click', () => commandDialog.close());
    }

    commandInput.addEventListener('input', (event) => {
      renderCommands(event.target.value);
    });

    commandInput.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveCommand(activeCommandIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveCommand(activeCommandIndex - 1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        setActiveCommand(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setActiveCommand(filteredCommands.length - 1);
      } else if (event.key === 'Enter' && filteredCommands.length > 0) {
        event.preventDefault();
        executeCommand(activeCommandIndex);
      }
    });

    commandDialog.addEventListener('click', (event) => {
      if (event.target === commandDialog) {
        commandDialog.close();
      }
    });

    commandDialog.addEventListener('close', () => {
      if (lastCommandTrigger && typeof lastCommandTrigger.focus === 'function') {
        lastCommandTrigger.focus();
      }
      lastCommandTrigger = null;
    });

    // グローバルキーボードショートカット（Ctrl+K / Cmd+K）
    document.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (commandDialog.open) {
          commandDialog.close();
        } else {
          openCommandPalette(document.activeElement);
        }
      }
    });
  }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
