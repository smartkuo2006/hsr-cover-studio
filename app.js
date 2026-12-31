(() => {
  const W = 1920;
  const H = 1080;

  const canvas = document.getElementById('coverCanvas');
  const ctx = canvas.getContext('2d');
  const miniCanvas = document.getElementById('miniCanvas');
  const miniCtx = miniCanvas.getContext('2d');

  // State
  let allFolders = [];
  let flatAssets = [];
  let activeCategory = '全部';
  let searchQuery = '';
  let currentTemplate = 'zeroT'; // 'zeroT' | 'split' | 'guide'
  let safeZoneMode = 'none'; // 'none' | 'bilibili' | 'youtube'
  let activeFont = 'Noto Sans TC';
  let activeSlotKey = 'hero';

  function fontStack(weight, sizePx, fallback = '"Noto Sans TC", "Microsoft JhengHei", sans-serif') {
    return `${weight} ${sizePx}px "${activeFont}", ${fallback}`;
  }

  const imageCache = new Map();

  function makeLayer(url = '', scale = 1, x = 0, y = 0) {
    return { url, scale, x, y, flipX: false, brightness: 100, saturation: 100, label: '' };
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  const state = {
    zeroT: {
      hero: makeLayer('', 1.25, -40, 40),
      boss: makeLayer('', 1.1, 180, -30),
      bossOpacity: 0.34,
      bossBlur: 2,
      showEnDecor: true,
      showSquad: true,
      enBig: 'HIMEKO',
      enSub: 'Himeko nova',
      enFooter: 'HONKAI STAR RAIL',
      line1Big: '1',
      line1Main: '金',
      line1Sub: '+0楊',
      line2Text: '無凹 0T',
      modeLine1: '混沌回憶',
      modeLine2: '漆黑殘響',
      modeVer: 'ver4.7',
      bossName: '天譴之矛',
      mainTextScale: 1.0,
      bossFontSize: 132,
      themeColor: '#6b1020',
      themeAccent: '#b81d38',
      textTopColor: '#9e1b32',
      textBotColor: '#3d0812',
      bgTint: '#d8b4a0',
      squad: [
        { layer: makeLayer('', 1.6, 0, 80), badge: '00', name: '角色1' },
        { layer: makeLayer('', 1.6, 0, 80), badge: '00', name: '角色2' },
        { layer: makeLayer('', 1.6, 0, 80), badge: '60', name: '角色3' },
        { layer: makeLayer('', 1.6, 0, 80), badge: '60', name: '角色4' },
      ],
    },
    split: {
      panelCount: 3,
      diagonal: false,
      topTitle: '4.7星啟混沌',
      topColor1: '#1d4ed8',
      topColor2: '#0f2d7a',
      topStroke: '#ffffff',
      topSize: 126,
      captionColor: '#ffe033',
      captionSize: 78,
      stripOpacity: 0.72,
      panels: [
        { layer: makeLayer('', 1.15, 0, 40), caption: '2+1 黃泉' },
        { layer: makeLayer('', 1.15, 0, 40), caption: '0+1 景元' },
        { layer: makeLayer('', 1.15, 0, 40), caption: '1+1 緋英' },
        { layer: makeLayer('', 1.15, 0, 40), caption: '0+1 艾蓮' },
      ],
    },
    guide: {
      hero: makeLayer('', 1.08, -220, 40),
      lc: makeLayer('', 1.0, 0, 0),
      showLc: true,
      badgeText: '4.8 深度評測',
      line1: '必抽嗎？',
      line2: '0+1 實測解析',
      subTag: '光錐對比 · 配隊推薦 · 抽取建議',
      bgColor1: '#0f172a',
      bgColor2: '#1e3a5f',
      accentColor: '#38bdf8',
      line1Color: '#fde047',
      line2Color: '#ffffff',
    },
    vs: {
      left: makeLayer('', 1.15, -40, 40),
      right: makeLayer('', 1.15, 40, 40),
      topTitle: '4.8 抽誰最划算？',
      centerBadge: 'VS',
      leftLabel: '0+1 艾蓮',
      rightLabel: '0+1 耀嘉音',
      leftTint: '#1d4ed8',
      rightTint: '#be123c',
      slashColor: '#fde047',
      topColor1: '#ffffff',
      topColor2: '#e2e8f0',
      topStroke: '#0f172a',
      labelColor: '#fde047',
    },
    fx: {
      vignette: 0.25,
      sparkles: false,
      speedLines: false,
      stickerEnabled: false,
      stickerText: '0T 速通',
      stickerBg: '#e11d48',
      stickerFg: '#ffffff',
      stickerX: 210,
      stickerY: 105,
      stickerScale: 1.0,
      stickerRot: -6,
    },
  };

  const STICKER_PRESETS = [
    { text: '0T 速通', bg: '#e11d48', fg: '#ffffff' },
    { text: '滿星通關', bg: '#d97706', fg: '#111111' },
    { text: '全網首發', bg: '#dc2626', fg: '#fef08a' },
    { text: '0+0 平民', bg: '#059669', fg: '#ffffff' },
    { text: '0+1 實測', bg: '#2563eb', fg: '#ffffff' },
    { text: '2+1 頂配', bg: '#7c3aed', fg: '#ffffff' },
    { text: '6+5 滿命', bg: '#ca8a04', fg: '#111111' },
    { text: '必抽？', bg: '#facc15', fg: '#111111' },
    { text: '無凹一把過', bg: '#be123c', fg: '#ffffff' },
    { text: '逆屬性', bg: '#4f46e5', fg: '#ffffff' },
    { text: '異相仲裁', bg: '#9333ea', fg: '#fef08a' },
    { text: '混沌 12 層', bg: '#0f172a', fg: '#38bdf8' },
  ];

  // Deterministic cosmic starlight points (consistent between preview and export)
  const SPARKLE_POINTS = Array.from({ length: 42 }, (_, i) => {
    const seed = (i + 1) * 9301 + 49297;
    const r1 = ((seed * 13) % 1000) / 1000;
    const r2 = ((seed * 29) % 1000) / 1000;
    const r3 = ((seed * 47) % 1000) / 1000;
    return { x: Math.round(r1 * W), y: Math.round(r2 * H), size: 6 + r3 * 16, alpha: 0.35 + r3 * 0.55 };
  });

  const ZEROT_PRESETS = [
    { name: '緋紅姬子', themeColor: '#6b1020', themeAccent: '#b81d38', textTopColor: '#b91c1c', textBotColor: '#3d0812', bgTint: '#d8b4a0' },
    { name: '暗紫黃泉', themeColor: '#2d114d', themeAccent: '#7c3aed', textTopColor: '#9333ea', textBotColor: '#1e0a36', bgTint: '#b8a8d8' },
    { name: '鎏金景元', themeColor: '#5c3c09', themeAccent: '#d97706', textTopColor: '#f59e0b', textBotColor: '#451a03', bgTint: '#e5cfa0' },
    { name: '翠火流螢', themeColor: '#0e4738', themeAccent: '#10b981', textTopColor: '#059669', textBotColor: '#063326', bgTint: '#a7d9c9' },
    { name: '極寒冰藍', themeColor: '#0f2c59', themeAccent: '#2563eb', textTopColor: '#3b82f6', textBotColor: '#0c1f40', bgTint: '#a8c6e8' },
    { name: '黑金典雅', themeColor: '#1f1c18', themeAccent: '#ca8a04', textTopColor: '#facc15', textBotColor: '#713f12', bgTint: '#c9bfa8' },
    { name: '緋櫻緋英', themeColor: '#6b1839', themeAccent: '#ec4899', textTopColor: '#f472b6', textBotColor: '#500724', bgTint: '#f0c4d8' },
    { name: '霓虹阿哈', themeColor: '#4a044e', themeAccent: '#e11d48', textTopColor: '#f43f5e', textBotColor: '#4c0519', bgTint: '#e9b8d4' },
    { name: '銀狼賽博', themeColor: '#1e1b4b', themeAccent: '#06b6d4', textTopColor: '#22d3ee', textBotColor: '#1e1b4b', bgTint: '#a5b4fc' },
    { name: '星藍知更鳥', themeColor: '#172554', themeAccent: '#38bdf8', textTopColor: '#0284c7', textBotColor: '#0c4a6e', bgTint: '#bae6fd' },
    { name: '熾焰萬敵', themeColor: '#7c2d12', themeAccent: '#ea580c', textTopColor: '#f97316', textBotColor: '#431407', bgTint: '#fed7aa' },
    { name: '死龍冥紫', themeColor: '#3b0764', themeAccent: '#a855f7', textTopColor: '#c084fc', textBotColor: '#2e1065', bgTint: '#d8b4fe' },
    { name: '黃金阿格萊雅', themeColor: '#713f12', themeAccent: '#eab308', textTopColor: '#facc15', textBotColor: '#713f12', bgTint: '#fef08a' },
    { name: '翡翠碧玉', themeColor: '#064e3b', themeAccent: '#14b8a6', textTopColor: '#0d9488', textBotColor: '#042f2e', bgTint: '#99f6e4' },
    { name: '白厄聖光', themeColor: '#1e293b', themeAccent: '#3b82f6', textTopColor: '#60a5fa', textBotColor: '#1d4ed8', bgTint: '#cbd5e1' },
    { name: '血月魔陰刃', themeColor: '#450a0a', themeAccent: '#991b1b', textTopColor: '#dc2626', textBotColor: '#1c0404', bgTint: '#fca5a5' },
    { name: '深海海瑟音', themeColor: '#083344', themeAccent: '#0891b2', textTopColor: '#06b6d4', textBotColor: '#164e63', bgTint: '#a5f3fc' },
    { name: '霜藍鏡流', themeColor: '#0c4a6e', themeAccent: '#0284c7', textTopColor: '#38bdf8', textBotColor: '#082f49', bgTint: '#e0f2fe' },
    { name: '蜜桃火花', themeColor: '#831843', themeAccent: '#fb7185', textTopColor: '#f43f5e', textBotColor: '#881337', bgTint: '#fecdd3' },
    { name: '星河昔漣', themeColor: '#312e81', themeAccent: '#c084fc', textTopColor: '#e879f9', textBotColor: '#4c1d95', bgTint: '#e9d5ff' },
    { name: '赤金王者', themeColor: '#7f1d1d', themeAccent: '#f59e0b', textTopColor: '#fbbf24', textBotColor: '#991b1b', bgTint: '#fde68a' },
    { name: '電光毒綠', themeColor: '#14532d', themeAccent: '#22c55e', textTopColor: '#4ade80', textBotColor: '#14532d', bgTint: '#bbf7d0' },
    { name: '玫瑰酒紅', themeColor: '#4c0519', themeAccent: '#be123c', textTopColor: '#e11d48', textBotColor: '#4c0519', bgTint: '#fda4af' },
    { name: '純黑高對比', themeColor: '#0f172a', themeAccent: '#475569', textTopColor: '#334155', textBotColor: '#020617', bgTint: '#cbd5e1' },
  ];

  const SPLIT_PRESETS = [
    { name: '經典藍白×亮黃', topColor1: '#1d4ed8', topColor2: '#0f2d7a', topStroke: '#ffffff', captionColor: '#ffe033' },
    { name: '緋紅烈焰×金黃', topColor1: '#ef4444', topColor2: '#7f1d1d', topStroke: '#ffffff', captionColor: '#fde047' },
    { name: '暗紫黃泉×淺紫', topColor1: '#9333ea', topColor2: '#3b0764', topStroke: '#ffffff', captionColor: '#e9d5ff' },
    { name: '鎏金王者×純白', topColor1: '#f59e0b', topColor2: '#78350f', topStroke: '#ffffff', captionColor: '#ffffff' },
    { name: '翠綠流螢×亮黃', topColor1: '#10b981', topColor2: '#064e3b', topStroke: '#ffffff', captionColor: '#fef08a' },
    { name: '櫻粉緋英×蜜桃', topColor1: '#ec4899', topColor2: '#831843', topStroke: '#ffffff', captionColor: '#fbcfe8' },
    { name: '冰霜極藍×冰青', topColor1: '#0284c7', topColor2: '#082f49', topStroke: '#ffffff', captionColor: '#7dd3fc' },
    { name: '賽博青紫×電青', topColor1: '#06b6d4', topColor2: '#312e81', topStroke: '#ffffff', captionColor: '#22d3ee' },
    { name: '黑金極致×亮金', topColor1: '#18181b', topColor2: '#09090b', topStroke: '#facc15', captionColor: '#facc15' },
    { name: '白金極簡×金黃', topColor1: '#ffffff', topColor2: '#cbd5e1', topStroke: '#0f172a', captionColor: '#fde047' },
    { name: '橘紅熔岩×暖橘', topColor1: '#f97316', topColor2: '#7c2d12', topStroke: '#ffffff', captionColor: '#fdba74' },
    { name: '酒紅血月×香檳', topColor1: '#be123c', topColor2: '#4c0519', topStroke: '#ffffff', captionColor: '#fde68a' },
    { name: '霓虹桃紅×螢光黃', topColor1: '#f43f5e', topColor2: '#881337', topStroke: '#fef08a', captionColor: '#fef08a' },
    { name: '仙舟碧玉×玉白', topColor1: '#14b8a6', topColor2: '#134e4a', topStroke: '#ffffff', captionColor: '#ccfbf1' },
    { name: '雷光紫電×亮黃', topColor1: '#6366f1', topColor2: '#1e1b4b', topStroke: '#ffffff', captionColor: '#fde047' },
    { name: '星河粉紫×亮白', topColor1: '#d946ef', topColor2: '#4a044e', topStroke: '#ffffff', captionColor: '#ffffff' },
    { name: '深海蔚藍×暖金', topColor1: '#0369a1', topColor2: '#0c4a6e', topStroke: '#ffffff', captionColor: '#fbbf24' },
    { name: '毒液螢光×亮綠', topColor1: '#22c55e', topColor2: '#14532d', topStroke: '#ffffff', captionColor: '#86efac' },
    { name: '日落金橘×亮黃', topColor1: '#fb923c', topColor2: '#b91c1c', topStroke: '#ffffff', captionColor: '#fef08a' },
    { name: '黑紅壓迫×亮紅', topColor1: '#0f172a', topColor2: '#020617', topStroke: '#ef4444', captionColor: '#fca5a5' },
    { name: '冷冽銀灰×亮白', topColor1: '#64748b', topColor2: '#1e293b', topStroke: '#ffffff', captionColor: '#f8fafc' },
    { name: '蜜糖珊瑚×奶黃', topColor1: '#fb7185', topColor2: '#9f1239', topStroke: '#ffffff', captionColor: '#fef9c3' },
    { name: '藍紫星穹×星金', topColor1: '#3b82f6', topColor2: '#4c1d95', topStroke: '#ffffff', captionColor: '#fcd34d' },
    { name: '亮黃黑框×亮黃', topColor1: '#facc15', topColor2: '#ca8a04', topStroke: '#09090b', captionColor: '#facc15' },
  ];

  const GUIDE_PRESETS = [
    { name: '冰藍星穹', bgColor1: '#0f172a', bgColor2: '#1e3a5f', accentColor: '#38bdf8', line1Color: '#fde047', line2Color: '#ffffff' },
    { name: '緋紅烈焰', bgColor1: '#1a060a', bgColor2: '#5c0e1c', accentColor: '#f43f5e', line1Color: '#fde047', line2Color: '#ffffff' },
    { name: '暗紫黃泉', bgColor1: '#0e071a', bgColor2: '#3b1566', accentColor: '#a855f7', line1Color: '#f0abfc', line2Color: '#ffffff' },
    { name: '鎏金景元', bgColor1: '#1a1205', bgColor2: '#573b0b', accentColor: '#f59e0b', line1Color: '#fef08a', line2Color: '#ffffff' },
    { name: '翠火流螢', bgColor1: '#041c15', bgColor2: '#0b4f3a', accentColor: '#34d399', line1Color: '#fde047', line2Color: '#ffffff' },
    { name: '櫻粉緋英', bgColor1: '#1f0714', bgColor2: '#6b143c', accentColor: '#f472b6', line1Color: '#fef08a', line2Color: '#ffffff' },
    { name: '銀狼賽博', bgColor1: '#090d24', bgColor2: '#1e1b4b', accentColor: '#22d3ee', line1Color: '#f472b6', line2Color: '#e0f2fe' },
    { name: '霓虹阿哈', bgColor1: '#1f0524', bgColor2: '#6b0f4a', accentColor: '#fb7185', line1Color: '#facc15', line2Color: '#ffffff' },
    { name: '熾焰萬敵', bgColor1: '#1c0a04', bgColor2: '#6b230b', accentColor: '#fb923c', line1Color: '#fef08a', line2Color: '#ffffff' },
    { name: '深海海瑟音', bgColor1: '#04161e', bgColor2: '#0b4459', accentColor: '#06b6d4', line1Color: '#67e8f9', line2Color: '#ffffff' },
    { name: '黑金典雅', bgColor1: '#0c0b09', bgColor2: '#292214', accentColor: '#eab308', line1Color: '#facc15', line2Color: '#f8fafc' },
    { name: '翡翠仙舟', bgColor1: '#041b1a', bgColor2: '#0d4a44', accentColor: '#2dd4bf', line1Color: '#fde047', line2Color: '#ffffff' },
    { name: '白厄聖光', bgColor1: '#0c1528', bgColor2: '#1e3a8a', accentColor: '#60a5fa', line1Color: '#ffffff', line2Color: '#bae6fd' },
    { name: '血月魔陰', bgColor1: '#140303', bgColor2: '#450a0a', accentColor: '#ef4444', line1Color: '#fca5a5', line2Color: '#ffffff' },
    { name: '星河昔漣', bgColor1: '#150d2e', bgColor2: '#4c1d95', accentColor: '#e879f9', line1Color: '#fef08a', line2Color: '#f5d0fe' },
    { name: '毒液螢光', bgColor1: '#051a0c', bgColor2: '#14532d', accentColor: '#4ade80', line1Color: '#bef264', line2Color: '#ffffff' },
    { name: '霜藍鏡流', bgColor1: '#071422', bgColor2: '#0c4a6e', accentColor: '#7dd3fc', line1Color: '#e0f2fe', line2Color: '#ffffff' },
    { name: '赤金王者', bgColor1: '#240808', bgColor2: '#7f1d1d', accentColor: '#fbbf24', line1Color: '#fde047', line2Color: '#ffffff' },
    { name: '蜜桃甜夢', bgColor1: '#260916', bgColor2: '#831843', accentColor: '#fda4af', line1Color: '#fef08a', line2Color: '#fff1f2' },
    { name: '藍紫幻夢', bgColor1: '#0f102b', bgColor2: '#312e81', accentColor: '#818cf8', line1Color: '#fde047', line2Color: '#e0e7ff' },
    { name: '琥珀古銅', bgColor1: '#1a1007', bgColor2: '#5c3310', accentColor: '#d97706', line1Color: '#fde68a', line2Color: '#ffffff' },
    { name: '暗夜鋼鐵', bgColor1: '#090d16', bgColor2: '#1e293b', accentColor: '#94a3b8', line1Color: '#facc15', line2Color: '#f8fafc' },
    { name: '日落晚霞', bgColor1: '#240c14', bgColor2: '#7c2d12', accentColor: '#fb923c', line1Color: '#fef08a', line2Color: '#ffedd5' },
    { name: '極致紅黑', bgColor1: '#09090b', bgColor2: '#27272a', accentColor: '#dc2626', line1Color: '#ef4444', line2Color: '#ffffff' },
  ];

  // IndexedDB helper for persisting custom uploaded images across reloads
  const IDB_NAME = 'hsr_cover_studio_uploads';
  const IDB_STORE = 'blobs';

  function openUploadDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPutBlob(key, blob) {
    const db = await openUploadDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbGetBlob(key) {
    const db = await openUploadDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbClearAll() {
    const db = await openUploadDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // Image loader with in-memory cache + IndexedDB (custom uploads) + Cache API (online images)
  async function loadImage(url) {
    if (!url) return null;
    if (imageCache.has(url)) return imageCache.get(url);

    // 0. Custom uploaded image stored in IndexedDB
    if (url.startsWith('idb://')) {
      try {
        const blob = await idbGetBlob(url);
        if (!blob) return null;
        const objUrl = URL.createObjectURL(blob);
        return await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            imageCache.set(url, img);
            resolve(img);
          };
          img.onerror = () => resolve(null);
          img.src = objUrl;
        });
      } catch (_) {
        return null;
      }
    }

    // 1. Try persistent local browser Cache API first (skip blob: URLs)
    if (!url.startsWith('blob:') && 'caches' in window) {
      try {
        const cache = await caches.open('hsr-studio-media-v1');
        let resp = await cache.match(url);
        if (!resp) {
          const fetched = await fetch(url, { mode: 'cors', referrerPolicy: 'no-referrer' });
          if (fetched && fetched.ok) {
            await cache.put(url, fetched.clone());
            resp = fetched;
            updateCacheBadge();
          }
        }
        if (resp && resp.ok) {
          const blob = await resp.blob();
          const objUrl = URL.createObjectURL(blob);
          return await new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              imageCache.set(url, img);
              resolve(img);
            };
            img.onerror = () => resolve(null);
            img.src = objUrl;
          });
        }
      } catch (_) {
        // Fallback to standard Image() below
      }
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        imageCache.set(url, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  function getImageSync(url) {
    if (!url) return null;
    if (imageCache.has(url)) return imageCache.get(url);
    loadImage(url).then(() => render());
    return null;
  }

  // Helper: draw image cover-fit inside rect with user offset, scale, flipX, brightness & saturation
  function drawLayerInBox(c, img, layer, bx, by, bw, bh, alignTop = true) {
    if (!img) return;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const baseScale = Math.max(bw / iw, bh / ih);
    const s = baseScale * (layer.scale || 1);
    const dw = iw * s;
    const dh = ih * s;
    const cx = bx + bw / 2 + (layer.x || 0);
    const cy = alignTop ? by + dh / 2 - (dh - bh) * 0.25 + (layer.y || 0) : by + bh / 2 + (layer.y || 0);

    c.save();
    const br = layer.brightness ?? 100;
    const sat = layer.saturation ?? 100;
    if (br !== 100 || sat !== 100) {
      const prev = c.filter && c.filter !== 'none' ? c.filter + ' ' : '';
      c.filter = `${prev}brightness(${br}%) saturate(${sat}%)`;
    }
    if (layer.flipX) {
      c.translate(cx, cy);
      c.scale(-1, 1);
      c.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    } else {
      c.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    }
    c.restore();
  }

  // Helper: draw stroked gradient text
  function drawStylizedText(c, text, x, y, opts) {
    c.save();
    c.font = opts.font;
    c.textAlign = opts.align || 'center';
    c.textBaseline = opts.baseline || 'middle';
    c.lineJoin = 'round';
    c.miterLimit = 2;

    if (opts.shadowBlur) {
      c.shadowColor = opts.shadowColor || 'rgba(0,0,0,0.65)';
      c.shadowBlur = opts.shadowBlur;
      c.shadowOffsetX = opts.shadowX || 0;
      c.shadowOffsetY = opts.shadowY || 8;
    }

    if (opts.outerStrokeWidth) {
      c.lineWidth = opts.outerStrokeWidth;
      c.strokeStyle = opts.outerStrokeColor || '#000';
      c.strokeText(text, x, y);
    }

    if (opts.strokeWidth) {
      c.lineWidth = opts.strokeWidth;
      c.strokeStyle = opts.strokeColor || '#ffffff';
      c.strokeText(text, x, y);
    }

    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.fillStyle = opts.fill || '#ffffff';
    c.fillText(text, x, y);
    c.restore();
  }

  // ========================================================
  // TEMPLATE 1: B站 0T / 低金競速攻略風 (Reference Image 1)
  // ========================================================
  function renderZeroT(c) {
    const s = state.zeroT;
    const squadW = s.showSquad !== false ? 240 : 0;
    const contentW = W - squadW;

    // 1. Base warm/tinted backdrop
    const bgGrad = c.createLinearGradient(0, 0, contentW, H);
    bgGrad.addColorStop(0, '#f3ece4');
    bgGrad.addColorStop(0.45, s.bgTint);
    bgGrad.addColorStop(1, '#3a2420');
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, W, H);

    // 2. Boss / Background artwork on center-right
    const bossImg = getImageSync(s.boss.url);
    if (bossImg) {
      c.save();
      c.beginPath();
      c.rect(420, 0, contentW - 420, H);
      c.clip();
      c.globalAlpha = s.bossOpacity;
      if (s.bossBlur > 0) c.filter = `blur(${s.bossBlur}px) saturate(0.85)`;
      drawLayerInBox(c, bossImg, s.boss, 420, 0, contentW - 420, H, false);
      c.restore();
    }

    // Soft light glow behind center typography so text always pops
    const radGlow = c.createRadialGradient(1040, 430, 60, 1040, 430, 560);
    radGlow.addColorStop(0, 'rgba(255, 248, 240, 0.72)');
    radGlow.addColorStop(0.55, 'rgba(255, 240, 228, 0.25)');
    radGlow.addColorStop(1, 'rgba(255, 240, 228, 0)');
    c.fillStyle = radGlow;
    c.fillRect(420, 0, contentW - 420, H);

    // 3. Left Hero Character with feathered right edge
    const heroImg = getImageSync(s.hero.url);
    if (heroImg) {
      const heroCanvas = document.createElement('canvas');
      heroCanvas.width = 960;
      heroCanvas.height = H;
      const hctx = heroCanvas.getContext('2d');
      drawLayerInBox(hctx, heroImg, s.hero, 0, 0, 860, H, true);
      // Feather right edge smoothly
      hctx.globalCompositeOperation = 'destination-in';
      const maskGrad = hctx.createLinearGradient(580, 0, 920, 0);
      maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
      maskGrad.addColorStop(0.65, 'rgba(0,0,0,0.85)');
      maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
      hctx.fillStyle = maskGrad;
      hctx.fillRect(0, 0, 960, H);
      c.drawImage(heroCanvas, 0, 0);
    }

    // 4. Far-left vertical English typography & theme strip (toggleable)
    if (s.showEnDecor !== false) {
      c.save();
      // Vertical big outlined English name
      c.translate(115, H - 70);
      c.rotate(-Math.PI / 2);
      c.font = '800 132px "Cinzel", "Noto Serif TC", serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(255,255,255,0.82)';
      c.strokeText(s.enBig.toUpperCase(), 0, 0);
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fillText(s.enBig.toUpperCase(), 0, 0);
      c.restore();

      // Vertical colored ribbon strip
      if (s.enSub) {
        c.save();
        c.fillStyle = s.themeAccent;
        c.globalAlpha = 0.88;
        c.fillRect(195, 0, 74, 420);
        c.globalAlpha = 1;
        c.translate(232, 395);
        c.rotate(-Math.PI / 2);
        c.font = '600 44px "Cinzel", serif';
        c.fillStyle = '#fff5f5';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(s.enSub, 0, 0);
        c.restore();
      }

      // Bottom left tiny footer
      if (s.enFooter) {
        c.save();
        c.font = '700 28px "Cinzel", sans-serif';
        c.fillStyle = 'rgba(255,255,255,0.75)';
        c.textAlign = 'left';
        c.fillText(s.enFooter, 220, H - 24);
        c.restore();
      }
    }

    // 5. Bottom-Right Dark Themed Banner Bar (Mode + Boss Name)
    const barY = 825;
    const barH = 255;
    const barX = 685;
    c.save();
    const barGrad = c.createLinearGradient(barX, barY, contentW, barY);
    barGrad.addColorStop(0, s.themeColor);
    barGrad.addColorStop(1, '#26070d');
    c.fillStyle = barGrad;
    c.fillRect(barX, barY, contentW - barX, barH);

    // Subtle top accent line on bar
    c.fillStyle = 'rgba(255, 225, 200, 0.35)';
    c.fillRect(barX, barY, contentW - barX, 4);

    // Mode left 2-line + version
    c.fillStyle = '#f8e9e0';
    c.textAlign = 'right';
    c.font = '900 58px "Noto Serif TC", serif';
    c.fillText(s.modeLine1, barX + 355, barY + 95);
    c.font = '700 52px "Noto Serif TC", serif';
    c.fillStyle = '#e7d0c4';
    c.fillText(s.modeLine2, barX + 355, barY + 165);
    c.font = '700 32px "Cinzel", "Noto Sans TC", sans-serif';
    c.fillStyle = '#c8a696';
    c.fillText(s.modeVer, barX + 355, barY + 215);

    // Large Boss / Stage name (auto-fit so 5+ chars never clip into squad bar)
    const bossX = barX + 380;
    const bossMaxW = contentW - bossX - 28;
    let bossSize = s.bossFontSize || 132;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = `900 ${bossSize}px "Noto Serif TC", serif`;
    const measuredBossW = c.measureText(s.bossName).width;
    if (measuredBossW > bossMaxW && measuredBossW > 0) {
      bossSize = Math.max(44, Math.floor(bossSize * (bossMaxW / measuredBossW)));
      c.font = `900 ${bossSize}px "Noto Serif TC", serif`;
    }
    const bossGrad = c.createLinearGradient(0, barY + 50, 0, barY + 210);
    bossGrad.addColorStop(0, '#fff7ed');
    bossGrad.addColorStop(1, '#d6b49c');
    c.fillStyle = bossGrad;
    c.fillText(s.bossName, bossX, barY + 135);
    c.restore();

    // 6. Center Hero Typography (Row 1: Big Number + Main + Sub, Row 2: 0T Hook) with Auto-Fit
    const textAreaLeft = 695;
    const textAreaRight = contentW - 30;
    const textMaxW = textAreaRight - textAreaLeft;
    const textCenterX = (textAreaLeft + textAreaRight) / 2;
    const r1Y = 325;
    const mScale = s.mainTextScale || 1.0;

    // Measure Row 1 parts and auto-fit within safe width
    c.save();
    let szBig = Math.round(390 * mScale);
    let szMain = Math.round(220 * mScale);
    let szSub = Math.round(132 * mScale);

    const measureRow1 = (sb, sm, ss) => {
      c.font = fontStack(900, sb);
      const wb = s.line1Big ? c.measureText(s.line1Big).width : 0;
      c.font = fontStack(900, sm);
      const wm = s.line1Main ? c.measureText(s.line1Main).width : 0;
      c.font = fontStack(900, ss);
      const ws = s.line1Sub ? c.measureText(s.line1Sub).width : 0;
      return { wb, wm, ws, total: wb + wm + ws + (wb ? 8 : 0) + (ws ? 10 : 0) };
    };
    let m1 = measureRow1(szBig, szMain, szSub);
    if (m1.total > textMaxW && m1.total > 0) {
      const ratio = textMaxW / m1.total;
      szBig = Math.max(80, Math.floor(szBig * ratio));
      szMain = Math.max(60, Math.floor(szMain * ratio));
      szSub = Math.max(44, Math.floor(szSub * ratio));
      m1 = measureRow1(szBig, szMain, szSub);
    }

    const fBig = fontStack(900, szBig);
    const fMain = fontStack(900, szMain);
    const fSub = fontStack(900, szSub);
    let curX = textCenterX - m1.total / 2;

    const fillGrad1 = c.createLinearGradient(0, r1Y - 190, 0, r1Y + 160);
    fillGrad1.addColorStop(0, s.textTopColor);
    fillGrad1.addColorStop(0.55, s.themeAccent);
    fillGrad1.addColorStop(1, s.textBotColor);

    if (s.line1Big) {
      drawStylizedText(c, s.line1Big, curX + m1.wb / 2, r1Y - 15, {
        font: fBig,
        fill: fillGrad1,
        strokeColor: '#ffffff',
        strokeWidth: Math.max(14, Math.round(szBig * 0.072)),
        shadowBlur: 22,
        shadowY: 10,
      });
      curX += m1.wb + 8;
    }
    if (s.line1Main) {
      drawStylizedText(c, s.line1Main, curX + m1.wm / 2, r1Y + 42, {
        font: fMain,
        fill: fillGrad1,
        strokeColor: '#ffffff',
        strokeWidth: Math.max(12, Math.round(szMain * 0.11)),
        shadowBlur: 18,
        shadowY: 10,
      });
      curX += m1.wm + 10;
    }
    if (s.line1Sub) {
      drawStylizedText(c, s.line1Sub, curX + m1.ws / 2, r1Y + 62, {
        font: fSub,
        fill: fillGrad1,
        strokeColor: '#ffffff',
        strokeWidth: Math.max(10, Math.round(szSub * 0.15)),
        shadowBlur: 16,
        shadowY: 8,
      });
    }

    // Row 2: Huge 0T line (auto-fit)
    const r2Y = 635;
    let szRow2 = Math.round(235 * mScale);
    c.font = fontStack(900, szRow2);
    const wRow2 = c.measureText(s.line2Text).width;
    if (wRow2 > textMaxW && wRow2 > 0) {
      szRow2 = Math.max(64, Math.floor(szRow2 * (textMaxW / wRow2)));
    }
    const fillGrad2 = c.createLinearGradient(0, r2Y - 130, 0, r2Y + 130);
    fillGrad2.addColorStop(0, s.textTopColor);
    fillGrad2.addColorStop(0.55, s.themeAccent);
    fillGrad2.addColorStop(1, s.textBotColor);
    drawStylizedText(c, s.line2Text, textCenterX, r2Y, {
      font: fontStack(900, szRow2),
      fill: fillGrad2,
      strokeColor: '#ffffff',
      strokeWidth: Math.max(14, Math.round(szRow2 * 0.12)),
      shadowBlur: 22,
      shadowY: 12,
    });
    c.restore();

    // 7. Far-Right Vertical 4-Character Squad Bar (toggleable)
    if (s.showSquad !== false) {
      c.save();
      const sideGrad = c.createLinearGradient(contentW, 0, W, H);
      sideGrad.addColorStop(0, s.themeColor);
      sideGrad.addColorStop(1, '#26060d');
      c.fillStyle = sideGrad;
      c.fillRect(contentW, 0, squadW, H);

      // Thin vertical highlight border
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.fillRect(contentW, 0, 4, H);

      const slotCentersY = [150, 410, 670, 930];
      const radius = 104;
      const cx = contentW + squadW / 2;

      s.squad.forEach((member, idx) => {
        const cy = slotCentersY[idx];
        // Circle backdrop
        c.save();
        c.beginPath();
        c.arc(cx, cy, radius, 0, Math.PI * 2);
        c.fillStyle = '#1b141a';
        c.fill();
        c.clip();

        const mImg = getImageSync(member.layer.url);
        if (mImg) {
          drawLayerInBox(c, mImg, member.layer, cx - radius, cy - radius, radius * 2, radius * 2, true);
        } else {
          c.fillStyle = 'rgba(255,255,255,0.15)';
          c.font = '700 34px "Noto Sans TC", sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`隊員 ${idx + 1}`, cx, cy);
        }
        c.restore();

        // White ring border
        c.beginPath();
        c.arc(cx, cy, radius, 0, Math.PI * 2);
        c.lineWidth = 7;
        c.strokeStyle = '#ffffff';
        c.stroke();

        // Bottom-right eidolon+LC badge (e.g., 00, 60, 21)
        if (member.badge) {
          drawStylizedText(c, member.badge, cx + 66, cy + 72, {
            font: '900 72px "Noto Sans TC", sans-serif',
            fill: '#ffffff',
            strokeColor: '#1a050a',
            strokeWidth: 14,
            shadowBlur: 10,
            shadowY: 4,
          });
        }
      });
      c.restore();
    }
  }

  // ========================================================
  // TEMPLATE 2: YouTube / B站 多隊分割對比風 (Reference Image 2)
  // ========================================================
  function renderSplit(c) {
    const s = state.split;
    const n = s.panelCount;
    const colW = W / n;
    const slant = s.diagonal ? 90 : 0;

    c.fillStyle = '#090b12';
    c.fillRect(0, 0, W, H);

    for (let i = 0; i < n; i++) {
      const panel = s.panels[i];
      const xLeftTop = i === 0 ? 0 : i * colW + slant / 2;
      const xRightTop = i === n - 1 ? W : (i + 1) * colW + slant / 2;
      const xRightBot = i === n - 1 ? W : (i + 1) * colW - slant / 2;
      const xLeftBot = i === 0 ? 0 : i * colW - slant / 2;

      c.save();
      c.beginPath();
      c.moveTo(xLeftTop, 0);
      c.lineTo(xRightTop, 0);
      c.lineTo(xRightBot, H);
      c.lineTo(xLeftBot, H);
      c.closePath();
      c.clip();

      // Subtle dark panel backdrop
      const pBg = c.createLinearGradient(i * colW, 0, (i + 1) * colW, H);
      pBg.addColorStop(0, '#1e293b');
      pBg.addColorStop(1, '#0f172a');
      c.fillStyle = pBg;
      c.fillRect(0, 0, W, H);

      const img = getImageSync(panel.layer.url);
      if (img) {
        drawLayerInBox(c, img, panel.layer, i * colW - slant, 0, colW + slant * 2, H, true);
      } else {
        c.fillStyle = 'rgba(255,255,255,0.22)';
        c.font = '700 44px "Noto Sans TC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`點擊左側素材套用分欄 ${i + 1}`, i * colW + colW / 2, H / 2);
      }
      c.restore();

      // Divider line between panels
      if (i > 0) {
        c.save();
        c.beginPath();
        c.moveTo(xLeftTop, 0);
        c.lineTo(xLeftBot, H);
        c.lineWidth = s.diagonal ? 10 : 7;
        c.strokeStyle = '#090b12';
        c.stroke();
        c.restore();
      }
    }

    // Bottom translucent dark glass caption strip
    const stripY = 765;
    const stripH = 240;
    c.save();
    const stripGrad = c.createLinearGradient(0, stripY, 0, stripY + stripH);
    stripGrad.addColorStop(0, `rgba(12, 14, 22, ${s.stripOpacity * 0.85})`);
    stripGrad.addColorStop(0.5, `rgba(12, 14, 22, ${s.stripOpacity})`);
    stripGrad.addColorStop(1, `rgba(12, 14, 22, ${s.stripOpacity * 0.9})`);
    c.fillStyle = stripGrad;
    c.fillRect(0, stripY, W, stripH);

    // Subtle top & bottom hairlines
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(0, stripY, W, 3);
    c.fillRect(0, stripY + stripH - 3, W, 3);

    // Per-column bold yellow/gold caption (auto-fit inside column width)
    for (let i = 0; i < n; i++) {
      const cx = i * colW + colW / 2;
      const cap = s.panels[i].caption || '';
      if (cap) {
        let capSz = s.captionSize;
        c.font = fontStack(900, capSz);
        const mw = c.measureText(cap).width;
        const maxColW = colW - 44;
        if (mw > maxColW && mw > 0) {
          capSz = Math.max(32, Math.floor(capSz * (maxColW / mw)));
        }
        drawStylizedText(c, cap, cx, stripY + stripH / 2 + 4, {
          font: fontStack(900, capSz),
          fill: s.captionColor,
          strokeColor: '#0c0d14',
          strokeWidth: Math.max(10, Math.round(capSz * 0.2)),
          shadowBlur: 18,
          shadowY: 6,
        });
      }
    }
    c.restore();

    // Top-center floating bold title (auto-fit within canvas width)
    if (s.topTitle) {
      let tSz = s.topSize;
      c.font = fontStack(900, tSz);
      const tw = c.measureText(s.topTitle).width;
      if (tw > W - 120 && tw > 0) {
        tSz = Math.max(48, Math.floor(tSz * ((W - 120) / tw)));
      }
      const topGrad = c.createLinearGradient(0, 60, 0, 220);
      topGrad.addColorStop(0, s.topColor1);
      topGrad.addColorStop(1, s.topColor2);
      drawStylizedText(c, s.topTitle, W / 2, 155, {
        font: fontStack(900, tSz),
        fill: topGrad,
        strokeColor: s.topStroke,
        strokeWidth: Math.max(14, Math.round(tSz * 0.2)),
        shadowBlur: 24,
        shadowColor: 'rgba(0,0,0,0.75)',
        shadowY: 10,
      });
    }
  }

  // ========================================================
  // TEMPLATE 3: 角色深度評測 / 光錐抽取指南風
  // ========================================================
  function renderGuide(c) {
    const s = state.guide;

    // Dramatic diagonal background
    const bg = c.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, s.bgColor1);
    bg.addColorStop(1, s.bgColor2);
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // Accent diagonal slash shape
    c.save();
    c.beginPath();
    c.moveTo(860, 0);
    c.lineTo(W, 0);
    c.lineTo(W, H);
    c.lineTo(660, H);
    c.closePath();
    c.fillStyle = 'rgba(0, 0, 0, 0.35)';
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = s.accentColor;
    c.stroke();
    c.restore();

    // Radial glow behind hero
    const glow = c.createRadialGradient(500, 500, 50, 500, 500, 620);
    glow.addColorStop(0, s.accentColor + '55');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 1200, H);

    // Hero splash art on left
    const heroImg = getImageSync(s.hero.url);
    if (heroImg) {
      c.save();
      drawLayerInBox(c, heroImg, s.hero, 0, 0, 1150, H, true);
      c.restore();
    }

    // Floating Light Cone preview card on bottom-right
    if (s.showLc) {
      const lcImg = getImageSync(s.lc.url);
      c.save();
      c.translate(1630, 690);
      c.rotate(0.08);
      c.shadowColor = s.accentColor;
      c.shadowBlur = 35;
      c.fillStyle = '#0f172a';
      c.fillRect(-165, -230, 330, 460);
      c.shadowBlur = 0;

      c.save();
      c.beginPath();
      c.rect(-155, -220, 310, 440);
      c.clip();
      if (lcImg) {
        drawLayerInBox(c, lcImg, s.lc, -155, -220, 310, 440, false);
      } else {
        c.fillStyle = 'rgba(255,255,255,0.2)';
        c.font = '700 32px "Noto Sans TC", sans-serif';
        c.textAlign = 'center';
        c.fillText('光錐圖層', 0, 0);
      }
      c.restore();

      c.lineWidth = 6;
      c.strokeStyle = '#ffffff';
      c.strokeRect(-165, -230, 330, 460);
      c.restore();
    }

    // Top-left badge
    if (s.badgeText) {
      c.save();
      c.fillStyle = s.accentColor;
      c.beginPath();
      c.roundRect(54, 48, 360, 84, 16);
      c.fill();
      c.fillStyle = '#0b0e17';
      c.font = '900 44px "Noto Sans TC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(s.badgeText, 234, 92);
      c.restore();
    }

    // Right-side bold tilted hook typography
    c.save();
    c.translate(1280, 330);
    c.rotate(-0.04);
    drawStylizedText(c, s.line1, 0, -40, {
      font: fontStack(900, 185),
      fill: s.line1Color,
      strokeColor: '#0b0e17',
      strokeWidth: 26,
      shadowBlur: 24,
      shadowY: 12,
    });
    drawStylizedText(c, s.line2, 0, 155, {
      font: fontStack(900, 128),
      fill: s.line2Color,
      strokeColor: '#0b0e17',
      strokeWidth: 22,
      shadowBlur: 20,
      shadowY: 10,
    });
    c.restore();

    // Bottom sub-tag pill
    if (s.subTag) {
      c.save();
      c.fillStyle = 'rgba(11, 14, 23, 0.85)';
      c.beginPath();
      c.roundRect(680, 910, 740, 86, 14);
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = s.accentColor;
      c.stroke();
      c.fillStyle = '#f8fafc';
      c.font = '700 42px "Noto Sans TC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(s.subTag, 1050, 955);
      c.restore();
    }
  }

  // ========================================================
  // TEMPLATE 4: 雙人斜切 VS / 抽誰對比風
  // ========================================================
  function renderVs(c) {
    const s = state.vs;
    const slashTop = W / 2 + 120;
    const slashBot = W / 2 - 120;

    c.fillStyle = '#090b12';
    c.fillRect(0, 0, W, H);

    // Left Half
    c.save();
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(slashTop, 0);
    c.lineTo(slashBot, H);
    c.lineTo(0, H);
    c.closePath();
    c.clip();
    const lBg = c.createLinearGradient(0, 0, W / 2, H);
    lBg.addColorStop(0, s.leftTint);
    lBg.addColorStop(1, '#0b0e17');
    c.fillStyle = lBg;
    c.fillRect(0, 0, W, H);
    const lImg = getImageSync(s.left.url);
    if (lImg) drawLayerInBox(c, lImg, s.left, 0, 0, W / 2 + 140, H, true);
    c.restore();

    // Right Half
    c.save();
    c.beginPath();
    c.moveTo(slashTop, 0);
    c.lineTo(W, 0);
    c.lineTo(W, H);
    c.lineTo(slashBot, H);
    c.closePath();
    c.clip();
    const rBg = c.createLinearGradient(W / 2, 0, W, H);
    rBg.addColorStop(0, s.rightTint);
    rBg.addColorStop(1, '#0b0e17');
    c.fillStyle = rBg;
    c.fillRect(0, 0, W, H);
    const rImg = getImageSync(s.right.url);
    if (rImg) drawLayerInBox(c, rImg, s.right, W / 2 - 140, 0, W / 2 + 140, H, true);
    c.restore();

    // Glowing diagonal lightning slash divider
    c.save();
    c.beginPath();
    c.moveTo(slashTop, 0);
    c.lineTo(slashBot, H);
    c.lineWidth = 22;
    c.strokeStyle = '#090b12';
    c.stroke();
    c.shadowColor = s.slashColor;
    c.shadowBlur = 32;
    c.lineWidth = 10;
    c.strokeStyle = s.slashColor;
    c.stroke();
    c.lineWidth = 4;
    c.strokeStyle = '#ffffff';
    c.stroke();
    c.restore();

    // Bottom dark gradient caption bar for Left & Right labels
    const stripY = 815;
    const stripH = 195;
    c.save();
    c.fillStyle = 'rgba(10, 12, 20, 0.78)';
    c.fillRect(0, stripY, W, stripH);
    c.fillStyle = 'rgba(255,255,255,0.2)';
    c.fillRect(0, stripY, W, 3);
    c.fillRect(0, stripY + stripH - 3, W, 3);

    const drawSideLabel = (txt, cx) => {
      if (!txt) return;
      let sz = 86;
      c.font = fontStack(900, sz);
      const mw = c.measureText(txt).width;
      if (mw > 760) sz = Math.max(38, Math.floor(sz * (760 / mw)));
      drawStylizedText(c, txt, cx, stripY + stripH / 2 + 2, {
        font: fontStack(900, sz),
        fill: s.labelColor,
        strokeColor: '#090b12',
        strokeWidth: 16,
        shadowBlur: 18,
        shadowY: 6,
      });
    };
    drawSideLabel(s.leftLabel, W * 0.24);
    drawSideLabel(s.rightLabel, W * 0.76);
    c.restore();

    // Center glowing VS emblem
    if (s.centerBadge) {
      c.save();
      c.translate(W / 2, H * 0.52);
      c.rotate(-0.08);
      // Hexagon / diamond glow plate
      c.shadowColor = s.slashColor;
      c.shadowBlur = 40;
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(0, 0, 138, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = 10;
      c.strokeStyle = s.slashColor;
      c.stroke();
      c.shadowBlur = 0;

      let vsSz = s.centerBadge.length <= 2 ? 124 : 74;
      drawStylizedText(c, s.centerBadge, 0, 6, {
        font: fontStack(900, vsSz),
        fill: '#ffffff',
        strokeColor: '#090b12',
        strokeWidth: 14,
        shadowBlur: 12,
        shadowY: 4,
      });
      c.restore();
    }

    // Top-center floating bold title
    if (s.topTitle) {
      let tSz = 122;
      c.font = fontStack(900, tSz);
      const tw = c.measureText(s.topTitle).width;
      if (tw > W - 120) tSz = Math.max(48, Math.floor(tSz * ((W - 120) / tw)));
      const tGrad = c.createLinearGradient(0, 50, 0, 210);
      tGrad.addColorStop(0, s.topColor1);
      tGrad.addColorStop(1, s.topColor2);
      drawStylizedText(c, s.topTitle, W / 2, 145, {
        font: fontStack(900, tSz),
        fill: tGrad,
        strokeColor: s.topStroke,
        strokeWidth: 24,
        shadowBlur: 24,
        shadowY: 10,
      });
    }
  }

  // ========================================================
  // Global Cinematic FX & Floating Sticker Layer
  // ========================================================
  function renderCinematicFx(c) {
    const fx = state.fx;
    if (!fx) return;

    // 1. Anime Speed Lines (radial edge impact lines)
    if (fx.speedLines) {
      c.save();
      c.translate(W / 2, H / 2);
      c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      for (let i = 0; i < 64; i++) {
        const ang = (i / 64) * Math.PI * 2;
        const innerR = 680 + ((i * 53) % 190);
        const outerR = 1250;
        c.lineWidth = 2 + (i % 5);
        c.beginPath();
        c.moveTo(Math.cos(ang) * innerR, Math.sin(ang) * innerR);
        c.lineTo(Math.cos(ang) * outerR, Math.sin(ang) * outerR);
        c.stroke();
      }
      c.restore();
    }

    // 2. Cosmic Starlight Sparkles
    if (fx.sparkles) {
      c.save();
      for (const p of SPARKLE_POINTS) {
        c.globalAlpha = p.alpha;
        c.fillStyle = '#fffbeb';
        c.shadowColor = '#facc15';
        c.shadowBlur = 14;
        // 4-point star sparkle
        const r = p.size;
        c.beginPath();
        c.moveTo(p.x, p.y - r);
        c.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
        c.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
        c.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
        c.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
        c.fill();
      }
      c.restore();
    }

    // 3. Cinematic Edge Vignette
    if (fx.vignette > 0) {
      c.save();
      const vg = c.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, W * 0.66);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(4, 6, 14, ${fx.vignette})`);
      c.fillStyle = vg;
      c.fillRect(0, 0, W, H);
      c.restore();
    }

    // 4. Floating Corner Sticker Badge
    if (fx.stickerEnabled && fx.stickerText) {
      c.save();
      c.translate(fx.stickerX, fx.stickerY);
      c.rotate((fx.stickerRot * Math.PI) / 180);
      c.scale(fx.stickerScale, fx.stickerScale);

      c.font = fontStack(900, 62);
      const tw = c.measureText(fx.stickerText).width;
      const padX = 36;
      const bw = tw + padX * 2;
      const bh = 98;

      c.shadowColor = 'rgba(0,0,0,0.65)';
      c.shadowBlur = 22;
      c.shadowOffsetY = 8;
      c.fillStyle = fx.stickerBg;
      c.beginPath();
      c.roundRect(-bw / 2, -bh / 2, bw, bh, 18);
      c.fill();

      c.shadowBlur = 0;
      c.lineWidth = 5;
      c.strokeStyle = '#ffffff';
      c.stroke();

      c.fillStyle = fx.stickerFg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(fx.stickerText, 0, 3);
      c.restore();
    }
  }

  // Platform Safe-Zone Overlay (Preview only, NEVER exported)
  function renderSafeZone(c) {
    if (safeZoneMode === 'none') return;
    c.save();
    if (safeZoneMode === 'bilibili') {
      const grad = c.createLinearGradient(0, H - 180, 0, H);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.72)');
      c.fillStyle = grad;
      c.fillRect(0, H - 180, W, 180);

      c.fillStyle = '#ffffff';
      c.font = '700 48px "Noto Sans TC", sans-serif';
      c.textAlign = 'left';
      c.fillText('▷ 12.6萬     ▤ 328', 48, H - 46);
      c.textAlign = 'right';
      c.fillText('05:32', W - 48, H - 46);
    } else if (safeZoneMode === 'youtube') {
      c.fillStyle = 'rgba(0,0,0,0.82)';
      c.beginPath();
      c.roundRect(W - 220, H - 108, 178, 74, 14);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = '700 46px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('17:36', W - 131, H - 70);
    }
    c.restore();
  }

  function renderToContext(targetCtx, includeOverlay = true) {
    targetCtx.clearRect(0, 0, W, H);
    if (currentTemplate === 'zeroT') renderZeroT(targetCtx);
    else if (currentTemplate === 'split') renderSplit(targetCtx);
    else if (currentTemplate === 'vs') renderVs(targetCtx);
    else renderGuide(targetCtx);

    renderCinematicFx(targetCtx);
    if (includeOverlay) renderSafeZone(targetCtx);
  }

  const DRAFT_KEY = 'hsr_cover_studio_draft_v1';
  let saveTimer = null;

  function saveDraftNow() {
    try {
      const cleanState = JSON.parse(JSON.stringify(state));
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        currentTemplate,
        activeFont,
        safeZoneMode,
        state: cleanState,
      }));
    } catch (_) {}
  }

  function scheduleSaveDraft() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraftNow, 120);
  }

  window.addEventListener('beforeunload', saveDraftNow);
  window.addEventListener('pagehide', saveDraftNow);

  function restoreDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (saved.currentTemplate && state[saved.currentTemplate]) currentTemplate = saved.currentTemplate;
      if (saved.activeFont) activeFont = saved.activeFont;
      if (saved.safeZoneMode) safeZoneMode = saved.safeZoneMode;
    if (saved.state) {
      if (saved.state.zeroT) Object.assign(state.zeroT, saved.state.zeroT);
      if (saved.state.split) Object.assign(state.split, saved.state.split);
      if (saved.state.guide) Object.assign(state.guide, saved.state.guide);
      if (saved.state.vs) Object.assign(state.vs, saved.state.vs);
      if (saved.state.fx) Object.assign(state.fx, saved.state.fx);
    }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function updateCacheBadge() {
    const btn = document.getElementById('btnClearCache');
    if (!btn) return;
    if (!('caches' in window)) {
      btn.textContent = '💾 草稿已存';
      return;
    }
    try {
      const cache = await caches.open('hsr-studio-media-v1');
      const keys = await cache.keys();
      btn.textContent = `💾 快取 ${keys.length} 圖`;
    } catch (_) {}
  }

  function render() {
    renderToContext(ctx, true);
    miniCtx.clearRect(0, 0, 320, 180);
    miniCtx.drawImage(canvas, 0, 0, 320, 180);
    scheduleSaveDraft();
  }

  // ========================================================
  // Slot Management
  // ========================================================
  function getSlotsForTemplate() {
    if (currentTemplate === 'zeroT') {
      return [
        { key: 'hero', label: '左側主角色', get: () => state.zeroT.hero },
        { key: 'boss', label: '背景 Boss 圖', get: () => state.zeroT.boss },
        { key: 'squad0', label: '隊員 1 頭像', get: () => state.zeroT.squad[0].layer },
        { key: 'squad1', label: '隊員 2 頭像', get: () => state.zeroT.squad[1].layer },
        { key: 'squad2', label: '隊員 3 頭像', get: () => state.zeroT.squad[2].layer },
        { key: 'squad3', label: '隊員 4 頭像', get: () => state.zeroT.squad[3].layer },
      ];
    }
    if (currentTemplate === 'split') {
      const arr = [];
      for (let i = 0; i < state.split.panelCount; i++) {
        arr.push({ key: `panel${i}`, label: `分欄 ${i + 1}`, get: () => state.split.panels[i].layer });
      }
      return arr;
    }
    if (currentTemplate === 'vs') {
      return [
        { key: 'left', label: '左側角色', get: () => state.vs.left },
        { key: 'right', label: '右側角色', get: () => state.vs.right },
      ];
    }
    return [
      { key: 'hero', label: '主角色立繪', get: () => state.guide.hero },
      { key: 'lc', label: '光錐卡片', get: () => state.guide.lc },
    ];
  }

  function getActiveSlot() {
    const slots = getSlotsForTemplate();
    return slots.find(s => s.key === activeSlotKey) || slots[0];
  }

  function renderSlotBar() {
    const slots = getSlotsForTemplate();
    if (!slots.some(s => s.key === activeSlotKey)) {
      activeSlotKey = slots[0].key;
    }
    const bar = document.getElementById('slotBar');
    bar.innerHTML = slots.map(s => `
      <button class="slot-chip ${s.key === activeSlotKey ? 'active' : ''}" data-slot="${s.key}">
        ${s.label}
      </button>
    `).join('');

    bar.querySelectorAll('.slot-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSlotKey = btn.dataset.slot;
        renderSlotBar();
        syncTransformSliders();
      });
    });

    const cur = getActiveSlot();
    document.getElementById('activeSlotLabel').textContent = cur.label;
    document.getElementById('transformSlotName').textContent = cur.label;
    syncTransformSliders();
  }

  function syncTransformSliders() {
    const layer = getActiveSlot().get();
    document.getElementById('slotScale').value = layer.scale;
    document.getElementById('slotScaleVal').textContent = `${Math.round(layer.scale * 100)}%`;
    document.getElementById('slotX').value = layer.x;
    document.getElementById('slotXVal').textContent = Math.round(layer.x);
    document.getElementById('slotY').value = layer.y;
    document.getElementById('slotYVal').textContent = Math.round(layer.y);
    const br = layer.brightness ?? 100;
    const sat = layer.saturation ?? 100;
    document.getElementById('slotBright').value = br;
    document.getElementById('slotBrightVal').textContent = `${br}%`;
    document.getElementById('slotSat').value = sat;
    document.getElementById('slotSatVal').textContent = `${sat}%`;
    const flipBtn = document.getElementById('btnFlipSlot');
    if (flipBtn) flipBtn.style.borderColor = layer.flipX ? 'var(--accent)' : '';
  }

  // ========================================================
  // Right Inspector UI
  // ========================================================
  function renderInspector() {
    const body = document.getElementById('inspectorBody');
    const titleEl = document.getElementById('inspectorTitle');

    if (currentTemplate === 'zeroT') {
      titleEl.textContent = '0T / 低金攻略風設定';
      const s = state.zeroT;
      body.innerHTML = `
        <div class="section-card">
          <h3>文字與主題配色預設（24 套一鍵切換）</h3>
          <div class="preset-swatches">
            ${ZEROT_PRESETS.map((p, i) => `
              <button class="swatch-btn" data-preset="${i}" style="background:linear-gradient(135deg,${p.themeAccent},${p.themeColor})">${p.name}</button>
            `).join('')}
          </div>
          <div class="field-row-3">
            <div class="field"><label>側欄主色</label><input type="color" id="ztTheme" value="${s.themeColor}"></div>
            <div class="field"><label>字體亮色</label><input type="color" id="ztTopCol" value="${s.textTopColor}"></div>
            <div class="field"><label>字體深色</label><input type="color" id="ztBotCol" value="${s.textBotColor}"></div>
          </div>
        </div>

        <div class="section-card">
          <h3>中央核心大字</h3>
          <div class="field-row-3">
            <div class="field"><label>超大數字</label><input type="text" id="ztL1Big" value="${s.line1Big}"></div>
            <div class="field"><label>第一行主字</label><input type="text" id="ztL1Main" value="${s.line1Main}"></div>
            <div class="field"><label>第一行副字</label><input type="text" id="ztL1Sub" value="${s.line1Sub}"></div>
          </div>
          <div class="field"><label>第二行震撼大字（如：無凹 0T / 滿星速通）</label><input type="text" id="ztL2" value="${s.line2Text}"></div>
          <div class="slider-row">
            <label>大字縮放</label>
            <input type="range" id="ztMainScale" min="0.6" max="1.35" step="0.02" value="${s.mainTextScale}">
            <span>${Math.round(s.mainTextScale * 100)}%</span>
          </div>
        </div>

        <div class="section-card">
          <h3>右側 4 人隊伍星魂配置</h3>
          ${s.squad.map((m, i) => `
            <div class="squad-row">
              <button class="squad-pick ${activeSlotKey === 'squad' + i ? 'active' : ''}" data-squad="${i}">
                <span>隊員 ${i + 1}：點此選左側頭像</span>
                <span>✎</span>
              </button>
              <input type="text" class="squad-badge-input" data-squad="${i}" value="${m.badge}" placeholder="00" title="星魂+疊影 (例: 21, 00, 65)" style="background:#0b0e17;border:1px solid #2a3450;color:#fff;padding:5px 8px;border-radius:6px;text-align:center;font-weight:800;">
            </div>
          `).join('')}
        </div>

        <div class="section-card">
          <h3>底部關卡與 Boss 橫幅</h3>
          <div class="field-row">
            <div class="field"><label>模式名稱</label><input type="text" id="ztMode1" value="${s.modeLine1}"></div>
            <div class="field"><label>期數副標</label><input type="text" id="ztMode2" value="${s.modeLine2}"></div>
          </div>
          <div class="field-row">
            <div class="field"><label>版本號</label><input type="text" id="ztVer" value="${s.modeVer}"></div>
            <div class="field"><label>Boss / 關卡大字</label><input type="text" id="ztBoss" value="${s.bossName}"></div>
          </div>
          <div class="slider-row">
            <label>Boss字級</label>
            <input type="range" id="ztBossSize" min="56" max="150" step="2" value="${s.bossFontSize}">
            <span>${s.bossFontSize}px</span>
          </div>
        </div>

        <div class="section-card">
          <h3>左側英文裝飾與背景 Boss 透明度</h3>
          <div class="field-row">
            <label class="checkbox-row"><input type="checkbox" id="ztShowEn" ${s.showEnDecor !== false ? 'checked' : ''}> 顯示左側英文條</label>
            <label class="checkbox-row"><input type="checkbox" id="ztShowSquad" ${s.showSquad !== false ? 'checked' : ''}> 顯示右側隊伍欄</label>
          </div>
          <div class="field-row">
            <div class="field"><label>垂直大英文</label><input type="text" id="ztEnBig" value="${s.enBig}"></div>
            <div class="field"><label>色帶副英文</label><input type="text" id="ztEnSub" value="${s.enSub}"></div>
          </div>
          <div class="slider-row">
            <label>Boss透明</label>
            <input type="range" id="ztBossOp" min="0" max="1" step="0.02" value="${s.bossOpacity}">
            <span>${Math.round(s.bossOpacity * 100)}%</span>
          </div>
        </div>
      `;

      body.querySelectorAll('.swatch-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          pushUndo();
          const p = ZEROT_PRESETS[Number(btn.dataset.preset)];
          Object.assign(state.zeroT, p);
          renderInspector();
          render();
          showToast(`已套用「${p.name}」配色`);
        });
      });

      const bind = (id, key, isNum = false) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('input', () => {
          state.zeroT[key] = isNum ? Number(el.value) : el.value;
          if (id === 'ztBossOp' || id === 'ztMainScale') el.nextElementSibling.textContent = `${Math.round(el.value * 100)}%`;
          if (id === 'ztBossSize') el.nextElementSibling.textContent = `${el.value}px`;
          render();
        });
      };
      bind('ztTheme', 'themeColor');
      bind('ztTopCol', 'textTopColor');
      bind('ztBotCol', 'textBotColor');
      bind('ztL1Big', 'line1Big');
      bind('ztL1Main', 'line1Main');
      bind('ztL1Sub', 'line1Sub');
      bind('ztL2', 'line2Text');
      bind('ztMainScale', 'mainTextScale', true);
      bind('ztMode1', 'modeLine1');
      bind('ztMode2', 'modeLine2');
      bind('ztVer', 'modeVer');
      bind('ztBoss', 'bossName');
      bind('ztBossSize', 'bossFontSize', true);
      bind('ztEnBig', 'enBig');
      bind('ztEnSub', 'enSub');
      bind('ztBossOp', 'bossOpacity', true);
      document.getElementById('ztShowEn').addEventListener('change', (e) => {
        pushUndo();
        state.zeroT.showEnDecor = e.target.checked;
        render();
      });
      document.getElementById('ztShowSquad').addEventListener('change', (e) => {
        pushUndo();
        state.zeroT.showSquad = e.target.checked;
        render();
      });

      body.querySelectorAll('.squad-pick').forEach(btn => {
        btn.addEventListener('click', () => {
          activeSlotKey = 'squad' + btn.dataset.squad;
          renderSlotBar();
          renderInspector();
        });
      });
      body.querySelectorAll('.squad-badge-input').forEach(inp => {
        inp.addEventListener('input', () => {
          state.zeroT.squad[Number(inp.dataset.squad)].badge = inp.value;
          render();
        });
      });
    } else if (currentTemplate === 'split') {
      titleEl.textContent = '多隊分割對比風設定';
      const s = state.split;
      body.innerHTML = `
        <div class="section-card">
          <h3>分欄版型</h3>
          <div class="field-row">
            <div class="field">
              <label>分欄數量</label>
              <select id="spCount">
                <option value="2" ${s.panelCount === 2 ? 'selected' : ''}>2 欄（上下半對比）</option>
                <option value="3" ${s.panelCount === 3 ? 'selected' : ''}>3 欄（三隊實戰展示）</option>
                <option value="4" ${s.panelCount === 4 ? 'selected' : ''}>4 欄（四隊合集）</option>
              </select>
            </div>
            <div class="field" style="justify-content:flex-end;">
              <label class="checkbox-row">
                <input type="checkbox" id="spDiag" ${s.diagonal ? 'checked' : ''}> 斜切動態分割線
              </label>
            </div>
          </div>
        </div>

        <div class="section-card">
          <h3>文字配色預設（24 套一鍵切換）</h3>
          <div class="preset-swatches">
            ${SPLIT_PRESETS.map((p, i) => `
              <button class="swatch-btn sp-swatch" data-preset="${i}" style="background:linear-gradient(135deg,${p.topColor1},${p.topColor2});border-color:${p.captionColor}">${p.name}</button>
            `).join('')}
          </div>
        </div>

        <div class="section-card">
          <h3>頂部主標題</h3>
          <div class="field"><label>標題文字（例：4.7星啟混沌）</label><input type="text" id="spTitle" value="${s.topTitle}"></div>
          <div class="field-row-3">
            <div class="field"><label>亮藍/主色</label><input type="color" id="spTop1" value="${s.topColor1}"></div>
            <div class="field"><label>深色漸層</label><input type="color" id="spTop2" value="${s.topColor2}"></div>
            <div class="field"><label>外框描邊</label><input type="color" id="spTopS" value="${s.topStroke}"></div>
          </div>
          <div class="slider-row">
            <label>字體大小</label>
            <input type="range" id="spTopSize" min="72" max="180" step="2" value="${s.topSize}">
            <span>${s.topSize}px</span>
          </div>
        </div>

        <div class="section-card">
          <h3>各分欄底部配置文字</h3>
          ${Array.from({ length: s.panelCount }).map((_, i) => `
            <div class="field">
              <label>分欄 ${i + 1} 文字（例：2+1 黃泉）</label>
              <input type="text" class="sp-cap" data-idx="${i}" value="${s.panels[i].caption}">
            </div>
          `).join('')}
          <div class="field-row">
            <div class="field"><label>底部文字顏色</label><input type="color" id="spCapCol" value="${s.captionColor}"></div>
            <div class="field"><label>字體大小 (${s.captionSize}px)</label><input type="range" id="spCapSize" min="48" max="115" step="2" value="${s.captionSize}"></div>
          </div>
        </div>
      `;

      body.querySelectorAll('.sp-swatch').forEach(btn => {
        btn.addEventListener('click', () => {
          pushUndo();
          const p = SPLIT_PRESETS[Number(btn.dataset.preset)];
          Object.assign(state.split, {
            topColor1: p.topColor1,
            topColor2: p.topColor2,
            topStroke: p.topStroke,
            captionColor: p.captionColor,
          });
          renderInspector();
          render();
          showToast(`已套用「${p.name}」配色`);
        });
      });

      document.getElementById('spCount').addEventListener('change', (e) => {
        state.split.panelCount = Number(e.target.value);
        renderSlotBar();
        renderInspector();
        render();
      });
      document.getElementById('spDiag').addEventListener('change', (e) => {
        state.split.diagonal = e.target.checked;
        render();
      });
      const bindSp = (id, key, isNum = false) => {
        const el = document.getElementById(id);
        el.addEventListener('input', () => {
          state.split[key] = isNum ? Number(el.value) : el.value;
          if (id === 'spTopSize') el.nextElementSibling.textContent = `${el.value}px`;
          render();
        });
      };
      bindSp('spTitle', 'topTitle');
      bindSp('spTop1', 'topColor1');
      bindSp('spTop2', 'topColor2');
      bindSp('spTopS', 'topStroke');
      bindSp('spTopSize', 'topSize', true);
      bindSp('spCapCol', 'captionColor');
      bindSp('spCapSize', 'captionSize', true);

      body.querySelectorAll('.sp-cap').forEach(inp => {
        inp.addEventListener('input', () => {
          state.split.panels[Number(inp.dataset.idx)].caption = inp.value;
          render();
        });
      });
    } else if (currentTemplate === 'vs') {
      titleEl.textContent = '雙人斜切 VS 風設定';
      const s = state.vs;
      body.innerHTML = `
        <div class="section-card">
          <h3>配色預設（24 套一鍵切換）</h3>
          <div class="preset-swatches">
            ${SPLIT_PRESETS.map((p, i) => `
              <button class="swatch-btn vs-swatch" data-preset="${i}" style="background:linear-gradient(135deg,${p.topColor1},${p.topColor2});border-color:${p.captionColor}">${p.name}</button>
            `).join('')}
          </div>
        </div>
        <div class="section-card">
          <h3>標題與對比文字</h3>
          <div class="field"><label>頂部大標題</label><input type="text" id="vsTitle" value="${s.topTitle}"></div>
          <div class="field-row">
            <div class="field"><label>中央徽章（VS / 抽誰？）</label><input type="text" id="vsBadge" value="${s.centerBadge}"></div>
            <div class="field"><label>閃電切割線色</label><input type="color" id="vsSlash" value="${s.slashColor}"></div>
          </div>
          <div class="field-row">
            <div class="field"><label>左側角色標籤</label><input type="text" id="vsLeftTxt" value="${s.leftLabel}"></div>
            <div class="field"><label>右側角色標籤</label><input type="text" id="vsRightTxt" value="${s.rightLabel}"></div>
          </div>
          <div class="field-row-3">
            <div class="field"><label>左側底色</label><input type="color" id="vsLTint" value="${s.leftTint}"></div>
            <div class="field"><label>右側底色</label><input type="color" id="vsRTint" value="${s.rightTint}"></div>
            <div class="field"><label>底部字色</label><input type="color" id="vsLabelCol" value="${s.labelColor}"></div>
          </div>
        </div>
      `;
      body.querySelectorAll('.vs-swatch').forEach(btn => {
        btn.addEventListener('click', () => {
          pushUndo();
          const p = SPLIT_PRESETS[Number(btn.dataset.preset)];
          Object.assign(state.vs, {
            leftTint: p.topColor1,
            rightTint: p.topColor2,
            slashColor: p.captionColor,
            labelColor: p.captionColor,
          });
          renderInspector();
          render();
          showToast(`已套用「${p.name}」配色`);
        });
      });
      const bindVs = (id, key) => {
        document.getElementById(id).addEventListener('input', (e) => {
          state.vs[key] = e.target.value;
          render();
        });
      };
      bindVs('vsTitle', 'topTitle');
      bindVs('vsBadge', 'centerBadge');
      bindVs('vsSlash', 'slashColor');
      bindVs('vsLeftTxt', 'leftLabel');
      bindVs('vsRightTxt', 'rightLabel');
      bindVs('vsLTint', 'leftTint');
      bindVs('vsRTint', 'rightTint');
      bindVs('vsLabelCol', 'labelColor');
    } else {
      titleEl.textContent = '角色評測指南風設定';
      const s = state.guide;
      body.innerHTML = `
        <div class="section-card">
          <h3>主標題與標籤</h3>
          <div class="field"><label>左上角標</label><input type="text" id="gdBadge" value="${s.badgeText}"></div>
          <div class="field"><label>主標第一行</label><input type="text" id="gdL1" value="${s.line1}"></div>
          <div class="field"><label>主標第二行</label><input type="text" id="gdL2" value="${s.line2}"></div>
          <div class="field"><label>底部重點條</label><input type="text" id="gdSub" value="${s.subTag}"></div>
          <label class="checkbox-row">
            <input type="checkbox" id="gdShowLc" ${s.showLc ? 'checked' : ''}> 顯示右側懸浮光錐卡片
          </label>
        </div>

        <div class="section-card">
          <h3>配色預設（24 套一鍵切換）</h3>
          <div class="preset-swatches">
            ${GUIDE_PRESETS.map((p, i) => `
              <button class="swatch-btn gd-swatch" data-preset="${i}" style="background:linear-gradient(135deg,${p.accentColor},${p.bgColor2})">${p.name}</button>
            `).join('')}
          </div>
          <div class="field-row-3">
            <div class="field"><label>背景深色</label><input type="color" id="gdBg1" value="${s.bgColor1}"></div>
            <div class="field"><label>背景亮色</label><input type="color" id="gdBg2" value="${s.bgColor2}"></div>
            <div class="field"><label>主題發光色</label><input type="color" id="gdAcc" value="${s.accentColor}"></div>
          </div>
          <div class="field-row">
            <div class="field"><label>第一行字色</label><input type="color" id="gdL1C" value="${s.line1Color}"></div>
            <div class="field"><label>第二行字色</label><input type="color" id="gdL2C" value="${s.line2Color}"></div>
          </div>
        </div>
      `;

      body.querySelectorAll('.gd-swatch').forEach(btn => {
        btn.addEventListener('click', () => {
          pushUndo();
          const p = GUIDE_PRESETS[Number(btn.dataset.preset)];
          Object.assign(state.guide, {
            bgColor1: p.bgColor1,
            bgColor2: p.bgColor2,
            accentColor: p.accentColor,
            line1Color: p.line1Color,
            line2Color: p.line2Color,
          });
          renderInspector();
          render();
          showToast(`已套用「${p.name}」配色`);
        });
      });

      const bindGd = (id, key) => {
        document.getElementById(id).addEventListener('input', (e) => {
          state.guide[key] = e.target.value;
          render();
        });
      };
      bindGd('gdBadge', 'badgeText');
      bindGd('gdL1', 'line1');
      bindGd('gdL2', 'line2');
      bindGd('gdSub', 'subTag');
      bindGd('gdBg1', 'bgColor1');
      bindGd('gdBg2', 'bgColor2');
      bindGd('gdAcc', 'accentColor');
      bindGd('gdL1C', 'line1Color');
      bindGd('gdL2C', 'line2Color');
      document.getElementById('gdShowLc').addEventListener('change', (e) => {
        state.guide.showLc = e.target.checked;
        render();
      });
    }

    // Append global Cinematic FX & Floating Sticker panel to ALL templates
    const fx = state.fx;
    const fxWrap = document.createElement('div');
    fxWrap.style.display = 'flex';
    fxWrap.style.flexDirection = 'column';
    fxWrap.style.gap = '14px';
    fxWrap.innerHTML = `
      <div class="section-card">
        <h3>✨ 氛圍光效（全模板通用）</h3>
        <div class="field-row">
          <label class="checkbox-row"><input type="checkbox" id="fxSparkles" ${fx.sparkles ? 'checked' : ''}> 星塵光點</label>
          <label class="checkbox-row"><input type="checkbox" id="fxSpeed" ${fx.speedLines ? 'checked' : ''}> 衝擊速度線</label>
        </div>
        <div class="slider-row">
          <label>電影暗角</label>
          <input type="range" id="fxVignette" min="0" max="0.85" step="0.05" value="${fx.vignette}">
          <span>${Math.round(fx.vignette * 100)}%</span>
        </div>
      </div>

      <div class="section-card">
        <h3>🏷️ 熱門角標貼紙（一鍵套用）</h3>
        <label class="checkbox-row"><input type="checkbox" id="fxStOn" ${fx.stickerEnabled ? 'checked' : ''}> 顯示浮動角標貼紙</label>
        <div class="sticker-pills">
          ${STICKER_PRESETS.map((st, i) => `
            <button class="sticker-chip" data-st="${i}" style="border-left:4px solid ${st.bg}">${st.text}</button>
          `).join('')}
        </div>
        <div class="field-row">
          <div class="field"><label>貼紙文字</label><input type="text" id="fxStTxt" value="${fx.stickerText}"></div>
          <div class="field"><label>底色</label><input type="color" id="fxStBg" value="${fx.stickerBg}"></div>
        </div>
        <div class="slider-row">
          <label>水平 X</label>
          <input type="range" id="fxStX" min="120" max="1800" step="10" value="${fx.stickerX}">
          <span>${fx.stickerX}</span>
        </div>
        <div class="slider-row">
          <label>垂直 Y</label>
          <input type="range" id="fxStY" min="70" max="1000" step="10" value="${fx.stickerY}">
          <span>${fx.stickerY}</span>
        </div>
        <div class="slider-row">
          <label>旋轉角度</label>
          <input type="range" id="fxStRot" min="-25" max="25" step="1" value="${fx.stickerRot}">
          <span>${fx.stickerRot}°</span>
        </div>
      </div>
    `;
    body.appendChild(fxWrap);

    document.getElementById('fxSparkles').addEventListener('change', (e) => { pushUndo(); fx.sparkles = e.target.checked; render(); });
    document.getElementById('fxSpeed').addEventListener('change', (e) => { pushUndo(); fx.speedLines = e.target.checked; render(); });
    document.getElementById('fxVignette').addEventListener('input', (e) => {
      fx.vignette = Number(e.target.value);
      e.target.nextElementSibling.textContent = `${Math.round(fx.vignette * 100)}%`;
      render();
    });
    document.getElementById('fxStOn').addEventListener('change', (e) => { pushUndo(); fx.stickerEnabled = e.target.checked; render(); });
    document.getElementById('fxStTxt').addEventListener('input', (e) => { fx.stickerText = e.target.value; fx.stickerEnabled = true; document.getElementById('fxStOn').checked = true; render(); });
    document.getElementById('fxStBg').addEventListener('input', (e) => { fx.stickerBg = e.target.value; render(); });
    document.getElementById('fxStX').addEventListener('input', (e) => { fx.stickerX = Number(e.target.value); e.target.nextElementSibling.textContent = fx.stickerX; render(); });
    document.getElementById('fxStY').addEventListener('input', (e) => { fx.stickerY = Number(e.target.value); e.target.nextElementSibling.textContent = fx.stickerY; render(); });
    document.getElementById('fxStRot').addEventListener('input', (e) => { fx.stickerRot = Number(e.target.value); e.target.nextElementSibling.textContent = `${fx.stickerRot}°`; render(); });

    fxWrap.querySelectorAll('.sticker-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        pushUndo();
        const st = STICKER_PRESETS[Number(btn.dataset.st)];
        fx.stickerEnabled = true;
        fx.stickerText = st.text;
        fx.stickerBg = st.bg;
        fx.stickerFg = st.fg;
        renderInspector();
        render();
        showToast(`已套用貼紙「${st.text}」`);
      });
    });
  }

  // ========================================================
  // Asset Browser (Local Images — Sidebar + Full-Screen Modal)
  // ========================================================
  function getFilteredAssets() {
    const q = searchQuery.trim().toLowerCase();
    return flatAssets.filter(item => {
      if (activeCategory !== '全部' && item.category !== activeCategory) return false;
      if (q && !item.char.toLowerCase().includes(q) && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function buildAssetCardsHtml(items) {
    if (items.length === 0) {
      return '<div class="empty-hint">找不到符合的素材，請試試其他關鍵字</div>';
    }
    return items.map(item => `
      <div class="asset-card" data-url="${item.url}" data-char="${item.char}">
        <img class="asset-thumb" src="${item.thumb || item.url}" referrerpolicy="no-referrer" loading="lazy" decoding="async" alt="${item.name}" />
        <div class="asset-meta">
          <div class="asset-char">${item.char}</div>
          <div class="asset-file" title="${item.name}">${item.name.replace(/\.(png|jpg|jpeg|webp)$/i, '')}</div>
        </div>
      </div>
    `).join('');
  }

  function bindCardClicks(container, closeModalAfter = false) {
    container.querySelectorAll('.asset-card').forEach(card => {
      card.addEventListener('click', () => {
        const layer = getActiveSlot().get();
        layer.url = card.dataset.url;
        saveDraftNow();
        loadImage(layer.url).then(() => render());
        if (closeModalAfter) {
          document.getElementById('galleryModal').classList.remove('open');
        }
      });
    });
  }

  // Incremental virtualized rendering for fast 881-image browsing
  let filteredCache = [];
  let sidebarRendered = 0;
  let modalRendered = 0;
  const BATCH_SIZE = 60;

  function appendCards(container, items, startIdx, closeModalAfter) {
    const slice = items.slice(startIdx, startIdx + BATCH_SIZE);
    if (slice.length === 0) return 0;
    const frag = document.createElement('div');
    frag.innerHTML = buildAssetCardsHtml(slice);
    while (frag.firstElementChild) {
      const card = frag.firstElementChild;
      card.addEventListener('click', () => {
        pushUndo();
        const layer = getActiveSlot().get();
        layer.url = card.dataset.url;
        saveDraftNow();
        loadImage(layer.url).then(() => render());
        if (closeModalAfter) {
          document.getElementById('galleryModal').classList.remove('open');
        }
      });
      container.appendChild(card);
    }
    return slice.length;
  }

  function renderAssetGrid() {
    filteredCache = getFilteredAssets();
    const grid = document.getElementById('assetGrid');
    grid.innerHTML = '';
    grid.scrollTop = 0;
    if (filteredCache.length === 0) {
      grid.innerHTML = '<div class="empty-hint">找不到符合的素材，請試試其他關鍵字</div>';
      sidebarRendered = 0;
    } else {
      sidebarRendered = appendCards(grid, filteredCache, 0, false);
    }

    const modal = document.getElementById('galleryModal');
    if (modal && modal.classList.contains('open')) {
      const mGrid = document.getElementById('modalAssetGrid');
      mGrid.innerHTML = '';
      mGrid.scrollTop = 0;
      if (filteredCache.length === 0) {
        mGrid.innerHTML = '<div class="empty-hint">找不到符合的素材，請試試其他關鍵字</div>';
        modalRendered = 0;
      } else {
        modalRendered = appendCards(mGrid, filteredCache, 0, true);
      }
    }
  }

  document.getElementById('assetGrid').addEventListener('scroll', (e) => {
    const el = e.target;
    if (sidebarRendered < filteredCache.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 260) {
      sidebarRendered += appendCards(el, filteredCache, sidebarRendered, false);
    }
  });
  document.getElementById('modalAssetGrid').addEventListener('scroll', (e) => {
    const el = e.target;
    if (modalRendered < filteredCache.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 300) {
      modalRendered += appendCards(el, filteredCache, modalRendered, true);
    }
  });

  function findFirstAsset(charName, catPref = '立繪') {
    const folder = allFolders.find(f => f.name === charName);
    if (!folder) return '';
    const match = folder.files.find(f => f.category === catPref) || folder.files[0];
    return match ? match.url : '';
  }

  async function loadDemoDefaults() {
    // Template 1 demo: Himeko Nova + Nikador Boss + Welt + Trailblazer + Tingyun
    state.zeroT.hero.url = findFirstAsset('姬子•啟行', '立繪') || findFirstAsset('姬子', '立繪');
    const bossFolder = allFolders.find(f => f.name === '_BOSS圖鑑');
    const nikador = bossFolder?.files.find(f => f.name.includes('蠻神')) || bossFolder?.files[0];
    state.zeroT.boss.url = nikador ? nikador.url : (findFirstAsset('萬敵', '預告圖') || findFirstAsset('白厄', '立繪'));
    state.zeroT.squad[0].layer.url = findFirstAsset('姬子•啟行', '立繪') || findFirstAsset('姬子', '立繪');
    state.zeroT.squad[1].layer.url = findFirstAsset('瓦爾特', '立繪');
    state.zeroT.squad[2].layer.url = findFirstAsset('開拓者', '立繪');
    state.zeroT.squad[3].layer.url = findFirstAsset('停雲', '立繪');

    // Template 2 demo: Acheron + Jing Yuan + Evanescia
    state.split.panels[0].layer.url = findFirstAsset('黃泉', '奇緣星魂') || findFirstAsset('黃泉', '立繪');
    state.split.panels[1].layer.url = findFirstAsset('景元', '奇緣星魂') || findFirstAsset('景元', '立繪');
    state.split.panels[2].layer.url = findFirstAsset('緋英', '立繪');
    state.split.panels[3].layer.url = findFirstAsset('艾蓮', '立繪');

    // Template 3 demo: Ellen + her 4.8 Light Cone
    state.guide.hero.url = findFirstAsset('艾蓮', '立繪');
    state.guide.lc.url = findFirstAsset('艾蓮', '光錐');

    // Template 4 demo: Ellen vs Astra Yao
    state.vs.left.url = findFirstAsset('艾蓮', '立繪');
    state.vs.right.url = findFirstAsset('耀嘉音', '立繪');

    // Preload active template images
    const urls = collectAllStateUrls();
    await Promise.all(urls.map(loadImage));
    render();
  }

  // ========================================================
  // Undo / Redo History Stack (up to 30 snapshots)
  // ========================================================
  const undoStack = [];
  const redoStack = [];
  const MAX_HISTORY = 30;

  function snapshotPayload() {
    return JSON.stringify({ currentTemplate, activeFont, safeZoneMode, state });
  }

  function pushUndo() {
    const snap = snapshotPayload();
    if (undoStack.length && undoStack[undoStack.length - 1] === snap) return;
    undoStack.push(snap);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
  }

  async function applySnapshot(snapStr) {
    const snap = JSON.parse(snapStr);
    currentTemplate = snap.currentTemplate;
    activeFont = snap.activeFont;
    safeZoneMode = snap.safeZoneMode;
    Object.assign(state.zeroT, snap.state.zeroT);
    Object.assign(state.split, snap.state.split);
    Object.assign(state.guide, snap.state.guide);
    if (snap.state.vs) Object.assign(state.vs, snap.state.vs);
    if (snap.state.fx) Object.assign(state.fx, snap.state.fx);
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.template === currentTemplate));
    const fsel = document.getElementById('fontFamilySelect');
    if (fsel) fsel.value = activeFont;
    await Promise.all(collectAllStateUrls().map(loadImage));
    renderSlotBar();
    renderInspector();
    render();
  }

  async function doUndo() {
    if (!undoStack.length) { showToast('已經是最早一步'); return; }
    redoStack.push(snapshotPayload());
    await applySnapshot(undoStack.pop());
    showToast('↩ 已復原');
  }

  async function doRedo() {
    if (!redoStack.length) { showToast('沒有可重做的步驟'); return; }
    undoStack.push(snapshotPayload());
    await applySnapshot(redoStack.pop());
    showToast('↪ 已重做');
  }

  // ========================================================
  // Canvas Direct Click-to-Select, Drag & Wheel Zoom
  // ========================================================
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let origX = 0;
  let origY = 0;

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = (e.clientX - rect.left) * (W / rect.width);
    const cy = (e.clientY - rect.top) * (H / rect.height);

    // Smart click-to-select layer right on canvas
    let newSlot = null;
    if (currentTemplate === 'split') {
      const col = Math.min(state.split.panelCount - 1, Math.max(0, Math.floor(cx / (W / state.split.panelCount))));
      newSlot = `panel${col}`;
    } else if (currentTemplate === 'zeroT') {
      if (state.zeroT.showSquad !== false && cx > W - 240) {
        const idx = Math.min(3, Math.max(0, Math.floor(cy / (H / 4))));
        newSlot = `squad${idx}`;
      } else if (cx < 720) {
        newSlot = 'hero';
      }
    } else if (currentTemplate === 'vs') {
      newSlot = cx < W / 2 ? 'left' : 'right';
    } else if (currentTemplate === 'guide') {
      if (state.guide.showLc && cx > 1440 && cy > 440) newSlot = 'lc';
      else newSlot = 'hero';
    }
    if (newSlot && newSlot !== activeSlotKey) {
      activeSlotKey = newSlot;
      renderSlotBar();
    }

    pushUndo();
    const layer = getActiveSlot().get();
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    origX = layer.x;
    origY = layer.y;
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const rect = canvas.getBoundingClientRect();
    const scaleRatio = W / rect.width;
    const layer = getActiveSlot().get();
    layer.x = Math.max(-800, Math.min(800, origX + (e.clientX - dragStartX) * scaleRatio));
    layer.y = Math.max(-800, Math.min(800, origY + (e.clientY - dragStartY) * scaleRatio));
    syncTransformSliders();
    render();
  });

  window.addEventListener('mouseup', () => { dragging = false; });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const layer = getActiveSlot().get();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    layer.scale = Math.max(0.2, Math.min(3.0, +(layer.scale + delta).toFixed(2)));
    syncTransformSliders();
    render();
  }, { passive: false });

  // ========================================================
  // Export PNG / JPG (Clean, without Safe-Zone Overlay)
  // ========================================================
  function exportImage(format) {
    const [outW, outH] = document.getElementById('exportSizeSelect').value.split('x').map(Number);
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = W;
    fullCanvas.height = H;
    renderToContext(fullCanvas.getContext('2d'), false);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const octx = outCanvas.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(fullCanvas, 0, 0, outW, outH);

    const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const dataUrl = outCanvas.toDataURL(mime, format === 'jpg' ? 0.94 : undefined);
    const a = document.createElement('a');
    const ts = new Date().toISOString().replace(/[:.T]/g, '-').slice(0, 19);
    a.download = `HSR_Cover_${currentTemplate}_${outW}x${outH}_${ts}.${format}`;
    a.href = dataUrl;
    a.click();
  }

  // ========================================================
  // Wire up controls & bootstrap
  // ========================================================
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTemplate = btn.dataset.template;
      renderSlotBar();
      renderInspector();
      render();
    });
  });

  document.getElementById('fontFamilySelect').addEventListener('change', async (e) => {
    activeFont = e.target.value;
    if (document.fonts && document.fonts.load) {
      try { await document.fonts.load(`900 72px "${activeFont}"`); } catch (_) {}
    }
    render();
  });

  document.getElementById('safeZoneSelect').addEventListener('change', (e) => {
    safeZoneMode = e.target.value;
    render();
  });

  document.getElementById('btnExportPng').addEventListener('click', () => exportImage('png'));
  document.getElementById('btnExportJpg').addEventListener('click', () => exportImage('jpg'));
  document.getElementById('btnUndo').addEventListener('click', doUndo);
  document.getElementById('btnRedo').addEventListener('click', doRedo);

  // Copy HD PNG directly to clipboard
  document.getElementById('btnCopyImg').addEventListener('click', async () => {
    try {
      const [outW, outH] = document.getElementById('exportSizeSelect').value.split('x').map(Number);
      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = W;
      fullCanvas.height = H;
      renderToContext(fullCanvas.getContext('2d'), false);
      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const octx = outCanvas.getContext('2d');
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(fullCanvas, 0, 0, outW, outH);

      const blob = await new Promise(res => outCanvas.toBlob(res, 'image/png'));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast(`📋 已複製 ${outW}×${outH} 高清封面到剪貼簿！`);
    } catch (err) {
      showToast('剪貼簿複製失敗（請改用匯出 PNG）');
    }
  });

  // Multi-Drafts Manager (localStorage)
  const SAVED_DRAFTS_KEY = 'hsr_cover_studio_saved_drafts_v1';
  function getSavedDrafts() {
    try { return JSON.parse(localStorage.getItem(SAVED_DRAFTS_KEY) || '[]'); } catch (_) { return []; }
  }
  function setSavedDrafts(list) {
    try { localStorage.setItem(SAVED_DRAFTS_KEY, JSON.stringify(list)); } catch (_) { showToast('儲存空間已滿，請刪除舊草稿'); }
  }
  function renderDraftsModal() {
    const grid = document.getElementById('draftsGrid');
    const list = getSavedDrafts();
    if (!list.length) {
      grid.innerHTML = '<div class="empty-hint">還沒有儲存任何草稿，輸入名稱後點上方「＋ 儲存目前封面」即可保存！</div>';
      return;
    }
    grid.innerHTML = list.map((d, i) => `
      <div class="draft-card">
        <img src="${d.thumb}" alt="${d.name}" />
        <div class="draft-card-body">
          <div class="draft-card-title">${d.name}</div>
          <div class="draft-card-time">${d.time}</div>
          <div class="btn-row">
            <button class="btn-primary" style="flex:1;padding:5px 8px;font-size:12px;" data-load-draft="${i}">套用此草稿</button>
            <button class="btn-small btn-danger" data-del-draft="${i}">刪除</button>
          </div>
        </div>
      </div>
    `).join('');

    grid.querySelectorAll('[data-load-draft]').forEach(btn => {
      btn.addEventListener('click', async () => {
        pushUndo();
        const d = getSavedDrafts()[Number(btn.dataset.loadDraft)];
        if (d) {
          await applySnapshot(d.payload);
          saveDraftNow();
          document.getElementById('draftsModal').classList.remove('open');
          showToast(`已套用草稿「${d.name}」`);
        }
      });
    });
    grid.querySelectorAll('[data-del-draft]').forEach(btn => {
      btn.addEventListener('click', () => {
        const list = getSavedDrafts();
        list.splice(Number(btn.dataset.delDraft), 1);
        setSavedDrafts(list);
        renderDraftsModal();
      });
    });
  }

  document.getElementById('btnDrafts').addEventListener('click', () => {
    renderDraftsModal();
    document.getElementById('draftsModal').classList.add('open');
  });
  document.getElementById('btnCloseDrafts').addEventListener('click', () => {
    document.getElementById('draftsModal').classList.remove('open');
  });
  document.getElementById('btnSaveNamedDraft').addEventListener('click', () => {
    const nameInput = document.getElementById('newDraftName');
    const name = nameInput.value.trim() || `未命名封面 ${new Date().toLocaleTimeString('zh-TW', { hour12: false })}`;
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 320;
    thumbCanvas.height = 180;
    thumbCanvas.getContext('2d').drawImage(canvas, 0, 0, 320, 180);
    const thumb = thumbCanvas.toDataURL('image/jpeg', 0.72);
    const list = getSavedDrafts();
    list.unshift({
      name,
      time: new Date().toLocaleString('zh-TW'),
      thumb,
      payload: snapshotPayload(),
    });
    setSavedDrafts(list.slice(0, 20));
    nameInput.value = '';
    renderDraftsModal();
    showToast(`✓ 已儲存草稿「${name}」`);
  });

  // Project .json Export & Import
  document.getElementById('btnExportJson').addEventListener('click', () => {
    const blob = new Blob([snapshotPayload()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `HSR_Cover_Project_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast('⬇ 已匯出封面設定檔 (.json)');
  });
  document.getElementById('importJsonInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      pushUndo();
      await applySnapshot(txt);
      saveDraftNow();
      document.getElementById('draftsModal').classList.remove('open');
      showToast('⬆ 已成功匯入封面設定檔！');
    } catch (err) {
      showToast('匯入失敗：檔案格式錯誤');
    }
    e.target.value = '';
  });

  // Helper: apply any local File/Blob image to active slot (persisted in IndexedDB)
  async function applyLocalFileToActiveSlot(file) {
    pushUndo();
    const idbKey = `idb://upload_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await idbPutBlob(idbKey, file);
      const layer = getActiveSlot().get();
      layer.url = idbKey;
      saveDraftNow();
      await loadImage(idbKey);
      render();
      showToast(`✓ 已套用圖片至「${getActiveSlot().label}」`);
    } catch (_) {
      const objUrl = URL.createObjectURL(file);
      const layer = getActiveSlot().get();
      layer.url = objUrl;
      loadImage(objUrl).then(() => render());
    }
  }

  // Drag & Drop image files directly onto canvas
  canvas.addEventListener('dragover', (e) => {
    e.preventDefault();
    canvas.classList.add('drag-over');
  });
  canvas.addEventListener('dragleave', () => canvas.classList.remove('drag-over'));
  canvas.addEventListener('drop', (e) => {
    e.preventDefault();
    canvas.classList.remove('drag-over');
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      applyLocalFileToActiveSlot(file);
    }
  });

  // Global Ctrl+V Paste screenshot directly into active slot
  window.addEventListener('paste', (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          applyLocalFileToActiveSlot(file);
          break;
        }
      }
    }
  });

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Y / Ctrl+S / Arrow keys / Escape
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.getElementById('galleryModal').classList.remove('open');
      document.getElementById('draftsModal').classList.remove('open');
    }
    const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if ((e.ctrlKey || e.metaKey) && !inInput) {
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); }
      else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); doRedo(); }
      else if (e.key.toLowerCase() === 's') { e.preventDefault(); exportImage('png'); showToast('✓ 已匯出 PNG'); }
    } else if (!inInput && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const step = e.shiftKey ? 12 : 2;
      const layer = getActiveSlot().get();
      if (e.key === 'ArrowLeft') layer.x = Math.max(-800, layer.x - step);
      if (e.key === 'ArrowRight') layer.x = Math.min(800, layer.x + step);
      if (e.key === 'ArrowUp') layer.y = Math.max(-800, layer.y - step);
      if (e.key === 'ArrowDown') layer.y = Math.min(800, layer.y + step);
      syncTransformSliders();
      render();
    }
  });
  document.getElementById('btnLoadDemo').addEventListener('click', () => loadDemoDefaults());

  document.getElementById('assetSearch').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    const ms = document.getElementById('modalSearch');
    if (ms) ms.value = searchQuery;
    renderAssetGrid();
  });

  function syncCatPills(cat) {
    activeCategory = cat;
    document.querySelectorAll('#catPills .pill, #modalCatPills .pill').forEach(b => {
      b.classList.toggle('active', b.dataset.cat === cat);
    });
    renderAssetGrid();
  }

  document.getElementById('catPills').querySelectorAll('.pill').forEach(btn => {
    btn.addEventListener('click', () => syncCatPills(btn.dataset.cat));
  });
  document.getElementById('modalCatPills').querySelectorAll('.pill').forEach(btn => {
    btn.addEventListener('click', () => syncCatPills(btn.dataset.cat));
  });
  document.getElementById('modalSearch').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    document.getElementById('assetSearch').value = searchQuery;
    renderAssetGrid();
  });
  document.getElementById('btnExpandGallery').addEventListener('click', () => {
    document.getElementById('modalSlotLabel').textContent = getActiveSlot().label;
    document.getElementById('galleryModal').classList.add('open');
    renderAssetGrid();
  });
  document.getElementById('btnCloseGallery').addEventListener('click', () => {
    document.getElementById('galleryModal').classList.remove('open');
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.getElementById('galleryModal').classList.remove('open');
  });

  document.getElementById('customUploadInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const idbKey = `idb://upload_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await idbPutBlob(idbKey, file);
      const layer = getActiveSlot().get();
      layer.url = idbKey;
      saveDraftNow();
      await loadImage(idbKey);
      render();
    } catch (_) {
      const objUrl = URL.createObjectURL(file);
      const layer = getActiveSlot().get();
      layer.url = objUrl;
      loadImage(objUrl).then(() => render());
    }
    e.target.value = '';
  });

  // Transform sliders
  document.getElementById('slotScale').addEventListener('input', (e) => {
    const layer = getActiveSlot().get();
    layer.scale = Number(e.target.value);
    document.getElementById('slotScaleVal').textContent = `${Math.round(layer.scale * 100)}%`;
    render();
  });
  document.getElementById('slotX').addEventListener('input', (e) => {
    const layer = getActiveSlot().get();
    layer.x = Number(e.target.value);
    document.getElementById('slotXVal').textContent = Math.round(layer.x);
    render();
  });
  document.getElementById('slotY').addEventListener('input', (e) => {
    const layer = getActiveSlot().get();
    layer.y = Number(e.target.value);
    document.getElementById('slotYVal').textContent = Math.round(layer.y);
    render();
  });

  document.getElementById('slotBright').addEventListener('input', (e) => {
    const layer = getActiveSlot().get();
    layer.brightness = Number(e.target.value);
    document.getElementById('slotBrightVal').textContent = `${layer.brightness}%`;
    render();
  });
  document.getElementById('slotSat').addEventListener('input', (e) => {
    const layer = getActiveSlot().get();
    layer.saturation = Number(e.target.value);
    document.getElementById('slotSatVal').textContent = `${layer.saturation}%`;
    render();
  });
  document.getElementById('btnFlipSlot').addEventListener('click', () => {
    pushUndo();
    const layer = getActiveSlot().get();
    layer.flipX = !layer.flipX;
    syncTransformSliders();
    render();
    showToast(layer.flipX ? '⇄ 已水平翻轉' : '⇄ 已還原方向');
  });

  document.getElementById('btnResetSlot').addEventListener('click', () => {
    pushUndo();
    const layer = getActiveSlot().get();
    layer.scale = 1;
    layer.x = 0;
    layer.y = 0;
    layer.flipX = false;
    layer.brightness = 100;
    layer.saturation = 100;
    syncTransformSliders();
    render();
  });

  document.getElementById('btnClearSlot').addEventListener('click', () => {
    const layer = getActiveSlot().get();
    layer.url = '';
    render();
  });

  document.getElementById('btnClearCache').addEventListener('click', async () => {
    if (!confirm('要清除本機瀏覽器的圖片快取、自訂上傳圖與已保存的封面草稿嗎？')) return;
    try {
      localStorage.removeItem(DRAFT_KEY);
      await idbClearAll().catch(() => {});
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map(n => caches.delete(n)));
      }
      await loadDemoDefaults();
      renderSlotBar();
      renderInspector();
      updateCacheBadge();
      alert('已清除本機快取與草稿！');
    } catch (e) {
      alert('清除失敗：' + e.message);
    }
  });

  function collectAllStateUrls() {
    return [
      state.zeroT.hero.url,
      state.zeroT.boss.url,
      ...state.zeroT.squad.map(x => x.layer.url),
      ...state.split.panels.map(x => x.layer.url),
      state.vs.left.url,
      state.vs.right.url,
      state.guide.hero.url,
      state.guide.lc.url,
    ].filter(Boolean);
  }

  async function init() {
    updateCacheBadge();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').then(() => {
        updateCacheBadge();
        setInterval(updateCacheBadge, 3000);
      }).catch(() => {});
    }

    const hadDraft = restoreDraft();
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.template === currentTemplate);
    });
    const fontSel = document.getElementById('fontFamilySelect');
    if (fontSel) fontSel.value = activeFont;
    const szSel = document.getElementById('safeZoneSelect');
    if (szSel) szSel.value = safeZoneMode;

    renderSlotBar();
    renderInspector();
    if (hadDraft) {
      await Promise.all(collectAllStateUrls().map(loadImage));
    }
    render();

    try {
      const res = await fetch('./assets.json?v=20261231', { cache: 'no-store' });
      const data = await res.json();
      allFolders = data.folders || [];
      flatAssets = [];
      for (const f of allFolders) {
        for (const file of f.files) {
          flatAssets.push({ char: f.name, ...file });
        }
      }
      document.getElementById('assetCountBadge').textContent = `${flatAssets.length} 張`;
      renderAssetGrid();
      if (!hadDraft) {
        await loadDemoDefaults();
      } else {
        await Promise.all(collectAllStateUrls().map(loadImage));
        render();
      }
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => render());
      }
    } catch (err) {
      document.getElementById('assetGrid').innerHTML = `<div class="empty-hint">讀取素材失敗：${err.message}</div>`;
    }
  }

  init();
})();
