(() => {
  'use strict';

  const init = () => {
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const isReducedMotion = () => reducedMotionQuery.matches;

    /* =========================================================================
       0. ユーティリティ：スリム高透過トースト通知（1.2秒で自動フェードアウト）
       ========================================================================= */
    const toastContainer = document.getElementById('toast-container');
    let toastFadeTimer = null;
    let toastRemoveTimer = null;

    const showToast = (message) => {
      if (!toastContainer) return;

      if (toastFadeTimer !== null) {
        clearTimeout(toastFadeTimer);
        toastFadeTimer = null;
      }
      if (toastRemoveTimer !== null) {
        clearTimeout(toastRemoveTimer);
        toastRemoveTimer = null;
      }

      toastContainer.innerHTML = '';
      const item = document.createElement('div');
      item.className = 'toast-item';
      item.textContent = message;
      toastContainer.appendChild(item);

      const DISPLAY_MS = 1200;
      const FADE_MS = isReducedMotion() ? 0 : 220;

      toastFadeTimer = setTimeout(() => {
        toastFadeTimer = null;
        if (FADE_MS === 0) {
          if (item.parentNode === toastContainer) {
            toastContainer.removeChild(item);
          }
          return;
        }
        item.classList.add('is-leaving');
        toastRemoveTimer = setTimeout(() => {
          toastRemoveTimer = null;
          if (item.parentNode === toastContainer) {
            toastContainer.removeChild(item);
          }
        }, FADE_MS);
      }, DISPLAY_MS);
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
       1. 縮むピル型ヘッダー（Shrinking Header）＋オートハイド＋スクロール進捗バー
       ========================================================================= */
    const siteHeader = document.getElementById('site-header');
    const progressBar = document.getElementById('reading-progress-bar');

    if (siteHeader || progressBar) {
      const SCROLL_PILL_THRESHOLD = 40;
      const AUTO_HIDE_DELAY = 1000;
      let scrollTicking = false;
      let hideTimer = null;
      let isHeaderHovered = false;

      const clearHideTimer = () => {
        if (hideTimer !== null) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
      };

      const shouldKeepHeaderVisible = () => {
        if (!siteHeader) return true;
        if (window.scrollY <= SCROLL_PILL_THRESHOLD) return true;
        if (isHeaderHovered || siteHeader.matches(':hover')) return true;
        if (siteHeader.matches(':focus-within')) return true;
        const cmdDlg = document.getElementById('command-dialog');
        if (cmdDlg && cmdDlg.open) return true;
        const projDlg = document.getElementById('project-dialog');
        if (projDlg && projDlg.open) return true;
        const mobDrawer = document.getElementById('mobile-drawer');
        if (mobDrawer && !mobDrawer.hidden) return true;
        const fwPop = document.getElementById('filter-wheel-popover');
        if (fwPop && !fwPop.hidden) return true;
        return false;
      };

      const scheduleHide = () => {
        if (!siteHeader) return;
        clearHideTimer();
        if (window.scrollY <= SCROLL_PILL_THRESHOLD) {
          siteHeader.classList.remove('is-hidden');
          return;
        }
        hideTimer = setTimeout(() => {
          hideTimer = null;
          if (!shouldKeepHeaderVisible()) {
            siteHeader.classList.add('is-hidden');
          }
        }, AUTO_HIDE_DELAY);
      };

      const revealHeader = () => {
        if (!siteHeader) return;
        siteHeader.classList.remove('is-hidden');
        scheduleHide();
      };

      const updateHeaderAndProgress = () => {
        const y = window.scrollY;
        if (siteHeader) {
          const isPill = y > SCROLL_PILL_THRESHOLD;
          siteHeader.classList.toggle('is-scrolled', isPill);
          if (!isPill) {
            clearHideTimer();
            siteHeader.classList.remove('is-hidden');
          } else {
            revealHeader();
          }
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

      if (siteHeader) {
        // PC操作時：カーソルが画面上端付近（<= 72px）に来たら再表示
        document.addEventListener(
          'mousemove',
          (event) => {
            if (event.clientY <= 72 && window.scrollY > SCROLL_PILL_THRESHOLD) {
              revealHeader();
            }
          },
          { passive: true }
        );

        // ホバー中・フォーカス中は自動非表示を停止
        siteHeader.addEventListener('mouseenter', () => {
          isHeaderHovered = true;
          clearHideTimer();
          siteHeader.classList.remove('is-hidden');
        });

        siteHeader.addEventListener('mouseleave', () => {
          isHeaderHovered = false;
          if (window.scrollY > SCROLL_PILL_THRESHOLD) {
            scheduleHide();
          }
        });

        siteHeader.addEventListener('focusin', () => {
          clearHideTimer();
          siteHeader.classList.remove('is-hidden');
        });

        siteHeader.addEventListener('focusout', () => {
          setTimeout(() => {
            if (window.scrollY > SCROLL_PILL_THRESHOLD && !shouldKeepHeaderVisible()) {
              scheduleHide();
            }
          }, 0);
        });

        // モーダル終了後にも条件を満たせばオートハイドを再開
        ['command-dialog', 'project-dialog'].forEach((dlgId) => {
          const dlg = document.getElementById(dlgId);
          if (dlg) {
            dlg.addEventListener('close', () => {
              if (window.scrollY > SCROLL_PILL_THRESHOLD) {
                scheduleHide();
              }
            });
          }
        });
      }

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
       2.5 顕微鏡 Focus Shift 演出（スクロール毎に再発火・ヒステリシスでチカチカ防止）
       ========================================================================= */
    const focusMeters = Array.from(document.querySelectorAll('.focus-meter[data-focus-target]'));
    const focusSections = Array.from(document.querySelectorAll('.focus-section[id]'));
    const focusBySectionId = new Map();

    focusSections.forEach((sec) => {
      const meter = focusMeters.find((m) => m.getAttribute('data-focus-target') === sec.id) || null;
      focusBySectionId.set(sec.id, {
        section: sec,
        meter,
        isFocused: false,
        settleTimer: null,
        onTransitionEnd: null,
        jumpLockUntil: 0,
      });
    });

    const clearFocusSettlement = (entry) => {
      if (entry.settleTimer !== null) {
        clearTimeout(entry.settleTimer);
        entry.settleTimer = null;
      }
      if (entry.onTransitionEnd) {
        entry.section.removeEventListener('transitionend', entry.onTransitionEnd);
        entry.onTransitionEnd = null;
      }
    };

    const isSectionProtectedFromReset = (entry) => {
      const { section } = entry;
      if (isReducedMotion()) return true;
      if (Date.now() < entry.jumpLockUntil) return true;

      // モーダル・コマンドパレットが開いている間は背景セクションをリセットしない
      const cmdDlg = document.getElementById('command-dialog');
      const projDlg = document.getElementById('project-dialog');
      if ((cmdDlg && cmdDlg.open) || (projDlg && projDlg.open)) return true;

      // 埋め込みゲームプレイ中・全画面表示中は誤ってボケ状態へ戻さない
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl && (section.contains(fsEl) || fsEl.contains(section))) {
        return true;
      }
      if (section.querySelector('.game-embed.is-playing')) {
        return true;
      }

      // iframe フォーカス中、入力要素フォーカス中、キーボード操作（:focus-visible）中は保護
      const activeEl = document.activeElement;
      if (activeEl && activeEl !== document.body && section.contains(activeEl)) {
        const tag = activeEl.tagName;
        const isInteractiveInput =
          tag === 'IFRAME' ||
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          activeEl.isContentEditable;
        let isFocusVisible = false;
        try {
          isFocusVisible = activeEl.matches(':focus-visible');
        } catch (e) {}
        if (isInteractiveInput || isFocusVisible) {
          return true;
        }
      }

      return false;
    };

    const focusEntry = (entry, immediate = false) => {
      if (!entry) return;
      const { section, meter } = entry;

      if (meter) {
        meter.classList.add('is-focused');
        const labelEl = meter.querySelector('.focus-meter-text');
        const doneText = meter.getAttribute('data-focus-label-done');
        if (labelEl && doneText) {
          labelEl.textContent = doneText;
        }
      }

      if (immediate || isReducedMotion()) {
        clearFocusSettlement(entry);
        entry.isFocused = true;
        section.classList.add('is-focused', 'is-focus-settled');
        return;
      }

      if (entry.isFocused) return;
      entry.isFocused = true;
      clearFocusSettlement(entry);

      section.classList.remove('is-focus-settled');
      section.classList.add('is-focused');

      const finalize = () => {
        clearFocusSettlement(entry);
        if (entry.isFocused) {
          section.classList.add('is-focus-settled');
        }
      };

      entry.onTransitionEnd = (event) => {
        if (event.target === section && event.propertyName === 'filter') {
          finalize();
        }
      };
      section.addEventListener('transitionend', entry.onTransitionEnd);
      entry.settleTimer = setTimeout(finalize, 720);
    };

    const resetFocusEntry = (entry) => {
      if (!entry || !entry.isFocused) return;
      if (isSectionProtectedFromReset(entry)) return;

      clearFocusSettlement(entry);
      entry.isFocused = false;

      const { section, meter } = entry;
      section.classList.remove('is-focused', 'is-focus-settled');

      if (meter) {
        meter.classList.remove('is-focused');
        const labelEl = meter.querySelector('.focus-meter-text');
        const idleText = meter.getAttribute('data-focus-label-idle');
        if (labelEl && idleText) {
          labelEl.textContent = idleText;
        }
      }
    };

    const resolveFocusSectionId = (hashOrId) => {
      const clean = String(hashOrId || '').replace(/^#/, '');
      if (!clean) return null;
      if (focusBySectionId.has(clean)) return clean;
      const targetEl = document.getElementById(clean);
      const parentSec = targetEl ? targetEl.closest('.focus-section[id]') : null;
      return parentSec && focusBySectionId.has(parentSec.id) ? parentSec.id : null;
    };

    const triggerFocusForTarget = (hashOrId) => {
      const secId = resolveFocusSectionId(hashOrId);
      if (!secId) return;
      const entry = focusBySectionId.get(secId);
      if (entry) {
        entry.jumpLockUntil = Date.now() + 1000;
        focusEntry(entry, false);
      }
    };

    if (!isReducedMotion() && 'IntersectionObserver' in window && focusBySectionId.size > 0) {
      document.documentElement.classList.add('js-focus-ready');

      // 発火用オブザーバー：unobserve せず、画面内へ入ったたびに Focus Shift を再生
      const focusEntryObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((ioEntry) => {
            if (!ioEntry.isIntersecting) return;
            const entry = focusBySectionId.get(ioEntry.target.id);
            if (entry) {
              focusEntry(entry, false);
            }
          });
        },
        {
          rootMargin: '0px 0px -10% 0px',
          threshold: 0.03,
        }
      );

      // リセット用オブザーバー：セクション全体が完全にビューポート外へ抜けたときのみ待機状態へ戻す
      const focusExitObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((ioEntry) => {
            if (!ioEntry.isIntersecting && ioEntry.intersectionRatio === 0) {
              const entry = focusBySectionId.get(ioEntry.target.id);
              if (entry) {
                resetFocusEntry(entry);
              }
            }
          });
        },
        {
          rootMargin: '0px',
          threshold: 0,
        }
      );

      focusBySectionId.forEach((entry) => {
        focusEntryObserver.observe(entry.section);
        focusExitObserver.observe(entry.section);

        // キーボード操作やクリックでセクション内にフォーカスが移った場合も確実にくっきり表示
        entry.section.addEventListener('focusin', () => {
          focusEntry(entry, false);
        });
      });

      // アンカーリンク（左INDEX・ヘッダー・モバイルドロワー等）やハッシュ移動時も確実に発火
      document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', () => {
          triggerFocusForTarget(anchor.getAttribute('href'));
        });
      });

      window.addEventListener('hashchange', () => {
        triggerFocusForTarget(window.location.hash);
      });

      if (window.location.hash) {
        triggerFocusForTarget(window.location.hash);
      }

      if (typeof reducedMotionQuery.addEventListener === 'function') {
        reducedMotionQuery.addEventListener('change', () => {
          if (isReducedMotion()) {
            focusBySectionId.forEach((entry) => focusEntry(entry, true));
          }
        });
      }
    } else {
      focusBySectionId.forEach((entry) => focusEntry(entry, true));
    }

    /* =========================================================================
       3. 多言語（JP / EN）＆ 蛍光チャンネル（フィルターホイール）＆ テーマ切替
       ========================================================================= */
    const THEME_KEY = 'dads-portfolio-theme';
    const CHANNEL_KEY = 'dads-portfolio-channel';
    const LANG_KEY = 'dads-portfolio-lang';
    const isLabPageEarly = document.body.getAttribute('data-page') === 'lab';

    const FLUOR_CHANNELS = {
      gfp: {
        id: 'gfp',
        name: 'GFP',
        shortName: 'GFP',
        exNm: 488,
        wavelength: 'Ex: 488 nm',
        color: '#34D399',
        jaColor: 'グリーン',
        enColor: 'Green',
      },
      cfp: {
        id: 'cfp',
        name: 'CFP',
        shortName: 'CFP',
        exNm: 433,
        wavelength: 'Ex: 433 nm',
        color: '#38BDF8',
        jaColor: 'シアン・ブルー',
        enColor: 'Cyan-Blue',
      },
      mcherry: {
        id: 'mcherry',
        name: 'mCherry',
        shortName: 'mCherry',
        exNm: 587,
        wavelength: 'Ex: 587 nm',
        color: '#FB7185',
        jaColor: 'マゼンタ・レッド',
        enColor: 'Magenta-Red',
      },
      yfp: {
        id: 'yfp',
        name: 'YFP',
        shortName: 'YFP',
        exNm: 514,
        wavelength: 'Ex: 514 nm',
        color: '#FBBF24',
        jaColor: 'イエロー・アンバー',
        enColor: 'Yellow-Amber',
      },
    };
    const VALID_CHANNELS = ['gfp', 'cfp', 'mcherry', 'yfp'];

    const I18N = {
      ja: {
        'meta.titleProfile': '9ga-dev | 個人ポートフォリオ',
        'meta.descProfile': '9ga-dev の個人ポートフォリオサイトです。in silico 計算科学の学び、制作物、保有資格・学習教材について掲載しています。',
        'meta.titleLab': 'Lab | 9ga-dev 個人ポートフォリオ',
        'meta.descLab': '9ga-dev の実験・開発環境ページ（Lab）。メインのワークステーション（PCスペック）と開発環境をインタラクティブなターミナルで紹介しています。',
        'common.skipToMain': 'メインコンテンツへ移動',
        'common.close': '閉じる',
        'common.copy': 'コピー',
        'common.copied': 'コピー済み',
        'common.copySuccess': '{label}をコピーしました',
        'common.copyFailed': 'コピーに失敗しました',
        'common.opensNewTab': '（新しいタブで開きます）',
        'common.backToTop': 'ページの先頭へ戻る',
        'copy.siteUrlLabel': 'サイトURL',
        'copy.handleLabel': 'ハンドルネーム',
        'copy.specLabel': 'PCスペック',
        'header.openMenu': 'メニューを開く',
        'header.closeMenu': 'メニューを閉じる',
        'header.logoHomeAria': '9ga-dev ポートフォリオの先頭へ戻る',
        'header.logoProfileAria': '9ga-dev ポートフォリオ（Profile）へ戻る',
        'header.pageSwitchAria': 'ページ切り替え',
        'header.search': '検索',
        'header.searchTooltip': 'クイック移動・操作（Ctrl+K）',
        'header.themeTooltip': '光学顕微鏡 ⇄ 蛍光顕微鏡テーマ切替',
        'header.themeOpticalShort': '光学',
        'header.themeFluoroShort': '蛍光',
        'header.themeToOpticalAria': '光学顕微鏡（ライト）へ切り替え',
        'header.themeToFluoroAria': '蛍光顕微鏡（ダーク）へ切り替え',
        'header.langTooltip': '表示言語切替（日本語 ⇄ English）',
        'toast.themeDark': '蛍光顕微鏡（ダーク）に切替',
        'toast.themeLight': '光学顕微鏡（ライト）に切替',
        'toast.langSwitched': '表示言語を日本語に切り替えました',
        'toast.channelSwitched': '蛍光フィルターを {name}（{nm}nm）に切替',
        'toast.channelSwitchedAutoDark': '蛍光モードへ切替 · {name}（{nm}nm）',
        'toast.gameClosed': 'ゲームを終了してメモリを解放しました',
        'toast.gameClosedOnSlide': 'スライド切替に伴い起動中のゲームを終了しました',
        'filter.buttonAria': '蛍光フィルターチャンネルを切り替え',
        'filter.tooltip': '蛍光フィルター切替（GFP / CFP / mCherry / YFP）',
        'filter.popoverAria': '蛍光フィルターホイール',
        'filter.title': 'Filter Wheel',
        'filter.groupAria': '励起波長チャンネル',
        'filter.gfpDesc': '488 nm · グリーン',
        'filter.cfpDesc': '433 nm · シアン・ブルー',
        'filter.mcherryDesc': '587 nm · マゼンタ・レッド',
        'filter.yfpDesc': '514 nm · イエロー・アンバー',
        'filter.opticalNote': 'チャンネルを選択すると自動で蛍光モード（ダーク）に切り替わります。',
        'drawer.navAria': 'メインメニュー',
        'drawer.title': 'メニュー',
        'drawer.closeAria': 'メニューを閉じる',
        'drawer.pageSwitch': 'ページ切り替え',
        'drawer.filterLabel': '蛍光フィルター',
        'drawer.toc': 'このページの目次',
        'drawer.projectsItem': '制作物（3D FPS / 2D RPG）',
        'drawer.externalLinks': 'ページ・外部リンク',
        'drawer.labLink': 'Lab（Workstation / PCスペック）',
        'drawer.profileLink': 'Profile（自己紹介・制作物・資格）',
        'drawer.openSearch': 'クイック検索を開く',
        'drawer.copyUrl': 'このサイトのURLをコピー',
        'bc.portfolio': '個人ポートフォリオ',
        'nav.profile': '自己紹介',
        'nav.projects': '制作物',
        'nav.certifications': '資格・教材',
        'nav.certShort': '保有資格',
        'nav.certList': '保有・学習中の資格',
        'nav.studyMaterials': '使用している学習教材',
        'nav.studyHeading': '資格勉強で使った教材',
        'sidebar.aria': 'ページ内目次',
        'sidebar.heading': 'このページの目次',
        'hero.lead': '学割700円台で使える Gemini Pro（Antigravity）で様々なスクリプトやゲームを作成しており、その記録をまとめています。',
        'hero.copySiteUrl': 'サイトURLをコピー',
        'hero.githubProfile': 'GitHub プロフィール',
        'profile.bio': '大学では <em>in silico</em>（計算科学・シミュレーション）系の分野を専攻しています。就職後は事業会社の財務管理部門に配属予定のため、実務の効率化を見据えて AIエージェント を活用しながらスクリプト作成や自動化を学習中です。',
        'profile.handleLabel': 'ハンドルネーム',
        'profile.majorLabel': '大学での専攻',
        'profile.majorValue': '<em>in silico</em>（計算科学・シミュレーション）系分野',
        'profile.focusLabel': '今後の予定・関心',
        'profile.focusValue': '事業会社の財務管理部門へ配属予定。AIエージェントを活用した業務スクリプト作成・自動化を学習中',
        'profile.stackHeading': '技術スタック',
        'projects.intro': '個人で制作・学習しているブラウザゲーム、自動化ツール、ゲームModの概要です。各カードから技術的な補足や詳細パネルも確認できます。',
        'projects.tabRpg': '2D: 生化学RPG',
        'projects.skyCategory': '3D FPS / ブラウザゲーム',
        'projects.skyTitle': 'Sky Town: Dragon Raid（天空の古龍討伐 3D FPS）',
        'projects.launchGame': 'ゲームを起動する',
        'projects.skyRunning': 'Sky Town: Dragon Raid 起動中（画面クリックでFPS操作 / ESCでポーズ）',
        'projects.openNewTab': '別タブで開く',
        'projects.closeGame': 'ゲームを閉じる（メモリ解放）',
        'projects.skyDesc': 'ギリシャのメテオラやイタリアのチヴィタをモチーフにした天空の町を舞台に、弓矢と風の跳躍（立体機動）で古龍に挑む3D FPS。柔らかい丸ゴシックGUIと精密な弓の引き絞りモーション、炎のエフェクトを実装。',
        'projects.tagPcTouch': 'PC・タッチ対応',
        'projects.openFullscreen': '別タブでフルスクリーンで開く',
        'projects.viewCode': 'GitHubでコードを見る',
        'projects.rpgCategory': 'Webアプリ / ブラウザゲーム',
        'projects.rpgTitle': '2D生化学RPG（ブラウザゲーム）',
        'projects.rpgArtTitle': '2D生化学RPG',
        'projects.rpgArtSub': '生化学の知識 × ブラウザRPGプロトタイプ',
        'projects.rpgRunning': '2D生化学RPG 起動中',
        'projects.rpgDesc': '生化学のテーマを取り入れて制作した、ブラウザ上でそのまま動作する2D RPGのデモ作品です。環境構築不要ですぐに遊べる構成にし、画面上の情報が見やすく整理されるようUIと操作性を調整しました。',
        'projects.tagBiochem': '生化学',
        'projects.rpgDisclosureTitle': '制作背景・今後の予定',
        'projects.rpgDisclosureBody': '大学の学習分野である生化学の知識を遊びながら触れられる形に落とし込んだ試作デモです。今後はイベントやバランス調整の追加を予定しています。',
        'projects.detailsUrl': '詳細・URL',
        'projects.carouselHint': 'タブ・左右ボタン・横スワイプで切替（切替時に起動中のゲームは自動終了してメモリ解放）',
        'projects.autoCategory': '業務効率化 / 自動化ツール',
        'projects.autoTitle': '業務・日常の自動化スクリプト',
        'projects.dlOverview': '概要',
        'projects.dlTech': '使用技術',
        'projects.dlHighlight': '工夫した点',
        'projects.autoOverview': 'Google Apps Script（GAS）と Discord Webhook を用いて、YouTube の通知を Discord に表示するスクリプトを作成しました。',
        'projects.autoTech': 'Google Apps Script (GAS) / Google スプレッドシート / Discord Webhook',
        'projects.autoHighlight': 'スプレッドシートで通知の欲しい YouTuber を手動で登録・管理できるように設計しました。',
        'projects.autoDisclosureTitle': '実務への応用メモ',
        'projects.autoDisclosureBody': '財務管理部門での定型集計・リマインド・ファイル整理の自動化を想定し、エラー時に気づきやすい通知設計と設定の分離を重視しています。',
        'projects.detailsNotes': '構成・補足',
        'projects.mcCategory': 'ゲームMod / Java',
        'projects.mcTitle': 'Minecraft Mod 開発（Fabric / Java）',
        'projects.mcOverview': 'プレイ中に欲しいと感じた補助機能や、画面上のHUD表示などを Java で自作している個人開発です。',
        'projects.mcHighlight': 'ゲーム本体の視界や操作感を妨げないよう、必要な情報だけを分かりやすく配置するHUD設計を心がけました。',
        'projects.mcDisclosureTitle': '設計上の意識ポイント',
        'projects.mcDisclosureBody': 'バニラ環境との違和感を減らしつつ、Fabric のイベント仕組みに沿って軽量に動作するクライアント側機能の実装に取り組んでいます。',
        'projects.dialogHighlights': '工夫した点・補足',
        'certs.colName': '資格名',
        'certs.colField': '分野',
        'certs.boki1': '日商簿記 1級',
        'certs.boki2': '日商簿記 2級',
        'certs.stat2': '統計検定 2級',
        'certs.stat3': '統計検定 3級',
        'certs.itp': 'ITパスポート',
        'certs.fieldAccounting': '簿記・会計',
        'certs.fieldStats': '統計・データ分析',
        'certs.fieldIt': 'IT基礎',
        'certs.fieldExcel': '表計算・実務',
        'certs.studyIntro': 'ステータスで絞り込み、各カードをクリックして使用した講義・テキスト・問題集を確認できます。',
        'certs.filterAll': 'すべて',
        'certs.filterAcquired': '取得済み',
        'certs.filterStudying': '勉強中',
        'certs.dtLectures': '講義・教材',
        'certs.dtTextbooks': 'テキスト・問題集',
        'certs.dtPracticeTheory': '演習・理論',
        'certs.dtVideo': '動画講義',
        'certs.dtPracticeJournal': '演習・仕訳',
        'certs.dtText': 'テキスト',
        'certs.dtWorkbook': '問題集',
        'footer.quickSearch': 'クイック検索（Ctrl+K）',
        'footer.profileLink': 'Profile（自己紹介・制作物）',
        'footer.replayDogmaAria': 'セントラルドグマによる蛍光タンパク質発現アニメーションを最初から再生',
        'footer.replayDogmaSub': '蛍光タンパク質発現アニメーションを再生',
        'footer.replayBootAria': 'Labの起動アニメーション（ブートシーケンス）を最初から再生',
        'footer.replayBootSub': '起動アニメーションを再再生',
        'footer.disclaimer': '本サイトは個人のポートフォリオです。UI設計にデジタル庁デザインシステム（DADS）を参考にしています（デジタル庁の公式サイトではありません）。',
        'cmd.title': 'クイック検索・コマンドパレット',
        'cmd.placeholderProfile': 'セクション移動・操作を検索（例: 制作物, RPG, 蛍光, コピー）',
        'cmd.placeholderLab': 'ページ移動・操作を検索（例: Profile, Workstation, 蛍光, コピー）',
        'cmd.empty': '該当する項目は見つかりませんでした。',
        'cmd.keySelect': '選択',
        'cmd.keyRun': '実行',
        'lab.secWorkstation': 'Workstation / PCスペック',
        'lab.secCreeper': 'クリーパー・アスキーアート',
        'lab.secShell': 'インタラクティブ・ターミナル',
        'lab.lead': '日々の開発・<em>in silico</em> 学習・検証を支えるハードウェア環境とツール構成をまとめています。',
        'lab.wsHeading': 'PCスペック',
        'lab.wsBody1': 'Dospara の BTO カスタムデスクトップをベースに、<strong>Windows 11 + WSL2（Ubuntu）</strong>のハイブリッド構成で日々の開発・スクリプト検証・<em>in silico</em> 計算科学の学習を行っています。',
        'lab.wsBody2': '<strong>AMD Ryzen 7 9700X（8C / 16T）</strong>と <strong>32GB DDR5</strong>、<strong>GeForce RTX 5070（12GB GDDR7）</strong>の組み合わせにより、Linux 環境での並列処理やローカル開発から、デュアルモニターでのマルチタスク・ゲーム用途まで余裕を持って動作します。',
        'lab.wsBody3': '大学や外出先では <strong>14インチノートPC</strong> をサブ機として併用し、GitHub 経由で設定やコードを同期しています。',
        'lab.copySpec': 'スペックをコピー',
        'lab.backToProfile': 'Profile へ戻る',
        'lab.creeperHeading': 'クリーパー・アスキーアート',
        'lab.creeperBody1': 'Minecraft（Fabric Mod 開発など）への興味と、ターミナル表現の遊び心を掛け合わせたインタラクティブな実験セクションです。',
        'lab.creeperBody2': '等幅ブロック文字（<code class="inline-code">█</code>）だけで構成されたクリーパーをカラー描画し、画面内へスクロールした瞬間にコマンド入力から行単位のレンダリングまでを再生します。',
        'lab.creeperBody3': 'クリーパーにカーソルを合わせる（スマホではタップする）と導火線に火が付き、点滅・膨張のあとに爆発する<strong>ホバー起爆ギミック</strong>を仕込んでいます。起爆前にカーソルを離せば解除も可能です。',
        'lab.creeperFuseBtn': '起爆テスト（Sssss...）',
        'lab.viewProjects': '制作物一覧を見る',
        'lab.shellHeading': 'インタラクティブ・ターミナル',
        'lab.shellIntro': 'コマンドを入力して、仮想ファイルにまとめたゲームプロフィール等を閲覧できます。実行履歴はリロードまで保持され、ターミナル内をスクロールして見返せます（<kbd class="shell-kbd">↑</kbd><kbd class="shell-kbd">↓</kbd> で履歴呼出、<kbd class="shell-kbd">Tab</kbd> で補完）。',
        'lab.shellGuideSub': 'コマンド一覧（クリックで即実行）',
        'lab.cmdLs': '仮想ファイル一覧を表示',
        'lab.cmdLsRlt': '更新日時順で詳細表示',
        'lab.cmdCatPogo': 'Pokémon GO プロフィールを表示',
        'lab.cmdCatMc': 'Minecraft プロフィールを表示',
        'lab.cmdCatApex': 'Apex Legends プロフィールを表示',
        'lab.cmdCatMh': 'モンハンライズ: サンブレイク記録を表示',
        'lab.cmdCdUp': '親ディレクトリ（~）へ移動',
        'lab.cmdGrep': 'ホーム配下からキーワード検索',
        'lab.cmdFilterList': '現在の蛍光フィルターと一覧を表示',
        'lab.cmdFilterSwitch': '蛍光チャンネルを mCherry（587nm）へ切替',
        'lab.cmdHelp': '使える通常コマンド一覧を表示',
        'lab.cmdClear': 'ターミナルの表示履歴を消去',
        'lab.cmdReboot': 'ブートシーケンスを再再生',
        'lab.secretHint': '※隠しコマンドもいくつか存在します',
        'dock.navAria': 'クイックナビゲーションドック',
        'dock.flyoutAria': '蛍光フィルター＆テーマ切替',
        'dock.tipProfile': 'Profile（自己紹介・制作物）',
        'dock.tipLab': 'Lab（ワークステーション・シェル）',
        'dock.tipGoLab': 'Lab へ移動',
        'dock.tipBackProfile': 'Profile へ戻る',
        'dock.tipFilter': '蛍光フィルター / テーマ',
        'dock.tipLang': '言語切替（JP / EN）',
        'dock.tipMenu': 'メニュー',
      },
      en: {
        'meta.titleProfile': '9ga-dev | Personal Portfolio',
        'meta.descProfile': 'Personal portfolio of 9ga-dev showcasing in silico computational science studies, browser games, automation tools, and certifications.',
        'meta.titleLab': 'Lab | 9ga-dev Portfolio',
        'meta.descLab': '9ga-dev Lab page featuring workstation specs, ASCII sandbox, and an interactive virtual Linux terminal.',
        'common.skipToMain': 'Skip to main content',
        'common.close': 'Close',
        'common.copy': 'Copy',
        'common.copied': 'Copied',
        'common.copySuccess': 'Copied {label}',
        'common.copyFailed': 'Failed to copy',
        'common.opensNewTab': '(opens in a new tab)',
        'common.backToTop': 'Back to top',
        'copy.siteUrlLabel': 'site URL',
        'copy.handleLabel': 'handle',
        'copy.specLabel': 'workstation specs',
        'header.openMenu': 'Open menu',
        'header.closeMenu': 'Close menu',
        'header.logoHomeAria': 'Back to top of 9ga-dev portfolio',
        'header.logoProfileAria': 'Return to 9ga-dev Profile page',
        'header.pageSwitchAria': 'Switch page',
        'header.search': 'Search',
        'header.searchTooltip': 'Quick navigation & actions (Ctrl+K)',
        'header.themeTooltip': 'Switch Optical ⇄ Fluorescence theme',
        'header.themeOpticalShort': 'Optical',
        'header.themeFluoroShort': 'Fluoro',
        'header.themeToOpticalAria': 'Switch to Optical Microscopy (Light) mode',
        'header.themeToFluoroAria': 'Switch to Fluorescence Microscopy (Dark) mode',
        'header.langTooltip': 'Switch language (JP ⇄ EN)',
        'toast.themeDark': 'Switched to Fluorescence (Dark) mode',
        'toast.themeLight': 'Switched to Optical (Light) mode',
        'toast.langSwitched': 'Switched language to English',
        'toast.channelSwitched': 'Filter switched to {name} ({nm} nm)',
        'toast.channelSwitchedAutoDark': 'Fluorescence mode · {name} ({nm} nm)',
        'toast.gameClosed': 'Game closed and memory released',
        'toast.gameClosedOnSlide': 'Closed active game on slide switch',
        'filter.buttonAria': 'Switch fluorescence filter channel',
        'filter.tooltip': 'Fluorescence filter wheel (GFP / CFP / mCherry / YFP)',
        'filter.popoverAria': 'Fluorescence Filter Wheel',
        'filter.title': 'Filter Wheel',
        'filter.groupAria': 'Excitation wavelength channels',
        'filter.gfpDesc': '488 nm · Green',
        'filter.cfpDesc': '433 nm · Cyan-Blue',
        'filter.mcherryDesc': '587 nm · Magenta-Red',
        'filter.yfpDesc': '514 nm · Yellow-Amber',
        'filter.opticalNote': 'Selecting a channel automatically switches to Fluorescence (Dark) mode.',
        'drawer.navAria': 'Main menu',
        'drawer.title': 'Menu',
        'drawer.closeAria': 'Close menu',
        'drawer.pageSwitch': 'Pages',
        'drawer.filterLabel': 'Fluorescence Filter',
        'drawer.toc': 'On This Page',
        'drawer.projectsItem': 'Projects (3D FPS / 2D RPG)',
        'drawer.externalLinks': 'Pages & External Links',
        'drawer.labLink': 'Lab (Workstation / Specs)',
        'drawer.profileLink': 'Profile (About / Projects / Certs)',
        'drawer.openSearch': 'Open Quick Search',
        'drawer.copyUrl': 'Copy Site URL',
        'bc.portfolio': 'Portfolio',
        'nav.profile': 'Profile',
        'nav.projects': 'Projects',
        'nav.certifications': 'Certifications',
        'nav.certShort': 'Credentials',
        'nav.certList': 'Credentials & Goals',
        'nav.studyMaterials': 'Study Materials',
        'nav.studyHeading': 'Study Materials',
        'sidebar.aria': 'Table of contents',
        'sidebar.heading': 'On This Page',
        'hero.lead': 'Building scripts, tools, and browser games with student-plan Gemini Pro (Antigravity) and documenting the journey here.',
        'hero.copySiteUrl': 'Copy Site URL',
        'hero.githubProfile': 'GitHub Profile',
        'profile.bio': 'University student majoring in <em>in silico</em> computational science and molecular simulation. Joining a corporate financial management division after graduation, currently learning workflow scripting and automation with AI agents.',
        'profile.handleLabel': 'Handle',
        'profile.majorLabel': 'Major',
        'profile.majorValue': '<em>in silico</em> Computational Science & Simulation',
        'profile.focusLabel': 'Next Step & Focus',
        'profile.focusValue': 'Joining a corporate finance division; learning business workflow scripting & automation with AI agents',
        'profile.stackHeading': 'Tech Stack',
        'projects.intro': 'Personal browser games, automation scripts, and Minecraft mods. Open any card for technical notes and live embeds.',
        'projects.tabRpg': '2D: Biochem RPG',
        'projects.skyCategory': '3D FPS / Browser Game',
        'projects.skyTitle': 'Sky Town: Dragon Raid (3D FPS)',
        'projects.launchGame': 'Launch Game',
        'projects.skyRunning': 'Sky Town: Dragon Raid running (Click viewport for FPS / ESC to pause)',
        'projects.openNewTab': 'Open in New Tab',
        'projects.closeGame': 'Close Game (Free Memory)',
        'projects.skyDesc': 'A 3D FPS set in a floating cliff town inspired by Meteora and Civita. Battle an ancient dragon using precision bow mechanics, wind-dash aerial mobility, rounded GUI, and flame effects.',
        'projects.tagPcTouch': 'PC & Touch',
        'projects.openFullscreen': 'Open Fullscreen in New Tab',
        'projects.viewCode': 'View Source on GitHub',
        'projects.rpgCategory': 'Web App / Browser Game',
        'projects.rpgTitle': '2D Biochemistry RPG (Browser Game)',
        'projects.rpgArtTitle': '2D Biochemistry RPG',
        'projects.rpgArtSub': 'Biochemistry Concepts × Browser RPG Prototype',
        'projects.rpgRunning': '2D Biochemistry RPG running',
        'projects.rpgDesc': 'A zero-install 2D browser RPG prototype themed around biochemistry, crafted with clean status displays and approachable controls.',
        'projects.tagBiochem': 'Biochemistry',
        'projects.rpgDisclosureTitle': 'Background & Roadmap',
        'projects.rpgDisclosureBody': 'A prototype turning university biochemistry concepts into playable mechanics. Planned updates include new story events and balance tuning.',
        'projects.detailsUrl': 'Details & URL',
        'projects.carouselHint': 'Switch via tabs, arrows, or swipe (active game auto-unloads to save memory)',
        'projects.autoCategory': 'Productivity / Automation',
        'projects.autoTitle': 'Workflow & Daily Automation Scripts',
        'projects.dlOverview': 'Overview',
        'projects.dlTech': 'Tech Stack',
        'projects.dlHighlight': 'Highlights',
        'projects.autoOverview': 'Built a Google Apps Script (GAS) + Discord Webhook pipeline that delivers YouTube upload alerts straight to Discord.',
        'projects.autoTech': 'Google Apps Script (GAS) / Google Sheets / Discord Webhook',
        'projects.autoHighlight': 'Designed a Google Sheets registry so target channels can be added or managed without editing code.',
        'projects.autoDisclosureTitle': 'Practical Finance Applications',
        'projects.autoDisclosureBody': 'Focused on clear error alerting and config separation with future financial reporting, reminders, and file-sorting automation in mind.',
        'projects.detailsNotes': 'Architecture & Notes',
        'projects.mcCategory': 'Game Mod / Java',
        'projects.mcTitle': 'Minecraft Mod Development (Fabric / Java)',
        'projects.mcOverview': 'Personal client-side Fabric mods in Java adding quality-of-life utilities and custom HUD overlays during gameplay.',
        'projects.mcHighlight': 'Minimal HUD layouts that surface key info without obstructing gameplay visibility or feel.',
        'projects.mcDisclosureTitle': 'Design Principles',
        'projects.mcDisclosureBody': 'Keeping client-side features lightweight and native to Fabric event hooks while staying faithful to vanilla aesthetics.',
        'projects.dialogHighlights': 'Highlights & Notes',
        'certs.colName': 'Certification',
        'certs.colField': 'Field',
        'certs.boki1': 'Nissho Bookkeeping Level 1',
        'certs.boki2': 'Nissho Bookkeeping Level 2',
        'certs.stat2': 'Japan Statistical Society Cert. Grade 2',
        'certs.stat3': 'Japan Statistical Society Cert. Grade 3',
        'certs.itp': 'IT Passport (IPA)',
        'certs.fieldAccounting': 'Bookkeeping & Accounting',
        'certs.fieldStats': 'Statistics & Data Analysis',
        'certs.fieldIt': 'IT Fundamentals',
        'certs.fieldExcel': 'Spreadsheets & Operations',
        'certs.studyIntro': 'Filter by status and expand each card to view the courses, textbooks, and workbooks used.',
        'certs.filterAll': 'All',
        'certs.filterAcquired': 'Earned',
        'certs.filterStudying': 'Studying',
        'certs.dtLectures': 'Lectures & Courses',
        'certs.dtTextbooks': 'Textbooks & Workbooks',
        'certs.dtPracticeTheory': 'Practice & Theory',
        'certs.dtVideo': 'Video Lectures',
        'certs.dtPracticeJournal': 'Practice & Journals',
        'certs.dtText': 'Textbooks',
        'certs.dtWorkbook': 'Workbooks',
        'footer.quickSearch': 'Quick Search (Ctrl+K)',
        'footer.profileLink': 'Profile (About / Projects)',
        'footer.replayDogmaAria': 'Replay Central Dogma fluorescent protein expression animation',
        'footer.replayDogmaSub': 'Replay fluorescent protein expression 3D intro',
        'footer.replayBootAria': 'Replay Lab fullscreen boot sequence animation',
        'footer.replayBootSub': 'Replay boot sequence animation',
        'footer.disclaimer': 'This is a personal portfolio site. UI design references Japan Digital Agency Design System (DADS) — not an official government site.',
        'cmd.title': 'Quick Search & Command Palette',
        'cmd.placeholderProfile': 'Search sections or actions (e.g. Projects, RPG, Filter, Copy)',
        'cmd.placeholderLab': 'Search pages or actions (e.g. Profile, Workstation, Filter, Copy)',
        'cmd.empty': 'No matching items found.',
        'cmd.keySelect': 'Select',
        'cmd.keyRun': 'Run',
        'lab.secWorkstation': 'Workstation / Specs',
        'lab.secCreeper': 'Creeper ASCII Art',
        'lab.secShell': 'Interactive Terminal',
        'lab.lead': 'Hardware environment, workstation setup, and interactive tools powering daily dev and <em>in silico</em> study.',
        'lab.wsHeading': 'Workstation Specs',
        'lab.wsBody1': 'Running a hybrid <strong>Windows 11 + WSL2 (Ubuntu)</strong> environment on a Dospara BTO custom desktop for daily development, scripting, and <em>in silico</em> computational science study.',
        'lab.wsBody2': 'Powered by <strong>AMD Ryzen 7 9700X (8C / 16T)</strong>, <strong>32GB DDR5</strong>, and <strong>GeForce RTX 5070 (12GB GDDR7)</strong> — handling parallel Linux workloads, local dev, dual-monitor multitasking, and gaming smoothly.',
        'lab.wsBody3': 'Paired with a <strong>14-inch laptop</strong> for campus and mobile study, keeping configs and repositories synced via GitHub.',
        'lab.copySpec': 'Copy Specs',
        'lab.backToProfile': 'Back to Profile',
        'lab.creeperHeading': 'Creeper ASCII Art',
        'lab.creeperBody1': 'An interactive sandbox combining Minecraft (Fabric modding) enthusiasm with terminal ASCII art.',
        'lab.creeperBody2': 'Renders a colorized Creeper purely from monospace block characters (<code class="inline-code">█</code>), animating line-by-line when scrolled into view.',
        'lab.creeperBody3': 'Hover (or tap on mobile) to ignite the <strong>fuse gimmick</strong> — watch it flash, swell, and detonate, or move away in time to defuse.',
        'lab.creeperFuseBtn': 'Test Fuse (Sssss...)',
        'lab.viewProjects': 'View Projects',
        'lab.shellHeading': 'Interactive Terminal',
        'lab.shellIntro': 'Type Linux commands to explore virtual files and game profiles. Session history persists until reload (<kbd class="shell-kbd">↑</kbd><kbd class="shell-kbd">↓</kbd> history, <kbd class="shell-kbd">Tab</kbd> autocomplete).',
        'lab.shellGuideSub': 'Command Guide (Click to Run)',
        'lab.cmdLs': 'List virtual files',
        'lab.cmdLsRlt': 'Long list sorted by modified time',
        'lab.cmdCatPogo': 'Show Pokémon GO profile',
        'lab.cmdCatMc': 'Show Minecraft profile',
        'lab.cmdCatApex': 'Show Apex Legends profile',
        'lab.cmdCatMh': 'Show MH Rise: Sunbreak record',
        'lab.cmdCdUp': 'Move to parent directory (~)',
        'lab.cmdGrep': 'Search keyword recursively under ~',
        'lab.cmdFilterList': 'Show current fluorescence filter & list',
        'lab.cmdFilterSwitch': 'Switch channel to mCherry (587 nm)',
        'lab.cmdHelp': 'List available commands',
        'lab.cmdClear': 'Clear terminal output',
        'lab.cmdReboot': 'Replay fullscreen boot sequence',
        'lab.secretHint': '* A few hidden Easter-egg commands also exist',
        'dock.navAria': 'Quick navigation dock',
        'dock.flyoutAria': 'Fluorescence filter & theme switcher',
        'dock.tipProfile': 'Profile (About & Projects)',
        'dock.tipLab': 'Lab (Workstation & Shell)',
        'dock.tipGoLab': 'Go to Lab',
        'dock.tipBackProfile': 'Back to Profile',
        'dock.tipFilter': 'Filter / Theme',
        'dock.tipLang': 'Language (JP / EN)',
        'dock.tipMenu': 'Menu',
      },
    };

    const getCurrentLang = () =>
      document.documentElement.getAttribute('lang') === 'en' ? 'en' : 'ja';

    const t = (key, vars = null) => {
      const lang = getCurrentLang();
      let str = (I18N[lang] && I18N[lang][key]) || (I18N.ja && I18N.ja[key]) || key;
      if (vars) {
        Object.entries(vars).forEach(([k, v]) => {
          str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        });
      }
      return str;
    };

    const getCurrentTheme = () =>
      document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

    const getCurrentChannel = () => {
      const ch = (document.documentElement.getAttribute('data-channel') || 'gfp').toLowerCase();
      return VALID_CHANNELS.includes(ch) ? ch : 'gfp';
    };

    const themeToggleBtn = document.getElementById('theme-toggle');
    const themeToggleLabel = document.getElementById('theme-toggle-label');
    const modeIndicator = document.getElementById('mode-indicator');
    const langToggleBtn = document.getElementById('lang-toggle');

    const fwWrap = document.getElementById('filter-wheel-wrap');
    const fwBtn = document.getElementById('filter-wheel-btn');
    const fwSwatch = document.getElementById('filter-wheel-swatch');
    const fwCode = document.getElementById('filter-wheel-code');
    const fwWaveBadge = document.getElementById('filter-wheel-wave-badge');
    const fwPopover = document.getElementById('filter-wheel-popover');

    const syncChannelUI = (channel) => {
      const ch = VALID_CHANNELS.includes(channel) ? channel : 'gfp';
      const meta = FLUOR_CHANNELS[ch];
      document.documentElement.setAttribute('data-channel', ch);

      if (fwSwatch) {
        fwSwatch.style.setProperty('--fw-color', meta.color);
      }
      if (fwCode) {
        fwCode.textContent = meta.name;
      }
      if (fwWaveBadge) {
        fwWaveBadge.textContent = meta.wavelength;
      }
      document.querySelectorAll('[data-channel-select]').forEach((btn) => {
        const isCurrent = btn.getAttribute('data-channel-select') === ch;
        btn.classList.toggle('is-active', isCurrent);
        if (btn.getAttribute('role') === 'radio') {
          btn.setAttribute('aria-checked', String(isCurrent));
        } else {
          btn.setAttribute('aria-pressed', String(isCurrent));
        }
      });
    };

    const syncThemeUI = (theme) => {
      const isDark = theme === 'dark';
      const chMeta = FLUOR_CHANNELS[getCurrentChannel()];
      document.documentElement.setAttribute('data-theme', theme);
      if (themeToggleBtn) {
        themeToggleBtn.setAttribute('aria-pressed', String(isDark));
        themeToggleBtn.setAttribute(
          'aria-label',
          isDark ? t('header.themeToOpticalAria') : t('header.themeToFluoroAria')
        );
      }
      if (themeToggleLabel) {
        themeToggleLabel.textContent = isDark
          ? t('header.themeOpticalShort')
          : t('header.themeFluoroShort');
      }
      if (modeIndicator) {
        modeIndicator.textContent = isDark
          ? `Fluorescence Microscopy · ${chMeta.name} ${chMeta.exNm} nm`
          : 'Optical Microscopy / Clean Lab';
      }
    };

    const closeFilterPopover = ({ restoreFocus = false } = {}) => {
      if (!fwPopover || !fwBtn || fwPopover.hidden) return;
      fwPopover.hidden = true;
      fwBtn.classList.remove('is-open');
      fwBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) {
        fwBtn.focus({ preventScroll: true });
      }
    };

    const openFilterPopover = () => {
      if (!fwPopover || !fwBtn) return;
      fwPopover.hidden = false;
      fwBtn.classList.add('is-open');
      fwBtn.setAttribute('aria-expanded', 'true');
    };

    const setChannel = (nextChannel, { ensureDark = true, silent = false } = {}) => {
      const normalized = String(nextChannel || '').toLowerCase();
      if (!VALID_CHANNELS.includes(normalized)) return false;

      const wasLight = getCurrentTheme() === 'light';
      const prevChannel = getCurrentChannel();
      let autoSwitchedToDark = false;

      try {
        localStorage.setItem(CHANNEL_KEY, normalized);
      } catch (e) {}

      syncChannelUI(normalized);

      if (ensureDark && wasLight) {
        autoSwitchedToDark = true;
        try {
          localStorage.setItem(THEME_KEY, 'dark');
        } catch (e) {}
        syncThemeUI('dark');
        window.dispatchEvent(new CustomEvent('portfolio-theme-change', { detail: { theme: 'dark', channel: normalized } }));
      } else {
        syncThemeUI(getCurrentTheme());
        if (prevChannel !== normalized || getCurrentTheme() === 'dark') {
          window.dispatchEvent(new CustomEvent('portfolio-channel-change', { detail: { channel: normalized } }));
        }
      }

      if (!silent) {
        const meta = FLUOR_CHANNELS[normalized];
        showToast(
          t(autoSwitchedToDark ? 'toast.channelSwitchedAutoDark' : 'toast.channelSwitched', {
            name: meta.name,
            nm: meta.exNm,
          })
        );
      }
      return true;
    };

    const toggleTheme = () => {
      const nextTheme = getCurrentTheme() === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_KEY, nextTheme);
      } catch (e) {}
      syncThemeUI(nextTheme);
      window.dispatchEvent(new CustomEvent('portfolio-theme-change', { detail: { theme: nextTheme, channel: getCurrentChannel() } }));
      showToast(nextTheme === 'dark' ? t('toast.themeDark') : t('toast.themeLight'));
    };

    const applyLanguage = (lang, { silent = false } = {}) => {
      const normalized = lang === 'en' ? 'en' : 'ja';
      document.documentElement.setAttribute('lang', normalized);
      try {
        localStorage.setItem(LANG_KEY, normalized);
      } catch (e) {}

      // ページタイトル・meta description 更新
      document.title = t(isLabPageEarly ? 'meta.titleLab' : 'meta.titleProfile');
      const descMeta = document.querySelector('meta[name="description"]');
      if (descMeta) {
        descMeta.setAttribute('content', t(isLabPageEarly ? 'meta.descLab' : 'meta.descProfile'));
      }

      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = t(key);
      });
      document.querySelectorAll('[data-i18n-html]').forEach((el) => {
        const key = el.getAttribute('data-i18n-html');
        if (key) el.innerHTML = t(key);
      });
      document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
        const key = el.getAttribute('data-i18n-aria');
        if (key) el.setAttribute('aria-label', t(key));
      });
      document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (key) el.setAttribute('placeholder', t(key));
      });
      document.querySelectorAll('[data-i18n-tooltip]').forEach((el) => {
        const key = el.getAttribute('data-i18n-tooltip');
        if (key) el.setAttribute('data-tooltip', t(key));
      });
      document.querySelectorAll('[data-i18n-copy-label]').forEach((el) => {
        const key = el.getAttribute('data-i18n-copy-label');
        if (key) el.setAttribute('data-copy-label', t(key));
      });
      document.querySelectorAll('[data-i18n-dock-tip]').forEach((el) => {
        const key = el.getAttribute('data-i18n-dock-tip');
        if (key) el.setAttribute('data-dock-tip', t(key));
      });
      const dockLangBadge = document.getElementById('dock-lang-badge');
      if (dockLangBadge) {
        dockLangBadge.textContent = normalized === 'en' ? 'EN' : 'JP';
      }

      // トグル＆ドロワー言語ボタン同期
      if (langToggleBtn) {
        langToggleBtn.setAttribute(
          'aria-label',
          normalized === 'ja'
            ? 'Language: Switch to English (JP / EN)'
            : 'Language: 日本語へ切り替え (JP / EN)'
        );
        langToggleBtn.querySelectorAll('[data-lang-seg]').forEach((seg) => {
          seg.classList.toggle('is-active', seg.getAttribute('data-lang-seg') === normalized);
        });
      }
      document.querySelectorAll('[data-lang-select]').forEach((btn) => {
        const active = btn.getAttribute('data-lang-select') === normalized;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });

      syncThemeUI(getCurrentTheme());
      window.dispatchEvent(new CustomEvent('portfolio-lang-change', { detail: { lang: normalized } }));

      if (!silent) {
        showToast(t('toast.langSwitched'));
      }
    };

    const toggleLanguage = () => {
      applyLanguage(getCurrentLang() === 'ja' ? 'en' : 'ja', { silent: false });
    };

    // 初期同期（チャンネル → テーマ → 言語）
    syncChannelUI(getCurrentChannel());
    syncThemeUI(getCurrentTheme());
    applyLanguage(getCurrentLang(), { silent: true });

    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', toggleTheme);
    }

    if (langToggleBtn) {
      langToggleBtn.addEventListener('click', toggleLanguage);
    }

    document.querySelectorAll('[data-lang-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLang = btn.getAttribute('data-lang-select');
        if (nextLang && nextLang !== getCurrentLang()) {
          applyLanguage(nextLang, { silent: false });
        }
      });
    });

    if (fwBtn && fwPopover) {
      fwBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        if (fwPopover.hidden) {
          openFilterPopover();
        } else {
          closeFilterPopover();
        }
      });

      document.addEventListener('click', (event) => {
        if (!fwPopover.hidden && fwWrap && !fwWrap.contains(event.target)) {
          closeFilterPopover();
        }
      });

      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !fwPopover.hidden) {
          closeFilterPopover({ restoreFocus: true });
        }
      });
    }

    document.querySelectorAll('[data-channel-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = btn.getAttribute('data-channel-select');
        if (ch) {
          setChannel(ch, { ensureDark: true, silent: false });
          closeFilterPopover();
        }
      });
    });

    /* =========================================================================
       4. PC向けカバーガラス・スポットライト光沢（--mouse-x / --mouse-y 追従）
          - ホバー可能な精密ポインター環境（PC）かつ reduced-motion 無効時のみ動作
       ========================================================================= */
    const fineHoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const spotlightTargets = document.querySelectorAll(
      '.profile-panel, .dads-card, .study-card, .table-wrapper, .index-card, .lab-copy-card, .terminal-window, .holo-card'
    );
    spotlightTargets.forEach((card) => {
      card.classList.add('spotlight-card');
      card.addEventListener('pointermove', (event) => {
        if (isReducedMotion() || !fineHoverQuery.matches || event.pointerType === 'touch') return;
        const rect = card.getBoundingClientRect();
        const x = `${(event.clientX - rect.left).toFixed(1)}px`;
        const y = `${(event.clientY - rect.top).toFixed(1)}px`;
        card.style.setProperty('--mouse-x', x);
        card.style.setProperty('--mouse-y', y);
        card.style.setProperty('--mx', x);
        card.style.setProperty('--my', y);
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
        const label = btn.getAttribute('data-copy-label') || 'URL';
        if (!text) return;

        try {
          await copyToClipboard(text);
          if (resetTimer) clearTimeout(resetTimer);
          btn.classList.add('is-copied');
          if (labelEl) labelEl.textContent = t('common.copied');
          showToast(t('common.copySuccess', { label }));
          resetTimer = setTimeout(() => {
            btn.classList.remove('is-copied');
            if (labelEl) {
              const i18nKey = labelEl.getAttribute('data-i18n');
              labelEl.textContent = i18nKey ? t(i18nKey) : originalText;
            }
            resetTimer = null;
          }, 1500);
        } catch (e) {
          showToast(t('common.copyFailed'));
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
       8. スライドインドロワーメニュー（PC・モバイル共通）
       ========================================================================= */
    const menuToggle = document.getElementById('menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    const drawerClose = document.getElementById('drawer-close');
    const backdrop = document.getElementById('drawer-backdrop');
    const drawerCmdBtn = document.getElementById('drawer-cmd-btn');
    const drawerCopyUrlBtn = document.getElementById('drawer-copy-url-btn');
    let drawerCloseTimer = null;

    const closeDrawer = ({ restoreFocus = true } = {}) => {
      if (!drawer || !backdrop || !menuToggle || drawer.hidden) return;
      if (drawerCloseTimer !== null) {
        clearTimeout(drawerCloseTimer);
        drawerCloseTimer = null;
      }
      drawer.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'メニューを開く');
      document.body.style.overflow = '';

      const finishClose = () => {
        drawer.hidden = true;
        backdrop.hidden = true;
        if (restoreFocus) {
          menuToggle.focus();
        }
      };

      if (isReducedMotion()) {
        finishClose();
      } else {
        drawerCloseTimer = setTimeout(() => {
          drawerCloseTimer = null;
          finishClose();
        }, 260);
      }
    };

    const openDrawer = () => {
      if (!drawer || !backdrop || !menuToggle || !drawerClose) return;
      if (drawerCloseTimer !== null) {
        clearTimeout(drawerCloseTimer);
        drawerCloseTimer = null;
      }
      drawer.hidden = false;
      backdrop.hidden = false;
      menuToggle.setAttribute('aria-expanded', 'true');
      menuToggle.setAttribute('aria-label', 'メニューを閉じる');
      document.body.style.overflow = 'hidden';

      if (isReducedMotion()) {
        drawer.classList.add('is-open');
        backdrop.classList.add('is-open');
      } else {
        window.requestAnimationFrame(() => {
          drawer.classList.add('is-open');
          backdrop.classList.add('is-open');
        });
      }
      drawerClose.focus({ preventScroll: true });
    };

    if (menuToggle && drawer && drawerClose && backdrop) {
      menuToggle.addEventListener('click', () => {
        if (drawer.hidden || !drawer.classList.contains('is-open')) {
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
          showToast(t('common.copySuccess', { label: t('copy.siteUrlLabel') }));
        } catch (e) {
          showToast(t('common.copyFailed'));
        }
      });
    }

    /* =========================================================================
       9. スクロールスパイ（左INDEXカード＋上部ヘッダーナビ＋パンくず連動）
       ========================================================================= */
    const navLinks = Array.from(document.querySelectorAll('.header-nav .nav-link[href^="#"]'));
    const indexLinks = Array.from(document.querySelectorAll('.sidebar-index .index-link[data-spy-target]'));
    const bcCurrentLink = document.getElementById('bc-current-link');

    const spyTargets = [
      { id: 'profile', navId: 'profile', labelKey: 'nav.profile' },
      { id: 'projects', navId: 'projects', labelKey: 'nav.projects' },
      { id: 'certifications', navId: 'certifications', labelKey: 'nav.certifications' },
      { id: 'certifications-list', navId: 'certifications', labelKey: 'nav.certList' },
      { id: 'study-materials', navId: 'certifications', labelKey: 'nav.studyMaterials' },
    ]
      .map((item) => ({ ...item, el: document.getElementById(item.id) }))
      .filter((item) => item.el);

    let lastSpyTargetId = spyTargets.length > 0 ? spyTargets[0].id : null;

    const setActiveSpy = (targetId) => {
      lastSpyTargetId = targetId;
      const matched = spyTargets.find((tItem) => tItem.id === targetId);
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

      if (bcCurrentLink && matched) {
        bcCurrentLink.textContent = t(matched.labelKey);
        bcCurrentLink.setAttribute('href', `#${matched.id}`);
      }
    };

    window.addEventListener('portfolio-lang-change', () => {
      if (lastSpyTargetId && spyTargets.length > 0) {
        setActiveSpy(lastSpyTargetId);
      }
    });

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
    const PROJECTS_I18N = {
      ja: {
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
            'Google Apps Script（GAS）と Discord Webhook を用いて、YouTube の通知を Discord に表示するスクリプトを作成しました。スプレッドシートで通知の欲しい YouTuber を手動で登録・管理できるように設計しています。',
          tech: ['Google Apps Script (GAS)', 'Google スプレッドシート', 'Discord Webhook'],
          points: [
            'スプレッドシートで通知の欲しい YouTuber を手動で登録・管理できる柔軟な設計',
            'GAS と Discord Webhook を連携させ、YouTube の更新通知を自動で Discord へ配信',
            'AIエージェントを活用しながら、実務の定型自動化にも応用しやすい保守的な構成を意識',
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
      },
      en: {
        rpg: {
          category: 'Web App / Browser Game',
          title: '2D Biochemistry RPG (Browser Game)',
          summary:
            'A zero-install 2D browser RPG demo inspired by university biochemistry concepts, built to launch immediately in the browser.',
          tech: ['JavaScript', 'HTML', 'CSS'],
          points: [
            'Static web architecture with zero setup required to play',
            'Cleanly organized HUD and command menus for readable combat states',
            'Prototype blending biochemistry mechanisms into RPG systems',
          ],
          primaryUrl: 'https://9ga-dev.github.io/anti-ability-demo/',
          primaryLabel: 'Play Demo',
          copyUrl: 'https://9ga-dev.github.io/anti-ability-demo/',
          copyLabel: 'Copy Demo URL',
        },
        automation: {
          category: 'Productivity / Automation',
          title: 'Workflow & Daily Automation Scripts',
          summary:
            'An automation pipeline using Google Apps Script (GAS) and Discord Webhooks to deliver YouTube notifications to Discord, managed easily via Google Sheets.',
          tech: ['Google Apps Script (GAS)', 'Google Sheets', 'Discord Webhook'],
          points: [
            'Manage target YouTube channels directly in Google Sheets without touching code',
            'Automated delivery from GAS triggers to Discord Webhooks',
            'Structured with clean config separation for real-world finance operations',
          ],
          primaryUrl: 'https://github.com/9ga-dev',
          primaryLabel: 'View on GitHub',
          copyUrl: 'https://github.com/9ga-dev',
          copyLabel: 'Copy GitHub URL',
        },
        minecraft: {
          category: 'Game Mod / Java',
          title: 'Minecraft Mod Development (Fabric / Java)',
          summary:
            'Personal client-side Minecraft mods written in Java with Fabric API, adding custom HUD overlays and gameplay utilities.',
          tech: ['Java', 'Fabric API', 'Git & GitHub'],
          points: [
            'Minimalist HUD layout that keeps gameplay sightlines clear',
            'Lightweight client-side hooks following Fabric event conventions',
            'Clean modular structure for smoother Minecraft version upgrades',
          ],
          primaryUrl: 'https://github.com/9ga-dev',
          primaryLabel: 'View on GitHub',
          copyUrl: 'https://github.com/9ga-dev',
          copyLabel: 'Copy GitHub URL',
        },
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
      const langMap = PROJECTS_I18N[getCurrentLang()] || PROJECTS_I18N.ja;
      const data = langMap[projectId];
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
            showToast(t('common.copySuccess', { label: 'URL' }));
          } catch (e) {
            showToast(t('common.copyFailed'));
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
        link.innerHTML = `<span>${data.primaryLabel}</span><span class="visually-hidden">${t('common.opensNewTab')}</span>`;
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

    const isLabPage = document.body.getAttribute('data-page') === 'lab';

    const jumpTo = (selector) => {
      const target = document.querySelector(selector);
      if (target) {
        triggerFocusForTarget(selector);
        target.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth' });
        return;
      }
      if (isLabPage && selector.startsWith('#')) {
        window.location.href = `./index.html${selector}`;
      }
    };

    const getCommands = () => {
      const en = getCurrentLang() === 'en';
      return [
        ...(isLabPage
          ? [
              {
                id: 'cmd-workstation',
                title: en ? 'Jump to Workstation Specs' : 'Workstation（PCスペック）へ移動',
                desc: en ? 'Ryzen 7 9700X / RTX 5070 / WSL2 terminal' : 'Ryzen 7 9700X / RTX 5070 / WSL2 開発環境ターミナル',
                badge: en ? 'Jump' : '移動',
                keywords: 'workstation lab pc spec スペック ryzen 9700x rtx 5070 wsl2 terminal',
                run: () => jumpTo('#workstation'),
              },
              {
                id: 'cmd-creeper',
                title: en ? 'Jump to Creeper ASCII Sandbox' : 'クリーパー・アスキーアートへ移動',
                desc: en ? 'Interactive hover-to-fuse ASCII terminal' : 'ホバー起爆ギミック付き ASCII Sandbox ターミナル',
                badge: en ? 'Jump' : '移動',
                keywords: 'creeper クリーパー ascii sandbox minecraft fuse 爆発 ギミック',
                run: () => jumpTo('#creeper-ascii'),
              },
              {
                id: 'cmd-shell',
                title: en ? 'Jump to Interactive Terminal' : 'インタラクティブ・ターミナルへ移動',
                desc: en ? 'Virtual Linux shell with ls / cd / grep / filter' : 'help / ls / cat / filter で遊べる仮想シェル＆説明書',
                badge: en ? 'Jump' : '移動',
                keywords: 'shell terminal interactive コマンド pokemon minecraft apex mhrise cat ls help filter',
                run: () => jumpTo('#interactive-terminal'),
              },
              {
                id: 'cmd-replay-lab-boot',
                title: en ? 'Replay Lab Boot Sequence' : 'Lab 起動アニメーションを再再生',
                desc: en ? 'Scroll to top and replay fullscreen boot overlay' : 'ページ先頭へ戻って全画面ブートシーケンスを再再生します',
                badge: en ? 'FX' : '演出',
                keywords: 'lab boot reboot replay opening 起動 ブート アニメーション 再再生',
                run: () => {
                  const btn = document.getElementById('replay-lab-boot-btn');
                  if (btn) btn.click();
                },
              },
              {
                id: 'cmd-go-profile',
                title: en ? 'Go to Profile Page' : 'Profile ページへ移動',
                desc: en ? 'About, browser games, automation, and certifications' : '自己紹介・制作物・資格と教材一覧を見る',
                badge: en ? 'Page' : 'ページ',
                keywords: 'profile home index 自己紹介 制作物 資格 ポートフォリオ',
                run: () => {
                  window.location.href = './index.html';
                },
              },
            ]
          : [
              {
                id: 'cmd-go-lab',
                title: en ? 'Open Lab Page (Workstation / Shell)' : 'Lab ページを開く（Workstation / PCスペック）',
                desc: en ? 'Workstation specs, ASCII sandbox & virtual Linux shell' : 'メイン開発環境と動的ターミナルを見る',
                badge: en ? 'Page' : 'ページ',
                keywords: 'lab workstation pc spec スペック ryzen 9700x rtx 5070 terminal shell',
                run: () => {
                  window.location.href = './lab.html';
                },
              },
            ]),
        {
          id: 'cmd-profile',
          title: en ? 'Jump to Profile' : '自己紹介（Profile）へ移動',
          desc: en ? 'Background, career focus, and tech stack' : '専攻・配属予定・技術スタックを見る',
          badge: en ? 'Jump' : '移動',
          keywords: 'profile 自己紹介 プロフィール スキル 技術スタック in silico',
          run: () => jumpTo('#profile'),
        },
        {
          id: 'cmd-projects',
          title: en ? 'Jump to Projects' : '制作物（Projects）へ移動',
          desc: en ? 'Sky Town: Dragon Raid (3D FPS), 2D Biochem RPG, Automation, Mods' : 'Sky Town: Dragon Raid（3D FPS）・2D生化学RPG・自動化・Minecraft Mod',
          badge: en ? 'Jump' : '移動',
          keywords: 'projects 制作物 ポートフォリオ 3d fps sky town dragon raid rpg 自動化 minecraft fabric',
          run: () => jumpTo('#projects'),
        },
        {
          id: 'cmd-sky-town',
          title: en ? 'Open Sky Town: Dragon Raid (3D FPS)' : 'Sky Town: Dragon Raid（3D FPS）を開く',
          desc: 'https://9ga-dev.github.io/sky-town-dragon-raid/',
          badge: en ? 'Link' : '外部',
          keywords: 'sky town dragon raid 3d fps three.js 古龍 天空町 game ゲーム',
          run: () => window.open('https://9ga-dev.github.io/sky-town-dragon-raid/', '_blank', 'noopener,noreferrer'),
        },
        {
          id: 'cmd-certifications',
          title: en ? 'Jump to Certifications & Study Materials' : '資格・教材（Certifications）へ移動',
          desc: en ? 'Earned credentials and study resources' : '保有資格一覧と資格別の使用教材を見る',
          badge: en ? 'Jump' : '移動',
          keywords: 'certifications 資格 教材 簿記 1級 2級 統計検定 3級 itパスポート mos excel cpa',
          run: () => jumpTo('#certifications'),
        },
        {
          id: 'cmd-rpg',
          title: en ? 'Open 2D Biochemistry RPG Demo' : '2D生化学RPG デモを開く',
          desc: 'https://9ga-dev.github.io/anti-ability-demo/',
          badge: en ? 'Link' : '外部',
          keywords: 'rpg game ゲーム デモ 生化学 anti-ability-demo play',
          run: () => window.open('https://9ga-dev.github.io/anti-ability-demo/', '_blank', 'noopener,noreferrer'),
        },
        {
          id: 'cmd-github',
          title: en ? 'Open GitHub Profile' : 'GitHub プロフィールを開く',
          desc: 'https://github.com/9ga-dev',
          badge: en ? 'Link' : '外部',
          keywords: 'github 9ga-dev リポジトリ プロフィール',
          run: () => window.open('https://github.com/9ga-dev', '_blank', 'noopener,noreferrer'),
        },
        {
          id: 'cmd-copy-url',
          title: en ? 'Copy Site URL' : 'このサイトのURLをコピー',
          desc: 'https://9ga-dev.github.io/',
          badge: en ? 'Action' : '操作',
          keywords: 'copy コピー url リンク 共有',
          run: async () => {
            try {
              await copyToClipboard('https://9ga-dev.github.io/');
              showToast(t('common.copySuccess', { label: t('copy.siteUrlLabel') }));
            } catch (e) {
              showToast(t('common.copyFailed'));
            }
          },
        },
        {
          id: 'cmd-lang',
          title: en ? 'Switch Language to Japanese (JP)' : '表示言語を英語（EN）へ切り替え',
          desc: en ? 'Toggle JP / EN interface language' : 'サイト内のテキストを日本語 ⇄ 英語で切り替えます',
          badge: 'JP/EN',
          keywords: 'language lang jp en english japanese 英語 日本語 言語 翻訳 translate',
          run: () => toggleLanguage(),
        },
        {
          id: 'cmd-theme',
          title:
            getCurrentTheme() === 'dark'
              ? en
                ? 'Switch to Optical Microscopy (Light)'
                : '光学顕微鏡テーマ（ライト）へ切り替え'
              : en
              ? 'Switch to Fluorescence Microscopy (Dark)'
              : '蛍光顕微鏡テーマ（ダーク）へ切り替え',
          desc: en ? 'Toggle color scheme and ambient microscopy effects' : '画面の配色・背景演出を切り替えて保存します',
          badge: en ? 'Theme' : '表示',
          keywords: 'theme dark light 光学 蛍光 顕微鏡 ダーク ライト テーマ 配色 切り替え',
          run: () => toggleTheme(),
        },
        ...VALID_CHANNELS.map((ch) => {
          const meta = FLUOR_CHANNELS[ch];
          return {
            id: `cmd-filter-${ch}`,
            title: en
              ? `Fluorescence Filter: ${meta.name} (${meta.exNm} nm · ${meta.enColor})`
              : `蛍光フィルター: ${meta.name}（${meta.exNm} nm · ${meta.jaColor}）`,
            desc: en
              ? 'Switch excitation channel, 3D protein, and accent glow'
              : '蛍光チャンネル・3Dタンパク質・背景発光色を切り替えます',
            badge: 'Filter',
            keywords: `filter channel fluorescence 蛍光 フィルター ${ch} ${meta.name} ${meta.exNm} ${meta.jaColor} ${meta.enColor}`,
            run: () => setChannel(ch, { ensureDark: true, silent: false }),
          };
        }),
        {
          id: 'cmd-top',
          title: en ? 'Back to Top' : 'ページの先頭へ戻る',
          desc: en ? 'Scroll smoothly to the top of the page' : '画面の最上部へスクロールします',
          badge: en ? 'Jump' : '移動',
          keywords: 'top 先頭 上へ 戻る scroll',
          run: () => window.scrollTo({ top: 0, behavior: isReducedMotion() ? 'auto' : 'smooth' }),
        },
        ...(window.CentralDogmaIntro
          ? [
              {
                id: 'cmd-replay-dogma',
                title: en ? 'Replay Central Dogma 3D Intro' : 'Central Dogma オープニングを再再生',
                desc: en
                  ? 'Play 3D fluorescent protein expression in the active filter color'
                  : '現在の蛍光チャンネル色で3D蛍光タンパク質発現アニメーションを再生します',
                badge: en ? 'FX' : '演出',
                keywords: 'central dogma replay opening 3d dna rna gfp cfp mcherry yfp 再生 セントラルドグマ 蛍光タンパク質',
                run: () => window.CentralDogmaIntro.play({ scrollToTop: true }),
              },
            ]
          : []),
      ];
    };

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
       12. 3D蛍光タンパク質（ライト: mCherry ⇄ ダーク: mTurquoise2）観察窓
           - テーマ切替時: Y軸360°イージング1回転＋180°折り返しで発光色・ラベル切替＋オーラフラッシュ
           - スクロール連動回転・慣性減衰・蛍光パーティクル・ぷるんバウンス・自動スリープ
       ========================================================================= */
    const gfpWidget = document.getElementById('gfp-widget');
    const gfpCanvas = document.getElementById('gfp-canvas');
    const gfpStageBtn = document.getElementById('gfp-stage-btn');
    const gfpLabel = document.getElementById('gfp-label');
    const gfpLabelMain = document.getElementById('gfp-label-main');
    const gfpLabelSub = document.getElementById('gfp-label-sub');
    let onGfpBounceSpin = null;

    // ページ共通：右下の3D蛍光タンパク質ウィジェット押下で最上部へ戻る（Canvas状態に依存せず確実に登録）
    if (gfpWidget) {
      const scrollToPageTop = () => {
        if (typeof onGfpBounceSpin === 'function') {
          onGfpBounceSpin(1.15);
        }
        window.scrollTo({
          top: 0,
          behavior: isReducedMotion() ? 'auto' : 'smooth',
        });
      };

      let gfpPointerDown = null;
      let gfpSuppressNextClick = false;

      gfpWidget.addEventListener('pointerdown', (event) => {
        gfpPointerDown = { x: event.clientX, y: event.clientY };
        gfpSuppressNextClick = false;
      });

      window.addEventListener(
        'pointerup',
        (event) => {
          if (!gfpPointerDown) return;
          const dist = Math.hypot(event.clientX - gfpPointerDown.x, event.clientY - gfpPointerDown.y);
          gfpSuppressNextClick = dist >= 5;
          gfpPointerDown = null;
        },
        { passive: true }
      );

      window.addEventListener(
        'pointercancel',
        () => {
          gfpPointerDown = null;
          gfpSuppressNextClick = false;
        },
        { passive: true }
      );

      gfpWidget.addEventListener('mouseenter', () => {
        if (typeof onGfpBounceSpin === 'function') {
          onGfpBounceSpin(0.85);
        }
      });

      gfpWidget.addEventListener('click', () => {
        const shouldSuppress = gfpSuppressNextClick;
        gfpSuppressNextClick = false;
        gfpPointerDown = null;
        if (shouldSuppress) return;
        scrollToPageTop();
      });

      gfpWidget.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          scrollToPageTop();
        }
      });
    }

    if (gfpWidget && gfpCanvas && gfpStageBtn) {
      const ctx = gfpCanvas.getContext('2d');
      if (ctx) {
        // 実在する蛍光タンパク質プロファイル（光学: mCherry / 蛍光: GFP・CFP・mCherry・YFP）
        const PROTEIN_PROFILES = {
          light: {
            name: 'mCherry',
            shortName: 'mCherry',
            wavelength: 'Em: 610 nm',
            ariaLabel: 'mCherry（赤色蛍光タンパク質・Em 610 nm）',
            restHue: 346,
            cycleStops: [346, 326, 286, 174, 346],
            particleHues: [346, 328, 294, 174],
            strandSat: 78,
            strandLightMin: 30,
            strandLightSpan: 22,
            coreSat: 94,
            coreLight: 60,
            helixHueOffset: 18,
            auraLight: 46,
            labelColor: '#9F1239',
          },
          gfp: {
            name: 'GFP',
            shortName: 'GFP',
            wavelength: 'Ex: 488 nm',
            ariaLabel: 'GFP（緑色蛍光タンパク質・Ex 488 nm）',
            restHue: 152,
            cycleStops: [152, 168, 134, 184, 152],
            particleHues: [152, 140, 166, 178],
            strandSat: 88,
            strandLightMin: 44,
            strandLightSpan: 30,
            coreSat: 100,
            coreLight: 86,
            helixHueOffset: 18,
            auraLight: 58,
            labelColor: '#34D399',
          },
          cfp: {
            name: 'CFP',
            shortName: 'CFP',
            wavelength: 'Ex: 433 nm',
            ariaLabel: 'CFP（シアン蛍光タンパク質・Ex 433 nm）',
            restHue: 198,
            cycleStops: [198, 214, 184, 240, 198],
            particleHues: [198, 212, 188, 232],
            strandSat: 90,
            strandLightMin: 46,
            strandLightSpan: 30,
            coreSat: 100,
            coreLight: 88,
            helixHueOffset: 24,
            auraLight: 60,
            labelColor: '#38BDF8',
          },
          mcherry: {
            name: 'mCherry',
            shortName: 'mCherry',
            wavelength: 'Ex: 587 nm',
            ariaLabel: 'mCherry（赤色蛍光タンパク質・Ex 587 nm）',
            restHue: 348,
            cycleStops: [348, 332, 356, 318, 348],
            particleHues: [348, 336, 354, 320],
            strandSat: 90,
            strandLightMin: 48,
            strandLightSpan: 28,
            coreSat: 100,
            coreLight: 86,
            helixHueOffset: -18,
            auraLight: 60,
            labelColor: '#FB7185',
          },
          yfp: {
            name: 'YFP',
            shortName: 'YFP',
            wavelength: 'Ex: 514 nm',
            ariaLabel: 'YFP（黄色蛍光タンパク質・Ex 514 nm）',
            restHue: 45,
            cycleStops: [45, 56, 36, 72, 45],
            particleHues: [45, 54, 38, 66],
            strandSat: 94,
            strandLightMin: 46,
            strandLightSpan: 30,
            coreSat: 100,
            coreLight: 88,
            helixHueOffset: 16,
            auraLight: 58,
            labelColor: '#FBBF24',
          },
        };

        const resolveProteinKey = (theme = getCurrentTheme(), channel = getCurrentChannel()) => {
          if (theme === 'light') return 'light';
          return PROTEIN_PROFILES[channel] ? channel : 'gfp';
        };

        // 3D βバレル（11本鎖＋ターンループ）＋中央 αヘリックスのジオメトリ生成
        const segments = [];
        const STRANDS = 11;
        const BARREL_R = 0.62;
        const HALF_H = 0.72;
        const TWIST = 0.42;

        const barrelPoint = (strandIdx, t) => {
          const baseAngle = (Math.PI * 2 * strandIdx) / STRANDS;
          const y = -HALF_H + t * (HALF_H * 2);
          const theta = baseAngle + y * TWIST;
          const bulge = 1 + 0.08 * Math.cos((t - 0.5) * Math.PI);
          return {
            x: Math.cos(theta) * BARREL_R * bulge,
            y,
            z: Math.sin(theta) * BARREL_R * bulge,
          };
        };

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

        // 状態管理
        let activeProfileKey = resolveProteinKey();
        let rotY = 0.45;
        let rotX = 0.28;
        let velY = 0;
        let velX = 0;
        let energy = 0;
        let flashPulse = 0;
        let huePhase = 0;
        let bouncePos = 0;
        let bounceVel = 0;
        let lastScrollY = window.scrollY;
        let rafId = null;
        const particles = [];

        // テーマ切替時の360° 1回転スイッチ状態
        let isSwitching = false;
        let switchStartTime = 0;
        let switchStartRotY = 0;
        let switchTargetKey = activeProfileKey;
        let switchSwapped = false;
        const SWITCH_DURATION = 560;

        let cssW = 164;
        let cssH = 152;

        const getProfile = () => PROTEIN_PROFILES[activeProfileKey] || PROTEIN_PROFILES.gfp;

        const syncLabelUI = (animatePop = false) => {
          const prof = getProfile();
          const isCompact = window.innerWidth <= 959;
          if (gfpLabelMain) {
            gfpLabelMain.textContent = isCompact ? prof.shortName : prof.name;
          }
          if (gfpLabelSub) {
            gfpLabelSub.textContent = prof.wavelength;
          }
          gfpWidget.style.setProperty('--gfp-label-color', prof.labelColor);

          if (animatePop && gfpLabel && !isReducedMotion()) {
            gfpLabel.classList.remove('is-swapping');
            void gfpLabel.offsetWidth;
            gfpLabel.classList.add('is-swapping');
          }
        };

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
          const prof = getProfile();
          const cx = cssW * 0.5;
          const cy = cssH * 0.5;
          const maxR = Math.min(cssW, cssH) * 0.22;
          for (let i = 0; i < count; i++) {
            if (particles.length >= 34) particles.shift();
            const ang = Math.random() * Math.PI * 2;
            const spd = (0.45 + Math.random() * 1.25) * boost;
            const hues = prof.particleHues;
            const hue = hues[Math.floor(Math.random() * hues.length)] + (Math.random() * 16 - 8);
            particles.push({
              x: cx + Math.cos(ang) * (Math.random() * maxR),
              y: cy + Math.sin(ang) * (Math.random() * maxR),
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 0.22,
              r: 1.3 + Math.random() * 2.2,
              life: 1,
              decay: 0.02 + Math.random() * 0.018,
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

        const lerpAngle = (a, b, t) => {
          let diff = ((b - a + 540) % 360) - 180;
          return (a + diff * t + 360) % 360;
        };

        const getFluorescentHue = (offsetDeg) => {
          const prof = getProfile();
          const stops = prof.cycleStops;
          const pos = (((huePhase + offsetDeg) % 360) + 360) % 360;
          const scaled = (pos / 360) * 4;
          const idx = Math.floor(scaled);
          const frac = scaled - idx;
          const activeHue = lerpAngle(stops[idx], stops[idx + 1], frac);
          const blend = Math.min(energy * 1.15, 1);
          return lerpAngle(prof.restHue, activeHue, blend);
        };

        const safeNum = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);
        const clamp = (value, min, max) => {
          const n = safeNum(value, min);
          return n < min ? min : n > max ? max : n;
        };

        const sanitizeState = () => {
          rotY = safeNum(rotY, 0.45);
          rotX = clamp(rotX, -1.2, 1.2);
          velY = clamp(velY, -0.5, 0.5);
          velX = clamp(velX, -0.2, 0.2);
          energy = clamp(energy, 0, 1);
          flashPulse = clamp(flashPulse, 0, 1);
          huePhase = ((safeNum(huePhase, 0) % 360) + 360) % 360;
          bouncePos = clamp(bouncePos, -0.35, 0.35);
          bounceVel = clamp(bounceVel, -0.5, 0.5);
        };

        const syncWidgetCSS = () => {
          sanitizeState();
          const prof = getProfile();
          const isDark = activeProfileKey !== 'light';
          const h1 = safeNum(getFluorescentHue(0), prof.restHue);
          const h2 = safeNum(getFluorescentHue(95), prof.restHue);
          const sat = prof.strandSat;
          const light = prof.auraLight;
          const alpha1 = clamp((isDark ? 0.28 : 0.22) + energy * 0.42 + flashPulse * 0.42, 0, 0.95);
          const alpha2 = clamp((isDark ? 0.22 : 0.16) + energy * 0.32 + flashPulse * 0.32, 0, 0.85);
          const scaleX = clamp(1 + bouncePos, 0.85, 1.2);
          const scaleY = clamp(1 - bouncePos * 0.72, 0.85, 1.2);

          gfpWidget.style.setProperty('--gfp-energy', energy.toFixed(3));
          gfpWidget.style.setProperty('--gfp-flash', flashPulse.toFixed(3));
          gfpWidget.style.setProperty(
            '--gfp-aura-color',
            `hsla(${h1.toFixed(1)}, ${sat}%, ${light}%, ${alpha1.toFixed(3)})`
          );
          gfpWidget.style.setProperty(
            '--gfp-aura-secondary',
            `hsla(${h2.toFixed(1)}, ${sat}%, ${light}%, ${alpha2.toFixed(3)})`
          );
          gfpWidget.style.setProperty('--gfp-scale-x', scaleX.toFixed(4));
          gfpWidget.style.setProperty('--gfp-scale-y', scaleY.toFixed(4));
          gfpWidget.style.opacity = '1';
          gfpWidget.classList.toggle('is-energized', energy > 0.08 || flashPulse > 0.08);
        };

        const renderFrame = () => {
          sanitizeState();
          if (!Number.isFinite(cssW) || cssW < 40 || !Number.isFinite(cssH) || cssH < 40) {
            syncCanvasSize();
          }
          ctx.clearRect(0, 0, cssW, cssH);
          const prof = getProfile();
          const isDark = activeProfileKey !== 'light';
          const cx = cssW * 0.5;
          const cy = cssH * 0.5;
          const scale = Math.min(cssW, cssH) * 0.38;
          const compact = cssW < 90;

          const cosY = Math.cos(rotY);
          const sinY = Math.sin(rotY);
          const cosX = Math.cos(rotX);
          const sinX = Math.sin(rotX);

          // 1. キャンバス内部の蛍光オーラ＆フラッシュ
          const auraH1 = safeNum(getFluorescentHue(0), prof.restHue);
          const auraH2 = safeNum(getFluorescentHue(110), prof.restHue);
          const glowBoost = clamp(energy + flashPulse * 0.85, 0, 1);
          const auraRadius = Math.max(8, Math.min(cssW, cssH) * (0.42 + glowBoost * 0.16));
          const auraGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, auraRadius);
          auraGrad.addColorStop(
            0,
            `hsla(${auraH1}, 92%, ${isDark ? 64 : 52}%, ${(0.18 + energy * 0.24 + flashPulse * 0.36).toFixed(3)})`
          );
          auraGrad.addColorStop(
            0.55,
            `hsla(${auraH2}, 86%, ${isDark ? 56 : 48}%, ${(0.07 + energy * 0.14 + flashPulse * 0.22).toFixed(3)})`
          );
          auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = auraGrad;
          ctx.fillRect(0, 0, cssW, cssH);

          // 2. Zソート 3D リボン描画
          const projected = segments.map((seg) => {
            const pa = project(seg.a, cosY, sinY, cosX, sinX, scale, cx, cy);
            const pb = project(seg.b, cosY, sinY, cosX, sinX, scale, cx, cy);
            return { seg, pa, pb, z: (pa.z + pb.z) * 0.5 };
          });

          const coreP = project({ x: 0, y: 0, z: 0 }, cosY, sinY, cosX, sinX, scale, cx, cy);
          projected.push({ isCore: true, pa: coreP, z: coreP.z });
          projected.sort((u, v) => u.z - v.z);

          ctx.lineCap = 'round';
          for (const item of projected) {
            if (item.isCore) {
              const coreR = (compact ? 6.5 : 13.5) * (1 + energy * 0.3 + flashPulse * 0.55);
              const coreHue = getFluorescentHue(prof.helixHueOffset);
              const g = ctx.createRadialGradient(item.pa.x, item.pa.y, 1, item.pa.x, item.pa.y, coreR);
              g.addColorStop(
                0,
                `hsla(${coreHue}, ${prof.coreSat}%, ${Math.min(96, prof.coreLight + flashPulse * 18)}%, ${(0.88 + glowBoost * 0.12).toFixed(2)})`
              );
              g.addColorStop(
                0.45,
                `hsla(${coreHue}, 92%, ${prof.auraLight}%, ${(0.42 + glowBoost * 0.34).toFixed(2)})`
              );
              g.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(item.pa.x, item.pa.y, coreR, 0, Math.PI * 2);
              ctx.fill();
              continue;
            }

            const depthNorm = Math.min(Math.max((item.z + 0.85) / 1.7, 0), 1);
            const { seg, pa, pb } = item;
            const hueOffset = seg.kind === 'helix' ? prof.helixHueOffset : seg.strand * 18 + seg.t * 36;
            const hue = getFluorescentHue(hueOffset);
            const lightBase = prof.strandLightMin + depthNorm * prof.strandLightSpan + flashPulse * 10;
            const alpha = seg.kind === 'loop' ? 0.34 + depthNorm * 0.36 : 0.48 + depthNorm * 0.48;

            let lineW = compact ? 2.4 : 4.6;
            if (seg.kind === 'helix') lineW = compact ? 2.1 : 3.8;
            if (seg.kind === 'loop') lineW = compact ? 1.2 : 1.9;
            lineW *= 0.72 + depthNorm * 0.42;

            if (seg.kind !== 'loop' && (glowBoost > 0.06 || isDark)) {
              ctx.strokeStyle = `hsla(${hue}, 94%, ${isDark ? 65 : 52}%, ${(alpha * (0.16 + glowBoost * 0.28)).toFixed(3)})`;
              ctx.lineWidth = lineW * 2.1;
              ctx.beginPath();
              ctx.moveTo(pa.x, pa.y);
              ctx.lineTo(pb.x, pb.y);
              ctx.stroke();
            }

            ctx.strokeStyle = `hsla(${hue}, ${prof.strandSat}%, ${Math.min(92, lightBase)}%, ${alpha.toFixed(3)})`;
            ctx.lineWidth = lineW;
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.stroke();

            if (seg.kind === 'strand' && depthNorm > 0.45) {
              ctx.strokeStyle = `hsla(${hue}, 100%, ${isDark ? 88 : 80}%, ${((depthNorm - 0.45) * 0.74).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.8, lineW * 0.28);
              ctx.beginPath();
              ctx.moveTo(pa.x, pa.y);
              ctx.lineTo(pb.x, pb.y);
              ctx.stroke();
            }
          }

          // 3. 蛍光パーティクル
          for (const pt of particles) {
            const pGrad = ctx.createRadialGradient(pt.x, pt.y, 0.2, pt.x, pt.y, pt.r * 2.6);
            pGrad.addColorStop(0, `hsla(${pt.hue}, 100%, ${isDark ? 82 : 60}%, ${(pt.life * 0.95).toFixed(3)})`);
            pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = pGrad;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r * 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        };

        const tick = (now) => {
          rafId = null;
          const timestamp = Number.isFinite(now) ? now : performance.now();

          if (isSwitching) {
            const rawT = (timestamp - switchStartTime) / SWITCH_DURATION;
            const t = Number.isFinite(rawT) ? clamp(rawT, 0, 1) : 1;
            // cubic ease-in-out（180°折り返し地点 t=0.5 で最速）
            const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            rotY = switchStartRotY + eased * Math.PI * 2;
            rotX = 0.28 + Math.sin(t * Math.PI) * 0.22;
            const sinPulse = clamp(Math.sin(t * Math.PI), 0, 1);
            flashPulse = Math.pow(sinPulse, 1.5);

            // 180°折り返しタイミングで次の蛍光タンパク質へパッと切替＋フラッシュ放出
            if (!switchSwapped && t >= 0.5) {
              switchSwapped = true;
              activeProfileKey = switchTargetKey;
              syncLabelUI(true);
              bounceVel = 0.14;
              energy = Math.max(energy, 0.78);
              spawnParticles(14, 1.35);
            }

            if (t >= 1) {
              isSwitching = false;
              activeProfileKey = switchTargetKey;
              syncLabelUI(false);
              flashPulse = 0;
              velY = 0.025;
            }
          } else {
            rotY += velY;
            rotX += velX;
            rotX += (0.28 - rotX) * 0.035;
            velY *= 0.92;
            velX *= 0.90;
            flashPulse *= 0.86;
          }

          energy *= 0.955;
          huePhase = (huePhase + 1.4 + energy * 9.5) % 360;

          // ぷるん！弾性スプリング物理
          const stiffness = 0.24;
          const damping = 0.74;
          bounceVel += -bouncePos * stiffness;
          bounceVel *= damping;
          bouncePos += bounceVel;

          for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vx *= 0.97;
            pt.vy *= 0.97;
            pt.life -= pt.decay;
            if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y) || !Number.isFinite(pt.life) || pt.life <= 0) {
              particles.splice(i, 1);
            }
          }

          sanitizeState();
          syncWidgetCSS();
          renderFrame();

          const stillActive =
            isSwitching ||
            Math.abs(velY) > 0.0006 ||
            Math.abs(velX) > 0.0006 ||
            energy > 0.004 ||
            flashPulse > 0.004 ||
            Math.abs(bouncePos) > 0.001 ||
            Math.abs(bounceVel) > 0.001 ||
            particles.length > 0;

          if (stillActive && !isReducedMotion()) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            isSwitching = false;
            activeProfileKey = resolveProteinKey();
            rotY = safeNum(rotY, 0.45) % (Math.PI * 2);
            velY = 0;
            velX = 0;
            energy = 0;
            flashPulse = 0;
            bouncePos = 0;
            bounceVel = 0;
            particles.length = 0;
            rafId = null;
            syncLabelUI(false);
            syncWidgetCSS();
            renderFrame();
          }
        };

        const cancelActiveLoop = () => {
          if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
          }
        };

        const wakeLoop = () => {
          if (isReducedMotion()) {
            cancelActiveLoop();
            isSwitching = false;
            energy = 0;
            flashPulse = 0;
            bouncePos = 0;
            bounceVel = 0;
            syncWidgetCSS();
            renderFrame();
            return;
          }
          if (rafId === null) {
            rafId = window.requestAnimationFrame(tick);
          }
        };

        const startProfileSwitchTransition = (targetProfileKey) => {
          const nextKey = PROTEIN_PROFILES[targetProfileKey] ? targetProfileKey : resolveProteinKey();

          // 進行中のアニメーションを確実にキャンセル＆状態リセット（連打競合防止）
          cancelActiveLoop();
          sanitizeState();
          rotY = safeNum(rotY, 0.45) % (Math.PI * 2);
          velY = 0;
          velX = 0;
          flashPulse = 0;
          bouncePos = 0;
          bounceVel = 0;

          if (isReducedMotion()) {
            isSwitching = false;
            activeProfileKey = nextKey;
            energy = 0;
            syncLabelUI(false);
            syncWidgetCSS();
            renderFrame();
            return;
          }

          isSwitching = true;
          switchStartTime = performance.now();
          switchStartRotY = rotY;
          switchTargetKey = nextKey;
          switchSwapped = false;
          energy = Math.max(energy, 0.55);

          // 最低1回は即時再描画してモデル消失を防ぎつつ、ループを確実に再開
          syncWidgetCSS();
          renderFrame();
          wakeLoop();
        };

        let isDockEmpty =
          document.documentElement.classList.contains('is-gfp-awaiting-dock') ||
          gfpWidget.classList.contains('is-dock-empty');

        const triggerBounceSpin = (strength = 1) => {
          if (isSwitching || isDockEmpty) return;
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

        window.addEventListener(
          'scroll',
          () => {
            const currentY = window.scrollY;
            const delta = currentY - lastScrollY;
            lastScrollY = currentY;
            if (Math.abs(delta) < 0.5 || isReducedMotion() || isSwitching || isDockEmpty) return;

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

        onGfpBounceSpin = triggerBounceSpin;

        window.addEventListener('gfp-dock-state', (event) => {
          isDockEmpty = Boolean(event.detail && event.detail.empty);
          if (isDockEmpty) {
            cancelActiveLoop();
            isSwitching = false;
            energy = 0;
            flashPulse = 0;
            bouncePos = 0;
            bounceVel = 0;
            particles.length = 0;
            gfpWidget.classList.remove('is-energized');
          }
        });

        window.addEventListener('portfolio-theme-change', (event) => {
          const nextTheme = event.detail && event.detail.theme ? event.detail.theme : getCurrentTheme();
          const nextChannel = event.detail && event.detail.channel ? event.detail.channel : getCurrentChannel();
          const nextKey = resolveProteinKey(nextTheme, nextChannel);
          if (isDockEmpty) {
            activeProfileKey = nextKey;
            syncLabelUI(false);
            return;
          }
          startProfileSwitchTransition(nextKey);
        });

        window.addEventListener('portfolio-channel-change', (event) => {
          if (getCurrentTheme() === 'light') return;
          const nextChannel = event.detail && event.detail.channel ? event.detail.channel : getCurrentChannel();
          const nextKey = resolveProteinKey('dark', nextChannel);
          if (isDockEmpty) {
            activeProfileKey = nextKey;
            syncLabelUI(false);
            return;
          }
          startProfileSwitchTransition(nextKey);
        });

        let dockFlashTimer = null;
        window.addEventListener('gfp-dock-complete', (event) => {
          isDockEmpty = false;
          document.documentElement.classList.remove('is-gfp-awaiting-dock');
          gfpWidget.classList.remove('is-dock-empty');

          activeProfileKey = resolveProteinKey();
          if (event.detail && Number.isFinite(event.detail.rotY)) {
            rotY = ((event.detail.rotY % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          }
          if (event.detail && Number.isFinite(event.detail.rotX)) {
            rotX = clamp(event.detail.rotX, -0.8, 0.8);
          }

          syncCanvasSize();
          syncLabelUI(false);

          if (!isReducedMotion()) {
            flashPulse = 0.65;
            energy = 0.72;
            bouncePos = 0;
            bounceVel = 0;
            velY = 0.14;
            velX = 0.02;
            spawnParticles(12, 1.1);
            syncWidgetCSS();
            renderFrame();
            wakeLoop();
          } else {
            energy = 0;
            flashPulse = 0;
            syncWidgetCSS();
            renderFrame();
          }

          gfpWidget.classList.remove('is-dock-flash');
          void gfpWidget.offsetWidth;
          gfpWidget.classList.add('is-dock-flash');
          if (dockFlashTimer) window.clearTimeout(dockFlashTimer);
          dockFlashTimer = window.setTimeout(() => {
            gfpWidget.classList.remove('is-dock-flash');
          }, 600);
        });

        // フェイルセーフ：万が一オープニング演出が起動しなかった場合に空のかご状態を解除
        if (isDockEmpty) {
          window.setTimeout(() => {
            const playing = Boolean(window.CentralDogmaIntro && window.CentralDogmaIntro.isPlaying());
            if (!playing && document.documentElement.classList.contains('is-gfp-awaiting-dock')) {
              isDockEmpty = false;
              document.documentElement.classList.remove('is-gfp-awaiting-dock');
              gfpWidget.classList.remove('is-dock-empty');
              syncCanvasSize();
              syncLabelUI(false);
              syncWidgetCSS();
              renderFrame();
            }
          }, 2600);
        }

        window.addEventListener(
          'resize',
          () => {
            syncCanvasSize();
            syncLabelUI(false);
            syncWidgetCSS();
            renderFrame();
          },
          { passive: true }
        );

        // 初期描画（現在のテーマに応じた蛍光タンパク質で1フレーム描画して即スリープ）
        syncCanvasSize();
        syncLabelUI(false);
        syncWidgetCSS();
        renderFrame();
      }
    }

    /* =========================================================================
       13. Lab ページ：スクロール連動・常時動的 Workstation ターミナル
       ========================================================================= */
    const termWindow = document.getElementById('workstation-terminal');
    const termLinesEl = document.getElementById('workstation-terminal-lines');
    const termReplayBtn = document.getElementById('terminal-replay-btn');

    if (termWindow && termLinesEl) {
      const PROMPT_TEXT = '9ga-dev@workstation:~$';
      const TERMINAL_SCRIPT = [
        { type: 'cmd', text: 'neofetch --workstation' },
        { type: 'kv', key: 'OS       :', val: 'Windows 11 + WSL2 (Ubuntu)' },
        { type: 'kv', key: 'Host     :', val: 'Dospara BTO Custom Desktop' },
        { type: 'kv', key: 'CPU      :', val: 'AMD Ryzen 7 9700X (8C / 16T)' },
        { type: 'kv', key: 'GPU      :', val: 'NVIDIA GeForce RTX 5070 (12GB GDDR7)' },
        { type: 'kv', key: 'Memory   :', val: '32GB DDR5' },
        { type: 'kv', key: 'Storage  :', val: '500GB NVMe SSD' },
        { type: 'kv', key: 'Display  :', val: 'Dual Monitor Setup' },
        { type: 'kv', key: 'Sub PC   :', val: '14-inch Laptop (Mobile / Study)' },
        { type: 'blank' },
        {
          type: 'cmd',
          text: 'nvidia-smi --query-gpu=name,memory.total,temperature.gpu,pstate --format=csv',
        },
        { type: 'muted', text: 'name, memory.total, temperature.gpu, pstate' },
        { type: 'gpu-csv', temp: 42 },
        { type: 'blank' },
        { type: 'cmd', text: 'uptime -p' },
        { type: 'val', text: 'up 9ga-dev lab environment — ready for dev & gaming' },
        { type: 'idle-prompt' },
      ];

      let runToken = 0;
      let hasPlayedInView = false;
      let isInView = false;
      let liveTempTimer = null;
      let liveTempEl = null;
      const GPU_TEMPS = [42, 43, 42, 41, 42, 44, 43, 42];
      let tempIndex = 0;

      const stopLiveTelemetry = () => {
        if (liveTempTimer !== null) {
          clearInterval(liveTempTimer);
          liveTempTimer = null;
        }
      };

      const startLiveTelemetry = () => {
        stopLiveTelemetry();
        if (isReducedMotion() || !liveTempEl) return;
        liveTempTimer = setInterval(() => {
          if (document.hidden || !isInView || !liveTempEl) return;
          tempIndex = (tempIndex + 1) % GPU_TEMPS.length;
          liveTempEl.textContent = `${GPU_TEMPS[tempIndex]} C`;
          liveTempEl.classList.add('is-updated');
          setTimeout(() => {
            if (liveTempEl) liveTempEl.classList.remove('is-updated');
          }, 520);
        }, 3200);
      };

      const buildLineElement = (step) => {
        const line = document.createElement('div');
        line.className = step.type === 'blank' ? 'term-line term-blank' : 'term-line';

        if (step.type === 'blank') {
          line.setAttribute('aria-hidden', 'true');
          line.innerHTML = '&nbsp;';
          return { line };
        }

        if (step.type === 'cmd') {
          const prompt = document.createElement('span');
          prompt.className = 'term-prompt';
          prompt.textContent = PROMPT_TEXT;

          const space = document.createTextNode(' ');
          const cmd = document.createElement('span');
          cmd.className = 'term-cmd';
          cmd.textContent = step.text;

          line.append(prompt, space, cmd);
          return { line, cmd };
        }

        if (step.type === 'kv') {
          const k = document.createElement('span');
          k.className = 'term-key';
          k.textContent = step.key;

          const space = document.createTextNode(' ');
          const v = document.createElement('span');
          v.className = 'term-val';
          v.textContent = step.val;

          line.append(k, space, v);
          return { line };
        }

        if (step.type === 'muted') {
          const m = document.createElement('span');
          m.className = 'term-muted';
          m.textContent = step.text;
          line.append(m);
          return { line };
        }

        if (step.type === 'gpu-csv') {
          const v = document.createElement('span');
          v.className = 'term-val';
          v.append(document.createTextNode('NVIDIA GeForce RTX 5070, 12288 MiB, '));

          const t = document.createElement('span');
          t.className = 'term-temp';
          t.textContent = `${step.temp} C`;
          v.append(t);

          v.append(document.createTextNode(', P0 '));

          const st = document.createElement('span');
          st.className = 'term-status';
          st.textContent = '[READY]';
          v.append(st);

          line.append(v);
          return { line, tempEl: t };
        }

        if (step.type === 'val') {
          const v = document.createElement('span');
          v.className = 'term-val';
          v.textContent = step.text;
          line.append(v);
          return { line };
        }

        // idle-prompt
        const prompt = document.createElement('span');
        prompt.className = 'term-prompt';
        prompt.textContent = PROMPT_TEXT;
        const space = document.createTextNode(' ');
        const cursor = document.createElement('span');
        cursor.className = 'term-cursor';
        cursor.setAttribute('aria-hidden', 'true');
        cursor.textContent = '█';
        line.append(prompt, space, cursor);
        return { line };
      };

      const renderStaticTerminal = () => {
        runToken += 1;
        stopLiveTelemetry();
        termLinesEl.innerHTML = '';
        liveTempEl = null;
        tempIndex = 0;

        TERMINAL_SCRIPT.forEach((step) => {
          const built = buildLineElement(step);
          if (built.tempEl) liveTempEl = built.tempEl;
          termLinesEl.appendChild(built.line);
        });
      };

      const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      const playTerminalAnimation = async () => {
        if (isReducedMotion()) {
          renderStaticTerminal();
          return;
        }

        const myToken = ++runToken;
        stopLiveTelemetry();
        termLinesEl.innerHTML = '';
        liveTempEl = null;
        tempIndex = 0;

        const typingCursor = document.createElement('span');
        typingCursor.className = 'term-cursor is-typing';
        typingCursor.setAttribute('aria-hidden', 'true');
        typingCursor.textContent = '█';

        for (const step of TERMINAL_SCRIPT) {
          if (runToken !== myToken) return;

          if (step.type === 'cmd') {
            const built = buildLineElement({ type: 'cmd', text: '' });
            termLinesEl.appendChild(built.line);
            built.line.appendChild(typingCursor);

            // 長いコマンドはやや速く、短いコマンドはリズミカルにタイピング
            const charDelay = step.text.length > 40 ? 15 : 28;
            for (let i = 1; i <= step.text.length; i += 1) {
              if (runToken !== myToken) return;
              built.cmd.textContent = step.text.slice(0, i);
              await waitMs(charDelay);
            }

            await waitMs(130);
            if (runToken !== myToken) return;
            typingCursor.remove();
            continue;
          }

          if (step.type === 'blank') {
            const built = buildLineElement(step);
            termLinesEl.appendChild(built.line);
            await waitMs(90);
            continue;
          }

          if (step.type === 'idle-prompt') {
            const built = buildLineElement(step);
            termLinesEl.appendChild(built.line);
            startLiveTelemetry();
            continue;
          }

          const built = buildLineElement(step);
          if (built.tempEl) liveTempEl = built.tempEl;
          termLinesEl.appendChild(built.line);
          await waitMs(52);
        }
      };

      // スクロール量に連動したガラス光沢シマー
      let termScrollTicking = false;
      const syncTerminalScrollSheen = () => {
        if (isReducedMotion()) return;
        const rect = termWindow.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        const raw = (vh - rect.top) / (vh + rect.height);
        const progress = Math.max(0, Math.min(1, raw));
        termWindow.style.setProperty('--term-scroll-progress', progress.toFixed(3));
      };

      window.addEventListener(
        'scroll',
        () => {
          if (!isInView || termScrollTicking || isReducedMotion()) return;
          termScrollTicking = true;
          window.requestAnimationFrame(() => {
            syncTerminalScrollSheen();
            termScrollTicking = false;
          });
        },
        { passive: true }
      );

      const isLabBootOverlayPendingOrActive = () => {
        if (
          document.documentElement.classList.contains('is-lab-boot-pending') ||
          document.documentElement.classList.contains('is-lab-boot-locked') ||
          document.getElementById('lab-boot-overlay')
        ) {
          return true;
        }
        if (!isLabPage || isReducedMotion()) return false;
        try {
          return sessionStorage.getItem('lab-boot-overlay-played') !== '1';
        } catch (_) {
          return false;
        }
      };

      const renderStandbyPrompt = () => {
        stopLiveTelemetry();
        termLinesEl.innerHTML = '';
        const idle = buildLineElement({ type: 'idle-prompt' });
        termLinesEl.appendChild(idle.line);
      };

      if (!isReducedMotion() && 'IntersectionObserver' in window) {
        if (isLabBootOverlayPendingOrActive()) {
          renderStandbyPrompt();
        }

        const termEntryObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((ioEntry) => {
              if (!ioEntry.isIntersecting) return;
              isInView = true;
              syncTerminalScrollSheen();
              if (isLabBootOverlayPendingOrActive()) {
                return;
              }
              if (!hasPlayedInView) {
                hasPlayedInView = true;
                playTerminalAnimation();
              } else {
                startLiveTelemetry();
              }
            });
          },
          {
            rootMargin: '0px 0px -8% 0px',
            threshold: 0.15,
          }
        );

        const termExitObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((ioEntry) => {
              if (!ioEntry.isIntersecting && ioEntry.intersectionRatio === 0) {
                isInView = false;
                hasPlayedInView = false;
                stopLiveTelemetry();
              }
            });
          },
          {
            rootMargin: '0px',
            threshold: 0,
          }
        );

        termEntryObserver.observe(termWindow);
        termExitObserver.observe(termWindow);

        window.addEventListener('lab-boot-start', () => {
          if (isReducedMotion()) return;
          runToken += 1;
          hasPlayedInView = false;
          renderStandbyPrompt();
        });

        window.addEventListener('lab-boot-complete', () => {
          if (isReducedMotion()) {
            renderStaticTerminal();
            return;
          }
          const rect = termWindow.getBoundingClientRect();
          const visibleNow = rect.bottom > 0 && rect.top < (window.innerHeight || 800);
          if (isInView || visibleNow) {
            isInView = true;
            hasPlayedInView = true;
            syncTerminalScrollSheen();
            playTerminalAnimation();
          }
        });
      } else {
        isInView = true;
        renderStaticTerminal();
      }

      if (termReplayBtn) {
        termReplayBtn.addEventListener('click', () => {
          if (isReducedMotion()) {
            renderStaticTerminal();
            showToast('視差効果軽減モードのため全行表示中です');
            return;
          }
          isInView = true;
          hasPlayedInView = true;
          playTerminalAnimation();
        });
      }

      if (typeof reducedMotionQuery.addEventListener === 'function') {
        reducedMotionQuery.addEventListener('change', () => {
          if (isReducedMotion()) {
            renderStaticTerminal();
          }
        });
      }
    }

    /* =========================================================================
       14. Lab ページ：クリーパー・アスキーアート＆ホバー起爆ギミック
       ========================================================================= */
    const creeperWindow = document.getElementById('creeper-terminal');
    const creeperLinesEl = document.getElementById('creeper-terminal-lines');
    const creeperReplayBtn = document.getElementById('creeper-replay-btn');
    const creeperStatusPill = document.getElementById('creeper-status-pill');
    const creeperStatusText = document.getElementById('creeper-status-text');
    const creeperFuseTriggerBtn = document.getElementById('creeper-fuse-trigger');

    if (creeperWindow && creeperLinesEl) {
      const CREEPER_PROMPT = '9ga-dev@play:~$';
      const CREEPER_CMD = 'ascii-render creeper.png --color';
      const CREEPER_ROWS = [
        '████████████████',
        '██    ████    ██',
        '██    ████    ██',
        '██████    ██████',
        '████        ████',
        '████        ████',
        '████  ████  ████',
        '████████████████',
      ];
      const WARN_IDLE_TEXT = 'Sssss... (Hover to fuse)';

      const flashOverlay = creeperWindow.querySelector('.terminal-flash');
      let creeperRunToken = 0;
      let creeperInView = false;
      let creeperPlayedInView = false;
      let creeperReadyForFuse = false;
      let fuseState = 'idle'; // 'idle' | 'fusing' | 'exploded'
      let fuseLocked = false;
      let fuseTimers = [];

      let artWrapEl = null;
      let blastLayerEl = null;
      let warnTagEl = null;
      let warnMsgEl = null;

      const clearFuseTimers = () => {
        fuseTimers.forEach((id) => clearTimeout(id));
        fuseTimers = [];
      };

      const setPillMode = (mode) => {
        if (!creeperStatusPill || !creeperStatusText) return;
        creeperStatusPill.classList.remove('is-fusing', 'is-boom');
        if (mode === 'fusing') {
          creeperStatusPill.classList.add('is-fusing');
          creeperStatusText.textContent = 'FUSE';
        } else if (mode === 'boom') {
          creeperStatusPill.classList.add('is-boom');
          creeperStatusText.textContent = 'BOOM';
        } else {
          creeperStatusText.textContent = 'LIVE';
        }
      };

      const setWarnLine = (tagText, msgText, isBoom = false) => {
        if (!warnTagEl || !warnMsgEl) return;
        warnTagEl.textContent = tagText;
        warnTagEl.className = isBoom ? 'term-boom' : 'term-warn';
        warnMsgEl.textContent = msgText;
        warnMsgEl.className = isBoom ? 'term-boom-msg' : 'term-warn-msg';
      };

      const buildColorizedCreeperRow = (rowStr, rowIdx) => {
        const rowSpan = document.createElement('span');
        rowSpan.className = 'creeper-row';
        for (let colIdx = 0; colIdx < rowStr.length; colIdx += 1) {
          const ch = rowStr[colIdx];
          if (ch === '█') {
            const px = document.createElement('span');
            // 決定論的なモザイク緑シェード（Minecraft クリーパー風の質感）
            const shade = ((rowIdx * 7 + colIdx * 3 + (rowIdx ^ colIdx)) % 4) + 1;
            px.className = `creeper-px-${shade}`;
            px.textContent = ch;
            rowSpan.appendChild(px);
          } else {
            rowSpan.appendChild(document.createTextNode(ch));
          }
        }
        return rowSpan;
      };

      const resetFuseVisuals = () => {
        clearFuseTimers();
        fuseState = 'idle';
        fuseLocked = false;
        setPillMode('live');
        creeperWindow.classList.remove('is-shaken');
        if (flashOverlay) flashOverlay.classList.remove('is-active');
        if (artWrapEl) {
          artWrapEl.classList.remove('is-fusing', 'is-exploded');
        }
        if (blastLayerEl) {
          blastLayerEl.innerHTML = '';
        }
      };

      const spawnExplosionParticles = () => {
        if (!blastLayerEl) return;
        blastLayerEl.innerHTML = '';

        const label = document.createElement('span');
        label.className = 'creeper-boom-label';
        label.textContent = '* * BOOM! * *';
        blastLayerEl.appendChild(label);

        if (isReducedMotion()) return;

        const glyphs = ['█', '▓', '▒', '░', '*', '#', '+'];
        const colors = ['#4ADE80', '#86EFAC', '#FEF08A', '#FBBF24', '#F87171', '#FFFFFF'];
        const count = 24;

        for (let i = 0; i < count; i += 1) {
          const shard = document.createElement('span');
          shard.className = 'creeper-particle';
          shard.setAttribute('aria-hidden', 'true');
          shard.textContent = glyphs[i % glyphs.length];

          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.28;
          const dist = 62 + Math.random() * 88;
          const dx = Math.cos(angle) * dist;
          const dy = Math.sin(angle) * dist * 0.82;
          const rot = (Math.random() > 0.5 ? 1 : -1) * (90 + Math.random() * 220);

          shard.style.setProperty('--dx', `${dx.toFixed(1)}px`);
          shard.style.setProperty('--dy', `${dy.toFixed(1)}px`);
          shard.style.setProperty('--rot', `${rot.toFixed(0)}deg`);
          shard.style.setProperty('--p-color', colors[i % colors.length]);
          blastLayerEl.appendChild(shard);
        }
      };

      const detonateCreeper = () => {
        if (fuseState === 'exploded' || !artWrapEl) return;
        clearFuseTimers();
        fuseState = 'exploded';
        fuseLocked = false;
        setPillMode('boom');
        setWarnLine('[BOOM]', 'Creeper blew up ~/sandbox! (Respawning...)', true);

        artWrapEl.classList.remove('is-fusing');
        artWrapEl.classList.add('is-exploded');

        if (!isReducedMotion()) {
          creeperWindow.classList.remove('is-shaken');
          void creeperWindow.offsetWidth;
          creeperWindow.classList.add('is-shaken');

          if (flashOverlay) {
            flashOverlay.classList.remove('is-active');
            void flashOverlay.offsetWidth;
            flashOverlay.classList.add('is-active');
          }
        }

        spawnExplosionParticles();

        const respawnTimer = setTimeout(() => {
          resetFuseVisuals();
          setWarnLine('[WARN]', WARN_IDLE_TEXT, false);
        }, 1900);
        fuseTimers.push(respawnTimer);
      };

      const cancelFuse = () => {
        if (fuseState !== 'fusing' || fuseLocked) return;
        resetFuseVisuals();
        setWarnLine('[WARN]', 'Sssss... (Defused — Hover to fuse)', false);
        const restoreTimer = setTimeout(() => {
          if (fuseState === 'idle') {
            setWarnLine('[WARN]', WARN_IDLE_TEXT, false);
          }
        }, 1150);
        fuseTimers.push(restoreTimer);
      };

      const startFuse = (lock = false) => {
        if (!creeperReadyForFuse || !artWrapEl) return;
        if (fuseState === 'exploded') return;
        if (fuseState === 'fusing') {
          if (lock) fuseLocked = true;
          return;
        }

        clearFuseTimers();
        fuseState = 'fusing';
        fuseLocked = lock;
        setPillMode('fusing');

        if (isReducedMotion()) {
          setWarnLine('[WARN]', 'Sssss... (Fusing...)', false);
          fuseTimers.push(setTimeout(detonateCreeper, 420));
          return;
        }

        artWrapEl.classList.remove('is-exploded');
        artWrapEl.classList.add('is-fusing');
        setWarnLine('[WARN]', 'Sssss... (Fusing 1.4s)', false);

        fuseTimers.push(
          setTimeout(() => {
            if (fuseState === 'fusing') setWarnLine('[WARN]', 'Sssssss... (Fusing 0.9s)', false);
          }, 500)
        );
        fuseTimers.push(
          setTimeout(() => {
            if (fuseState === 'fusing') setWarnLine('[WARN]', 'Ssssssssss... (0.4s!)', false);
          }, 1000)
        );
        fuseTimers.push(setTimeout(detonateCreeper, 1450));
      };

      const bindCreeperArtEvents = (wrapEl) => {
        wrapEl.addEventListener('pointerenter', (event) => {
          if (event.pointerType === 'touch') return;
          startFuse(false);
        });
        wrapEl.addEventListener('pointerleave', (event) => {
          if (event.pointerType === 'touch') return;
          cancelFuse();
        });
        wrapEl.addEventListener('click', () => {
          startFuse(true);
        });
        wrapEl.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            startFuse(true);
          }
        });
      };

      const createCreeperArtBlock = () => {
        const wrap = document.createElement('div');
        wrap.className = 'creeper-art-wrap';
        wrap.setAttribute('role', 'button');
        wrap.setAttribute('tabindex', '0');
        wrap.setAttribute('aria-label', 'クリーパーのアスキーアート（ホバーまたはクリックで起爆ギミック）');

        const pre = document.createElement('pre');
        pre.className = 'creeper-art';
        pre.setAttribute('aria-label', 'クリーパーの顔アスキーアート');

        const blast = document.createElement('div');
        blast.className = 'creeper-blast-layer';
        blast.setAttribute('aria-hidden', 'true');

        wrap.append(pre, blast);
        bindCreeperArtEvents(wrap);

        artWrapEl = wrap;
        blastLayerEl = blast;
        return { wrap, pre };
      };

      const appendCreeperFooterLines = () => {
        const warnLine = document.createElement('div');
        warnLine.className = 'term-line';
        const tag = document.createElement('span');
        tag.className = 'term-warn';
        tag.textContent = '[WARN]';
        const msg = document.createElement('span');
        msg.className = 'term-warn-msg';
        msg.textContent = WARN_IDLE_TEXT;
        warnLine.append(tag, document.createTextNode(' '), msg);
        creeperLinesEl.appendChild(warnLine);
        warnTagEl = tag;
        warnMsgEl = msg;

        const idleLine = document.createElement('div');
        idleLine.className = 'term-line';
        const p = document.createElement('span');
        p.className = 'term-prompt';
        p.textContent = CREEPER_PROMPT;
        const c = document.createElement('span');
        c.className = 'term-cursor';
        c.setAttribute('aria-hidden', 'true');
        c.textContent = '█';
        idleLine.append(p, document.createTextNode(' '), c);
        creeperLinesEl.appendChild(idleLine);
      };

      const renderStaticCreeper = () => {
        creeperRunToken += 1;
        resetFuseVisuals();
        creeperLinesEl.innerHTML = '';

        const cmdLine = document.createElement('div');
        cmdLine.className = 'term-line';
        const p = document.createElement('span');
        p.className = 'term-prompt';
        p.textContent = CREEPER_PROMPT;
        const cmd = document.createElement('span');
        cmd.className = 'term-cmd';
        cmd.textContent = CREEPER_CMD;
        cmdLine.append(p, document.createTextNode(' '), cmd);
        creeperLinesEl.appendChild(cmdLine);

        const { wrap, pre } = createCreeperArtBlock();
        CREEPER_ROWS.forEach((row, idx) => {
          pre.appendChild(buildColorizedCreeperRow(row, idx));
        });
        creeperLinesEl.appendChild(wrap);
        appendCreeperFooterLines();
        creeperReadyForFuse = true;
      };

      const waitCreeperMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      const playCreeperAnimation = async () => {
        if (isReducedMotion()) {
          renderStaticCreeper();
          return;
        }

        const myToken = ++creeperRunToken;
        creeperReadyForFuse = false;
        resetFuseVisuals();
        creeperLinesEl.innerHTML = '';

        const cmdLine = document.createElement('div');
        cmdLine.className = 'term-line';
        const p = document.createElement('span');
        p.className = 'term-prompt';
        p.textContent = CREEPER_PROMPT;
        const cmd = document.createElement('span');
        cmd.className = 'term-cmd';
        const typingCursor = document.createElement('span');
        typingCursor.className = 'term-cursor is-typing';
        typingCursor.setAttribute('aria-hidden', 'true');
        typingCursor.textContent = '█';

        cmdLine.append(p, document.createTextNode(' '), cmd, typingCursor);
        creeperLinesEl.appendChild(cmdLine);

        for (let i = 1; i <= CREEPER_CMD.length; i += 1) {
          if (creeperRunToken !== myToken) return;
          cmd.textContent = CREEPER_CMD.slice(0, i);
          await waitCreeperMs(26);
        }

        await waitCreeperMs(140);
        if (creeperRunToken !== myToken) return;
        typingCursor.remove();

        const { wrap, pre } = createCreeperArtBlock();
        creeperLinesEl.appendChild(wrap);

        for (let r = 0; r < CREEPER_ROWS.length; r += 1) {
          if (creeperRunToken !== myToken) return;
          pre.appendChild(buildColorizedCreeperRow(CREEPER_ROWS[r], r));
          await waitCreeperMs(62);
        }

        await waitCreeperMs(95);
        if (creeperRunToken !== myToken) return;
        appendCreeperFooterLines();
        creeperReadyForFuse = true;
      };

      // スクロール連動ガラスシマー
      let creeperScrollTicking = false;
      const syncCreeperScrollSheen = () => {
        if (isReducedMotion()) return;
        const rect = creeperWindow.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        const raw = (vh - rect.top) / (vh + rect.height);
        const progress = Math.max(0, Math.min(1, raw));
        creeperWindow.style.setProperty('--term-scroll-progress', progress.toFixed(3));
      };

      window.addEventListener(
        'scroll',
        () => {
          if (!creeperInView || creeperScrollTicking || isReducedMotion()) return;
          creeperScrollTicking = true;
          window.requestAnimationFrame(() => {
            syncCreeperScrollSheen();
            creeperScrollTicking = false;
          });
        },
        { passive: true }
      );

      if (!isReducedMotion() && 'IntersectionObserver' in window) {
        const creeperEntryObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((ioEntry) => {
              if (!ioEntry.isIntersecting) return;
              creeperInView = true;
              syncCreeperScrollSheen();
              if (!creeperPlayedInView) {
                creeperPlayedInView = true;
                playCreeperAnimation();
              }
            });
          },
          {
            rootMargin: '0px 0px -10% 0px',
            threshold: 0.15,
          }
        );

        const creeperExitObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((ioEntry) => {
              if (!ioEntry.isIntersecting && ioEntry.intersectionRatio === 0) {
                creeperInView = false;
                creeperPlayedInView = false;
                creeperRunToken += 1;
                resetFuseVisuals();
              }
            });
          },
          {
            rootMargin: '0px',
            threshold: 0,
          }
        );

        creeperEntryObserver.observe(creeperWindow);
        creeperExitObserver.observe(creeperWindow);
      } else {
        creeperInView = true;
        renderStaticCreeper();
      }

      if (creeperReplayBtn) {
        creeperReplayBtn.addEventListener('click', () => {
          if (isReducedMotion()) {
            renderStaticCreeper();
            showToast('視差効果軽減モードのため全行表示中です');
            return;
          }
          creeperInView = true;
          creeperPlayedInView = true;
          playCreeperAnimation();
        });
      }

      if (creeperFuseTriggerBtn) {
        creeperFuseTriggerBtn.addEventListener('click', () => {
          if (!creeperReadyForFuse) {
            renderStaticCreeper();
          }
          startFuse(true);
        });
      }

      if (typeof reducedMotionQuery.addEventListener === 'function') {
        reducedMotionQuery.addEventListener('change', () => {
          if (isReducedMotion()) {
            renderStaticCreeper();
          }
        });
      }
    }

    /* =========================================================================
       15. Lab ページ：インタラクティブ・ターミナル（Linux VFS・ls/cd/grep・隠しコマンド）
       ========================================================================= */
    const shellTerminal = document.getElementById('lab-shell-terminal');
    const shellTitleEl = document.getElementById('lab-shell-title');
    const shellPromptEl = document.getElementById('lab-shell-prompt');
    const shellBody = document.getElementById('lab-shell-body');
    const shellOutput = document.getElementById('lab-shell-output');
    const shellForm = document.getElementById('lab-shell-form');
    const shellInput = document.getElementById('lab-shell-input');
    const shellCursor = document.getElementById('lab-shell-cursor');
    const shellRebootBtn = document.getElementById('lab-shell-reboot-btn');

    if (shellTerminal && shellBody && shellOutput && shellForm && shellInput) {
      const HOME_DIR = '/home/9ga-dev';
      const INITIAL_CWD = '/home/9ga-dev/games';
      const SHELL_BOOTED_KEY = 'lab-boot-overlay-played';
      const SHELL_STATE_KEY = 'lab-shell-state-v3';
      const PUBLIC_COMMANDS = [
        'help',
        'ls',
        'cd',
        'pwd',
        'cat',
        'grep',
        'filter',
        'whoami',
        'uname',
        'date',
        'echo',
        'clear',
        'reboot',
      ];

      const utf8ByteLength = (text) => {
        if (typeof TextEncoder !== 'undefined') {
          return new TextEncoder().encode(text).length;
        }
        return unescape(encodeURIComponent(text)).length;
      };

      const makeFileNode = (lines, mtimeStr) => {
        const content = `${lines.join('\n')}\n`;
        return {
          type: 'file',
          permissions: '-rw-r--r--',
          links: 1,
          owner: '9ga-dev',
          group: '9ga-dev',
          size: utf8ByteLength(content),
          mtimeStr,
          mtime: Date.parse(mtimeStr.replace(' ', 'T') + ':00+09:00'),
          lines,
        };
      };

      const makeDirNode = (children, mtimeStr) => {
        const subdirs = Object.values(children).filter((n) => n.type === 'dir').length;
        return {
          type: 'dir',
          permissions: 'drwxr-xr-x',
          links: 2 + subdirs,
          owner: '9ga-dev',
          group: '9ga-dev',
          size: 4096,
          mtimeStr,
          mtime: Date.parse(mtimeStr.replace(' ', 'T') + ':00+09:00'),
          children,
        };
      };

      const VFS_ROOT = makeDirNode(
        {
          home: makeDirNode(
            {
              '9ga-dev': makeDirNode(
                {
                  'README.md': makeFileNode(
                    [
                      '[9ga-dev Interactive Lab Shell]',
                      'Welcome to the virtual Linux environment on 9ga-dev.github.io.',
                      'Directories:',
                      '  ~/games/  : ゲームプロフィール（pokemonGO.txt, minecraft.txt, apex.txt, mhrise_sb.txt）',
                      '  ~/specs/  : 開発環境・技術スタック（workstation.txt, stack.txt）',
                      'Tips:',
                      '  ls -rlt / cd .. / cat <file> / grep -rn <word> ~ などのコマンドが使えます。',
                    ],
                    '2026-12-19 20:10'
                  ),
                  '.secret': makeFileNode(
                    [
                      '[.secret — Hidden Lab Note]',
                      'よく見つけました！ ls -a で隠しファイルを探せるのはLinux慣れの証です。',
                      'ヒント: このシェルには sudo / apex / creeper / microscope の隠しコマンドも仕込んであります。',
                    ],
                    '2026-12-19 23:00'
                  ),
                  games: makeDirNode(
                    {
                      'pokemonGO.txt': makeFileNode(
                        [
                          '[Pokémon GO Profile]',
                          'Updated  : 2026/12/19',
                          'Trainer  : 9gaTk',
                          'Level    : TL64',
                          'Walked   : 3,012 km',
                          'Caught   : 21,293',
                          'Started  : 2019/04/22',
                        ],
                        '2026-12-19 21:00'
                      ),
                      'minecraft.txt': makeFileNode(
                        [
                          '[Minecraft Profile]',
                          'ID       : TqKaTqka',
                          'Style    : RPG Server (メイン)',
                          'Record   : 木こりランキング TOP 3',
                          'Why Play : MODによる圧倒的な拡張性',
                          'Custom MOD Example:',
                          '  Java版でスキル検知 → Pythonスクリプトへ信号伝達・自動実行',
                        ],
                        '2026-12-15 18:30'
                      ),
                      'apex.txt': makeFileNode(
                        [
                          '[Apex Legends Profile]',
                          'ID       : ※コロコロ変わる',
                          'Rank     : 開幕プレデター',
                          'Main     : パスファインダー',
                          'Weapons  : 環境武器全般',
                        ],
                        '2026-11-20 22:15'
                      ),
                      'mhrise_sb.txt': makeFileNode(
                        [
                          '[Monster Hunter Rise: Sunbreak]',
                          'ID       : たかちゃん',
                          'Rank     : HR 999 / MR 999',
                          'Record   : メル・ゼナ / 傀異克服バルファルク 討伐数 1,000↑',
                        ],
                        '2026-10-05 14:40'
                      ),
                    },
                    '2026-12-19 21:00'
                  ),
                  specs: makeDirNode(
                    {
                      'workstation.txt': makeFileNode(
                        [
                          '[Workstation Specs]',
                          'OS       : Windows 11 + WSL2 (Ubuntu)',
                          'Host     : Dospara BTO Custom Desktop',
                          'CPU      : AMD Ryzen 7 9700X (8C / 16T)',
                          'GPU      : NVIDIA GeForce RTX 5070 (12GB GDDR7)',
                          'Memory   : 32GB DDR5',
                          'Storage  : 500GB NVMe SSD',
                          'Display  : Dual Monitor Setup',
                          'Sub PC   : 14-inch Laptop (Mobile / Study)',
                        ],
                        '2026-12-19 22:00'
                      ),
                      'stack.txt': makeFileNode(
                        [
                          '[Tech Stack & Focus]',
                          'Field    : 生命科学 × in silico 計算科学',
                          'Backend  : Python / Java (Fabric Mod) / GAS',
                          'Frontend : HTML / CSS / JavaScript (DADS準拠)',
                          'Tools    : Linux (WSL2 Ubuntu) / Git & GitHub / Antigravity',
                        ],
                        '2026-12-18 19:45'
                      ),
                    },
                    '2026-12-19 22:00'
                  ),
                },
                '2026-12-19 23:00'
              ),
            },
            '2026-12-19 20:00'
          ),
        },
        '2026-12-19 20:00'
      );

      let cwd = INITIAL_CWD;
      let prevCwd = INITIAL_CWD;
      const cmdHistory = [];
      let historyIndex = -1;
      let draftCommand = '';

      const formatPromptPath = (absPath) => {
        if (absPath === HOME_DIR) return '~';
        if (absPath.startsWith(`${HOME_DIR}/`)) {
          return `~${absPath.slice(HOME_DIR.length)}`;
        }
        return absPath;
      };

      const getCurrentPromptText = () => `9ga-dev@lab:${formatPromptPath(cwd)}$`;

      const syncPromptUI = () => {
        const shortPath = formatPromptPath(cwd);
        if (shellPromptEl) {
          shellPromptEl.textContent = `9ga-dev@lab:${shortPath}$`;
        }
        if (shellTitleEl) {
          shellTitleEl.textContent = `9ga-dev@lab: ${shortPath}`;
        }
      };

      const resolvePath = (inputPath, baseDir = cwd) => {
        let p = String(inputPath || '').trim();
        if (!p || p === '~') return HOME_DIR;
        if (p.startsWith('~/')) {
          p = `${HOME_DIR}/${p.slice(2)}`;
        } else if (!p.startsWith('/')) {
          p = baseDir === '/' ? `/${p}` : `${baseDir}/${p}`;
        }
        const stack = [];
        p.split('/').forEach((seg) => {
          if (!seg || seg === '.') return;
          if (seg === '..') {
            if (stack.length > 0) stack.pop();
          } else {
            stack.push(seg);
          }
        });
        return `/${stack.join('/')}`;
      };

      const getNodeAtPath = (absPath) => {
        if (absPath === '/') return VFS_ROOT;
        const segments = absPath.split('/').filter(Boolean);
        let cur = VFS_ROOT;
        for (const seg of segments) {
          if (!cur || cur.type !== 'dir' || !Object.prototype.hasOwnProperty.call(cur.children, seg)) {
            return null;
          }
          cur = cur.children[seg];
        }
        return cur;
      };

      const getParentPath = (absPath) => {
        if (absPath === '/') return '/';
        const idx = absPath.lastIndexOf('/');
        return idx <= 0 ? '/' : absPath.slice(0, idx);
      };

      const tokenizeArgs = (input) => {
        const tokens = [];
        let cur = '';
        let quote = null;
        for (let i = 0; i < input.length; i += 1) {
          const ch = input[i];
          if (quote) {
            if (ch === quote) {
              quote = null;
            } else {
              cur += ch;
            }
          } else if (ch === '"' || ch === "'") {
            quote = ch;
          } else if (/\s/.test(ch)) {
            if (cur.length > 0) {
              tokens.push(cur);
              cur = '';
            }
          } else {
            cur += ch;
          }
        }
        if (cur.length > 0) tokens.push(cur);
        return tokens;
      };

      const splitChainedCommands = (input) => {
        const parts = [];
        let cur = '';
        let quote = null;
        for (let i = 0; i < input.length; i += 1) {
          const ch = input[i];
          const next = input[i + 1];
          if (quote) {
            cur += ch;
            if (ch === quote) quote = null;
          } else if (ch === '"' || ch === "'") {
            quote = ch;
            cur += ch;
          } else if (ch === '&' && next === '&') {
            parts.push(cur.trim());
            cur = '';
            i += 1;
          } else {
            cur += ch;
          }
        }
        if (cur.trim()) parts.push(cur.trim());
        return parts;
      };

      const scrollShellToBottom = () => {
        shellBody.scrollTop = shellBody.scrollHeight;
      };

      const appendShellLine = (nodes, extraClass = '') => {
        const div = document.createElement('div');
        div.className = extraClass ? `term-line ${extraClass}` : 'term-line';
        nodes.forEach((n) => div.appendChild(n));
        shellOutput.appendChild(div);
        return div;
      };

      const makeSpan = (className, text) => {
        const s = document.createElement('span');
        s.className = className;
        s.textContent = text;
        return s;
      };

      const appendEchoLine = (rawCmd) => {
        appendShellLine([
          makeSpan('term-prompt', getCurrentPromptText()),
          document.createTextNode(' '),
          makeSpan('term-cmd', rawCmd),
        ]);
      };

      const appendBlankLine = () => {
        const div = document.createElement('div');
        div.className = 'term-line term-blank';
        div.setAttribute('aria-hidden', 'true');
        div.innerHTML = '&nbsp;';
        shellOutput.appendChild(div);
      };

      const renderFileContent = (lines) => {
        lines.forEach((lineText) => {
          if (lineText.startsWith('[') && lineText.endsWith(']')) {
            appendShellLine([makeSpan('shell-file-header', lineText)]);
            return;
          }
          const kvMatch = lineText.match(/^([^:]+?:)(.*)$/);
          if (kvMatch && !lineText.startsWith('  ')) {
            appendShellLine([
              makeSpan('term-key', kvMatch[1]),
              makeSpan('term-val', kvMatch[2]),
            ]);
            return;
          }
          appendShellLine([makeSpan('term-val', lineText)]);
        });
      };

      const formatLinuxDate = (d) => {
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const pad2 = (n) => String(n).padStart(2, '0');
        const dayStr = String(d.getDate()).padStart(2, ' ');
        return `${days[d.getDay()]} ${months[d.getMonth()]} ${dayStr} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())} JST ${d.getFullYear()}`;
      };

      const getNodeNameClass = (name, node) => {
        if (node.type === 'dir') return 'shell-ls-dir';
        if (name.startsWith('.')) return 'shell-ls-dot';
        return 'shell-ls-file';
      };

      const runLs = (args) => {
        const opts = { a: false, l: false, t: false, r: false };
        const targets = [];

        for (const arg of args) {
          if (arg.startsWith('-') && arg.length > 1) {
            for (const ch of arg.slice(1)) {
              if (ch === 'a' || ch === 'l' || ch === 't' || ch === 'r') {
                opts[ch] = true;
              } else {
                appendShellLine([makeSpan('shell-error', `ls: invalid option -- '${ch}'`)]);
                return false;
              }
            }
          } else {
            targets.push(arg);
          }
        }

        const targetList = targets.length > 0 ? targets : ['.'];
        let ok = true;

        targetList.forEach((rawTarget, idx) => {
          const absPath = resolvePath(rawTarget);
          const node = getNodeAtPath(absPath);
          if (!node) {
            appendShellLine([
              makeSpan('shell-error', `ls: cannot access '${rawTarget}': No such file or directory`),
            ]);
            ok = false;
            return;
          }

          if (targetList.length > 1 && node.type === 'dir') {
            if (idx > 0) appendBlankLine();
            appendShellLine([makeSpan('shell-file-header', `${rawTarget}:`)]);
          }

          let entries = [];
          if (node.type === 'file') {
            const name = absPath.split('/').pop() || rawTarget;
            entries.push({ name, node });
          } else {
            if (opts.a) {
              const parentNode = getNodeAtPath(getParentPath(absPath)) || VFS_ROOT;
              entries.push({ name: '.', node });
              entries.push({ name: '..', node: parentNode });
            }
            Object.entries(node.children).forEach(([name, child]) => {
              if (!opts.a && name.startsWith('.')) return;
              entries.push({ name, node: child });
            });
          }

          entries.sort((x, y) => {
            if (opts.t) {
              const diff = y.node.mtime - x.node.mtime;
              if (diff !== 0) return diff;
            }
            return x.name.localeCompare(y.name);
          });

          if (opts.r) {
            entries.reverse();
          }

          if (opts.l) {
            if (node.type === 'dir') {
              const totalBlocks = entries.length * 4;
              appendShellLine([makeSpan('shell-ls-meta', `total ${totalBlocks}`)], 'shell-ls-long');
            }
            entries.forEach(({ name, node: item }) => {
              const linksStr = String(item.links).padStart(2, ' ');
              const sizeStr = String(item.size).padStart(5, ' ');
              const meta = `${item.permissions} ${linksStr} ${item.owner} ${item.group} ${sizeStr} ${item.mtimeStr} `;
              const displayName = item.type === 'dir' && name !== '.' && name !== '..' ? `${name}/` : name;
              appendShellLine(
                [
                  makeSpan('shell-ls-meta', meta),
                  makeSpan(getNodeNameClass(name, item), displayName),
                ],
                'shell-ls-long'
              );
            });
          } else {
            const grid = document.createElement('div');
            grid.className = 'term-line shell-ls-grid';
            entries.forEach(({ name, node: item }) => {
              const displayName = item.type === 'dir' && name !== '.' && name !== '..' ? `${name}/` : name;
              grid.appendChild(makeSpan(getNodeNameClass(name, item), displayName));
            });
            shellOutput.appendChild(grid);
          }
        });

        return ok;
      };

      const runCd = (args) => {
        const raw = args[0];
        if (!raw || raw === '~') {
          prevCwd = cwd;
          cwd = HOME_DIR;
          syncPromptUI();
          return true;
        }
        if (raw === '-') {
          const next = prevCwd;
          prevCwd = cwd;
          cwd = next;
          syncPromptUI();
          appendShellLine([makeSpan('term-val', cwd)]);
          return true;
        }
        const absPath = resolvePath(raw);
        const node = getNodeAtPath(absPath);
        if (!node) {
          appendShellLine([makeSpan('shell-error', `cd: ${raw}: No such file or directory`)]);
          return false;
        }
        if (node.type !== 'dir') {
          appendShellLine([makeSpan('shell-error', `cd: ${raw}: Not a directory`)]);
          return false;
        }
        prevCwd = cwd;
        cwd = absPath;
        syncPromptUI();
        return true;
      };

      const runCat = (args) => {
        if (args.length === 0) {
          appendShellLine([
            makeSpan('shell-error', 'usage: cat <ファイル名> [ファイル名...]'),
            document.createTextNode(' '),
            makeSpan('shell-hint', '(例: cat pokemonGO.txt)'),
          ]);
          return false;
        }
        let ok = true;
        args.forEach((rawPath, idx) => {
          const absPath = resolvePath(rawPath);
          const node = getNodeAtPath(absPath);
          if (!node) {
            appendShellLine([makeSpan('shell-error', `cat: ${rawPath}: No such file or directory`)]);
            ok = false;
            return;
          }
          if (node.type === 'dir') {
            appendShellLine([makeSpan('shell-error', `cat: ${rawPath}: Is a directory`)]);
            ok = false;
            return;
          }
          if (idx > 0) appendBlankLine();
          renderFileContent(node.lines);
        });
        return ok;
      };

      const renderHighlightedGrepText = (lineText, pattern, ignoreCase) => {
        const frag = document.createDocumentFragment();
        const hay = ignoreCase ? lineText.toLowerCase() : lineText;
        const needle = ignoreCase ? pattern.toLowerCase() : pattern;
        if (!needle) {
          frag.appendChild(makeSpan('term-val', lineText));
          return frag;
        }
        let pos = 0;
        while (pos < lineText.length) {
          const hit = hay.indexOf(needle, pos);
          if (hit === -1) {
            frag.appendChild(makeSpan('term-val', lineText.slice(pos)));
            break;
          }
          if (hit > pos) {
            frag.appendChild(makeSpan('term-val', lineText.slice(pos, hit)));
          }
          frag.appendChild(makeSpan('shell-grep-match', lineText.slice(hit, hit + pattern.length)));
          pos = hit + pattern.length;
        }
        return frag;
      };

      const runGrep = (args) => {
        const opts = { i: false, n: false, r: false };
        const positional = [];

        for (const arg of args) {
          if (arg.startsWith('-') && arg.length > 1 && positional.length === 0) {
            for (const ch of arg.slice(1)) {
              if (ch === 'i') opts.i = true;
              else if (ch === 'n') opts.n = true;
              else if (ch === 'r' || ch === 'R') opts.r = true;
              else {
                appendShellLine([makeSpan('shell-error', `grep: invalid option -- '${ch}'`)]);
                return false;
              }
            }
          } else {
            positional.push(arg);
          }
        }

        if (positional.length < 2) {
          appendShellLine([
            makeSpan('shell-error', 'usage: grep [-inr] <パターン> <ファイル|ディレクトリ>'),
            document.createTextNode(' '),
            makeSpan('shell-hint', '(例: grep -rn RTX ~)'),
          ]);
          return false;
        }

        const pattern = positional[0];
        const targets = positional.slice(1);
        const fileQueue = [];
        let hadError = false;

        const collectDirFiles = (dirNode, displayPrefix) => {
          Object.entries(dirNode.children)
            .sort(([a], [b]) => a.localeCompare(b))
            .forEach(([name, child]) => {
              if (name.startsWith('.')) return;
              const nextLabel = displayPrefix === '/' ? `/${name}` : `${displayPrefix}/${name}`;
              if (child.type === 'dir') {
                collectDirFiles(child, nextLabel);
              } else {
                fileQueue.push({ label: nextLabel, node: child });
              }
            });
        };

        targets.forEach((rawTarget) => {
          const absPath = resolvePath(rawTarget);
          const node = getNodeAtPath(absPath);
          if (!node) {
            appendShellLine([makeSpan('shell-error', `grep: ${rawTarget}: No such file or directory`)]);
            hadError = true;
            return;
          }
          if (node.type === 'dir') {
            if (!opts.r) {
              appendShellLine([makeSpan('shell-error', `grep: ${rawTarget}: Is a directory (ヒント: -r を付けて再帰検索)`)]);
              hadError = true;
              return;
            }
            const cleanPrefix = rawTarget.replace(/\/+$/, '') || '.';
            collectDirFiles(node, cleanPrefix);
          } else {
            fileQueue.push({ label: rawTarget, node });
          }
        });

        const showFilename = fileQueue.length > 1 || opts.r;
        const needle = opts.i ? pattern.toLowerCase() : pattern;
        let matchCount = 0;

        fileQueue.forEach(({ label, node }) => {
          node.lines.forEach((lineText, idx) => {
            const hay = opts.i ? lineText.toLowerCase() : lineText;
            if (hay.includes(needle)) {
              matchCount += 1;
              const nodes = [];
              if (showFilename) {
                nodes.push(makeSpan('shell-grep-path', label), makeSpan('term-muted', ':'));
              }
              if (opts.n) {
                nodes.push(makeSpan('shell-grep-line', String(idx + 1)), makeSpan('term-muted', ':'));
              }
              nodes.push(renderHighlightedGrepText(lineText, pattern, opts.i));
              appendShellLine(nodes);
            }
          });
        });

        if (matchCount === 0 && !hadError) {
          appendShellLine([makeSpan('term-muted', `(no matches for "${pattern}")`)]);
        }
        return !hadError;
      };

      const runFilter = (args) => {
        const en = getCurrentLang() === 'en';
        if (args.length === 0) {
          const curCh = getCurrentChannel();
          const curMeta = FLUOR_CHANNELS[curCh];
          const modeLabel =
            getCurrentTheme() === 'dark'
              ? `Fluorescence (${curMeta.name} · ${curMeta.exNm} nm)`
              : en
              ? `Optical (saved channel: ${curMeta.name} · ${curMeta.exNm} nm)`
              : `光学モード（保存チャンネル: ${curMeta.name} · ${curMeta.exNm} nm）`;
          appendShellLine([
            makeSpan('shell-file-header', en ? 'Fluorescence Filter Channels:' : '蛍光フィルター・チャンネル一覧:'),
          ]);
          appendShellLine([
            makeSpan('term-key', en ? '  Active  : ' : '  現在    : '),
            makeSpan('term-val', modeLabel),
          ]);
          VALID_CHANNELS.forEach((ch) => {
            const m = FLUOR_CHANNELS[ch];
            const mark = ch === curCh ? '* ' : '  ';
            appendShellLine([
              makeSpan(ch === curCh ? 'shell-system' : 'term-key', `  ${mark}${ch.padEnd(8, ' ')}`),
              makeSpan('term-val', `${m.name} (${m.exNm} nm / ${en ? m.enColor : m.jaColor})`),
            ]);
          });
          appendShellLine([
            makeSpan('shell-hint', en ? 'Usage: filter <gfp|cfp|mcherry|yfp>' : '使い方: filter <gfp|cfp|mcherry|yfp>'),
          ]);
          return true;
        }

        const target = String(args[0] || '').toLowerCase();
        if (!VALID_CHANNELS.includes(target)) {
          appendShellLine([
            makeSpan(
              'shell-error',
              en
                ? `filter: unknown channel '${args[0]}'`
                : `filter: 不明なチャンネル '${args[0]}'`
            ),
            document.createTextNode(' '),
            makeSpan('shell-hint', '(gfp | cfp | mcherry | yfp)'),
          ]);
          return false;
        }

        const wasLight = getCurrentTheme() === 'light';
        setChannel(target, { ensureDark: true, silent: false });
        const meta = FLUOR_CHANNELS[target];
        appendShellLine([
          makeSpan('shell-system', '[FILTER]'),
          document.createTextNode(' '),
          makeSpan(
            'term-val',
            en
              ? `Switched fluorescence channel to ${meta.name} (${meta.exNm} nm${wasLight ? ', auto-enabled Fluorescence mode' : ''}).`
              : `蛍光チャンネルを ${meta.name}（${meta.exNm} nm${wasLight ? '・蛍光モード自動切替' : ''}）に切り替えました。`
          ),
        ]);
        return true;
      };

      const executeSingleCommand = (segment) => {
        const tokens = tokenizeArgs(segment);
        if (tokens.length === 0) return true;

        const cmd = tokens[0];
        const args = tokens.slice(1);
        const en = getCurrentLang() === 'en';

        if (cmd === 'clear') {
          shellOutput.innerHTML = '';
          return true;
        }

        if (cmd === 'reboot') {
          startBootSequence({ force: true, focusOnComplete: true });
          return 'reboot';
        }

        if (cmd === 'help') {
          appendShellLine([makeSpan('shell-file-header', 'Available Commands:')]);
          appendShellLine([
            makeSpan('term-key', '  ls [-altr] [path]      : '),
            makeSpan('term-val', en ? 'List files & directories (-a/-l/-t/-r combinable)' : 'ファイル・ディレクトリ一覧（-a/-l/-t/-r 結合可）'),
          ]);
          appendShellLine([
            makeSpan('term-key', '  cd [path]              : '),
            makeSpan('term-val', en ? 'Change directory (.., ~, -, relative/absolute)' : 'ディレクトリ移動（.., ~, -, 相対/絶対パス対応）'),
          ]);
          appendShellLine([
            makeSpan('term-key', '  pwd                    : '),
            makeSpan('term-val', en ? 'Print current working directory' : '現在のカレントディレクトリを表示'),
          ]);
          appendShellLine([
            makeSpan('term-key', '  cat <file...>          : '),
            makeSpan('term-val', en ? 'Display file contents (supports multiple files)' : 'ファイル内容を出力（複数同時指定可）'),
          ]);
          appendShellLine([
            makeSpan('term-key', '  grep [-inr] <pat> <p>  : '),
            makeSpan('term-val', en ? 'Search text across files & directories' : 'ファイル・ディレクトリ内のテキスト検索'),
          ]);
          appendShellLine([
            makeSpan('term-key', '  filter [channel]       : '),
            makeSpan('term-val', en ? 'Show or switch fluorescence filter (gfp/cfp/mcherry/yfp)' : '蛍光フィルター一覧表示・切替（gfp/cfp/mcherry/yfp）'),
          ]);
          appendShellLine([
            makeSpan('term-key', '  whoami / uname -a      : '),
            makeSpan('term-val', en ? 'Print user name or kernel info' : 'ユーザー名・カーネル情報を表示'),
          ]);
          appendShellLine([
            makeSpan('term-key', '  date / echo <text>     : '),
            makeSpan('term-val', en ? 'Show current date or echo text' : '現在日時の表示・文字列出力'),
          ]);
          appendShellLine([
            makeSpan('term-key', '  help / clear / reboot  : '),
            makeSpan('term-val', en ? 'Show help, clear output, or replay boot' : 'ヘルプ表示・履歴クリア・ブート再再生'),
          ]);
          return true;
        }

        if (cmd === 'ls') return runLs(args);
        if (cmd === 'cd') return runCd(args);
        if (cmd === 'cat') return runCat(args);
        if (cmd === 'grep') return runGrep(args);
        if (cmd === 'filter') return runFilter(args);

        if (cmd === 'pwd') {
          appendShellLine([makeSpan('term-val', cwd)]);
          return true;
        }

        if (cmd === 'whoami') {
          appendShellLine([makeSpan('term-val', '9ga-dev')]);
          return true;
        }

        if (cmd === 'uname') {
          const flag = args[0] || '-s';
          if (flag === '-a') {
            appendShellLine([makeSpan('term-val', 'Linux 9ga-lab 6.8.0-generic #1 SMP x86_64 GNU/Linux')]);
          } else if (flag === '-r') {
            appendShellLine([makeSpan('term-val', '6.8.0-generic')]);
          } else if (flag === '-m') {
            appendShellLine([makeSpan('term-val', 'x86_64')]);
          } else if (flag === '-n') {
            appendShellLine([makeSpan('term-val', '9ga-lab')]);
          } else {
            appendShellLine([makeSpan('term-val', 'Linux')]);
          }
          return true;
        }

        if (cmd === 'date') {
          appendShellLine([makeSpan('term-val', formatLinuxDate(new Date()))]);
          return true;
        }

        if (cmd === 'echo') {
          appendShellLine([makeSpan('term-val', args.join(' '))]);
          return true;
        }

        // 隠しコマンド（help やコマンド説明書には非掲載）
        if (cmd === 'sudo') {
          appendShellLine([
            makeSpan('shell-error', '[ERROR] 9ga-dev is not in the sudoers file. This incident will be reported.'),
          ]);
          return false;
        }

        if (cmd === 'apex') {
          appendShellLine([
            makeSpan('shell-match', '[MATCH]'),
            document.createTextNode(' '),
            makeSpan('term-val', 'パスファインダーでグラップル準備完了。チャンピオンを目指します。'),
          ]);
          return true;
        }

        if (cmd === 'creeper') {
          const miniArt = document.createElement('pre');
          miniArt.className = 'shell-mini-creeper';
          miniArt.textContent = [
            '████████',
            '█  ██  █',
            '███  ███',
            '██    ██',
            '██ ██ ██',
          ].join('\n');
          shellOutput.appendChild(miniArt);

          appendShellLine([makeSpan('term-boom', 'Sssssss... BOOM!')]);

          if (!isReducedMotion()) {
            shellTerminal.classList.remove('is-shaken');
            void shellTerminal.offsetWidth;
            shellTerminal.classList.add('is-shaken');
          }
          return true;
        }

        if (cmd === 'microscope') {
          toggleTheme();
          appendShellLine([
            makeSpan('shell-system', '[SYSTEM]'),
            document.createTextNode(' '),
            makeSpan(
              'term-val',
              en ? 'Switched microscope mode.' : '顕微鏡モードを切り替えました。'
            ),
          ]);
          return true;
        }

        appendShellLine([
          makeSpan('shell-error', `command not found: ${segment}`),
          document.createTextNode(' '),
          makeSpan('shell-hint', en ? "(Type 'help' to list available commands)" : '(help でコマンド一覧を確認できます)'),
        ]);
        return false;
      };

      const executeShellCommand = (rawInput) => {
        const trimmed = rawInput.trim();

        if (!trimmed) {
          appendEchoLine('');
          scrollShellToBottom();
          return;
        }

        if (cmdHistory[cmdHistory.length - 1] !== trimmed) {
          cmdHistory.push(trimmed);
        }
        historyIndex = -1;
        draftCommand = '';

        if (trimmed === 'clear') {
          shellOutput.innerHTML = '';
          scrollShellToBottom();
          saveShellSessionState();
          return;
        }

        if (trimmed === 'reboot') {
          startBootSequence({ force: true, focusOnComplete: true });
          return;
        }

        appendEchoLine(trimmed);

        const segments = splitChainedCommands(trimmed);
        let didReboot = false;
        for (const seg of segments) {
          const res = executeSingleCommand(seg);
          if (res === 'reboot') {
            didReboot = true;
            break;
          }
          if (!res) break;
        }

        if (didReboot) return;

        if (trimmed !== 'clear' && shellOutput.childElementCount > 0) {
          appendBlankLine();
        }
        scrollShellToBottom();
        saveShellSessionState();
      };

      const getCommonPrefix = (list) => {
        if (list.length === 0) return '';
        let prefix = list[0];
        for (let i = 1; i < list.length; i += 1) {
          while (!list[i].startsWith(prefix) && prefix.length > 0) {
            prefix = prefix.slice(0, -1);
          }
        }
        return prefix;
      };

      const handleTabCompletion = () => {
        const val = shellInput.value;
        if (!val) return;

        // 先頭トークン（コマンド名補完）
        if (!/\s/.test(val)) {
          const matches = PUBLIC_COMMANDS.filter((c) => c.startsWith(val.toLowerCase()));
          if (matches.length === 1) {
            const needsSpace = ['cat', 'cd', 'grep', 'echo', 'filter'].includes(matches[0]);
            shellInput.value = needsSpace ? `${matches[0]} ` : matches[0];
          } else if (matches.length > 1) {
            const common = getCommonPrefix(matches);
            if (common.length > val.length) shellInput.value = common;
          }
          return;
        }

        // filter コマンドのチャンネル引数補完
        const filterArgMatch = val.match(/^filter\s+(\S*)$/i);
        if (filterArgMatch) {
          const partialCh = filterArgMatch[1].toLowerCase();
          const chMatches = VALID_CHANNELS.filter((ch) => ch.startsWith(partialCh));
          if (chMatches.length === 1) {
            shellInput.value = `filter ${chMatches[0]}`;
          } else if (chMatches.length > 1) {
            const common = getCommonPrefix(chMatches);
            if (common.length > partialCh.length) shellInput.value = `filter ${common}`;
          }
          return;
        }

        // 末尾トークン（ファイル・ディレクトリパス補完）
        const match = val.match(/^(.*\s)(\S*)$/);
        if (!match) return;
        const head = match[1];
        const partial = match[2];

        const slashIdx = partial.lastIndexOf('/');
        const dirPrefix = slashIdx >= 0 ? partial.slice(0, slashIdx + 1) : '';
        const basePrefix = slashIdx >= 0 ? partial.slice(slashIdx + 1) : partial;

        const searchDirPath = dirPrefix ? resolvePath(dirPrefix) : cwd;
        const dirNode = getNodeAtPath(searchDirPath);
        if (!dirNode || dirNode.type !== 'dir') return;

        const includeHidden = basePrefix.startsWith('.');
        const candidates = Object.entries(dirNode.children)
          .filter(([name]) => (includeHidden || !name.startsWith('.')) && name.toLowerCase().startsWith(basePrefix.toLowerCase()))
          .map(([name, node]) => (node.type === 'dir' ? `${name}/` : name));

        if (candidates.length === 1) {
          shellInput.value = `${head}${dirPrefix}${candidates[0]}`;
        } else if (candidates.length > 1) {
          const common = getCommonPrefix(candidates);
          if (common.length > basePrefix.length) {
            shellInput.value = `${head}${dirPrefix}${common}`;
          }
        }
      };

      const syncCursorVisibility = () => {
        const isEmpty = shellInput.value.length === 0;
        shellInput.classList.toggle('is-empty', isEmpty);
        if (shellCursor) {
          shellCursor.hidden = !isEmpty;
        }
      };

      const saveShellSessionState = () => {
        try {
          const payload = {
            cwd,
            prevCwd,
            cmdHistory: cmdHistory.slice(-40),
            outputHtml: shellOutput.innerHTML,
          };
          sessionStorage.setItem(SHELL_STATE_KEY, JSON.stringify(payload));
        } catch (_) {}
      };

      const restoreShellSessionState = () => {
        try {
          const raw = sessionStorage.getItem(SHELL_STATE_KEY);
          if (!raw) return false;
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed.outputHtml !== 'string') return false;
          if (typeof parsed.cwd === 'string' && getNodeAtPath(parsed.cwd)) {
            cwd = parsed.cwd;
          }
          if (typeof parsed.prevCwd === 'string' && getNodeAtPath(parsed.prevCwd)) {
            prevCwd = parsed.prevCwd;
          }
          if (Array.isArray(parsed.cmdHistory)) {
            cmdHistory.length = 0;
            parsed.cmdHistory.forEach((item) => {
              if (typeof item === 'string') cmdHistory.push(item);
            });
          }
          shellOutput.innerHTML = parsed.outputHtml;
          return true;
        } catch (_) {
          return false;
        }
      };

      /* =======================================================================
         Lab 全画面オーバーレイ型ブートシーケンス演出（スキャンライン＋プログレスバー）
         - Labページ初回表示時に画面全体へ即時発火（Profile表示中は発火しない）
         - 2回目以降の Profile ⇄ Lab 切替はスキップし前回のターミナル状態を復元
         - クリック / Enter / Space / Esc で即時スキップ可能
         - ターミナルの reboot コマンド（またはタイトルバーボタン）で全画面再再生
         ======================================================================= */
      const BOOT_LOGS = [
        { type: 'connect', text: 'Connecting to 9ga-lab (in-silico workstation)...' },
        { type: 'ok', text: 'Mounted virtual filesystem (/home/guest)' },
        { type: 'ok', text: 'Loaded environment: molecular-dynamics.env' },
        { type: 'ok', text: 'Initialized fluorescence-theme bridge' },
      ];
      const BOOT_READY_TEXT = "Session ready. Type 'help' to list commands.";
      const BOOT_BAR_SLOTS = 10;

      let isBooting = false;
      let isBootExiting = false;
      let bootCompletedOnce = false;
      let bootRunToken = 0;
      let bootTimers = [];
      let bootRafId = null;
      let bootSkipCleanup = null;
      let activeBootOverlay = null;
      let activeOverlayLines = null;
      let activeOverlayProgressRefs = null;

      const setLabBootLocked = (locked) => {
        document.documentElement.classList.toggle('is-lab-boot-locked', locked);
        document.body.classList.toggle('is-lab-boot-locked', locked);
      };

      const removeBootOverlayEl = () => {
        if (activeBootOverlay && activeBootOverlay.parentNode) {
          activeBootOverlay.parentNode.removeChild(activeBootOverlay);
        }
        activeBootOverlay = null;
        activeOverlayLines = null;
        activeOverlayProgressRefs = null;
        setLabBootLocked(false);
        document.documentElement.classList.remove('is-lab-boot-pending');
      };

      const clearBootAsync = () => {
        bootTimers.forEach((id) => window.clearTimeout(id));
        bootTimers = [];
        if (bootRafId !== null) {
          window.cancelAnimationFrame(bootRafId);
          bootRafId = null;
        }
        if (bootSkipCleanup) {
          bootSkipCleanup();
          bootSkipCleanup = null;
        }
      };

      const createBootLogEl = (entry) => {
        const line = document.createElement('div');
        line.className = 'term-line';
        if (entry.type === 'ok') {
          line.append(
            makeSpan('shell-boot-ok', '[  OK  ]'),
            document.createTextNode(' '),
            makeSpan('term-val', entry.text)
          );
        } else {
          line.append(makeSpan('shell-boot-connect', entry.text));
        }
        return line;
      };

      const updateBootProgressLine = (refs, pctValue) => {
        if (!refs) return;
        const clamped = Math.max(0, Math.min(100, Math.round(pctValue)));
        const filled = Math.round((clamped / 100) * BOOT_BAR_SLOTS);
        refs.fill.textContent = '#'.repeat(filled);
        refs.empty.textContent = '-'.repeat(BOOT_BAR_SLOTS - filled);
        refs.pct.textContent = ` ${String(clamped).padStart(3, ' ')}%`;
      };

      const createBootProgressLine = (container, initialPct = 0) => {
        const line = document.createElement('div');
        line.className = 'term-line shell-boot-progress-line';
        const label = makeSpan('shell-boot-label', 'Initializing session ');
        const openB = makeSpan('shell-boot-bracket', '[');
        const fill = makeSpan('shell-boot-bar-fill', '');
        const empty = makeSpan('shell-boot-bar-empty', '');
        const closeB = makeSpan('shell-boot-bracket', ']');
        const pct = makeSpan('shell-boot-pct', '');
        line.append(label, openB, fill, empty, closeB, pct);
        container.appendChild(line);
        const refs = { line, fill, empty, pct };
        updateBootProgressLine(refs, initialPct);
        return refs;
      };

      const populateTerminalReadyState = () => {
        shellOutput.innerHTML = '';
        BOOT_LOGS.forEach((entry) => shellOutput.appendChild(createBootLogEl(entry)));
        createBootProgressLine(shellOutput, 100);
        shellOutput.appendChild(createBootLogEl({ type: 'ok', text: BOOT_READY_TEXT }));
        appendBlankLine();
        shellForm.hidden = false;
        shellTerminal.classList.remove('is-booting');
        syncPromptUI();
        syncCursorVisibility();
        scrollShellToBottom();
      };

      const createFullscreenBootOverlay = () => {
        removeBootOverlayEl();
        const isDark = getCurrentTheme() === 'dark';
        const overlay = document.createElement('div');
        overlay.id = 'lab-boot-overlay';
        overlay.className = 'lab-boot-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', '9ga-lab ブートシーケンス');

        overlay.innerHTML = `
          <div class="lab-boot-scanlines" aria-hidden="true"></div>
          <div class="lab-boot-console">
            <div class="lab-boot-header">
              <div class="lab-boot-header-left">
                <span class="lab-boot-led" aria-hidden="true"></span>
                <span class="lab-boot-host">9GA-LAB // IN-SILICO WORKSTATION</span>
              </div>
              <span class="lab-boot-mode-tag">${isDark ? 'FLUORESCENCE' : 'OPTICAL'}</span>
            </div>
            <div class="lab-boot-lines" aria-live="polite"></div>
          </div>
          <p class="lab-boot-skip-hint">Click or press Enter / Space / Esc to skip</p>
        `;

        document.body.appendChild(overlay);
        document.documentElement.classList.remove('is-lab-boot-pending');
        setLabBootLocked(true);

        activeBootOverlay = overlay;
        activeOverlayLines = overlay.querySelector('.lab-boot-lines');
        activeOverlayProgressRefs = null;
        return overlay;
      };

      const finalizeBootUI = ({ focusInput = false } = {}) => {
        clearBootAsync();
        isBooting = false;
        isBootExiting = false;
        bootCompletedOnce = true;
        removeBootOverlayEl();
        populateTerminalReadyState();
        try {
          sessionStorage.setItem(SHELL_BOOTED_KEY, '1');
        } catch (_) {}
        saveShellSessionState();
        window.dispatchEvent(new CustomEvent('lab-boot-complete'));
        if (focusInput) {
          shellInput.focus({ preventScroll: true });
        }
      };

      const renderBootCompletedInstant = ({ focusInput = false } = {}) => {
        bootRunToken += 1;
        finalizeBootUI({ focusInput });
      };

      const dismissBootOverlay = ({ fast = false, focusInput = false } = {}) => {
        if (isBootExiting) return;
        isBootExiting = true;
        isBooting = false;
        clearBootAsync();

        // オーバーレイ消去前に本体のターミナルを最終状態（Session ready + 入力プロンプト）へ確定
        populateTerminalReadyState();
        try {
          sessionStorage.setItem(SHELL_BOOTED_KEY, '1');
        } catch (_) {}
        saveShellSessionState();

        const overlayEl = activeBootOverlay;
        if (!overlayEl || isReducedMotion()) {
          finalizeBootUI({ focusInput });
          return;
        }

        const exitDuration = fast ? 180 : 320;
        overlayEl.classList.add(fast ? 'is-exiting-fast' : 'is-exiting');
        const token = bootRunToken;
        const removeTimer = window.setTimeout(() => {
          if (token !== bootRunToken) return;
          isBootExiting = false;
          bootCompletedOnce = true;
          removeBootOverlayEl();
          window.dispatchEvent(new CustomEvent('lab-boot-complete'));
          if (focusInput) {
            shellInput.focus({ preventScroll: true });
          }
        }, exitDuration);
        bootTimers.push(removeTimer);
      };

      const skipBootToComplete = ({ focusInput = false } = {}) => {
        if (!isBooting || isBootExiting) return;
        clearBootAsync();

        // オーバーレイ内も即座に100%完了状態を描画してからスッと消去
        if (activeOverlayLines) {
          activeOverlayLines.innerHTML = '';
          BOOT_LOGS.forEach((entry) => activeOverlayLines.appendChild(createBootLogEl(entry)));
          activeOverlayProgressRefs = createBootProgressLine(activeOverlayLines, 100);
          activeOverlayLines.appendChild(createBootLogEl({ type: 'ok', text: BOOT_READY_TEXT }));
        }
        dismissBootOverlay({ fast: true, focusInput });
      };

      const attachBootSkipListeners = (token, overlayEl, focusOnComplete) => {
        const onSkipClick = (event) => {
          if (!isBooting || token !== bootRunToken) return;
          event.preventDefault();
          skipBootToComplete({ focusInput: focusOnComplete });
        };

        const onSkipKey = (event) => {
          if (!isBooting || token !== bootRunToken) return;
          if (event.metaKey || event.ctrlKey || event.altKey) return;
          if (['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(event.key)) return;
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') {
            event.preventDefault();
            skipBootToComplete({ focusInput: focusOnComplete });
          }
        };

        // reboot 実行時の Enter / クリックを誤検知しないよう 80ms 後にスキップ有効化
        const armTimer = window.setTimeout(() => {
          if (!isBooting || token !== bootRunToken) return;
          overlayEl.addEventListener('click', onSkipClick);
          window.addEventListener('keydown', onSkipKey, { capture: true });
        }, 80);
        bootTimers.push(armTimer);

        bootSkipCleanup = () => {
          overlayEl.removeEventListener('click', onSkipClick);
          window.removeEventListener('keydown', onSkipKey, { capture: true });
        };
      };

      function startBootSequence({ force = false, focusOnComplete = false } = {}) {
        bootRunToken += 1;
        const token = bootRunToken;
        clearBootAsync();
        isBootExiting = false;

        if (isReducedMotion()) {
          renderBootCompletedInstant({ focusInput: focusOnComplete });
          return;
        }

        isBooting = true;
        shellOutput.innerHTML = '';
        shellForm.hidden = true;
        shellTerminal.classList.add('is-booting');

        const overlayEl = createFullscreenBootOverlay();
        attachBootSkipListeners(token, overlayEl, focusOnComplete);

        // 1. 起動ログ（約130ms間隔で4行を順次出力：80ms〜470ms）
        const LOG_INTERVAL = 130;
        const INITIAL_DELAY = force ? 70 : 90;

        BOOT_LOGS.forEach((entry, idx) => {
          const timerId = window.setTimeout(() => {
            if (!isBooting || token !== bootRunToken || !activeOverlayLines) return;
            activeOverlayLines.appendChild(createBootLogEl(entry));
          }, INITIAL_DELAY + idx * LOG_INTERVAL);
          bootTimers.push(timerId);
        });

        // 2. 簡易プログレスバー（同じ1行を約540msで 0% → 100% へ駆け抜ける）
        const BAR_START_MS = INITIAL_DELAY + BOOT_LOGS.length * LOG_INTERVAL + 70;
        const BAR_DURATION_MS = 540;

        const startBarTimer = window.setTimeout(() => {
          if (!isBooting || token !== bootRunToken || !activeOverlayLines) return;
          activeOverlayProgressRefs = createBootProgressLine(activeOverlayLines, 0);
          const barOrigin = performance.now();

          const stepBar = (now) => {
            if (!isBooting || token !== bootRunToken) return;
            const elapsed = now - barOrigin;
            const p = Math.min(1, elapsed / BAR_DURATION_MS);
            const eased = 1 - Math.pow(1 - p, 1.45);
            updateBootProgressLine(activeOverlayProgressRefs, eased * 100);

            if (p < 1) {
              bootRafId = window.requestAnimationFrame(stepBar);
              return;
            }

            bootRafId = null;
            updateBootProgressLine(activeOverlayProgressRefs, 100);

            // 3. 100%到達直後に Session ready 出力 → オーバーレイがスッと退場（合計 約1.65〜1.75秒）
            const readyTimer = window.setTimeout(() => {
              if (!isBooting || token !== bootRunToken || !activeOverlayLines) return;
              activeOverlayLines.appendChild(createBootLogEl({ type: 'ok', text: BOOT_READY_TEXT }));

              const exitTimer = window.setTimeout(() => {
                if (!isBooting || token !== bootRunToken) return;
                dismissBootOverlay({ fast: false, focusInput: focusOnComplete });
              }, 160);
              bootTimers.push(exitTimer);
            }, 100);
            bootTimers.push(readyTimer);
          };

          bootRafId = window.requestAnimationFrame(stepBar);
        }, BAR_START_MS);
        bootTimers.push(startBarTimer);
      }

      shellForm.addEventListener('submit', (event) => {
        event.preventDefault();
        if (isBooting) {
          skipBootToComplete();
          return;
        }
        const val = shellInput.value;
        shellInput.value = '';
        syncCursorVisibility();
        executeShellCommand(val);
      });

      shellInput.addEventListener('input', syncCursorVisibility);

      shellInput.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowUp') {
          if (cmdHistory.length === 0) return;
          event.preventDefault();
          if (historyIndex === -1) {
            draftCommand = shellInput.value;
            historyIndex = cmdHistory.length - 1;
          } else if (historyIndex > 0) {
            historyIndex -= 1;
          }
          shellInput.value = cmdHistory[historyIndex];
          const len = shellInput.value.length;
          shellInput.setSelectionRange(len, len);
          syncCursorVisibility();
          return;
        }

        if (event.key === 'ArrowDown') {
          if (historyIndex === -1) return;
          event.preventDefault();
          if (historyIndex < cmdHistory.length - 1) {
            historyIndex += 1;
            shellInput.value = cmdHistory[historyIndex];
          } else {
            historyIndex = -1;
            shellInput.value = draftCommand;
          }
          const len = shellInput.value.length;
          shellInput.setSelectionRange(len, len);
          syncCursorVisibility();
          return;
        }

        if (event.key === 'Tab' && !event.shiftKey && shellInput.value.length > 0) {
          event.preventDefault();
          handleTabCompletion();
          syncCursorVisibility();
        }
      });

      // ターミナル内クリックで入力欄へ自動フォーカス（テキスト選択時は妨げない）
      shellTerminal.addEventListener('click', (event) => {
        if (event.target.closest('button, a')) return;
        if (isBooting) {
          skipBootToComplete();
          return;
        }
        const selection = window.getSelection ? window.getSelection().toString() : '';
        if (selection.length > 0) return;
        shellInput.focus({ preventScroll: true });
      });

      // 右側「コマンド説明書（チートシート）」のクリック自動入力＆実行
      const isCompactOrTouchViewport = () =>
        window.innerWidth <= 959 ||
        Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

      const scrollToShellTerminal = () => {
        const behavior = isReducedMotion() ? 'auto' : 'smooth';
        const block = isCompactOrTouchViewport() ? 'start' : 'center';
        shellTerminal.scrollIntoView({ behavior, block });
      };

      let quickRunTimer = null;
      document.querySelectorAll('[data-shell-cmd]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cmd = btn.getAttribute('data-shell-cmd');
          if (!cmd) return;
          const compactOrTouch = isCompactOrTouchViewport();
          if (isBooting) {
            skipBootToComplete({ focusInput: !compactOrTouch });
          } else if (!bootCompletedOnce) {
            renderBootCompletedInstant({ focusInput: !compactOrTouch });
          }
          if (quickRunTimer !== null) {
            clearTimeout(quickRunTimer);
            quickRunTimer = null;
          }
          if (cmd === 'reboot') {
            shellInput.value = '';
            syncCursorVisibility();
            scrollToShellTerminal();
            startBootSequence({ force: true, focusOnComplete: !compactOrTouch });
            return;
          }
          shellInput.value = cmd;
          syncCursorVisibility();
          // スマホ・タッチ環境ではソフトウェアキーボードが競り上がらないよう自動フォーカスしない
          if (!compactOrTouch) {
            shellInput.focus({ preventScroll: true });
          }
          if (isReducedMotion()) {
            shellInput.value = '';
            syncCursorVisibility();
            executeShellCommand(cmd);
            scrollToShellTerminal();
            return;
          }
          quickRunTimer = setTimeout(() => {
            quickRunTimer = null;
            shellInput.value = '';
            syncCursorVisibility();
            executeShellCommand(cmd);
            scrollToShellTerminal();
          }, 110);
        });
      });

      if (shellRebootBtn) {
        shellRebootBtn.addEventListener('click', () => {
          shellInput.value = '';
          syncCursorVisibility();
          startBootSequence({ force: true, focusOnComplete: true });
        });
      }

      const footerLabReplayBtn = document.getElementById('replay-lab-boot-btn');
      if (footerLabReplayBtn) {
        footerLabReplayBtn.addEventListener('click', () => {
          shellInput.value = '';
          syncCursorVisibility();
          window.dispatchEvent(new CustomEvent('lab-boot-start'));
          window.scrollTo({ top: 0, behavior: 'auto' });
          startBootSequence({ force: true, focusOnComplete: false });
        });
      }

      // 初期化：Labページ初回表示時のみ全画面ブート演出を即時再生、2回目以降は前回のターミナル状態を復元
      syncPromptUI();
      syncCursorVisibility();

      let alreadyBootedInSession = false;
      try {
        alreadyBootedInSession = sessionStorage.getItem(SHELL_BOOTED_KEY) === '1';
      } catch (_) {}

      if (alreadyBootedInSession) {
        document.documentElement.classList.remove('is-lab-boot-pending');
        const restored = restoreShellSessionState();
        if (!restored) {
          renderBootCompletedInstant({ focusInput: false });
        } else {
          bootCompletedOnce = true;
          shellForm.hidden = false;
          syncPromptUI();
          syncCursorVisibility();
          scrollShellToBottom();
        }
      } else if (isReducedMotion()) {
        renderBootCompletedInstant({ focusInput: false });
      } else {
        startBootSequence({ force: false, focusOnComplete: false });
      }
    }

    // =========================================================================
    // Lab ページ向け 動的パンくずリスト連動（他ページへ非干渉）
    // =========================================================================
    if (isLabPage && bcCurrentLink) {
      const labSections = [
        { id: 'workstation', labelKey: 'lab.secWorkstation' },
        { id: 'creeper-ascii', labelKey: 'lab.secCreeper' },
        { id: 'interactive-terminal', labelKey: 'lab.secShell' },
      ]
        .map((item) => ({ ...item, el: document.getElementById(item.id) }))
        .filter((item) => item.el);

      if (labSections.length > 0) {
        const updateLabBreadcrumb = () => {
          if (window.scrollY < 80) {
            bcCurrentLink.textContent = t(labSections[0].labelKey);
            bcCurrentLink.setAttribute('href', `#${labSections[0].id}`);
            return;
          }
          const nearBottom =
            window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
          if (nearBottom) {
            const last = labSections[labSections.length - 1];
            bcCurrentLink.textContent = t(last.labelKey);
            bcCurrentLink.setAttribute('href', `#${last.id}`);
            return;
          }

          let current = labSections[0];
          for (const sec of labSections) {
            if (sec.el.getBoundingClientRect().top <= 160) {
              current = sec;
            }
          }
          bcCurrentLink.textContent = t(current.labelKey);
          bcCurrentLink.setAttribute('href', `#${current.id}`);
        };

        let labBcTicking = false;
        window.addEventListener(
          'scroll',
          () => {
            if (!labBcTicking) {
              window.requestAnimationFrame(() => {
                updateLabBreadcrumb();
                labBcTicking = false;
              });
              labBcTicking = true;
            }
          },
          { passive: true }
        );
        window.addEventListener('portfolio-lang-change', updateLabBreadcrumb);
        updateLabBreadcrumb();
      }
    }

    // =========================================================================
    // Profile「制作物」横スライドカルーセル ＆ クリック起動型（Facade）管理
    // =========================================================================
    const projCarousel = document.getElementById('projects-game-carousel');
    if (projCarousel) {
      const track = document.getElementById('proj-carousel-track');
      const viewport = document.getElementById('proj-carousel-viewport');
      const prevBtn = document.getElementById('proj-carousel-prev');
      const nextBtn = document.getElementById('proj-carousel-next');
      const counterEl = document.getElementById('proj-carousel-counter');
      const slides = Array.from(projCarousel.querySelectorAll('.proj-carousel-slide'));
      const tabs = Array.from(projCarousel.querySelectorAll('.proj-carousel-tab'));
      const dots = Array.from(projCarousel.querySelectorAll('.proj-carousel-dot'));

      let currentSlideIndex = 0;
      const activeIframes = new Map();

      const unmountSlideGame = (slide, { restoreFocus = false } = {}) => {
        if (!slide) return;
        const gameId = slide.getAttribute('data-game-id');
        const iframe = activeIframes.get(gameId);
        if (iframe) {
          try {
            iframe.src = 'about:blank';
          } catch (_) {}
          iframe.remove();
          activeIframes.delete(gameId);
        }

        const stage = slide.querySelector('[data-facade-stage]');
        const player = slide.querySelector('[data-facade-player]');
        const preview = slide.querySelector('[data-facade-preview]');
        if (stage) stage.innerHTML = '';
        if (player) player.hidden = true;
        if (preview) preview.hidden = false;

        if (restoreFocus) {
          const launchBtn = slide.querySelector('.proj-facade-actions [data-game-launch]');
          if (launchBtn) launchBtn.focus({ preventScroll: true });
        }
      };

      const unmountAllGames = () => {
        slides.forEach((slide) => unmountSlideGame(slide, { restoreFocus: false }));
      };

      const mountSlideGame = (slide) => {
        if (!slide) return;
        const gameId = slide.getAttribute('data-game-id');
        const gameUrl = slide.getAttribute('data-game-url');
        const gameTitle = slide.getAttribute('data-game-title') || 'ブラウザゲーム';
        const gameAllow = slide.getAttribute('data-game-allow') || 'fullscreen';

        if (!gameId || !gameUrl) return;

        // 念のため他スライドで起動中のゲームがあれば確実に解放
        unmountAllGames();

        const stage = slide.querySelector('[data-facade-stage]');
        const player = slide.querySelector('[data-facade-player]');
        const preview = slide.querySelector('[data-facade-preview]');
        const closeBtn = slide.querySelector('[data-game-close]');

        if (!stage || !player || !preview) return;

        const iframe = document.createElement('iframe');
        iframe.className = 'proj-facade-iframe';
        iframe.src = gameUrl;
        iframe.title = gameTitle;
        iframe.setAttribute('allow', gameAllow);
        iframe.setAttribute('allowfullscreen', '');
        iframe.allowFullscreen = true;
        iframe.loading = 'eager';

        stage.innerHTML = '';
        stage.appendChild(iframe);
        activeIframes.set(gameId, iframe);

        preview.hidden = true;
        player.hidden = false;
        if (closeBtn) {
          closeBtn.focus({ preventScroll: true });
        }
      };

      const goToSlide = (nextIndex) => {
        if (slides.length === 0 || !track) return;
        const normalized = ((nextIndex % slides.length) + slides.length) % slides.length;

        // パフォーマンス保護：スライド切替時に起動中ゲームを必ず破棄してメモリ解放
        if (normalized !== currentSlideIndex && activeIframes.size > 0) {
          unmountAllGames();
          showToast(t('toast.gameClosedOnSlide'));
        }

        currentSlideIndex = normalized;
        track.style.transform = `translateX(-${currentSlideIndex * 100}%)`;

        if (counterEl) {
          counterEl.textContent = `${currentSlideIndex + 1} / ${slides.length}`;
        }

        tabs.forEach((tab, idx) => {
          const isCurrent = idx === currentSlideIndex;
          tab.classList.toggle('is-active', isCurrent);
          tab.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
          tab.setAttribute('tabindex', isCurrent ? '0' : '-1');
        });

        dots.forEach((dot, idx) => {
          const isCurrent = idx === currentSlideIndex;
          dot.classList.toggle('is-active', isCurrent);
          dot.setAttribute('aria-current', isCurrent ? 'true' : 'false');
        });

        slides.forEach((slide, idx) => {
          slide.setAttribute('aria-hidden', idx === currentSlideIndex ? 'false' : 'true');
        });
      };

      // タブ・ドット・左右ボタンのクリックイベント
      tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          const idx = Number(tab.getAttribute('data-slide-to'));
          if (!Number.isNaN(idx)) goToSlide(idx);
        });

        tab.addEventListener('keydown', (event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            goToSlide(currentSlideIndex + 1);
            tabs[currentSlideIndex]?.focus();
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault();
            goToSlide(currentSlideIndex - 1);
            tabs[currentSlideIndex]?.focus();
          } else if (event.key === 'Home') {
            event.preventDefault();
            goToSlide(0);
            tabs[0]?.focus();
          } else if (event.key === 'End') {
            event.preventDefault();
            goToSlide(slides.length - 1);
            tabs[slides.length - 1]?.focus();
          }
        });
      });

      dots.forEach((dot) => {
        dot.addEventListener('click', () => {
          const idx = Number(dot.getAttribute('data-slide-to'));
          if (!Number.isNaN(idx)) goToSlide(idx);
        });
      });

      if (prevBtn) {
        prevBtn.addEventListener('click', () => goToSlide(currentSlideIndex - 1));
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', () => goToSlide(currentSlideIndex + 1));
      }

      // 起動／終了（メモリ解放）ボタン
      projCarousel.querySelectorAll('[data-game-launch]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slide = btn.closest('.proj-carousel-slide');
          mountSlideGame(slide);
        });
      });

      projCarousel.querySelectorAll('[data-game-close]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slide = btn.closest('.proj-carousel-slide');
          unmountSlideGame(slide, { restoreFocus: true });
          showToast(t('toast.gameClosed'));
        });
      });

      // スマホ向け横スワイプ操作（ゲーム起動中は誤動作防止のため無効化）
      if (viewport) {
        let touchStartX = 0;
        let touchStartY = 0;
        let isTrackingSwipe = false;

        viewport.addEventListener(
          'touchstart',
          (event) => {
            if (activeIframes.size > 0 || event.touches.length !== 1) return;
            touchStartX = event.touches[0].clientX;
            touchStartY = event.touches[0].clientY;
            isTrackingSwipe = true;
          },
          { passive: true }
        );

        viewport.addEventListener(
          'touchend',
          (event) => {
            if (!isTrackingSwipe || event.changedTouches.length !== 1) return;
            isTrackingSwipe = false;
            const dx = event.changedTouches[0].clientX - touchStartX;
            const dy = event.changedTouches[0].clientY - touchStartY;
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
              if (dx < 0) {
                goToSlide(currentSlideIndex + 1);
              } else {
                goToSlide(currentSlideIndex - 1);
              }
            }
          },
          { passive: true }
        );
      }

      // 初期スライド確定
      goToSlide(0);
    }

    // =========================================================================
    // View Transitions API（MPA 遷移前のオーバーレイ整理＆方向フォールバック記録）
    // =========================================================================
    const VT_DIR_KEY = 'portfolio-vt-dir';
    const getVtPageRank = (href) => {
      try {
        const url = new URL(href, window.location.href);
        if (url.origin !== window.location.origin) return null;
        return /\/lab(?:\.html)?$/i.test(url.pathname) ? 1 : 0;
      } catch (_) {
        return null;
      }
    };

    document.addEventListener('click', (event) => {
      const link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
      if (!link) return;
      if (link.target === '_blank' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const href = link.getAttribute('href') || '';
      if (!href || href.startsWith('#')) return;

      const fromRank = getVtPageRank(window.location.href);
      const toRank = getVtPageRank(link.href);
      if (fromRank !== null && toRank !== null && fromRank !== toRank) {
        const dir = toRank > fromRank ? 'forward' : 'backward';
        document.documentElement.setAttribute('data-vt-dir', dir);
        try {
          sessionStorage.setItem(VT_DIR_KEY, dir);
        } catch (_) {}
      }
    });

    window.addEventListener('pageswap', () => {
      closeFilterPopover();
      closeDrawer({ restoreFocus: false });
      if (siteHeader) {
        siteHeader.classList.remove('is-hidden');
      }
    });

    // =========================================================================
    // αヘリックス＋先端矢印（タンパク質リボン図モチーフ）カスタムスクロールバー
    // - ページ全体（右端 fixed）と ドロワーメニュー内右端 の2箇所へ適用
    // - ピクセル等倍 viewBox で動的パス生成し、伸縮時も線幅を一定に維持
    // =========================================================================
    const SVG_NS = 'http://www.w3.org/2000/svg';

    const createHelixScrollbar = ({ mode, targetEl = null }) => {
      const isDrawerMode = mode === 'drawer';
      if (isDrawerMode && !targetEl) return null;

      const bar = document.createElement('div');
      bar.className = isDrawerMode
        ? 'helix-scrollbar helix-scrollbar-drawer is-hidden'
        : 'helix-scrollbar helix-scrollbar-page is-hidden';
      bar.setAttribute('aria-hidden', 'true');

      const rail = document.createElement('div');
      rail.className = 'helix-track-rail';

      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'helix-svg');
      svg.setAttribute('focusable', 'false');

      const cap = document.createElementNS(SVG_NS, 'circle');
      cap.setAttribute('class', 'helix-cap');

      const backPath = document.createElementNS(SVG_NS, 'path');
      backPath.setAttribute('class', 'helix-coil-back');

      const frontPath = document.createElementNS(SVG_NS, 'path');
      frontPath.setAttribute('class', 'helix-coil-front');

      const arrowPath = document.createElementNS(SVG_NS, 'path');
      arrowPath.setAttribute('class', 'helix-arrow');

      svg.append(backPath, cap, frontPath, arrowPath);
      bar.append(rail, svg);
      document.body.appendChild(bar);

      let rafPending = false;
      let isDragging = false;
      let activePointerId = null;
      let lastMetrics = { w: 24, h: 300, minTipY: 34, maxTipY: 296 };

      const getScrollMetrics = () => {
        if (isDrawerMode) {
          const maxScroll = Math.max(0, targetEl.scrollHeight - targetEl.clientHeight);
          const scrollTop = Math.max(0, Math.min(maxScroll, targetEl.scrollTop));
          return { maxScroll, scrollTop };
        }
        const docEl = document.documentElement;
        const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);
        const scrollTop = Math.max(0, Math.min(maxScroll, window.scrollY));
        return { maxScroll, scrollTop };
      };

      const applyScrollRatio = (ratio) => {
        const clamped = ratio < 0 ? 0 : ratio > 1 ? 1 : ratio;
        const { maxScroll } = getScrollMetrics();
        if (maxScroll <= 0) return;
        const nextTop = clamped * maxScroll;
        if (isDrawerMode) {
          targetEl.scrollTop = nextTop;
        } else {
          window.scrollTo({ top: nextTop, behavior: 'auto' });
        }
      };

      const render = () => {
        rafPending = false;

        if (isDrawerMode) {
          const drawerVisible = !targetEl.hidden && targetEl.classList.contains('is-open');
          if (!drawerVisible) {
            bar.classList.add('is-hidden');
            return;
          }
          const dRect = targetEl.getBoundingClientRect();
          const barW = bar.offsetWidth || 20;
          if (dRect.right <= barW + 4 || dRect.height < 80) {
            bar.classList.add('is-hidden');
            return;
          }
          bar.style.left = `${Math.round(dRect.right - barW - 3)}px`;
          bar.style.top = `${Math.round(dRect.top + 14)}px`;
          bar.style.height = `${Math.max(60, Math.round(dRect.height - 28))}px`;
          bar.style.bottom = 'auto';
        }

        const { maxScroll, scrollTop } = getScrollMetrics();
        if (maxScroll <= 2) {
          bar.classList.add('is-hidden');
          return;
        }
        bar.classList.remove('is-hidden');

        const rect = bar.getBoundingClientRect();
        const w = Math.max(12, rect.width || (isDrawerMode ? 20 : 24));
        const h = Math.max(64, rect.height || 300);
        const compact = isDrawerMode || window.innerWidth <= 959;

        const startY = 5;
        const minTipY = compact ? 28 : 34;
        const maxTipY = Math.max(minTipY + 8, h - 4);
        const progress = maxScroll > 0 ? scrollTop / maxScroll : 0;
        const tipY = minTipY + progress * (maxTipY - minTipY);
        lastMetrics = { w, h, minTipY, maxTipY };

        const arrowH = compact ? 8.5 : 10.5;
        const arrowHalfW = compact ? 4.4 : 5.8;
        const coilEndY = Math.max(startY + 6, tipY - arrowH + 1.8);
        const coilLen = coilEndY - startY;

        const cx = w * 0.5;
        const amp = Math.min(compact ? 4.0 : 6.0, Math.max(2.6, w * 0.34));
        // 上端ではギュッと縮んだコイル、下に伸びるにつれてバネのようにピッチが広がりつつ自然に伸長
        const turns = 2.0 + coilLen / (compact ? 25 : 29);
        const steps = Math.max(28, Math.min(360, Math.ceil(turns * 16)));

        let backD = '';
        let frontD = '';
        let prevX = cx;
        let prevY = startY;

        for (let i = 1; i <= steps; i += 1) {
          const t = i / steps;
          const theta = t * turns * Math.PI * 2;
          // N末端・C末端付近で振幅を滑らかに中心軸へ収束させる
          const envStart = t < 0.08 ? t / 0.08 : 1;
          const envEnd = t > 0.92 ? (1 - t) / 0.08 : 1;
          const env = envStart * envEnd;
          const x = cx + Math.sin(theta) * amp * env;
          const y = startY + t * coilLen;

          const midTheta = ((i - 0.5) / steps) * turns * Math.PI * 2;
          const seg = `M${prevX.toFixed(2)} ${prevY.toFixed(2)}L${x.toFixed(2)} ${y.toFixed(2)}`;
          if (Math.cos(midTheta) >= 0) {
            frontD += seg;
          } else {
            backD += seg;
          }
          prevX = x;
          prevY = y;
        }

        const neckY = tipY - arrowH;
        const indentY = tipY - arrowH * 0.72;
        const arrowD =
          `M${(cx - arrowHalfW).toFixed(2)} ${neckY.toFixed(2)}` +
          `L${cx.toFixed(2)} ${indentY.toFixed(2)}` +
          `L${(cx + arrowHalfW).toFixed(2)} ${neckY.toFixed(2)}` +
          `L${cx.toFixed(2)} ${tipY.toFixed(2)}Z`;

        svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
        cap.setAttribute('cx', cx.toFixed(2));
        cap.setAttribute('cy', startY.toFixed(2));
        cap.setAttribute('r', compact ? '2.1' : '2.6');

        const frontW = compact ? '2.1' : '2.65';
        const backW = compact ? '1.6' : '2.0';
        frontPath.setAttribute('stroke-width', frontW);
        backPath.setAttribute('stroke-width', backW);
        backPath.setAttribute('d', backD);
        frontPath.setAttribute('d', frontD);
        arrowPath.setAttribute('d', arrowD);
      };

      const scheduleRender = () => {
        if (rafPending) return;
        rafPending = true;
        window.requestAnimationFrame(render);
      };

      const scrollFromClientY = (clientY) => {
        const rect = bar.getBoundingClientRect();
        const localY = clientY - rect.top;
        const span = Math.max(1, lastMetrics.maxTipY - lastMetrics.minTipY);
        const ratio = (localY - lastMetrics.minTipY) / span;
        applyScrollRatio(ratio);
        scheduleRender();
      };

      const stopDrag = (event) => {
        if (!isDragging) return;
        if (event && activePointerId !== null && event.pointerId !== activePointerId) return;
        isDragging = false;
        if (activePointerId !== null) {
          try {
            bar.releasePointerCapture(activePointerId);
          } catch (_) {}
          activePointerId = null;
        }
        bar.classList.remove('is-dragging');
        document.documentElement.classList.remove('is-helix-dragging');
        document.body.classList.remove('is-helix-dragging');
      };

      bar.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        event.preventDefault();
        event.stopPropagation();
        isDragging = true;
        activePointerId = event.pointerId;
        bar.classList.add('is-dragging');
        document.documentElement.classList.add('is-helix-dragging');
        document.body.classList.add('is-helix-dragging');
        try {
          bar.setPointerCapture(event.pointerId);
        } catch (_) {}
        scrollFromClientY(event.clientY);
      });

      bar.addEventListener('pointermove', (event) => {
        if (!isDragging || event.pointerId !== activePointerId) return;
        event.preventDefault();
        scrollFromClientY(event.clientY);
      });

      bar.addEventListener('pointerup', stopDrag);
      bar.addEventListener('pointercancel', stopDrag);

      if (isDrawerMode) {
        targetEl.addEventListener('scroll', scheduleRender, { passive: true });
        window.addEventListener('resize', scheduleRender, { passive: true });

        // ドロワー開閉アニメーション中（約320ms）も座標を滑らかに追従
        let drawerTrackRaf = null;
        const trackDrawerMotion = () => {
          if (drawerTrackRaf !== null) {
            window.cancelAnimationFrame(drawerTrackRaf);
            drawerTrackRaf = null;
          }
          const start = performance.now();
          const step = (now) => {
            render();
            if (now - start < 340 && !targetEl.hidden && targetEl.classList.contains('is-open')) {
              drawerTrackRaf = window.requestAnimationFrame(step);
            } else {
              drawerTrackRaf = null;
            }
          };
          drawerTrackRaf = window.requestAnimationFrame(step);
        };

        const drawerAttrObserver = new MutationObserver(() => {
          if (!targetEl.hidden && targetEl.classList.contains('is-open')) {
            trackDrawerMotion();
          } else {
            scheduleRender();
          }
        });
        drawerAttrObserver.observe(targetEl, { attributes: true, attributeFilter: ['hidden', 'class'] });

        if ('ResizeObserver' in window) {
          const ro = new ResizeObserver(scheduleRender);
          ro.observe(targetEl);
        }
      } else {
        window.addEventListener('scroll', scheduleRender, { passive: true });
        window.addEventListener('resize', scheduleRender, { passive: true });
        window.addEventListener('load', scheduleRender, { once: true });
        window.addEventListener('portfolio-theme-change', scheduleRender);
        window.addEventListener('portfolio-channel-change', scheduleRender);
        window.addEventListener('portfolio-lang-change', scheduleRender);

        if ('ResizeObserver' in window) {
          const ro = new ResizeObserver(scheduleRender);
          ro.observe(document.documentElement);
          ro.observe(document.body);
        }
      }

      scheduleRender();
      return { update: scheduleRender, el: bar };
    };

    createHelixScrollbar({ mode: 'page' });
    if (drawer) {
      createHelixScrollbar({ mode: 'drawer', targetEl: drawer });
    }

    // =========================================================================
    // 蛍光モード（ダーク）限定：励起光カーソル追従スポットライト（慣性補間＆自動スリープ）
    // =========================================================================
    if (fineHoverQuery.matches) {
      const glowEl = document.createElement('div');
      glowEl.className = 'cursor-excitation-glow';
      glowEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(glowEl);

      let hasCursor = false;
      let targetX = window.innerWidth * 0.5;
      let targetY = window.innerHeight * 0.5;
      let curX = targetX;
      let curY = targetY;
      let glowRafId = null;

      const isGlowAllowed = () =>
        !isReducedMotion() && fineHoverQuery.matches && getCurrentTheme() === 'dark';

      const stopGlowLoop = () => {
        if (glowRafId !== null) {
          window.cancelAnimationFrame(glowRafId);
          glowRafId = null;
        }
      };

      const hideGlow = () => {
        glowEl.classList.remove('is-visible');
        stopGlowLoop();
      };

      const stepGlow = () => {
        glowRafId = null;
        if (!isGlowAllowed() || !hasCursor) {
          hideGlow();
          return;
        }

        curX += (targetX - curX) * 0.16;
        curY += (targetY - curY) * 0.16;

        const dx = targetX - curX;
        const dy = targetY - curY;
        if (Math.hypot(dx, dy) < 0.35) {
          curX = targetX;
          curY = targetY;
        }

        glowEl.style.setProperty('--cursor-x', `${curX.toFixed(1)}px`);
        glowEl.style.setProperty('--cursor-y', `${curY.toFixed(1)}px`);

        if (Math.hypot(targetX - curX, targetY - curY) >= 0.35) {
          glowRafId = window.requestAnimationFrame(stepGlow);
        }
      };

      const startGlowLoop = () => {
        if (glowRafId === null) {
          glowRafId = window.requestAnimationFrame(stepGlow);
        }
      };

      window.addEventListener(
        'pointermove',
        (event) => {
          if (event.pointerType === 'touch') return;
          targetX = event.clientX;
          targetY = event.clientY;
          if (!isGlowAllowed()) {
            hideGlow();
            return;
          }
          if (!hasCursor) {
            hasCursor = true;
            curX = targetX;
            curY = targetY;
            glowEl.style.setProperty('--cursor-x', `${curX.toFixed(1)}px`);
            glowEl.style.setProperty('--cursor-y', `${curY.toFixed(1)}px`);
          }
          glowEl.classList.add('is-visible');
          startGlowLoop();
        },
        { passive: true }
      );

      document.documentElement.addEventListener('mouseleave', () => {
        hasCursor = false;
        hideGlow();
      });

      window.addEventListener('blur', () => {
        hasCursor = false;
        hideGlow();
      });

      window.addEventListener('portfolio-theme-change', () => {
        if (!isGlowAllowed()) {
          hideGlow();
        } else if (hasCursor) {
          glowEl.classList.add('is-visible');
          startGlowLoop();
        }
      });
    }

    // =========================================================================
    // Apple（Liquid Glass / visionOS）風 フローティング・リキッドガラス・ドック
    // - ドットマトリクス発光（PCホバー追従）
    // - マグネット吸着（PCカーソル近接）
    // - スプリング押下物理 & ミニピル（光学⇄蛍光・4チャンネル）& 言語・メニュー連動
    // =========================================================================
    const dockShell = document.getElementById('liquid-dock-shell');
    const liquidDock = document.getElementById('liquid-dock');
    const dockFilterBtn = document.getElementById('dock-filter-btn');
    const dockFlyout = document.getElementById('dock-filter-flyout');
    const dockChannelIndicator = document.getElementById('dock-channel-indicator');
    const dockLangBtn = document.getElementById('dock-lang-btn');
    const dockMenuBtn = document.getElementById('dock-menu-btn');

    if (dockShell && liquidDock) {
      const dockItems = Array.from(liquidDock.querySelectorAll('.liquid-dock-item'));
      const dockLightBtn = dockFlyout ? dockFlyout.querySelector('[data-dock-theme="light"]') : null;

      const syncDockVisualState = () => {
        const isDark = getCurrentTheme() === 'dark';
        const ch = getCurrentChannel();
        const meta = FLUOR_CHANNELS[ch] || FLUOR_CHANNELS.gfp;

        if (dockChannelIndicator) {
          dockChannelIndicator.style.setProperty('--dock-ch-color', isDark ? meta.color : '#0D9488');
        }
        if (dockLightBtn) {
          dockLightBtn.classList.toggle('is-active', !isDark);
          dockLightBtn.setAttribute('aria-pressed', String(!isDark));
        }
        if (dockFlyout) {
          dockFlyout.querySelectorAll('[data-channel-select]').forEach((btn) => {
            const active = isDark && btn.getAttribute('data-channel-select') === ch;
            btn.classList.toggle('is-active', active);
          });
        }
      };

      const closeDockFlyout = ({ restoreFocus = false } = {}) => {
        if (!dockFlyout || !dockFilterBtn || dockFlyout.hidden) return;
        dockFlyout.hidden = true;
        dockFilterBtn.setAttribute('aria-expanded', 'false');
        if (restoreFocus) {
          dockFilterBtn.focus({ preventScroll: true });
        }
      };

      const openDockFlyout = () => {
        if (!dockFlyout || !dockFilterBtn) return;
        closeFilterPopover();
        dockFlyout.hidden = false;
        dockFilterBtn.setAttribute('aria-expanded', 'true');
      };

      if (dockFilterBtn && dockFlyout) {
        dockFilterBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          if (dockFlyout.hidden) {
            openDockFlyout();
          } else {
            closeDockFlyout();
          }
        });

        if (dockLightBtn) {
          dockLightBtn.addEventListener('click', () => {
            if (getCurrentTheme() !== 'light') {
              toggleTheme();
            }
            closeDockFlyout();
          });
        }

        dockFlyout.querySelectorAll('[data-channel-select]').forEach((btn) => {
          btn.addEventListener('click', () => {
            closeDockFlyout();
          });
        });

        document.addEventListener('click', (event) => {
          if (!dockFlyout.hidden && !dockShell.contains(event.target)) {
            closeDockFlyout();
          }
        });

        document.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && !dockFlyout.hidden) {
            closeDockFlyout({ restoreFocus: true });
          }
        });
      }

      if (dockLangBtn) {
        dockLangBtn.addEventListener('click', () => {
          toggleLanguage();
        });
      }

      if (dockMenuBtn && drawer) {
        dockMenuBtn.addEventListener('click', () => {
          closeDockFlyout();
          if (drawer.hidden || !drawer.classList.contains('is-open')) {
            openDrawer();
          } else {
            closeDrawer();
          }
        });

        const dockDrawerObserver = new MutationObserver(() => {
          const isOpen = !drawer.hidden && drawer.classList.contains('is-open');
          dockMenuBtn.setAttribute('aria-expanded', String(isOpen));
        });
        dockDrawerObserver.observe(drawer, { attributes: true, attributeFilter: ['hidden', 'class'] });
      }

      // スプリング押下感（PC・スマホ共通）
      dockItems.forEach((item) => {
        const release = () => item.classList.remove('is-pressed');
        item.addEventListener('pointerdown', () => {
          if (isReducedMotion()) return;
          item.classList.add('is-pressed');
        });
        item.addEventListener('pointerup', release);
        item.addEventListener('pointercancel', release);
        item.addEventListener('pointerleave', release);
      });

      // PC向け：ドットマトリクス発光＆マグネット吸着（カーソル座標追従）
      const resetMagnet = () => {
        liquidDock.classList.remove('is-hovering');
        dockItems.forEach((item) => {
          item.style.setProperty('--mag-x', '0px');
          item.style.setProperty('--mag-y', '0px');
          item.style.setProperty('--mag-scale', '1');
        });
      };

      liquidDock.addEventListener('pointermove', (event) => {
        if (isReducedMotion() || !fineHoverQuery.matches || event.pointerType === 'touch') return;
        const dockRect = liquidDock.getBoundingClientRect();
        const relX = event.clientX - dockRect.left;
        const relY = event.clientY - dockRect.top;

        liquidDock.classList.add('is-hovering');
        liquidDock.style.setProperty('--dock-x', `${relX.toFixed(1)}px`);
        liquidDock.style.setProperty('--dock-y', `${relY.toFixed(1)}px`);

        const MAGNET_RADIUS = 96;
        dockItems.forEach((item) => {
          const r = item.getBoundingClientRect();
          const cx = r.left + r.width * 0.5;
          const cy = r.top + r.height * 0.5;
          const dx = event.clientX - cx;
          const dy = event.clientY - cy;
          const dist = Math.hypot(dx, dy);

          if (dist < MAGNET_RADIUS) {
            const norm = 1 - dist / MAGNET_RADIUS;
            const strength = norm * norm;
            const pullX = (dx / Math.max(1, dist)) * strength * 4.5;
            const pullY = (dy / Math.max(1, dist)) * strength * 3.0 - strength * 2.6;
            const scale = 1 + strength * 0.14;
            item.style.setProperty('--mag-x', `${pullX.toFixed(2)}px`);
            item.style.setProperty('--mag-y', `${pullY.toFixed(2)}px`);
            item.style.setProperty('--mag-scale', scale.toFixed(3));
          } else {
            item.style.setProperty('--mag-x', '0px');
            item.style.setProperty('--mag-y', '0px');
            item.style.setProperty('--mag-scale', '1');
          }
        });
      });

      liquidDock.addEventListener('pointerleave', resetMagnet);

      window.addEventListener('portfolio-theme-change', syncDockVisualState);
      window.addEventListener('portfolio-channel-change', syncDockVisualState);
      window.addEventListener('pageswap', () => {
        closeDockFlyout();
        resetMagnet();
      });

      syncDockVisualState();
    }

    // =========================================================================
    // サイドバー目次（INDEX）＆ドロワー目次：カーソル通過ドットマトリクス発光
    // =========================================================================
    document.querySelectorAll('.dot-matrix-surface').forEach((surface) => {
      surface.addEventListener('pointermove', (event) => {
        if (isReducedMotion() || !fineHoverQuery.matches || event.pointerType === 'touch') return;
        const rect = surface.getBoundingClientRect();
        surface.classList.add('is-dots-hover');
        surface.style.setProperty('--dots-x', `${(event.clientX - rect.left).toFixed(1)}px`);
        surface.style.setProperty('--dots-y', `${(event.clientY - rect.top).toFixed(1)}px`);
      });

      surface.addEventListener('pointerleave', () => {
        surface.classList.remove('is-dots-hover');
      });
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
