(() => {
  'use strict';

  const init = () => {
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const isReducedMotion = () => reducedMotionQuery.matches;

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
       1. 縮むピル型ヘッダー（Shrinking Header）＋スクロール進捗バー
       ========================================================================= */
    const siteHeader = document.getElementById('site-header');
    const progressBar = document.getElementById('reading-progress-bar');

    if (siteHeader || progressBar) {
      let scrollTicking = false;
      const updateHeaderAndProgress = () => {
        const y = window.scrollY;
        if (siteHeader) {
          siteHeader.classList.toggle('is-scrolled', y > 36);
        }
        if (progressBar) {
          const scrollable = document.documentElement.scrollHeight - window.innerHeight;
          const ratio = scrollable > 0 ? Math.min(Math.max(y / scrollable, 0), 1) : 0;
          progressBar.style.transform = `scaleX(${ratio})`;
        }
        scrollTicking = false;
      };

      window.addEventListener(
        'scroll',
        () => {
          if (!scrollTicking) {
            window.requestAnimationFrame(updateHeaderAndProgress);
            scrollTicking = true;
          }
        },
        { passive: true }
      );
      window.addEventListener('resize', updateHeaderAndProgress, { passive: true });
      updateHeaderAndProgress();
    }

    /* =========================================================================
       2. スクロール連動フェードイン（IntersectionObserver）
       ========================================================================= */
    const revealTargets = document.querySelectorAll('.reveal');

    if (!isReducedMotion() && 'IntersectionObserver' in window && revealTargets.length > 0) {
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
       3. テーマ切替（光学顕微鏡 Light ⇄ 蛍光顕微鏡 Dark + localStorage 保存）
       ========================================================================= */
    const themeToggleBtn = document.getElementById('theme-toggle');
    const themeToggleLabel = document.getElementById('theme-toggle-label');
    const modeIndicator = document.getElementById('mode-indicator');
    const THEME_KEY = 'dads-portfolio-theme';

    const getCurrentTheme = () =>
      document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

    const syncThemeUI = (theme) => {
      const isDark = theme === 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      if (themeToggleBtn) {
        themeToggleBtn.setAttribute('aria-pressed', String(isDark));
        themeToggleBtn.setAttribute(
          'aria-label',
          isDark ? '光学顕微鏡（ライト）へ切り替え' : '蛍光顕微鏡（ダーク）へ切り替え'
        );
      }
      if (themeToggleLabel) {
        themeToggleLabel.textContent = isDark ? '光学' : '蛍光';
      }
      if (modeIndicator) {
        modeIndicator.textContent = isDark
          ? 'Fluorescence Microscopy / in silico Analysis'
          : 'Optical Microscopy / Clean Lab';
      }
    };

    const toggleTheme = () => {
      const nextTheme = getCurrentTheme() === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_KEY, nextTheme);
      } catch (e) {}
      syncThemeUI(nextTheme);
      window.dispatchEvent(new CustomEvent('portfolio-theme-change', { detail: { theme: nextTheme } }));
      showToast(
        nextTheme === 'dark'
          ? '蛍光顕微鏡テーマ（ダーク）に切り替えました'
          : '光学顕微鏡テーマ（ライト）に切り替えました'
      );
    };

    syncThemeUI(getCurrentTheme());
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', toggleTheme);
    }

    /* =========================================================================
       4. ホログラムカード演出（ダークモード時のカーソル追従グロウ）
       ========================================================================= */
    document.querySelectorAll('.holo-card').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        if (isReducedMotion() || getCurrentTheme() !== 'dark') return;
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);
      });
    });

    /* =========================================================================
       5. ワンクリックコピー（1.5秒間「✓ コピー済み」＋トースト通知）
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
       6. アコーディオン開閉アニメーション（prefers-reduced-motion 対応）
       ========================================================================= */
    document.querySelectorAll('.dads-accordion').forEach((details) => {
      const summary = details.querySelector('.dads-accordion-summary');
      const body = details.querySelector('.dads-accordion-body');
      if (!summary || !body || typeof body.animate !== 'function') return;

      let currentAnim = null;

      summary.addEventListener('click', (event) => {
        if (isReducedMotion()) return;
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
       7. FLIP アニメーション付き資格・教材フィルター（すべて / 取得済み / 勉強中）
       ========================================================================= */
    const filterButtons = Array.from(document.querySelectorAll('.filter-tab[data-filter]'));
    const studyGrid = document.getElementById('study-card-grid');

    if (filterButtons.length > 0 && studyGrid) {
      const studyCards = Array.from(studyGrid.querySelectorAll('.study-card[data-status]'));

      const applyFilterWithFlip = (filter) => {
        // First: 変更前の表示位置を記録
        const firstRects = new Map();
        studyCards.forEach((card) => {
          if (!card.hidden) {
            firstRects.set(card, card.getBoundingClientRect());
          }
        });

        // Last: 表示・非表示を切り替え
        studyCards.forEach((card) => {
          const status = card.getAttribute('data-status');
          const shouldShow = filter === 'all' || status === filter;
          card.hidden = !shouldShow;
        });

        if (isReducedMotion()) return;

        // Invert & Play
        studyCards.forEach((card) => {
          if (card.hidden || typeof card.animate !== 'function') return;
          const prev = firstRects.get(card);
          const next = card.getBoundingClientRect();

          if (prev) {
            const dx = prev.left - next.left;
            const dy = prev.top - next.top;
            if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
              card.animate(
                [
                  { transform: `translate(${dx}px, ${dy}px)` },
                  { transform: 'translate(0, 0)' },
                ],
                { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
              );
            }
          } else {
            card.animate(
              [
                { opacity: 0, transform: 'translateY(10px) scale(0.98)' },
                { opacity: 1, transform: 'translateY(0) scale(1)' },
              ],
              { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
          }
        });
      };

      filterButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const filter = btn.getAttribute('data-filter');
          if (!filter) return;
          filterButtons.forEach((b) => {
            const active = b === btn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', String(active));
          });
          applyFilterWithFlip(filter);
        });
      });
    }

    /* =========================================================================
       7.5 インライン埋め込みゲーム制御（クリック開始・枠外復帰・全画面・リロード）
       ========================================================================= */
    const rpgEmbed = document.getElementById('rpg-embed');
    const rpgStage = document.getElementById('rpg-stage');
    const rpgIframe = document.getElementById('rpg-iframe');
    const rpgOverlay = document.getElementById('rpg-overlay');
    const rpgStatusPill = document.getElementById('rpg-status-pill');
    const rpgFullscreenBtn = document.getElementById('rpg-fullscreen-btn');
    const rpgFullscreenLabel = document.getElementById('rpg-fullscreen-label');
    const rpgReloadBtn = document.getElementById('rpg-reload-btn');

    if (rpgEmbed && rpgStage && rpgIframe && rpgOverlay) {
      const activateGame = () => {
        rpgOverlay.hidden = true;
        rpgEmbed.classList.add('is-playing');
        if (rpgStatusPill) {
          rpgStatusPill.textContent = 'プレイ中（枠外クリックでスクロール復帰）';
        }
        try {
          rpgIframe.focus();
        } catch (e) {}
      };

      const deactivateGame = () => {
        if (rpgOverlay.hidden === false) return;
        rpgOverlay.hidden = false;
        rpgEmbed.classList.remove('is-playing');
        if (rpgStatusPill) {
          rpgStatusPill.textContent = 'プレビュー中';
        }
      };

      rpgOverlay.addEventListener('click', activateGame);

      document.addEventListener('pointerdown', (event) => {
        const isFullscreen =
          document.fullscreenElement === rpgStage ||
          document.webkitFullscreenElement === rpgStage;
        if (!isFullscreen && rpgEmbed.classList.contains('is-playing') && !rpgEmbed.contains(event.target)) {
          deactivateGame();
        }
      });

      if (rpgReloadBtn) {
        rpgReloadBtn.addEventListener('click', () => {
          const currentSrc = rpgIframe.getAttribute('src');
          if (currentSrc) {
            rpgIframe.setAttribute('src', currentSrc);
          }
          showToast('ゲームをリロードしました');
        });
      }

      if (rpgFullscreenBtn) {
        const syncFullscreenLabel = () => {
          const isFs =
            document.fullscreenElement === rpgStage ||
            document.webkitFullscreenElement === rpgStage;
          if (rpgFullscreenLabel) {
            rpgFullscreenLabel.textContent = isFs ? '全画面を終了' : '全画面でプレイ';
          }
          if (isFs) {
            activateGame();
          }
        };

        document.addEventListener('fullscreenchange', syncFullscreenLabel);
        document.addEventListener('webkitfullscreenchange', syncFullscreenLabel);

        rpgFullscreenBtn.addEventListener('click', async () => {
          const isFs =
            document.fullscreenElement === rpgStage ||
            document.webkitFullscreenElement === rpgStage;

          if (isFs) {
            if (document.exitFullscreen) {
              await document.exitFullscreen();
            } else if (document.webkitExitFullscreen) {
              document.webkitExitFullscreen();
            }
            return;
          }

          activateGame();
          if (rpgStage.requestFullscreen) {
            try {
              await rpgStage.requestFullscreen();
            } catch (e) {
              window.open('https://9ga-dev.github.io/anti-ability-demo/', '_blank', 'noopener,noreferrer');
              showToast('別タブでゲームを開きました');
            }
          } else if (rpgStage.webkitRequestFullscreen) {
            rpgStage.webkitRequestFullscreen();
          } else {
            window.open('https://9ga-dev.github.io/anti-ability-demo/', '_blank', 'noopener,noreferrer');
            showToast('全画面非対応のため別タブで開きました');
          }
        });
      }
    }

    /* =========================================================================
       8. モバイル向けドロワーメニュー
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
       9. スクロールスパイ（左INDEXカード＋上部ヘッダーナビ連動）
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
        () => syncActiveSpy(),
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
       10. 制作物詳細モーダル（PC）／ボトムシート（スマホ）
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
       11. コマンドパレット（Command Palette: Ctrl+K / Cmd+K）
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
      target.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth' });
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
        title:
          getCurrentTheme() === 'dark'
            ? '光学顕微鏡テーマ（ライト）へ切り替え'
            : '蛍光顕微鏡テーマ（ダーク）へ切り替え',
        desc: '画面の配色・背景演出を切り替えて保存します',
        badge: '表示',
        keywords: 'theme dark light 光学 蛍光 顕微鏡 ダーク ライト テーマ 配色 切り替え',
        run: () => toggleTheme(),
      },
      {
        id: 'cmd-top',
        title: 'ページの先頭へ戻る',
        desc: '画面の最上部へスクロールします',
        badge: '移動',
        keywords: 'top 先頭 上へ 戻る scroll',
        run: () => window.scrollTo({ top: 0, behavior: isReducedMotion() ? 'auto' : 'smooth' }),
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
    /* =========================================================================
       12. 3D蛍光タンパク質（GFP）スクロール連動観察窓ウィジェット
           - 11本鎖 βバレル＋中央 αヘリックス＋発色団コアを Canvas 3D 描画
           - スクロール速度連動回転・慣性減速・蛍光オーラ＆パーティクル・自動スリープ
       ========================================================================= */
    const gfpWidget = document.getElementById('gfp-widget');
    const gfpCanvas = document.getElementById('gfp-canvas');
    const gfpStageBtn = document.getElementById('gfp-stage-btn');

    if (gfpWidget && gfpCanvas && gfpStageBtn) {
      const ctx = gfpCanvas.getContext('2d');
      if (ctx) {
        // 3D GFP 構造データ生成（11本 βストランド＋ターンループ＋中央 αヘリックス）
        const segments = [];
        const STRANDS = 11;
        const BARREL_R = 0.62;
        const HALF_H = 0.72;
        const TWIST = 0.42;

        const barrelPoint = (strandIdx, t) => {
          const baseAngle = (Math.PI * 2 * strandIdx) / STRANDS;
          const y = -HALF_H + t * (HALF_H * 2);
          const theta = baseAngle + y * TWIST;
          // わずかに中央が膨らむ樽型プロファイル
          const bulge = 1 + 0.08 * Math.cos((t - 0.5) * Math.PI);
          return {
            x: Math.cos(theta) * BARREL_R * bulge,
            y,
            z: Math.sin(theta) * BARREL_R * bulge,
          };
        };

        // 11本の βストランドリボン
        for (let s = 0; s < STRANDS; s++) {
          const steps = 7;
          for (let i = 0; i < steps; i++) {
            const t0 = i / steps;
            const t1 = (i + 1) / steps;
            segments.push({
              kind: 'strand',
              strand: s,
              t: (t0 + t1) * 0.5,
              a: barrelPoint(s, t0),
              b: barrelPoint(s, t1),
            });
          }

          // 上下の隣接ストランドを繋ぐ βターンループ
          const next = (s + 1) % STRANDS;
          const isTop = s % 2 === 0;
          const endT = isTop ? 1 : 0;
          const p0 = barrelPoint(s, endT);
          const p2 = barrelPoint(next, endT);
          const archY = isTop ? HALF_H + 0.14 : -HALF_H - 0.14;
          const mid = {
            x: (p0.x + p2.x) * 0.48,
            y: archY,
            z: (p0.z + p2.z) * 0.48,
          };
          segments.push({ kind: 'loop', strand: s, t: endT, a: p0, b: mid });
          segments.push({ kind: 'loop', strand: s, t: endT, a: mid, b: p2 });
        }

        // 中央を貫く αヘリックス（発色団を保持）
        const HELIX_STEPS = 30;
        const HELIX_R = 0.17;
        const HELIX_TURNS = 3.5;
        let prevH = null;
        for (let i = 0; i <= HELIX_STEPS; i++) {
          const t = i / HELIX_STEPS;
          const angle = t * Math.PI * 2 * HELIX_TURNS;
          const pt = {
            x: Math.cos(angle) * HELIX_R,
            y: -0.58 + t * 1.16,
            z: Math.sin(angle) * HELIX_R,
          };
          if (prevH) {
            segments.push({ kind: 'helix', strand: 0, t, a: prevH, b: pt });
          }
          prevH = pt;
        }

        // 状態管理（回転角・角速度・蛍光エネルギー・色相位相・ぷるんバウンス・パーティクル）
        let rotY = 0.45;
        let rotX = 0.28;
        let velY = 0;
        let velX = 0;
        let energy = 0;
        let huePhase = 0;
        let bouncePos = 0;
        let bounceVel = 0;
        let lastScrollY = window.scrollY;
        let rafId = null;
        const particles = [];

        let cssW = 164;
        let cssH = 152;

        const syncCanvasSize = () => {
          const rect = gfpCanvas.getBoundingClientRect();
          cssW = Math.max(60, Math.round(rect.width) || 164);
          cssH = Math.max(60, Math.round(rect.height) || 152);
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          gfpCanvas.width = Math.round(cssW * dpr);
          gfpCanvas.height = Math.round(cssH * dpr);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const spawnParticles = (count, boost = 1) => {
          if (isReducedMotion()) return;
          const cx = cssW * 0.5;
          const cy = cssH * 0.5;
          const maxR = Math.min(cssW, cssH) * 0.22;
          for (let i = 0; i < count; i++) {
            if (particles.length >= 28) particles.shift();
            const ang = Math.random() * Math.PI * 2;
            const spd = (0.45 + Math.random() * 1.15) * boost;
            const paletteHues = [165, 192, 272, 318];
            const hue = paletteHues[Math.floor(Math.random() * paletteHues.length)] + (Math.random() * 18 - 9);
            particles.push({
              x: cx + Math.cos(ang) * (Math.random() * maxR),
              y: cy + Math.sin(ang) * (Math.random() * maxR),
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 0.25,
              r: 1.3 + Math.random() * 2.1,
              life: 1,
              decay: 0.022 + Math.random() * 0.018,
              hue,
            });
          }
        };

        const project = (p, cosY, sinY, cosX, sinX, scale, cx, cy) => {
          const x1 = p.x * cosY + p.z * sinY;
          const z1 = -p.x * sinY + p.z * cosY;
          const y2 = p.y * cosX - z1 * sinX;
          const z2 = p.y * sinX + z1 * cosX;
          const perspective = 3.2 / (3.35 - z2);
          return {
            x: cx + x1 * scale * perspective,
            y: cy + y2 * scale * perspective,
            z: z2,
            p: perspective,
          };
        };

        const lerp = (a, b, t) => a + (b - a) * t;

        const getFluorescentHue = (offsetDeg) => {
          const isDark = getCurrentTheme() === 'dark';
          const restHue = isDark ? 186 : 173; // Dark: Cyan / Light: Teal
          // シアン(190) ⇄ エメラルド(158) ⇄ 紫(272) ⇄ マゼンタ(322)
          const cycleStops = [190, 158, 272, 322, 190];
          const pos = (((huePhase + offsetDeg) % 360) + 360) % 360;
          const scaled = (pos / 360) * 4;
          const idx = Math.floor(scaled);
          const frac = scaled - idx;
          const activeHue = lerp(cycleStops[idx], cycleStops[idx + 1], frac);
          return lerp(restHue, activeHue, Math.min(energy * 1.15, 1));
        };

        const syncWidgetCSS = () => {
          const isDark = getCurrentTheme() === 'dark';
          const h1 = getFluorescentHue(0);
          const h2 = getFluorescentHue(95);
          const sat = isDark ? 88 : 76;
          const light = isDark ? 60 : 44;
          const alpha1 = (isDark ? 0.28 : 0.22) + energy * 0.44;
          const alpha2 = (isDark ? 0.22 : 0.16) + energy * 0.34;

          gfpWidget.style.setProperty('--gfp-energy', energy.toFixed(3));
          gfpWidget.style.setProperty(
            '--gfp-aura-color',
            `hsla(${h1.toFixed(1)}, ${sat}%, ${light}%, ${alpha1.toFixed(3)})`
          );
          gfpWidget.style.setProperty(
            '--gfp-aura-secondary',
            `hsla(${h2.toFixed(1)}, ${sat}%, ${light}%, ${alpha2.toFixed(3)})`
          );
          gfpWidget.style.setProperty('--gfp-scale-x', (1 + bouncePos).toFixed(4));
          gfpWidget.style.setProperty('--gfp-scale-y', (1 - bouncePos * 0.72).toFixed(4));
          gfpWidget.classList.toggle('is-energized', energy > 0.08);
        };

        const renderFrame = () => {
          ctx.clearRect(0, 0, cssW, cssH);
          const cx = cssW * 0.5;
          const cy = cssH * 0.5;
          const scale = Math.min(cssW, cssH) * 0.38;
          const isDark = getCurrentTheme() === 'dark';
          const compact = cssW < 90;

          const cosY = Math.cos(rotY);
          const sinY = Math.sin(rotY);
          const cosX = Math.cos(rotX);
          const sinX = Math.sin(rotX);

          // 1. キャンバス内部の蛍光オーラ背景
          const auraH1 = getFluorescentHue(0);
          const auraH2 = getFluorescentHue(110);
          const auraGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.min(cssW, cssH) * (0.42 + energy * 0.12));
          auraGrad.addColorStop(0, `hsla(${auraH1}, 90%, ${isDark ? 62 : 48}%, ${(0.18 + energy * 0.28).toFixed(3)})`);
          auraGrad.addColorStop(0.55, `hsla(${auraH2}, 85%, ${isDark ? 56 : 46}%, ${(0.07 + energy * 0.16).toFixed(3)})`);
          auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = auraGrad;
          ctx.fillRect(0, 0, cssW, cssH);

          // 2. 背面〜前面へ Zソートして 3D リボン描画
          const projected = segments.map((seg) => {
            const pa = project(seg.a, cosY, sinY, cosX, sinX, scale, cx, cy);
            const pb = project(seg.b, cosY, sinY, cosX, sinX, scale, cx, cy);
            return { seg, pa, pb, z: (pa.z + pb.z) * 0.5 };
          });

          // 発色団コア（中心原点）をソート対象に含める
          const coreP = project({ x: 0, y: 0, z: 0 }, cosY, sinY, cosX, sinX, scale, cx, cy);
          projected.push({ isCore: true, pa: coreP, z: coreP.z });
          projected.sort((u, v) => u.z - v.z);

          ctx.lineCap = 'round';
          for (const item of projected) {
            if (item.isCore) {
              const coreR = (compact ? 6.5 : 13) * (1 + energy * 0.35);
              const coreHue = getFluorescentHue(35);
              const g = ctx.createRadialGradient(item.pa.x, item.pa.y, 1, item.pa.x, item.pa.y, coreR);
              g.addColorStop(0, `hsla(${coreHue}, 100%, ${isDark ? 88 : 74}%, ${(0.88 + energy * 0.12).toFixed(2)})`);
              g.addColorStop(0.45, `hsla(${coreHue}, 95%, ${isDark ? 64 : 48}%, ${(0.45 + energy * 0.3).toFixed(2)})`);
              g.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(item.pa.x, item.pa.y, coreR, 0, Math.PI * 2);
              ctx.fill();
              continue;
            }

            const depthNorm = Math.min(Math.max((item.z + 0.85) / 1.7, 0), 1);
            const { seg, pa, pb } = item;
            const hueOffset = seg.kind === 'helix' ? 40 : seg.strand * 22 + seg.t * 48;
            const hue = getFluorescentHue(hueOffset);
            const sat = isDark ? 88 : 74;
            const lightBase = isDark ? 42 + depthNorm * 30 : 32 + depthNorm * 22;
            const alpha = seg.kind === 'loop' ? 0.32 + depthNorm * 0.36 : 0.44 + depthNorm * 0.52;

            let lineW = compact ? 2.4 : 4.6;
            if (seg.kind === 'helix') lineW = compact ? 2.1 : 3.8;
            if (seg.kind === 'loop') lineW = compact ? 1.2 : 1.9;
            lineW *= (0.72 + depthNorm * 0.42);

            // 控えめな蛍光グロー層（前面・エネルギー上昇時）
            if (seg.kind !== 'loop' && (energy > 0.06 || isDark)) {
              ctx.strokeStyle = `hsla(${hue}, 95%, ${isDark ? 65 : 50}%, ${(alpha * (0.16 + energy * 0.25)).toFixed(3)})`;
              ctx.lineWidth = lineW * 2.1;
              ctx.beginPath();
              ctx.moveTo(pa.x, pa.y);
              ctx.lineTo(pb.x, pb.y);
              ctx.stroke();
            }

            // リボン本体
            ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${lightBase}%, ${alpha.toFixed(3)})`;
            ctx.lineWidth = lineW;
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.stroke();

            // リボン中央のスペキュラハイライト
            if (seg.kind === 'strand' && depthNorm > 0.45) {
              ctx.strokeStyle = `hsla(${hue}, 100%, ${isDark ? 86 : 78}%, ${((depthNorm - 0.45) * 0.72).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.8, lineW * 0.28);
              ctx.beginPath();
              ctx.moveTo(pa.x, pa.y);
              ctx.lineTo(pb.x, pb.y);
              ctx.stroke();
            }
          }

          // 3. 蛍光パーティクル（スクロール中・タップ時にふわっと放出）
          for (const pt of particles) {
            const pGrad = ctx.createRadialGradient(pt.x, pt.y, 0.2, pt.x, pt.y, pt.r * 2.6);
            pGrad.addColorStop(0, `hsla(${pt.hue}, 100%, ${isDark ? 82 : 62}%, ${(pt.life * 0.95).toFixed(3)})`);
            pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = pGrad;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r * 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        };

        const tick = () => {
          rotY += velY;
          rotX += velX;
          // X軸は極端に傾きすぎないよう緩やかに基準角度へ戻す
          rotX += (0.28 - rotX) * 0.035;

          // 滑らかな慣性減衰（Inertia / Smooth damping）
          velY *= 0.92;
          velX *= 0.90;
          energy *= 0.955;

          // 色相変化の速度はスクロールエネルギーに連動
          huePhase = (huePhase + 1.4 + energy * 9.5) % 360;

          // ぷるん！弾性スプリング物理
          const stiffness = 0.24;
          const damping = 0.74;
          bounceVel += -bouncePos * stiffness;
          bounceVel *= damping;
          bouncePos += bounceVel;

          // パーティクル更新
          for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vx *= 0.97;
            pt.vy *= 0.97;
            pt.life -= pt.decay;
            if (pt.life <= 0) {
              particles.splice(i, 1);
            }
          }

          syncWidgetCSS();
          renderFrame();

          const stillActive =
            Math.abs(velY) > 0.0006 ||
            Math.abs(velX) > 0.0006 ||
            energy > 0.004 ||
            Math.abs(bouncePos) > 0.001 ||
            Math.abs(bounceVel) > 0.001 ||
            particles.length > 0;

          if (stillActive && !isReducedMotion()) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            velY = 0;
            velX = 0;
            energy = 0;
            bouncePos = 0;
            bounceVel = 0;
            particles.length = 0;
            rafId = null;
            syncWidgetCSS();
            renderFrame();
          }
        };

        const wakeLoop = () => {
          if (isReducedMotion()) {
            energy = 0;
            bouncePos = 0;
            syncWidgetCSS();
            renderFrame();
            return;
          }
          if (rafId === null) {
            rafId = window.requestAnimationFrame(tick);
          }
        };

        const triggerBounceSpin = (strength = 1) => {
          if (isReducedMotion()) {
            rotY += 0.35;
            syncWidgetCSS();
            renderFrame();
            return;
          }
          bounceVel = 0.16 * strength;
          velY += 0.13 * strength;
          velX += 0.035 * strength;
          energy = Math.min(1, Math.max(energy, 0.58 * strength));
          spawnParticles(6, strength);
          wakeLoop();
        };

        // スクロール連動：速度と量に応じて回転＆オーラ＆パーティクル発生
        window.addEventListener(
          'scroll',
          () => {
            const currentY = window.scrollY;
            const delta = currentY - lastScrollY;
            lastScrollY = currentY;
            if (Math.abs(delta) < 0.5) return;

            if (isReducedMotion()) return;

            const clamped = Math.max(-140, Math.min(140, delta));
            velY += clamped * 0.0032;
            velX += clamped * 0.0008;
            velY = Math.max(-0.38, Math.min(0.38, velY));
            velX = Math.max(-0.12, Math.min(0.12, velX));

            const speedBoost = Math.min(Math.abs(clamped) / 42, 1);
            energy = Math.min(1, Math.max(energy, 0.28 + speedBoost * 0.72));

            if (Math.abs(delta) > 6 && Math.random() < 0.55 + speedBoost * 0.35) {
              spawnParticles(speedBoost > 0.5 ? 2 : 1, 0.7 + speedBoost * 0.6);
            }
            wakeLoop();
          },
          { passive: true }
        );

        // ホバー＆タップで「ぷるん」と弾んで回転
        gfpStageBtn.addEventListener('mouseenter', () => triggerBounceSpin(0.85));
        gfpStageBtn.addEventListener('click', () => triggerBounceSpin(1.15));

        window.addEventListener('portfolio-theme-change', () => {
          syncWidgetCSS();
          renderFrame();
        });

        window.addEventListener(
          'resize',
          () => {
            syncCanvasSize();
            syncWidgetCSS();
            renderFrame();
          },
          { passive: true }
        );

        // 初期描画（静止1フレーム描いて即スリープ）
        syncCanvasSize();
        syncWidgetCSS();
        renderFrame();
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
