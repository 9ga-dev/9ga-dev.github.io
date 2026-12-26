/**
 * Central Dogma 3D Opening Animation (Three.js)
 * Transcription -> Translation -> Folding & Chromophore Maturation -> Docking to bottom-right 3D FP widget
 *
 * Standalone module: can be reused on index.html or lab.html via window.CentralDogmaIntro
 */

const SESSION_KEY = 'central-dogma-intro-played';
const THREE_CDNS = [
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
  'https://unpkg.com/three@0.170.0/build/three.module.min.js',
];

const TOTAL_DURATION = 10.0;
const SKIP_DURATION = 0.42;

const CODON_TABLE = [
  { codon: 'AUG', aa: 'Met' },
  { codon: 'GUG', aa: 'Val' },
  { codon: 'AGC', aa: 'Ser' },
  { codon: 'AAG', aa: 'Lys' },
  { codon: 'GGC', aa: 'Gly' },
  { codon: 'GAG', aa: 'Glu' },
  { codon: 'CUG', aa: 'Leu' },
  { codon: 'UUC', aa: 'Phe' },
  { codon: 'ACC', aa: 'Thr' },
  { codon: 'GGG', aa: 'Gly' },
  { codon: 'UAC', aa: 'Tyr' },
  { codon: 'UAA', aa: 'Stop' },
];

const PHASES = [
  { id: 0, start: 0.0, label: '01. Transcription', jp: '転写 — DNA → mRNA', en: 'DNA unwinds into single-stranded mRNA' },
  { id: 1, start: 2.5, label: '02. Translation', jp: '翻訳 — mRNA → Polypeptide', en: 'Ribosome decodes codons into a polypeptide' },
  { id: 2, start: 5.0, label: '03. Folding & Maturation', jp: 'フォールディング＆発色団成熟', en: 'Beta-barrel folding & chromophore excitation' },
  { id: 3, start: 7.8, label: '04. Expression Complete', jp: '蛍光タンパク質発現完了', en: 'Fluorescent protein matured & docking' },
];

function isEnglishLang() {
  return document.documentElement.lang === 'en';
}

let cachedThree = null;
let activeController = null;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t) {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

function isReducedMotion() {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

async function loadThree() {
  if (cachedThree) return cachedThree;
  let lastError = null;
  for (const url of THREE_CDNS) {
    try {
      const mod = await import(url);
      if (mod && mod.WebGLRenderer) {
        cachedThree = mod;
        return mod;
      }
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Failed to load Three.js');
}

/**
 * 現在のサイトテーマ・蛍光チャンネル・CSS変数からカラーパレットを動的取得
 */
function readThemePalette() {
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  const rawChannel = (document.documentElement.getAttribute('data-channel') || 'gfp').toLowerCase();
  const channel = ['gfp', 'cfp', 'mcherry', 'yfp'].includes(rawChannel) ? rawChannel : 'gfp';
  const rootStyle = getComputedStyle(document.documentElement);
  const cssAccent = rootStyle.getPropertyValue('--color-accent').trim();
  const cssPrimary = rootStyle.getPropertyValue('--color-primary').trim();

  if (isDark) {
    const darkChannels = {
      gfp: {
        proteinName: 'GFP',
        wavelength: 'Ex: 488 nm',
        uiAccent: cssAccent || '#34D399',
        uiSecondary: '#2DD4BF',
        dnaStrandA: 0x34d399,
        dnaStrandB: 0x2dd4bf,
        baseA: 0x6ee7b7,
        baseB: 0x38bdf8,
        polyCore: 0x34d399,
        polyRing: 0x2dd4bf,
        mrnaColor: 0x4ade80,
        mrnaBaseColors: [0x34d399, 0x2dd4bf, 0x6ee7b7, 0x38bdf8],
        riboLarge: 0x163d34,
        riboLargeEmissive: 0x065f46,
        riboSmall: 0x1c4b40,
        riboSmallEmissive: 0x0f766e,
        polyBeadBase: 0xa7f3d0,
        excitationHex: 0x38bdf8,
        emissionHex: 0x34d399,
        emissionSecondaryHex: 0x2dd4bf,
        emissionCoreHex: 0xd1fae5,
        particleHexes: [0x34d399, 0x4ade80, 0x2dd4bf, 0x6ee7b7, 0xa7f3d0],
      },
      cfp: {
        proteinName: 'CFP',
        wavelength: 'Ex: 433 nm',
        uiAccent: cssAccent || '#38BDF8',
        uiSecondary: '#818CF8',
        dnaStrandA: 0x38bdf8,
        dnaStrandB: 0x818cf8,
        baseA: 0x7dd3fc,
        baseB: 0x60a5fa,
        polyCore: 0x38bdf8,
        polyRing: 0x818cf8,
        mrnaColor: 0x7dd3fc,
        mrnaBaseColors: [0x38bdf8, 0x818cf8, 0x60a5fa, 0xbae6fd],
        riboLarge: 0x1e3a5f,
        riboLargeEmissive: 0x0e4f73,
        riboSmall: 0x29486e,
        riboSmallEmissive: 0x3730a3,
        polyBeadBase: 0xbae6fd,
        excitationHex: 0x818cf8,
        emissionHex: 0x38bdf8,
        emissionSecondaryHex: 0x60a5fa,
        emissionCoreHex: 0xe0f2fe,
        particleHexes: [0x38bdf8, 0x7dd3fc, 0x60a5fa, 0x818cf8, 0xe0f2fe],
      },
      mcherry: {
        proteinName: 'mCherry',
        wavelength: 'Ex: 587 nm',
        uiAccent: cssAccent || '#FB7185',
        uiSecondary: '#F472B6',
        dnaStrandA: 0xfb7185,
        dnaStrandB: 0xf472b6,
        baseA: 0xfda4af,
        baseB: 0xf9a8d4,
        polyCore: 0xfb7185,
        polyRing: 0xf43f5e,
        mrnaColor: 0xf472b6,
        mrnaBaseColors: [0xfb7185, 0xf472b6, 0xfda4af, 0xfbbf24],
        riboLarge: 0x451a2b,
        riboLargeEmissive: 0x881337,
        riboSmall: 0x521d38,
        riboSmallEmissive: 0x9d174d,
        polyBeadBase: 0xfecdd3,
        excitationHex: 0xfbbf24,
        emissionHex: 0xfb7185,
        emissionSecondaryHex: 0xf472b6,
        emissionCoreHex: 0xffe4e6,
        particleHexes: [0xfb7185, 0xf43f5e, 0xf472b6, 0xfda4af, 0xfecdd3],
      },
      yfp: {
        proteinName: 'YFP',
        wavelength: 'Ex: 514 nm',
        uiAccent: cssAccent || '#FBBF24',
        uiSecondary: '#FACC15',
        dnaStrandA: 0xfbbf24,
        dnaStrandB: 0xfacc15,
        baseA: 0xfcd34d,
        baseB: 0xa3e635,
        polyCore: 0xfbbf24,
        polyRing: 0xf59e0b,
        mrnaColor: 0xfde047,
        mrnaBaseColors: [0xfbbf24, 0xfacc15, 0xfcd34d, 0x4ade80],
        riboLarge: 0x423315,
        riboLargeEmissive: 0x78350f,
        riboSmall: 0x4d3b17,
        riboSmallEmissive: 0x854d0e,
        polyBeadBase: 0xfef08a,
        excitationHex: 0x34d399,
        emissionHex: 0xfbbf24,
        emissionSecondaryHex: 0xfacc15,
        emissionCoreHex: 0xfef9c3,
        particleHexes: [0xfbbf24, 0xfacc15, 0xfcd34d, 0xf59e0b, 0xfef08a],
      },
    };
    return {
      theme: 'dark',
      channel,
      ...darkChannels[channel],
      overlayBg:
        'radial-gradient(circle at 50% 45%, rgba(12, 24, 44, 0.96) 0%, rgba(6, 11, 22, 0.98) 58%, rgba(2, 4, 10, 0.995) 100%)',
    };
  }

  return {
    theme: 'light',
    channel: 'optical',
    proteinName: 'mCherry',
    wavelength: 'Em: 610 nm',
    uiAccent: '#FB7185',
    uiSecondary: cssAccent || cssPrimary || '#14B8A6',
    dnaStrandA: 0x38bdf8,
    dnaStrandB: 0x14b8a6,
    baseA: 0x2dd4bf,
    baseB: 0xfb7185,
    polyCore: 0x2dd4bf,
    polyRing: 0xf43f5e,
    mrnaColor: 0xfbbf24,
    mrnaBaseColors: [0xfb7185, 0x2dd4bf, 0xfbbf24, 0x38bdf8],
    riboLarge: 0x26384d,
    riboLargeEmissive: 0x115e59,
    riboSmall: 0x33475e,
    riboSmallEmissive: 0x881337,
    polyBeadBase: 0xfecdd3,
    excitationHex: 0x14b8a6,
    emissionHex: 0xf43f5e,
    emissionSecondaryHex: 0xec4899,
    emissionCoreHex: 0xffe4e6,
    particleHexes: [0xf43f5e, 0xfb7185, 0xf472b6, 0x2dd4bf, 0xfde047],
    overlayBg:
      'radial-gradient(circle at 50% 45%, rgba(18, 28, 42, 0.95) 0%, rgba(10, 16, 26, 0.975) 58%, rgba(4, 7, 13, 0.99) 100%)',
  };
}

function createGlowTexture(THREE) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.18)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 既存ウィジェットと共通の11本鎖 βバレル座標関数
 */
function computeBarrelPoint(strandIdx, t, strands = 11, radius = 0.86, halfH = 1.02, twist = 0.42) {
  const baseAngle = (Math.PI * 2 * strandIdx) / strands;
  const y = -halfH + t * (halfH * 2);
  const theta = baseAngle + y * twist;
  const bulge = 1 + 0.09 * Math.cos((t - 0.5) * Math.PI);
  return {
    x: Math.cos(theta) * radius * bulge,
    y,
    z: Math.sin(theta) * radius * bulge,
  };
}

/**
 * 2点間を単位円柱（高さ1, Y軸方向）で結ぶ補助関数
 */
function alignCylinderBetween(mesh, a, b, radiusScale = 1, upVec, dirVec) {
  dirVec.subVectors(b, a);
  const len = dirVec.length();
  if (len < 0.0001) {
    mesh.visible = false;
    return;
  }
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.scale.set(radiusScale, len, radiusScale);
  dirVec.multiplyScalar(1 / len);
  mesh.quaternion.setFromUnitVectors(upVec, dirVec);
}

/**
 * オーバーレイDOM構築
 */
function createOverlayDOM(palette) {
  const existing = document.getElementById('central-dogma-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'central-dogma-overlay';
  overlay.className = 'cd-intro-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute(
    'aria-label',
    isEnglishLang()
      ? 'Central Dogma fluorescent protein expression animation'
      : 'セントラルドグマによる蛍光タンパク質発現アニメーション'
  );
  overlay.style.setProperty('--cd-accent', palette.uiAccent);
  overlay.style.setProperty('--cd-secondary', palette.uiSecondary);

  overlay.innerHTML = `
    <div class="cd-intro-backdrop" style="background: ${palette.overlayBg};"></div>
    <div class="cd-intro-reticle" aria-hidden="true">
      <svg class="cd-reticle-svg" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" focusable="false">
        <circle cx="500" cy="500" r="390" fill="none" stroke="currentColor" stroke-opacity="0.11" stroke-width="1" stroke-dasharray="4 10" />
        <circle cx="500" cy="500" r="290" fill="none" stroke="currentColor" stroke-opacity="0.07" stroke-width="1" />
        <line x1="500" y1="70" x2="500" y2="112" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.2" />
        <line x1="500" y1="888" x2="500" y2="930" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.2" />
        <line x1="70" y1="500" x2="112" y2="500" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.2" />
        <line x1="888" y1="500" x2="930" y2="500" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.2" />
      </svg>
    </div>
    <div class="cd-intro-canvas-host"></div>
    <div class="cd-intro-hud" aria-live="polite">
      <div class="cd-intro-top-meta">
        <span class="cd-intro-kicker">CENTRAL DOGMA · IN SILICO EXPRESSION</span>
        <span class="cd-intro-protein-badge" data-cd-protein>${palette.proteinName} · ${palette.wavelength}</span>
      </div>
      <div class="cd-intro-bottom">
        <div class="cd-phase-card">
          <div class="cd-phase-header">
            <span class="cd-phase-dot" aria-hidden="true"></span>
            <span class="cd-phase-title" data-cd-phase>01. Transcription</span>
            <span class="cd-codon-chip" data-cd-codon hidden>AUG → Met</span>
          </div>
          <p class="cd-phase-sub" data-cd-sub>${isEnglishLang() ? PHASES[0].en : PHASES[0].jp}</p>
          <div class="cd-progress-track" aria-hidden="true">
            <div class="cd-progress-fill" data-cd-progress></div>
          </div>
        </div>
        <p class="cd-skip-hint">Triple tap to skip</p>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  return {
    overlay,
    backdrop: overlay.querySelector('.cd-intro-backdrop'),
    reticle: overlay.querySelector('.cd-intro-reticle'),
    canvasHost: overlay.querySelector('.cd-intro-canvas-host'),
    hud: overlay.querySelector('.cd-intro-hud'),
    phaseTitle: overlay.querySelector('[data-cd-phase]'),
    phaseSub: overlay.querySelector('[data-cd-sub]'),
    codonChip: overlay.querySelector('[data-cd-codon]'),
    proteinBadge: overlay.querySelector('[data-cd-protein]'),
    progressFill: overlay.querySelector('[data-cd-progress]'),
  };
}

function setScrollLocked(locked) {
  document.documentElement.classList.toggle('is-cd-intro-locked', locked);
  document.body.classList.toggle('is-cd-intro-locked', locked);
}

/**
 * 右下ウィジェットを「空のかご（外枠のみ表示・中身とラベル非表示）」状態に切替
 */
function setWidgetDockEmpty(empty) {
  document.documentElement.classList.toggle('is-gfp-awaiting-dock', empty);
  const widget = document.getElementById('gfp-widget');
  if (widget) {
    widget.classList.toggle('is-dock-empty', empty);
    if (empty) {
      widget.classList.remove('is-dock-flash');
    }
  }
  window.dispatchEvent(new CustomEvent('gfp-dock-state', { detail: { empty } }));
}

/**
 * 右下3D蛍光タンパク質ウィジェットのスクリーン中心座標と目標ワールドスケールを動的計算
 */
function getDockTargetWorld(camera, THREE) {
  const vw = window.innerWidth || 1;
  const vh = window.innerHeight || 1;
  const targetEl = document.getElementById('gfp-canvas') || document.getElementById('gfp-widget');

  let px = vw - 96;
  let py = vh - 110;
  let targetPxSize = vw <= 959 ? 41 : 95;

  if (targetEl) {
    const rect = targetEl.getBoundingClientRect();
    if (rect.width > 10 && rect.height > 10) {
      px = rect.left + rect.width * 0.5;
      py = rect.top + rect.height * 0.5;
      // main.js 側 βバレル描画高さ（1.72 * 0.38 * (3.2/3.35) ≈ 0.624）と完全同期
      targetPxSize = Math.min(rect.width, rect.height) * 0.624;
    }
  }

  const camZ = camera.position.z;
  const visH = 2 * camZ * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const visW = visH * camera.aspect;
  const ndcX = (px / vw) * 2 - 1;
  const ndcY = -(py / vh) * 2 + 1;

  const worldX = ndcX * (visW * 0.5);
  const worldY = ndcY * (visH * 0.5);
  // central-dogma.js 側 βバレル全高（ループ含む ±1.24 → 2.48 ユニット）
  const barrelWorldHeight = 2.48;
  const worldTargetHeight = (targetPxSize / vh) * visH;
  const targetScale = clamp(worldTargetHeight / barrelWorldHeight, 0.08, 0.65);

  return { x: worldX, y: worldY, scale: targetScale };
}

/**
 * メイン再生エンジン
 */
async function startCentralDogmaPlayback(options = {}) {
  if (activeController) {
    activeController.disposeNow();
    activeController = null;
  }

  // アニメーション開始前〜到着まで右下の枠内（蛍光タンパク質＆ラベル）を空にする
  setWidgetDockEmpty(true);

  if (options.scrollToTop) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const palette = readThemePalette();
  setScrollLocked(true);
  const dom = createOverlayDOM(palette);

  let disposed = false;
  let rafId = null;
  let renderer = null;
  let scene = null;
  let glowTexture = null;
  let tapTimes = [];
  let onPointerDown = null;
  let onKeyDown = null;
  let onResize = null;

  const cleanup = () => {
    if (disposed) return;
    disposed = true;

    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (onPointerDown) dom.overlay.removeEventListener('pointerdown', onPointerDown);
    if (onKeyDown) window.removeEventListener('keydown', onKeyDown);
    if (onResize) window.removeEventListener('resize', onResize);

    if (scene) {
      const disposedGeos = new Set();
      const disposedMats = new Set();
      const disposedTexs = new Set();
      scene.traverse((obj) => {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat || disposedMats.has(mat)) continue;
            disposedMats.add(mat);
            if (mat.map && !disposedTexs.has(mat.map)) {
              disposedTexs.add(mat.map);
              mat.map.dispose();
            }
            mat.dispose();
          }
        }
      });
      scene.clear();
      scene = null;
    }

    if (glowTexture) {
      glowTexture.dispose();
      glowTexture = null;
    }

    if (renderer) {
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      renderer = null;
    }

    setScrollLocked(false);
    setWidgetDockEmpty(false);
    if (dom.overlay && dom.overlay.parentNode) {
      dom.overlay.parentNode.removeChild(dom.overlay);
    }

    if (activeController && activeController.disposeNow === cleanup) {
      activeController = null;
    }
  };

  let triggerSkipFn = null;
  activeController = {
    disposeNow: cleanup,
    skip: () => {
      if (typeof triggerSkipFn === 'function') triggerSkipFn();
    },
  };

  let THREE;
  try {
    THREE = await loadThree();
  } catch (err) {
    console.warn('[CentralDogma] Three.js load failed, skipping intro:', err);
    cleanup();
    return;
  }

  if (disposed) return;

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('[CentralDogma] WebGL unavailable, skipping intro:', err);
    cleanup();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.className = 'cd-intro-canvas';
  dom.canvasHost.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);

  const syncViewportCamera = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;

    // 横幅 ~10.4 ユニットがスマホ縦画面でも見切れないよう距離・FOVを自動調整
    const fov = aspect < 0.75 ? 48 : 45;
    camera.fov = fov;
    const halfVRad = THREE.MathUtils.degToRad(fov * 0.5);
    const neededHalfW = aspect < 0.85 ? 5.15 : 5.4;
    const distForWidth = neededHalfW / (Math.tan(halfVRad) * Math.max(aspect, 0.35));
    const neededHalfH = 2.95;
    const distForHeight = neededHalfH / Math.tan(halfVRad);
    camera.position.set(0, 0, clamp(Math.max(8.2, distForWidth, distForHeight), 8.2, 22));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  syncViewportCamera();

  // ライティング
  const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.72);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
  keyLight.position.set(5, 7, 8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(palette.emissionSecondaryHex, 0.95);
  rimLight.position.set(-6, -4, 5);
  scene.add(rimLight);

  const activePointLight = new THREE.PointLight(palette.polyCore, 2.2, 14, 1.5);
  activePointLight.position.set(0, 0, 2.5);
  scene.add(activePointLight);

  glowTexture = createGlowTexture(THREE);

  // 共有ジオメトリ（省メモリ＆確実dispose）
  const unitSphereGeo = new THREE.SphereGeometry(1, 16, 14);
  const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
  const UP_VEC = new THREE.Vector3(0, 1, 0);
  const TMP_A = new THREE.Vector3();
  const TMP_B = new THREE.Vector3();
  const TMP_DIR = new THREE.Vector3();

  /* =========================================================================
     背景マイクロスコープ浮遊ボケ粒子
     ========================================================================= */
  const BG_COUNT = 85;
  const bgPos = new Float32Array(BG_COUNT * 3);
  const bgVel = new Float32Array(BG_COUNT * 3);
  const bgColors = new Float32Array(BG_COUNT * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < BG_COUNT; i++) {
    bgPos[i * 3] = (Math.random() - 0.5) * 18;
    bgPos[i * 3 + 1] = (Math.random() - 0.5) * 11;
    bgPos[i * 3 + 2] = -2 - Math.random() * 6;
    bgVel[i * 3] = (Math.random() - 0.5) * 0.14;
    bgVel[i * 3 + 1] = (Math.random() - 0.5) * 0.12;
    bgVel[i * 3 + 2] = (Math.random() - 0.5) * 0.06;
    tmpColor.setHex(palette.particleHexes[i % palette.particleHexes.length]);
    bgColors[i * 3] = tmpColor.r;
    bgColors[i * 3 + 1] = tmpColor.g;
    bgColors[i * 3 + 2] = tmpColor.b;
  }

  const bgGeo = new THREE.BufferGeometry();
  bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
  bgGeo.setAttribute('color', new THREE.BufferAttribute(bgColors, 3));
  const bgMat = new THREE.PointsMaterial({
    size: 0.24,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const bgPoints = new THREE.Points(bgGeo, bgMat);
  scene.add(bgPoints);

  /* =========================================================================
     Phase 1: DNA二重らせん ＋ RNAポリメラーゼ
     ========================================================================= */
  const dnaGroup = new THREE.Group();
  dnaGroup.rotation.set(0.16, 0, 0.12);
  scene.add(dnaGroup);

  const DNA_PAIRS = 28;
  const DNA_SPAN = 8.4;
  const DNA_RADIUS = 0.72;
  const DNA_TURNS = 2.6;

  const strandAMat = new THREE.MeshStandardMaterial({
    color: palette.dnaStrandA,
    emissive: palette.dnaStrandA,
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.18,
    transparent: true,
    opacity: 1,
  });
  const strandBMat = new THREE.MeshStandardMaterial({
    color: palette.dnaStrandB,
    emissive: palette.dnaStrandB,
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.18,
    transparent: true,
    opacity: 1,
  });
  const baseAMat = new THREE.MeshStandardMaterial({
    color: palette.baseA,
    emissive: palette.baseA,
    emissiveIntensity: 0.22,
    roughness: 0.45,
    transparent: true,
    opacity: 0.9,
  });
  const baseBMat = new THREE.MeshStandardMaterial({
    color: palette.baseB,
    emissive: palette.baseB,
    emissiveIntensity: 0.22,
    roughness: 0.45,
    transparent: true,
    opacity: 0.9,
  });

  const dnaNodes = [];
  const dnaBackboneA = [];
  const dnaBackboneB = [];

  for (let i = 0; i < DNA_PAIRS; i++) {
    const beadA = new THREE.Mesh(unitSphereGeo, strandAMat);
    beadA.scale.setScalar(0.11);
    const beadB = new THREE.Mesh(unitSphereGeo, strandBMat);
    beadB.scale.setScalar(0.11);
    const rungA = new THREE.Mesh(unitCylGeo, baseAMat);
    const rungB = new THREE.Mesh(unitCylGeo, baseBMat);
    dnaGroup.add(beadA, beadB, rungA, rungB);
    dnaNodes.push({
      beadA,
      beadB,
      rungA,
      rungB,
      posA: new THREE.Vector3(),
      posB: new THREE.Vector3(),
      xBase: -DNA_SPAN * 0.5 + (i / (DNA_PAIRS - 1)) * DNA_SPAN,
      phase: (i / (DNA_PAIRS - 1)) * Math.PI * 2 * DNA_TURNS,
    });

    if (i > 0) {
      const segA = new THREE.Mesh(unitCylGeo, strandAMat);
      const segB = new THREE.Mesh(unitCylGeo, strandBMat);
      dnaGroup.add(segA, segB);
      dnaBackboneA.push(segA);
      dnaBackboneB.push(segB);
    }
  }

  // RNAポリメラーゼ（発光コア＋二重リング＋グロー）
  const polymeraseGroup = new THREE.Group();
  const polyCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: palette.polyCore,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    transparent: true,
    opacity: 0.88,
  });
  const polyCore = new THREE.Mesh(unitSphereGeo, polyCoreMat);
  polyCore.scale.setScalar(0.32);

  const polyRingGeo1 = new THREE.TorusGeometry(0.56, 0.045, 14, 48);
  const polyRingGeo2 = new THREE.TorusGeometry(0.72, 0.032, 12, 48);
  const polyRingMat1 = new THREE.MeshStandardMaterial({
    color: palette.polyRing,
    emissive: palette.polyRing,
    emissiveIntensity: 1.25,
    roughness: 0.25,
    transparent: true,
    opacity: 0.9,
  });
  const polyRingMat2 = new THREE.MeshStandardMaterial({
    color: palette.polyCore,
    emissive: palette.polyCore,
    emissiveIntensity: 0.95,
    roughness: 0.3,
    transparent: true,
    opacity: 0.75,
  });
  const polyRing1 = new THREE.Mesh(polyRingGeo1, polyRingMat1);
  const polyRing2 = new THREE.Mesh(polyRingGeo2, polyRingMat2);
  polyRing1.rotation.y = Math.PI * 0.45;
  polyRing2.rotation.x = Math.PI * 0.35;

  const polyHaloMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: palette.polyCore,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const polyHalo = new THREE.Sprite(polyHaloMat);
  polyHalo.scale.set(2.3, 2.3, 1);

  polymeraseGroup.add(polyCore, polyRing1, polyRing2, polyHalo);
  dnaGroup.add(polymeraseGroup);

  /* =========================================================================
     Phase 1 -> 2: mRNA 1本鎖（36塩基 = 12コドン）
     ========================================================================= */
  const mrnaGroup = new THREE.Group();
  scene.add(mrnaGroup);

  const MRNA_BASES = 36;
  const mrnaBackboneMat = new THREE.MeshStandardMaterial({
    color: palette.mrnaColor,
    emissive: palette.mrnaColor,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    transparent: true,
    opacity: 1,
  });
  const mrnaBaseMats = palette.mrnaBaseColors.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        transparent: true,
        opacity: 1,
      })
  );

  const mrnaNodes = [];
  const mrnaLinks = [];
  for (let i = 0; i < MRNA_BASES; i++) {
    const bead = new THREE.Mesh(unitSphereGeo, mrnaBackboneMat);
    bead.scale.setScalar(0.082);
    const tooth = new THREE.Mesh(unitCylGeo, mrnaBaseMats[i % mrnaBaseMats.length]);
    bead.visible = false;
    tooth.visible = false;
    mrnaGroup.add(bead, tooth);
    mrnaNodes.push({ bead, tooth, pos: new THREE.Vector3(), tip: new THREE.Vector3() });

    if (i > 0) {
      const link = new THREE.Mesh(unitCylGeo, mrnaBackboneMat);
      link.visible = false;
      mrnaGroup.add(link);
      mrnaLinks.push(link);
    }
  }

  /* =========================================================================
     Phase 2: リボソーム（大小サブユニット）＋ ポリペプチド鎖（アミノ酸55個）
     ========================================================================= */
  const ribosomeGroup = new THREE.Group();
  ribosomeGroup.visible = false;
  scene.add(ribosomeGroup);

  const riboLargeMat = new THREE.MeshStandardMaterial({
    color: palette.riboLarge,
    emissive: palette.riboLargeEmissive,
    emissiveIntensity: 0.55,
    roughness: 0.36,
    metalness: 0.14,
    transparent: true,
    opacity: 0.92,
  });
  const riboSmallMat = new THREE.MeshStandardMaterial({
    color: palette.riboSmall,
    emissive: palette.riboSmallEmissive,
    emissiveIntensity: 0.55,
    roughness: 0.38,
    metalness: 0.12,
    transparent: true,
    opacity: 0.92,
  });
  const riboRingMat = new THREE.MeshStandardMaterial({
    color: palette.emissionSecondaryHex,
    emissive: palette.emissionSecondaryHex,
    emissiveIntensity: 1.1,
    roughness: 0.25,
    transparent: true,
    opacity: 0.8,
  });

  // 大サブユニット（60S風ドーム）
  const riboLargeSub = new THREE.Group();
  const riboLargeMain = new THREE.Mesh(unitSphereGeo, riboLargeMat);
  riboLargeMain.scale.set(0.76, 0.58, 0.62);
  const riboLargeLobe = new THREE.Mesh(unitSphereGeo, riboLargeMat);
  riboLargeLobe.scale.set(0.42, 0.36, 0.44);
  riboLargeLobe.position.set(0.46, 0.12, 0.08);
  const riboExitRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 10, 32), riboRingMat);
  riboExitRing.rotation.x = Math.PI * 0.5;
  riboExitRing.position.set(0, 0.54, 0);
  riboLargeSub.add(riboLargeMain, riboLargeLobe, riboExitRing);

  // 小サブユニット（40S風キャップ）
  const riboSmallSub = new THREE.Group();
  const riboSmallMain = new THREE.Mesh(unitSphereGeo, riboSmallMat);
  riboSmallMain.scale.set(0.64, 0.34, 0.52);
  const riboSmallLobe = new THREE.Mesh(unitSphereGeo, riboSmallMat);
  riboSmallLobe.scale.set(0.32, 0.24, 0.36);
  riboSmallLobe.position.set(-0.38, -0.04, 0.06);
  riboSmallSub.add(riboSmallMain, riboSmallLobe);

  const riboGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: palette.emissionSecondaryHex,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  riboGlow.scale.set(2.2, 1.8, 1);

  ribosomeGroup.add(riboLargeSub, riboSmallSub, riboGlow);

  // ポリペプチド鎖（55アミノ酸：44個が11本鎖βバレルへ、11個が中央αヘリックスへ折畳み）
  const polyGroup = new THREE.Group();
  scene.add(polyGroup);

  const AA_COUNT = 55;
  const polyBeads = [];
  const polyLinks = [];
  const polyLinkMat = new THREE.MeshStandardMaterial({
    color: palette.polyBeadBase,
    emissive: palette.emissionSecondaryHex,
    emissiveIntensity: 0.32,
    roughness: 0.35,
    transparent: true,
    opacity: 0.9,
  });

  // 各アミノ酸の「最終βバレル座標」を事前計算
  const aaFoldTargets = [];
  for (let i = 0; i < AA_COUNT; i++) {
    if (i < 44) {
      const strand = Math.floor(i / 4);
      const stepInStrand = i % 4;
      const tStrand = strand % 2 === 0 ? (stepInStrand + 0.5) / 4 : 1 - (stepInStrand + 0.5) / 4;
      const p = computeBarrelPoint(strand, tStrand);
      aaFoldTargets.push(new THREE.Vector3(p.x, p.y, p.z));
    } else {
      const hIdx = i - 44;
      const tH = hIdx / 10;
      const ang = tH * Math.PI * 2 * 2.6;
      aaFoldTargets.push(new THREE.Vector3(Math.cos(ang) * 0.22, -0.72 + tH * 1.44, Math.sin(ang) * 0.22));
    }
  }

  for (let i = 0; i < AA_COUNT; i++) {
    const isChromophore = i >= 48 && i <= 50;
    const hex = isChromophore
      ? palette.emissionHex
      : palette.particleHexes[i % palette.particleHexes.length];
    const mat = new THREE.MeshStandardMaterial({
      color: isChromophore ? 0xffffff : palette.polyBeadBase,
      emissive: hex,
      emissiveIntensity: isChromophore ? 0.85 : 0.42,
      roughness: 0.28,
      metalness: 0.14,
      transparent: true,
      opacity: 1,
    });
    const bead = new THREE.Mesh(unitSphereGeo, mat);
    bead.scale.setScalar(isChromophore ? 0.135 : 0.11);
    bead.visible = false;
    polyGroup.add(bead);
    polyBeads.push({
      mesh: bead,
      mat,
      isChromophore,
      startPos: new THREE.Vector3(),
      currentPos: new THREE.Vector3(),
      capturedFoldStart: false,
    });

    if (i > 0) {
      const link = new THREE.Mesh(unitCylGeo, polyLinkMat);
      link.visible = false;
      polyGroup.add(link);
      polyLinks.push(link);
    }
  }

  /* =========================================================================
     Phase 3 -> 4: 完成βバレル構造（11本鎖チューブ＋ターンループ＋αヘリックス＋発色団）
     ========================================================================= */
  const barrelGroup = new THREE.Group();
  barrelGroup.visible = false;
  scene.add(barrelGroup);

  const BARREL_STRANDS = 11;
  const barrelStrandMats = [];
  const barrelLoopMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: palette.emissionSecondaryHex,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.15,
    transparent: true,
    opacity: 0,
  });

  const baseUnmaturedColor = new THREE.Color(0xcbd5e1);
  const targetEmissionColor = new THREE.Color(palette.emissionHex);
  const targetSecondaryColor = new THREE.Color(palette.emissionSecondaryHex);

  for (let s = 0; s < BARREL_STRANDS; s++) {
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const p = computeBarrelPoint(s, k / 12, BARREL_STRANDS);
      pts.push(new THREE.Vector3(p.x, p.y, p.z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.088, 10, false);
    const mixColor = targetEmissionColor.clone().lerp(targetSecondaryColor, (s % 4) / 3);
    const mat = new THREE.MeshStandardMaterial({
      color: baseUnmaturedColor.clone(),
      emissive: mixColor,
      emissiveIntensity: 0.2,
      roughness: 0.24,
      metalness: 0.18,
      transparent: true,
      opacity: 0,
    });
    barrelStrandMats.push({ mat, targetColor: mixColor });
    barrelGroup.add(new THREE.Mesh(tubeGeo, mat));

    // 隣接ストランドを結ぶターンループ
    const next = (s + 1) % BARREL_STRANDS;
    const isTop = s % 2 === 0;
    const endT = isTop ? 1 : 0;
    const p0 = computeBarrelPoint(s, endT, BARREL_STRANDS);
    const p2 = computeBarrelPoint(next, endT, BARREL_STRANDS);
    const archY = isTop ? 1.24 : -1.24;
    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(p0.x, p0.y, p0.z),
      new THREE.Vector3((p0.x + p2.x) * 0.48, archY, (p0.z + p2.z) * 0.48),
      new THREE.Vector3(p2.x, p2.y, p2.z),
    ]);
    const loopGeo = new THREE.TubeGeometry(loopCurve, 12, 0.042, 8, false);
    barrelGroup.add(new THREE.Mesh(loopGeo, barrelLoopMat));
  }

  // 中央 αヘリックス
  const helixPts = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const ang = t * Math.PI * 2 * 3.5;
    helixPts.push(new THREE.Vector3(Math.cos(ang) * 0.22, -0.82 + t * 1.64, Math.sin(ang) * 0.22));
  }
  const helixGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 42, 0.062, 10, false);
  const helixMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: palette.emissionSecondaryHex,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    transparent: true,
    opacity: 0,
  });
  barrelGroup.add(new THREE.Mesh(helixGeo, helixMat));

  // 中央発色団（クロモフォア）＋発光オーラスプライト
  const chromophoreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: palette.emissionCoreHex,
    emissiveIntensity: 0.5,
    roughness: 0.1,
    transparent: true,
    opacity: 0,
  });
  const chromophoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), chromophoreMat);
  barrelGroup.add(chromophoreMesh);

  const barrelAuraMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: palette.emissionHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const barrelAura = new THREE.Sprite(barrelAuraMat);
  barrelAura.scale.set(4.0, 4.0, 1);
  barrelGroup.add(barrelAura);

  const barrelCoreSpriteMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: palette.emissionCoreHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const barrelCoreSprite = new THREE.Sprite(barrelCoreSpriteMat);
  barrelCoreSprite.scale.set(1.6, 1.6, 1);
  barrelGroup.add(barrelCoreSprite);

  /* =========================================================================
     Phase 3: 励起光ビーム＆発色団フラッシュ衝撃波リング
     ========================================================================= */
  const excitationGroup = new THREE.Group();
  excitationGroup.visible = false;
  scene.add(excitationGroup);

  const beamMat = new THREE.MeshBasicMaterial({
    color: palette.excitationHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.34, 6.2, 20, 1, true), beamMat);
  beamMesh.position.set(-2.1, 2.1, 0);
  beamMesh.rotation.z = -Math.PI * 0.25;
  excitationGroup.add(beamMesh);

  const shockRingGeo = new THREE.RingGeometry(0.82, 0.96, 64);
  const shockRingMat1 = new THREE.MeshBasicMaterial({
    color: palette.emissionHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shockRingMat2 = new THREE.MeshBasicMaterial({
    color: palette.emissionCoreHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shockRing1 = new THREE.Mesh(shockRingGeo, shockRingMat1);
  const shockRing2 = new THREE.Mesh(shockRingGeo, shockRingMat2);
  shockRing2.rotation.y = Math.PI * 0.35;
  shockRing2.rotation.x = Math.PI * 0.25;
  excitationGroup.add(shockRing1, shockRing2);

  /* =========================================================================
     動的バーストパーティクルプール（コドン弾け / 蛍光フラッシュ / ドッキング軌跡）
     ========================================================================= */
  const MAX_SPARKS = 220;
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkColors = new Float32Array(MAX_SPARKS * 3);
  const sparks = [];
  for (let i = 0; i < MAX_SPARKS; i++) {
    sparks.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, decay: 1 });
    sparkPos[i * 3 + 2] = -999;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  const sparkMat = new THREE.PointsMaterial({
    size: 0.28,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  scene.add(sparkPoints);

  let sparkCursor = 0;
  const emitSparks = (originX, originY, originZ, count, speed, hexList = palette.particleHexes) => {
    for (let k = 0; k < count; k++) {
      const idx = sparkCursor;
      const sp = sparks[idx];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = speed * (0.45 + Math.random() * 0.95);
      sp.active = true;
      sp.x = originX + (Math.random() - 0.5) * 0.18;
      sp.y = originY + (Math.random() - 0.5) * 0.18;
      sp.z = originZ + (Math.random() - 0.5) * 0.18;
      sp.vx = Math.sin(phi) * Math.cos(theta) * spd;
      sp.vy = Math.sin(phi) * Math.sin(theta) * spd;
      sp.vz = Math.cos(phi) * spd;
      sp.life = 1;
      sp.decay = 0.75 + Math.random() * 0.75;

      sparkPos[idx * 3] = sp.x;
      sparkPos[idx * 3 + 1] = sp.y;
      sparkPos[idx * 3 + 2] = sp.z;

      tmpColor.setHex(hexList[Math.floor(Math.random() * hexList.length)]);
      sparkColors[idx * 3] = tmpColor.r;
      sparkColors[idx * 3 + 1] = tmpColor.g;
      sparkColors[idx * 3 + 2] = tmpColor.b;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;
  };

  /* =========================================================================
     状態管理・スキップ（600ms以内トリプルタップ / Escape）
     ========================================================================= */
  let startTime = performance.now();
  let lastTime = startTime;
  let currentPhaseIdx = -1;
  let lastCodonIndex = -1;
  let flashTriggered = false;
  let dockEventFired = false;
  let trailAccum = 0;

  const skipState = {
    active: false,
    startWall: 0,
    startPos: new THREE.Vector3(),
    startScale: 1,
    startRotY: 0,
  };

  const setPhaseHUD = (idx) => {
    if (idx === currentPhaseIdx) return;
    currentPhaseIdx = idx;
    const p = PHASES[idx];
    if (!p) return;
    if (dom.phaseTitle) dom.phaseTitle.textContent = p.label;
    if (dom.phaseSub) dom.phaseSub.textContent = isEnglishLang() ? p.en : p.jp;
    if (dom.codonChip) dom.codonChip.hidden = idx !== 1;
    if (dom.proteinBadge) {
      dom.proteinBadge.classList.toggle('is-lit', idx >= 2);
    }
  };
  setPhaseHUD(0);

  const completeDockingHandoff = () => {
    if (dockEventFired) return;
    dockEventFired = true;
    // 到着した瞬間にアニメーション側を即非表示にし、同一フレームで右下ウィジェット中身へ切替
    barrelGroup.visible = false;
    if (renderer && renderer.domElement) {
      renderer.domElement.style.visibility = 'hidden';
    }
    setWidgetDockEmpty(false);
    window.dispatchEvent(
      new CustomEvent('gfp-dock-complete', {
        detail: {
          theme: palette.theme,
          proteinName: palette.proteinName,
          rotY: barrelGroup.rotation.y,
          rotX: barrelGroup.rotation.x,
        },
      })
    );
  };

  const setBarrelMaturedLook = (glowBoost = 0) => {
    for (const item of barrelStrandMats) {
      item.mat.color.copy(item.targetColor);
      item.mat.emissive.copy(item.targetColor);
      item.mat.emissiveIntensity = 1.25 + glowBoost * 1.4;
      item.mat.opacity = 0.94;
    }
    barrelLoopMat.color.copy(targetSecondaryColor);
    barrelLoopMat.emissive.copy(targetEmissionColor);
    barrelLoopMat.emissiveIntensity = 0.8 + glowBoost;
    barrelLoopMat.opacity = 0.8;
    helixMat.emissive.copy(targetEmissionColor);
    helixMat.emissiveIntensity = 1.45 + glowBoost * 1.4;
    helixMat.opacity = 0.96;
    chromophoreMat.emissiveIntensity = 2.4 + glowBoost * 2.2;
    chromophoreMat.opacity = 1;
    barrelAuraMat.opacity = clamp(0.68 + glowBoost * 0.32, 0, 1);
    barrelCoreSpriteMat.opacity = clamp(0.85 + glowBoost * 0.15, 0, 1);
  };

  const triggerSkip = () => {
    if (disposed || skipState.active) return;
    skipState.active = true;
    skipState.startWall = performance.now();

    // 途中フェーズなら即座に発光βバレルを表示し現在位置から右下へ急速収束
    dnaGroup.visible = false;
    mrnaGroup.visible = false;
    ribosomeGroup.visible = false;
    polyGroup.visible = false;
    excitationGroup.visible = false;

    if (!barrelGroup.visible) {
      barrelGroup.visible = true;
      barrelGroup.position.set(0, 0, 0);
      barrelGroup.scale.setScalar(0.85);
    }
    setBarrelMaturedLook(0.75);
    skipState.startPos.copy(barrelGroup.position);
    skipState.startScale = barrelGroup.scale.x;
    skipState.startRotY = barrelGroup.rotation.y;
    setPhaseHUD(3);
    emitSparks(barrelGroup.position.x, barrelGroup.position.y, 0, 28, 3.2);
  };
  triggerSkipFn = triggerSkip;

  onPointerDown = (event) => {
    if (skipState.active || event.isPrimary === false) return;
    const now = performance.now();
    tapTimes.push(now);
    tapTimes = tapTimes.filter((ts) => now - ts <= 600);
    if (tapTimes.length >= 3) {
      tapTimes = [];
      triggerSkip();
    }
  };

  onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      triggerSkip();
    }
  };

  onResize = () => {
    if (!disposed) syncViewportCamera();
  };

  dom.overlay.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize, { passive: true });

  /* =========================================================================
     メインアニメーションループ（requestAnimationFrame）
     ========================================================================= */
  const animate = (now) => {
    if (disposed) return;

    const dt = clamp((now - lastTime) * 0.001, 0.001, 0.05);
    lastTime = now;
    const t = (now - startTime) * 0.001;

    // 背景ボケ粒子のゆるやかな浮遊
    for (let i = 0; i < BG_COUNT; i++) {
      bgPos[i * 3] += bgVel[i * 3] * dt;
      bgPos[i * 3 + 1] += bgVel[i * 3 + 1] * dt;
      if (bgPos[i * 3] > 9) bgPos[i * 3] = -9;
      if (bgPos[i * 3] < -9) bgPos[i * 3] = 9;
      if (bgPos[i * 3 + 1] > 5.5) bgPos[i * 3 + 1] = -5.5;
      if (bgPos[i * 3 + 1] < -5.5) bgPos[i * 3 + 1] = 5.5;
    }
    bgGeo.attributes.position.needsUpdate = true;

    // バーストパーティクル更新
    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = sparks[i];
      if (!sp.active) continue;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      sp.vx *= 0.96;
      sp.vy *= 0.96;
      sp.vz *= 0.96;
      sp.life -= sp.decay * dt;
      if (sp.life <= 0) {
        sp.active = false;
        sparkPos[i * 3 + 2] = -999;
      } else {
        sparkPos[i * 3] = sp.x;
        sparkPos[i * 3 + 1] = sp.y;
        sparkPos[i * 3 + 2] = sp.z;
      }
    }
    sparkGeo.attributes.position.needsUpdate = true;

    /* -----------------------------------------------------------------------
       スキップ急速着地モード（約0.4秒で右下ウィジェットへ収束）
       ----------------------------------------------------------------------- */
    if (skipState.active) {
      const skElapsed = (now - skipState.startWall) * 0.001;
      const p = clamp(skElapsed / SKIP_DURATION, 0, 1);
      const e = easeOutCubic(p);
      const dock = getDockTargetWorld(camera, THREE);

      const ctrlX = lerp(skipState.startPos.x, dock.x, 0.55);
      const ctrlY = Math.max(skipState.startPos.y, dock.y) + 0.45;
      const inv = 1 - e;
      barrelGroup.position.set(
        inv * inv * skipState.startPos.x + 2 * inv * e * ctrlX + e * e * dock.x,
        inv * inv * skipState.startPos.y + 2 * inv * e * ctrlY + e * e * dock.y,
        0
      );
      barrelGroup.scale.setScalar(lerp(skipState.startScale, dock.scale, e));
      barrelGroup.rotation.y = skipState.startRotY + e * Math.PI * 2.2;
      barrelGroup.rotation.x = lerp(0.22, 0.28, e);

      const fadeOutBg = 1 - smoothstep(0.02, 0.68, p);
      if (dom.backdrop) dom.backdrop.style.opacity = fadeOutBg.toFixed(3);
      if (dom.reticle) dom.reticle.style.opacity = fadeOutBg.toFixed(3);
      if (dom.hud) dom.hud.style.opacity = (1 - smoothstep(0.0, 0.45, p)).toFixed(3);
      bgMat.opacity = 0.42 * fadeOutBg;
      barrelAuraMat.opacity = lerp(0.9, 0.24, smoothstep(0.55, 1.0, p));

      if (p >= 1) {
        completeDockingHandoff();
        cleanup();
        return;
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
      return;
    }

    /* -----------------------------------------------------------------------
       通常タイムライン（0.0s -> 10.0s）
       ----------------------------------------------------------------------- */
    if (dom.progressFill) {
      dom.progressFill.style.transform = `scaleX(${clamp(t / TOTAL_DURATION, 0, 1).toFixed(4)})`;
    }

    if (t < 2.5) setPhaseHUD(0);
    else if (t < 5.0) setPhaseHUD(1);
    else if (t < 7.8) setPhaseHUD(2);
    else setPhaseHUD(3);

    /* =======================================================================
       PHASE 1: 0.0s – 2.5s｜転写（Transcription）+ DNAフェードアウト（2.5–3.2s）
       ======================================================================= */
    if (t < 3.25) {
      dnaGroup.visible = true;
      const enterP = easeOutCubic(clamp(t / 0.5, 0, 1));
      const exitP = smoothstep(2.45, 3.18, t);
      const dnaAlpha = enterP * (1 - exitP);

      dnaGroup.scale.setScalar(lerp(0.72, 1.0, enterP) * lerp(1.0, 0.82, exitP));
      dnaGroup.position.set(0, lerp(0.15, 0.85, exitP), lerp(-1.2, 0, enterP) - exitP * 3.6);

      strandAMat.opacity = dnaAlpha;
      strandBMat.opacity = dnaAlpha;
      baseAMat.opacity = dnaAlpha * 0.9;
      baseBMat.opacity = dnaAlpha * 0.9;

      // RNAポリメラーゼ通過位置（-4.1 -> +4.1）
      const polyProgress = clamp((t - 0.12) / 2.32, 0, 1);
      const polyX = lerp(-4.1, 4.1, easeInOutCubic(polyProgress));
      const polyFade = enterP * (1 - smoothstep(2.35, 2.75, t));

      polymeraseGroup.visible = polyFade > 0.01;
      polymeraseGroup.position.set(polyX, 0, 0);
      polymeraseGroup.scale.setScalar(lerp(0.35, 1.0, clamp(t / 0.35, 0, 1)) * (1 - smoothstep(2.4, 2.75, t)));
      polyRing1.rotation.z += dt * 3.4;
      polyRing2.rotation.y -= dt * 2.8;
      polyCoreMat.opacity = polyFade * 0.9;
      polyRingMat1.opacity = polyFade * 0.92;
      polyRingMat2.opacity = polyFade * 0.78;
      polyHaloMat.opacity = polyFade * 0.78;

      if (t < 2.5) {
        activePointLight.color.setHex(palette.polyCore);
        activePointLight.intensity = 2.4 * polyFade;
        activePointLight.position.set(polyX, 0.2, 2.2);
      }

      const spinAngle = t * 1.45;
      for (let i = 0; i < DNA_PAIRS; i++) {
        const node = dnaNodes[i];
        const distFromPoly = node.xBase - polyX;
        const bubble = Math.exp(-(distFromPoly * distFromPoly) / 0.85) * (1 - exitP);
        const angle = node.phase + spinAngle;
        const r = DNA_RADIUS * (1 + bubble * 0.95);
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        node.posA.set(node.xBase, cosA * r, sinA * r);
        node.posB.set(node.xBase, -cosA * r, -sinA * r);
        node.beadA.position.copy(node.posA);
        node.beadB.position.copy(node.posB);

        // 塩基対の棒（転写バブル通過中は中央で開裂）
        const splitGap = bubble * 0.42;
        TMP_A.copy(node.posA).lerp(node.posB, 0.5 - splitGap);
        TMP_B.copy(node.posB).lerp(node.posA, 0.5 - splitGap);
        node.rungA.visible = dnaAlpha > 0.02;
        node.rungB.visible = dnaAlpha > 0.02;
        alignCylinderBetween(node.rungA, node.posA, TMP_A, 0.036, UP_VEC, TMP_DIR);
        alignCylinderBetween(node.rungB, node.posB, TMP_B, 0.036, UP_VEC, TMP_DIR);

        if (i > 0) {
          const prev = dnaNodes[i - 1];
          dnaBackboneA[i - 1].visible = dnaAlpha > 0.02;
          dnaBackboneB[i - 1].visible = dnaAlpha > 0.02;
          alignCylinderBetween(dnaBackboneA[i - 1], prev.posA, node.posA, 0.052, UP_VEC, TMP_DIR);
          alignCylinderBetween(dnaBackboneB[i - 1], prev.posB, node.posB, 0.052, UP_VEC, TMP_DIR);
        }
      }
    } else {
      dnaGroup.visible = false;
    }

    /* =======================================================================
       mRNA生成（0.2s–2.5s）→ 翻訳トラックへ整形（2.5s–5.0s）→ フェードアウト（5.0s–5.55s）
       ======================================================================= */
    if (t >= 0.18 && t < 5.6) {
      mrnaGroup.visible = true;
      const synthProgress = clamp((t - 0.18) / 2.28, 0, 1);
      const visibleBases = Math.floor(synthProgress * MRNA_BASES);
      const morphToTrack = smoothstep(2.4, 3.05, t);
      const mrnaExit = smoothstep(5.0, 5.55, t);
      const mrnaAlpha = 1 - mrnaExit;

      mrnaBackboneMat.opacity = mrnaAlpha;
      for (const m of mrnaBaseMats) m.opacity = mrnaAlpha;

      const polyProgress = clamp((t - 0.12) / 2.32, 0, 1);
      const polyX = lerp(-4.1, 4.1, easeInOutCubic(polyProgress));

      for (let i = 0; i < MRNA_BASES; i++) {
        const node = mrnaNodes[i];
        const shown = i < visibleBases && mrnaAlpha > 0.02;
        node.bead.visible = shown;
        node.tooth.visible = shown;
        if (!shown) {
          if (i > 0) mrnaLinks[i - 1].visible = false;
          continue;
        }

        const frac = i / (MRNA_BASES - 1);
        // Phase 1: ポリメラーゼ後方へ伸びる波打つ1本鎖
        const tailOffset = (visibleBases - 1 - i) * 0.205;
        const p1x = polyX - 0.15 - tailOffset * 0.92;
        const p1y = -0.35 - Math.min(tailOffset * 0.24, 0.95) + Math.sin(i * 0.55 - t * 4.2) * 0.18;
        const p1z = 0.55 + Math.cos(i * 0.45 - t * 3.0) * 0.22;

        // Phase 2: 翻訳トラック（中央やや下の緩やかな弧）
        const p2x = lerp(-3.65, 3.65, frac);
        const p2y = -0.92 + Math.cos((frac - 0.5) * Math.PI) * 0.14 - mrnaExit * 1.4 + Math.sin(i * 0.4 + t * 2.4) * 0.03;
        const p2z = Math.sin(frac * Math.PI * 2) * 0.08 - mrnaExit * 1.2;

        node.pos.set(lerp(p1x, p2x, morphToTrack), lerp(p1y, p2y, morphToTrack), lerp(p1z, p2z, morphToTrack));
        node.bead.position.copy(node.pos);

        // 塩基の突起（上向きにコドン表示）
        node.tip.set(node.pos.x, node.pos.y + 0.21, node.pos.z);
        alignCylinderBetween(node.tooth, node.pos, node.tip, 0.034, UP_VEC, TMP_DIR);

        if (i > 0 && i - 1 < visibleBases - 1) {
          const prev = mrnaNodes[i - 1];
          mrnaLinks[i - 1].visible = true;
          alignCylinderBetween(mrnaLinks[i - 1], prev.pos, node.pos, 0.044, UP_VEC, TMP_DIR);
        } else if (i > 0) {
          mrnaLinks[i - 1].visible = false;
        }
      }
    } else {
      mrnaGroup.visible = false;
    }

    /* =======================================================================
       PHASE 2: 2.5s – 5.0s｜翻訳（リボソーム結合＆スライド ＋ ポリペプチド鎖伸長）
       ======================================================================= */
    const transProgress = clamp((t - 2.88) / 2.08, 0, 1);

    if (t >= 2.48 && t < 5.58) {
      ribosomeGroup.visible = true;
      const clampP = easeOutCubic(clamp((t - 2.52) / 0.42, 0, 1));
      const riboExit = smoothstep(5.0, 5.52, t);
      const riboAlpha = clampP * (1 - riboExit);

      riboLargeMat.opacity = riboAlpha * 0.92;
      riboSmallMat.opacity = riboAlpha * 0.92;
      riboRingMat.opacity = riboAlpha * 0.85;
      riboGlow.material.opacity = riboAlpha * 0.55;

      // リボソーム位置：左端の開始コドン AUG から右端の終止コドン UAA へスライド
      const riboX = lerp(-3.35, 3.35, easeInOutCubic(transProgress));
      const riboY = -0.82 - riboExit * 1.45;
      const codonPulse = Math.sin(transProgress * 12 * Math.PI * 2) * 0.035;
      ribosomeGroup.position.set(riboX, riboY + codonPulse, 0.05 - riboExit * 1.1);
      ribosomeGroup.rotation.y = Math.sin(t * 2.2) * 0.14;

      // 大小サブユニットの挟み込み＆離脱モーション
      const sep = (1 - clampP) * 0.95 + riboExit * 1.15;
      riboLargeSub.position.set(0, 0.44 + sep, 0);
      riboSmallSub.position.set(0, -0.34 - sep * 0.8, 0);

      if (t >= 2.5 && t < 5.05) {
        activePointLight.color.setHex(palette.emissionSecondaryHex);
        activePointLight.intensity = 2.6 * riboAlpha;
        activePointLight.position.set(riboX, riboY + 0.6, 2.2);
      }

      // コドン通過ごとのパーティクル弾け＆HUDコドン表示更新
      const codonIdx = Math.min(CODON_TABLE.length - 1, Math.floor(transProgress * CODON_TABLE.length));
      if (t >= 2.88 && t <= 5.02 && codonIdx !== lastCodonIndex) {
        lastCodonIndex = codonIdx;
        const entry = CODON_TABLE[codonIdx];
        if (dom.codonChip && entry) {
          dom.codonChip.textContent = `${entry.codon} → ${entry.aa}`;
        }
        emitSparks(riboX, riboY + 0.35, 0.2, 9, 2.3);
      }
    } else {
      ribosomeGroup.visible = false;
    }

    /* =======================================================================
       ポリペプチド鎖の伸長（2.88s–5.0s）→ 渦巻きフォールディング（5.0s–6.65s）
       ======================================================================= */
    if (t >= 2.88 && t < 6.72) {
      polyGroup.visible = true;
      const synthesizedCount = t < 5.0 ? Math.max(1, Math.floor(transProgress * AA_COUNT)) : AA_COUNT;
      const foldP = smoothstep(5.0, 6.55, t);
      const foldEase = easeInOutCubic(foldP);
      const beadBlendOut = smoothstep(6.05, 6.68, t);

      const riboX = lerp(-3.35, 3.35, easeInOutCubic(transProgress));
      const riboExitY = -0.22;

      polyLinkMat.opacity = (1 - beadBlendOut) * 0.85;

      for (let i = 0; i < AA_COUNT; i++) {
        const item = polyBeads[i];
        const visible = i < synthesizedCount && beadBlendOut < 0.99;
        item.mesh.visible = visible;
        if (!visible) {
          if (i > 0) polyLinks[i - 1].visible = false;
          continue;
        }

        if (t < 5.0) {
          // 翻訳中：古いアミノ酸ほどリボソーム出口から上方へ押し出され、立体的にコイル状にたなびく
          const age = synthesizedCount - 1 - i;
          const coilAngle = age * 0.44 + t * 1.4;
          const coilR = 0.24 + Math.min(age * 0.028, 0.95);
          const x = riboX - age * 0.068 + Math.cos(coilAngle) * coilR * 0.65;
          const y = riboExitY + age * 0.056 + Math.sin(age * 0.32 + t * 2.0) * 0.14;
          const z = Math.sin(coilAngle) * coilR * 0.72;
          item.currentPos.set(x, y, z);
          item.capturedFoldStart = false;
        } else {
          // フォールディング開始時点の座標をキャプチャし、渦巻きながらβバレルへ折りたたみ
          if (!item.capturedFoldStart) {
            item.startPos.copy(item.currentPos);
            item.capturedFoldStart = true;
          }
          const target = aaFoldTargets[i];
          const delay = (i / AA_COUNT) * 0.22;
          const localP = clamp((foldP - delay) / (1 - delay), 0, 1);
          const e = easeInOutCubic(localP);

          const bx = lerp(item.startPos.x, target.x, e);
          const by = lerp(item.startPos.y, target.y, e);
          const bz = lerp(item.startPos.z, target.z, e);

          // 渦巻きスワール成分（途中でダイナミックに旋回して収束）
          const swirlAngle = Math.sin(localP * Math.PI) * (3.2 + (i % 5) * 0.22);
          const cosS = Math.cos(swirlAngle);
          const sinS = Math.sin(swirlAngle);
          item.currentPos.set(bx * cosS - bz * sinS, by, bx * sinS + bz * cosS);
        }

        item.mesh.position.copy(item.currentPos);
        const baseScale = item.isChromophore ? 0.135 : 0.11;
        item.mesh.scale.setScalar(baseScale * (1 - beadBlendOut * 0.55));
        item.mat.opacity = 1 - beadBlendOut;
        item.mat.emissiveIntensity = (item.isChromophore ? 0.95 : 0.45) + foldEase * 0.65;

        if (i > 0 && polyBeads[i - 1].mesh.visible) {
          polyLinks[i - 1].visible = beadBlendOut < 0.96;
          alignCylinderBetween(
            polyLinks[i - 1],
            polyBeads[i - 1].currentPos,
            item.currentPos,
            0.036 * (1 - beadBlendOut * 0.5),
            UP_VEC,
            TMP_DIR
          );
        }
      }

      // フォールディング中のグループ回転＆傾きを完成βバレルと一致させてシームレスに融合
      if (t >= 5.0) {
        const tiltP = smoothstep(5.0, 5.85, t);
        polyGroup.rotation.y = (t - 5.0) * 1.55;
        polyGroup.rotation.x = lerp(0, 0.24 + Math.sin(t * 1.8) * 0.08, tiltP);
        polyGroup.position.y = lerp(0, Math.sin(t * 2.5) * 0.06, tiltP);
      } else {
        polyGroup.rotation.set(0, 0, 0);
        polyGroup.position.set(0, 0, 0);
      }
    } else {
      polyGroup.visible = false;
    }

    /* =======================================================================
       PHASE 3: 5.8s – 7.8s｜βバレル顕現 ＋ 励起光照射 ＋ 蛍光発色団フラッシュ
       ======================================================================= */
    if (t >= 5.8) {
      barrelGroup.visible = true;
      const barrelAppear = smoothstep(5.85, 6.62, t);
      const matureP = smoothstep(6.78, 7.12, t);
      const flashSpike = t >= 6.82 ? Math.exp(-Math.pow((t - 6.92) / 0.24, 2)) : 0;

      // 励起光ビーム＆衝撃波リング（6.45s – 7.55s）
      if (t >= 6.42 && t < 7.65) {
        excitationGroup.visible = true;
        const beamIn = smoothstep(6.42, 6.72, t);
        const beamOut = 1 - smoothstep(6.88, 7.18, t);
        beamMat.opacity = beamIn * beamOut * 0.72;
        beamMesh.scale.set(1 + flashSpike * 0.35, 1, 1 + flashSpike * 0.35);

        const ringP = clamp((t - 6.84) / 0.78, 0, 1);
        const ringEase = easeOutCubic(ringP);
        shockRing1.scale.setScalar(0.35 + ringEase * 4.4);
        shockRingMat1.opacity = (1 - ringP) * (ringP > 0 ? 0.85 : 0);
        shockRing2.scale.setScalar(0.25 + ringEase * 3.5);
        shockRingMat2.opacity = (1 - ringP) * (ringP > 0 ? 0.65 : 0);
      } else {
        excitationGroup.visible = false;
      }

      // 発色団点火の瞬間に光のパーティクル大放出！
      if (!flashTriggered && t >= 6.85) {
        flashTriggered = true;
        emitSparks(0, 0, 0, 125, 4.4);
      }

      // βバレルの質感（未成熟パール調 → テーマ連動の鮮やか蛍光色へフラッシュ）
      for (const item of barrelStrandMats) {
        item.mat.color.copy(baseUnmaturedColor).lerp(item.targetColor, matureP);
        item.mat.emissive.copy(item.targetColor);
        item.mat.emissiveIntensity = lerp(0.18, 1.28, matureP) + flashSpike * 1.9;
        item.mat.opacity = barrelAppear * 0.94;
      }
      barrelLoopMat.color.copy(baseUnmaturedColor).lerp(targetSecondaryColor, matureP);
      barrelLoopMat.emissive.copy(targetEmissionColor);
      barrelLoopMat.emissiveIntensity = lerp(0.15, 0.82, matureP) + flashSpike * 1.3;
      barrelLoopMat.opacity = barrelAppear * 0.78;

      helixMat.emissive.copy(targetEmissionColor);
      helixMat.emissiveIntensity = lerp(0.35, 1.45, matureP) + flashSpike * 1.8;
      helixMat.opacity = barrelAppear * 0.95;

      chromophoreMat.emissiveIntensity = lerp(0.45, 2.3, matureP) + flashSpike * 3.0;
      chromophoreMat.opacity = barrelAppear;
      chromophoreMesh.rotation.y = t * 2.6;
      chromophoreMesh.rotation.x = t * 1.8;

      barrelAuraMat.opacity = matureP * 0.62 + flashSpike * 0.38;
      const auraS = 3.4 + matureP * 0.8 + flashSpike * 2.2;
      barrelAura.scale.set(auraS, auraS, 1);

      barrelCoreSpriteMat.opacity = matureP * 0.8 + flashSpike * 0.2;
      const coreS = 1.15 + matureP * 0.55 + flashSpike * 1.5;
      barrelCoreSprite.scale.set(coreS, coreS, 1);

      activePointLight.color.setHex(t < 6.82 ? palette.excitationHex : palette.emissionHex);
      activePointLight.intensity = 2.0 + matureP * 2.2 + flashSpike * 4.5;
      activePointLight.position.set(barrelGroup.position.x, barrelGroup.position.y, 2.6);

      /* =====================================================================
         PHASE 4: 7.8s – 10.0s｜右下ウィジェットへの着地（Docking）
         ===================================================================== */
      if (t < 7.8) {
        barrelGroup.position.set(0, Math.sin(t * 2.5) * 0.06, 0);
        const popScale = 1 + flashSpike * 0.14;
        barrelGroup.scale.setScalar(lerp(0.92, 1.0, barrelAppear) * popScale);
        barrelGroup.rotation.y = (t - 5.0) * 1.55 + matureP * 0.8;
        barrelGroup.rotation.x = 0.24 + Math.sin(t * 1.8) * 0.08;
      } else {
        const dockDuration = 1.75;
        const dockP = clamp((t - 7.8) / dockDuration, 0, 1);
        const e = easeInOutCubic(dockP);
        const dock = getDockTargetWorld(camera, THREE);

        // 優雅な二次ベジェ曲線で画面中央から右下の「空のかご」座標へ着地
        const ctrlX = dock.x * 0.35;
        const ctrlY = Math.max(0.55, dock.y + 1.25);
        const inv = 1 - e;
        const px = 2 * inv * e * ctrlX + e * e * dock.x;
        const py = 2 * inv * e * ctrlY + e * e * dock.y;

        barrelGroup.position.set(px, py, 0);
        barrelGroup.scale.setScalar(lerp(1.0, dock.scale, e));
        barrelGroup.rotation.y = (7.8 - 5.0) * 1.55 + 0.8 + e * Math.PI * 3.0;
        barrelGroup.rotation.x = lerp(0.24, 0.28, e);

        // 到着直前にオーラを枠内サイズへすっきり収束
        const auraTuck = lerp(1.0, 0.28, smoothstep(0.62, 1.0, dockP));
        barrelAuraMat.opacity *= auraTuck;

        // 飛行中の光の軌跡パーティクル
        trailAccum += dt;
        if (dockP < 0.88 && trailAccum >= 0.032) {
          trailAccum = 0;
          emitSparks(px, py, 0, 2, 0.85);
        }

        // オーバーレイ背景＆HUDを到着前に透明化し、右下の「空のかご」へ収まる様子を見せる
        const bgFade = 1 - smoothstep(7.85, 8.95, t);
        const hudFade = 1 - smoothstep(7.8, 8.55, t);
        if (dom.backdrop) dom.backdrop.style.opacity = bgFade.toFixed(3);
        if (dom.reticle) dom.reticle.style.opacity = bgFade.toFixed(3);
        if (dom.hud) dom.hud.style.opacity = hudFade.toFixed(3);
        bgMat.opacity = 0.42 * bgFade;

        // 枠内にぴったり到着したフレームで即座に差し替え（二重表示・チラつきなし）
        if (dockP >= 1) {
          completeDockingHandoff();
          cleanup();
          return;
        }
      }
    }

    renderer.render(scene, camera);

    if (t >= TOTAL_DURATION) {
      completeDockingHandoff();
      cleanup();
      return;
    }

    rafId = window.requestAnimationFrame(animate);
  };

  rafId = window.requestAnimationFrame(animate);
}

/**
 * 公開API（index.html / lab.html 等から再利用可能）
 */
const CentralDogmaIntro = {
  play(options = {}) {
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch (_) {}
    return startCentralDogmaPlayback(options);
  },
  skip() {
    if (activeController) activeController.skip();
  },
  stop() {
    if (activeController) activeController.disposeNow();
  },
  isPlaying() {
    return activeController !== null;
  },
  hasPlayedInSession() {
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch (_) {
      return false;
    }
  },
  initAutoPlay() {
    if (isReducedMotion() || this.hasPlayedInSession()) {
      setWidgetDockEmpty(false);
      return;
    }
    this.play({ scrollToTop: false });
  },
};

window.CentralDogmaIntro = CentralDogmaIntro;

// index.html 用：フッター再再生ボタンのバインドと初回アクセス自動再生
function bootstrapCentralDogma() {
  const replayBtn = document.getElementById('replay-central-dogma-btn');
  if (replayBtn) {
    replayBtn.addEventListener('click', () => {
      CentralDogmaIntro.play({ scrollToTop: true });
    });
  }

  // data-central-dogma-autoplay 属性があるページ（index.html）でのみ自動再生
  if (document.body && document.body.hasAttribute('data-central-dogma-autoplay')) {
    CentralDogmaIntro.initAutoPlay();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapCentralDogma, { once: true });
} else {
  bootstrapCentralDogma();
}

export { CentralDogmaIntro };
