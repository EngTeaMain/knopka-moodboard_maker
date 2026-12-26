/* Кнопка — мудборд. Один файл, без сборки и зависимостей. */
(() => {
  'use strict';

  // ---------- Утилиты ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const round1 = v => Math.round(v * 10) / 10;
  const clone = v => JSON.parse(JSON.stringify(v));
  const modKey = e => e.ctrlKey || e.metaKey;

  function rand(n = 6) {
    const a = new Uint8Array(n);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
    let s = '';
    for (const b of a) s += (b % 36).toString(36);
    return s;
  }
  const uid = prefix => prefix + '_' + Date.now().toString(36) + rand(5);

  function icon(name, cls = 'ic') {
    return `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  }
  function plural(n, forms) {
    const n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return forms[0];
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return forms[1];
    return forms[2];
  }
  const pluralText = (n, forms) => n + ' ' + plural(n, forms);
  function formatBytes(b) {
    if (!Number.isFinite(b) || b <= 0) return '0 Б';
    if (b < 1024) return Math.round(b) + ' Б';
    if (b < 1048576) return Math.round(b / 1024) + ' КБ';
    return (b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',') + ' МБ';
  }
  function normRot(r) {
    r = ((r + 180) % 360 + 360) % 360 - 180;
    return Math.abs(r + 180) < 0.001 ? 180 : r;
  }
  function safeFileName(s) {
    return (String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() || 'доска').slice(0, 60);
  }

  // ---------- Константы ----------
  const PAPER = { sand: '#f6d78f', coral: '#f3b7a4', sage: '#c8dfc0', sky: '#bcd8e8', lilac: '#d9c8ea' };
  const PAPER_NAMES = { sand: 'Песок', coral: 'Коралл', sage: 'Шалфей', sky: 'Небо', lilac: 'Сирень' };
  const NOTE_SIZES = { s: 15, m: 18, l: 23 };
  const NOTE_SIZE_NAMES = { s: 'Мелкий', m: 'Средний', l: 'Крупный' };
  const TEXT_SIZES = { s: 18, m: 24, l: 34, xl: 48 };
  const TEXT_SIZE_NAMES = { s: 'Мелкий', m: 'Средний', l: 'Крупный', xl: 'Очень крупный' };
  const FONTS = { sans: 'Гротеск', serif: 'Антиква', mono: 'Моно' };
  const TEXT_COLORS = { ink: 'Чернила', accent: 'Акцент', blue: 'Синий', teal: 'Бирюза', plum: 'Слива' };
  const TEXT_COLOR_VAR = { ink: '--t-ink', accent: '--t-accent', blue: '--t-blue', teal: '--t-teal', plum: '--t-plum' };
  const LINK_TONES = { chalk: 'Светлая', graphite: 'Графит', coral: 'Коралл' };
  const LINK_BADGE = { chalk: '#e2502f', graphite: '#a86812', coral: '#96452f' };
  const LINK_PALETTE = []; // заполняется ниже для экспорта
  const BEZELS = { thin: 'Тонкая', thick: 'Широкая', inset: 'Утопленная', none: 'Без оправы' };
  const BG_MARKS = 'marks';
  const SWATCH_PRESETS = ['#ff5a36', '#f2a93b', '#9fbf5a', '#3fa89a', '#4a9fd8', '#9a63d8', '#e56b8a', '#2b2d30'];
  const SWATCH_NAMES = ['Коралловый', 'Янтарный', 'Шалфейный', 'Бирюзовый', 'Небесный', 'Сиреневый', 'Розовый', 'Графит'];
  const MIN = {
    image: [80, 60], note: [150, 100], text: [90, 22], link: [230, 88], swatch: [86, 108], file: [190, 78],
  };
  const POOL_DIMS = { note: [252, 180], text: [280, 34], link: [300, 104], swatch: [136, 166], image: [240, 180], file: [252, 90] };
  const TYPE_NAMES = { note: 'Заметка', text: 'Текст', link: 'Ссылка', swatch: 'Образец', image: 'Картинка', file: 'Файл' };
  const EDITABLE = new Set(['note', 'text', 'link', 'swatch']);
  const IMAGE_MIME = /^image\/(png|jpe?g|webp|avif|bmp|ico|x-icon)$/i;
  const MAX_IMAGE_SIDE = 2560;
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  const DB_NAME = 'knopka-db';
  const DB_VER = 2;
  const UNDO_LIMIT = 80;
  const ZOOM_MIN = 0.15, ZOOM_MAX = 3.5;
  const PAD_NOTE = 50; // 26px сверху + 24px снизу у .note-paper

  // ---------- DOM ----------
  const els = {
    root: document.documentElement,
    board: $('#board'), world: $('#world'), marquee: $('#marquee'), empty: $('#empty'), dropVeil: $('#drop-veil'),
    title: $('#board-title'), backBtn: $('#back-btn'), brandLink: $('#brand-link'), undoBtn: $('#undo-btn'), redoBtn: $('#redo-btn'),
    exportBtn: $('#export-btn'), exportMenu: $('#export-menu'), themeToggle: $('#theme-toggle'),
    rail: $('#rail'), inspector: $('#inspector'),
    status: $('#status'), statusText: $('#status-text'), countText: $('#count-text'),
    pool: $('#pool'), poolToggle: $('#pool-toggle'), poolBody: $('#pool-body'), poolEmpty: $('#pool-empty'),
    poolList: $('#pool-list'), poolCount: $('#pool-count'), poolHint: $('#pool-hint'), fan: $('#fan'),
    zoomOut: $('#zoom-out'), zoomIn: $('#zoom-in'), zoomVal: $('#zoom-val'), zoomFit: $('#zoom-fit'),
    home: $('#home'), boardsGrid: $('#boards-grid'), homeBoardsSub: $('#home-boards-sub'),
    homePool: $('#home-pool'), homePoolList: $('#home-pool-list'), homePoolEmpty: $('#home-pool-empty'), homePoolSub: $('#home-pool-sub'),
    homeImportBtn: $('#home-import-btn'), trashZone: $('#trash-zone'), dropText: $('#drop-text'),
    renameDialog: $('#rename-dialog'), renameForm: $('#rename-form'), renameInput: $('#rename-input'),
    toast: $('#toast'), fileInput: $('#file-input'), importInput: $('#import-input'),
    linkDialog: $('#link-dialog'), linkForm: $('#link-form'), linkUrl: $('#link-url'), linkTitle: $('#link-title'), linkError: $('#link-error'),
    confirmDialog: $('#confirm-dialog'), confirmTitle: $('#confirm-title'), confirmText: $('#confirm-text'),
    confirmOk: $('#confirm-ok'), confirmCancel: $('#confirm-cancel'),
  };
  const mqMobile = window.matchMedia('(max-width: 760px)');

  // ---------- Состояние ----------
  const S = {
    board: null,
    boards: [],
    blocks: new Map(),        // blockId -> блок (контент и оформление, без координат)
    dirtyBlocks: new Set(),
    dirtyBoards: new Set(),
    deletedBlocks: new Set(),
    deletedBoards: new Set(),
    dirtyAll: false,
    assets: new Map(),        // assetId -> { id, blob, type, name, w, h, url }
    view: 'home',             // 'home' | 'board'
    cam: { x: 0, y: 0, zoom: 1 },
    tool: 'select',
    selection: new Set(),
    editing: null,            // { id, type, el, before, inputBefore, isNewEmpty }
    undo: [],
    redo: [],
    gesture: null,            // активный жест указателя
    marquee: null,
    menuOpen: false,
    space: false,
    saveTimer: 0,
    saveSeq: 0,
    flushing: null,
    db: null,
    idbFailed: false,
    toastTimer: 0,
    colorEditBefore: null,
    linkPoint: null,
    swatchIdx: 0,
    cascade: 0,
    exporting: false,
    lastPointerType: 'mouse',
    poolOpen: true,
    poolSel: null,
    poolDrag: null,
    longPress: null,
    fan: null,
    suppressPoolClick: false,
    homeDrag: null,
    renameBoardId: null,
    pendingFocusTitle: false,
  };

  // ---------- IndexedDB ----------
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('IndexedDB недоступен'));
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VER); } catch (err) { return reject(err); }
      req.onupgradeneeded = ev => {
        const d = req.result;
        const tx = req.transaction;
        if (!d.objectStoreNames.contains('blocks')) d.createObjectStore('blocks', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('boards')) d.createObjectStore('boards', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('assets')) d.createObjectStore('assets', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
        // v1 -> v2: предметы старых досок превращаем в блоки + участников с координатами.
        if (ev.oldVersion > 0 && ev.oldVersion < 2 && tx) {
          const boardsStore = tx.objectStore('boards');
          const blocksStore = tx.objectStore('blocks');
          boardsStore.openCursor().onsuccess = e => {
            const cur = e.target.result;
            if (!cur) return;
            const b = cur.value;
            if (b && Array.isArray(b.items)) {
              const members = [];
              const now = Date.now();
              for (const it of b.items) {
                if (!it || typeof it !== 'object' || typeof it.id !== 'string' || !it.id) continue;
                const block = {};
                for (const k of Object.keys(it)) {
                  if (k === 'x' || k === 'y' || k === 'w' || k === 'h' || k === 'rot' || k === 'addedAt') continue;
                  block[k] = it[k];
                }
                block.createdAt = Number(b.createdAt) || now;
                block.updatedAt = now;
                blocksStore.put(block);
                if (Number.isFinite(it.x) && Number.isFinite(it.y)) {
                  members.push({ blockId: it.id, addedAt: Number(b.createdAt) || now, x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot || 0 });
                }
              }
              cur.update({
                id: b.id, name: String(b.name == null ? '' : b.name),
                createdAt: Number(b.createdAt) || now, updatedAt: Number(b.updatedAt) || now, members,
              });
            }
            cur.continue();
          };
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Не удалось открыть хранилище'));
      req.onblocked = () => reject(new Error('Хранилище занято другой вкладкой'));
    });
  }
  function idbReq(req) {
    return new Promise((res, rej) => {
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error || new Error('Ошибка хранилища'));
    });
  }
  function idbGetAll(store) {
    return idbReq(S.db.transaction(store, 'readonly').objectStore(store).getAll());
  }
  function idbGet(store, key) {
    return idbReq(S.db.transaction(store, 'readonly').objectStore(store).get(key));
  }
  function idbPut(store, value) {
    return new Promise((res, rej) => {
      if (!S.db) return rej(new Error('Хранилище недоступно'));
      let tx;
      try { tx = S.db.transaction(store, 'readwrite'); } catch (err) { return rej(err); }
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error || new Error('Не удалось сохранить'));
      tx.onabort = () => rej(tx.error || new Error('Сохранение прервано'));
      try { tx.objectStore(store).put(value); } catch (err) { try { tx.abort(); } catch (_) {} rej(err); }
    });
  }
  function idbDelete(store, key) {
    return new Promise((res, rej) => {
      if (!S.db) return rej(new Error('Хранилище недоступно'));
      let tx;
      try { tx = S.db.transaction(store, 'readwrite'); } catch (err) { return rej(err); }
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error || new Error('Не удалось удалить'));
      tx.onabort = () => rej(tx.error || new Error('Удаление прервано'));
      try { tx.objectStore(store).delete(key); } catch (err) { try { tx.abort(); } catch (_) {} rej(err); }
    });
  }

  function idbSaveBatch(payload) {
    return new Promise((res, rej) => {
      if (!S.db) return rej(new Error('Хранилище недоступно'));
      let tx;
      try { tx = S.db.transaction(['blocks', 'boards', 'meta'], 'readwrite'); } catch (err) { return rej(err); }
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error || new Error('Не удалось сохранить'));
      tx.onabort = () => rej(tx.error || new Error('Сохранение прервано'));
      try {
        const bs = tx.objectStore('blocks'), bds = tx.objectStore('boards'), ms = tx.objectStore('meta');
        if (payload.replace) { bs.clear(); bds.clear(); }
        for (const id of payload.delBlocks || []) bs.delete(id);
        for (const id of payload.delBoards || []) bds.delete(id);
        for (const b of payload.blocks || []) bs.put(b);
        for (const b of payload.boards || []) bds.put(b);
        if (payload.meta) ms.put(payload.meta);
      } catch (err) { try { tx.abort(); } catch (_) {} rej(err); }
    });
  }

  // ---------- Блоки, доски-каналы и пулы ----------
  const GEOM_KEYS = new Set(['x', 'y', 'w', 'h', 'rot']);
  const VIEW_INTERNAL = new Set(['createdAt', 'updatedAt']);

  function isPlaced(m) {
    return !!m && typeof m.x === 'number' && typeof m.y === 'number' && Number.isFinite(m.x) && Number.isFinite(m.y);
  }
  function makeItemView(member, board) {
    const isMeta = p => p === 'blockId' || p === 'addedAt' || GEOM_KEYS.has(p);
    return new Proxy(member, {
      get(t, p) {
        if (p === 'id') return t.blockId;
        if (isMeta(p)) return t[p];
        if (p === 'createdAt' || p === 'updatedAt') return undefined;
        const b = S.blocks.get(t.blockId);
        return b ? b[p] : undefined;
      },
      set(t, p, v) {
        if (p === 'id') { t.blockId = String(v); return true; }
        if (isMeta(p)) {
          t[p] = v;
          if (GEOM_KEYS.has(p)) touchBoard(board); else S.dirtyBoards.add(board.id);
          return true;
        }
        const b = S.blocks.get(t.blockId);
        if (b) { b[p] = v; b.updatedAt = Date.now(); S.dirtyBlocks.add(b.id); }
        return true;
      },
      has(t, p) {
        if (p === 'id' || isMeta(p)) return true;
        const b = S.blocks.get(t.blockId);
        return !!(b && p in b);
      },
      ownKeys(t) {
        const b = S.blocks.get(t.blockId);
        const keys = ['id'];
        for (const k of Object.keys(t)) if (k !== 'blockId') keys.push(k);
        if (b) for (const k of Object.keys(b)) if (k !== 'id' && !VIEW_INTERNAL.has(k)) keys.push(k);
        return Array.from(new Set(keys));
      },
      getOwnPropertyDescriptor(t, p) {
        if (p === 'id') return { value: t.blockId, writable: true, enumerable: true, configurable: true };
        if (Object.prototype.hasOwnProperty.call(t, p)) return { value: t[p], writable: true, enumerable: true, configurable: true };
        if (p === 'createdAt' || p === 'updatedAt') return undefined;
        const b = S.blocks.get(t.blockId);
        if (b && p in b) return { value: b[p], writable: true, enumerable: true, configurable: true };
        return undefined;
      },
    });
  }
  function rebuildViews(board) {
    if (!board) return;
    board.items = (board.members || []).filter(isPlaced).map(m => makeItemView(m, board));
  }
  function touchBoard(board) {
    if (!board) return;
    board.updatedAt = Date.now();
    S.dirtyBoards.add(board.id);
  }
  function findMember(board, blockId) {
    return board && board.members ? board.members.find(m => m.blockId === blockId) || null : null;
  }
  function isMemberAnywhere(blockId) {
    return S.boards.some(b => findMember(b, blockId));
  }
  function boardsOfBlock(blockId) {
    return S.boards.filter(b => findMember(b, blockId));
  }
  function blocksOfBoard(board, placedOnly) {
    const out = [];
    for (const m of (board && board.members) || []) {
      if (placedOnly && !isPlaced(m)) continue;
      const b = S.blocks.get(m.blockId);
      if (b) out.push(b);
    }
    return out;
  }
  // представления для карточек/превью неактивной доски (у активной уже есть board.items)
  function placedViews(board) {
    if (!board) return [];
    if (board === S.board && Array.isArray(board.items)) return board.items;
    return (board.members || []).filter(isPlaced).map(m => makeItemView(m, board));
  }
  function sortedMemberBlocks(board) {
    return (board && board.members ? board.members : [])
      .slice().sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))
      .map(m => S.blocks.get(m.blockId)).filter(Boolean);
  }
  function globalPoolBlocks() {
    const used = new Set();
    for (const b of S.boards) for (const m of b.members || []) used.add(m.blockId);
    return Array.from(S.blocks.values()).filter(b => !used.has(b.id)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  function boardPoolBlocks(board) {
    const out = [];
    for (const m of (board && board.members) || []) {
      if (isPlaced(m)) continue;
      const b = S.blocks.get(m.blockId);
      if (b) out.push(b);
    }
    return out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  function boardRecord(board) {
    return { id: board.id, name: board.name || '', createdAt: board.createdAt || Date.now(), updatedAt: board.updatedAt || Date.now(), members: board.members || [] };
  }
  function splitPlainItem(it) {
    const block = { id: it.id, type: it.type, createdAt: it.createdAt || Date.now(), updatedAt: Date.now() };
    const member = { blockId: it.id, addedAt: it.addedAt || Date.now() };
    for (const k of Object.keys(it)) {
      if (k === 'id' || k === 'type' || k === 'createdAt' || k === 'updatedAt' || k === 'addedAt') continue;
      if (GEOM_KEYS.has(k)) member[k] = it[k]; else block[k] = it[k];
    }
    return { block, member };
  }
  function addItemsToBoard(board, plainItems) {
    const added = [];
    const now = Date.now();
    for (const raw of plainItems || []) {
      if (!raw || typeof raw !== 'object') continue;
      const plain = Object.assign({}, raw);
      if (!plain.id || S.blocks.has(plain.id) || board.members.some(m => m.blockId === plain.id)) plain.id = uid('i');
      const { block, member } = splitPlainItem(plain);
      block.createdAt = now; block.updatedAt = now; member.addedAt = now;
      S.blocks.set(block.id, block);
      S.dirtyBlocks.add(block.id);
      board.members.push(member);
      added.push(member);
    }
    if (added.length) {
      touchBoard(board);
      if (board === S.board) rebuildViews(board);
    }
    return added;
  }
  function addPoolBlock(raw) {
    const plain = Object.assign({}, raw);
    if (!plain.id || S.blocks.has(plain.id)) plain.id = uid('i');
    const { block } = splitPlainItem(plain);
    block.createdAt = Date.now(); block.updatedAt = Date.now();
    S.blocks.set(block.id, block);
    S.dirtyBlocks.add(block.id);
    return block;
  }
  function assignToPool(board, blockId) {
    if (!board || !S.blocks.has(blockId) || findMember(board, blockId)) return false;
    board.members.push({ blockId, addedAt: Date.now() });
    touchBoard(board);
    if (board === S.board) rebuildViews(board);
    return true;
  }
  function placeBlockOnBoard(board, blockId, geom) {
    if (!board || !S.blocks.has(blockId)) return null;
    let m = findMember(board, blockId);
    if (!m) { m = { blockId, addedAt: Date.now() }; board.members.push(m); }
    m.x = round1(geom.x); m.y = round1(geom.y);
    m.w = Math.max(1, round1(geom.w)); m.h = Math.max(1, round1(geom.h));
    m.rot = geom.rot == null ? 0 : round1(geom.rot);
    touchBoard(board);
    if (board === S.board) rebuildViews(board);
    return m;
  }
  function unplaceBlock(board, blockId) {
    const m = findMember(board, blockId);
    if (!m || !isPlaced(m)) return false;
    for (const k of GEOM_KEYS) delete m[k];
    touchBoard(board);
    if (board === S.board) rebuildViews(board);
    return true;
  }
  function deleteBlockRecord(blockId) {
    S.blocks.delete(blockId);
    S.dirtyBlocks.delete(blockId);
    S.deletedBlocks.add(blockId);
  }
  function removeFromBoard(board, blockId) {
    if (!board) return false;
    const i = board.members.findIndex(m => m.blockId === blockId);
    if (i < 0) return false;
    board.members.splice(i, 1);
    touchBoard(board);
    if (!isMemberAnywhere(blockId)) deleteBlockRecord(blockId);
    if (board === S.board) rebuildViews(board);
    return true;
  }
  function deleteBoardRecord(board) {
    if (!board) return;
    const i = S.boards.indexOf(board);
    if (i >= 0) S.boards.splice(i, 1);
    S.dirtyBoards.delete(board.id);
    S.deletedBoards.add(board.id);
    const ids = Array.from(new Set((board.members || []).map(m => m.blockId)));
    for (const id of ids) if (!isMemberAnywhere(id)) deleteBlockRecord(id);
  }

  // ---------- Камера и координаты ----------
  function screenToWorld(sx, sy) {
    return { x: (sx - S.cam.x) / S.cam.zoom, y: (sy - S.cam.y) / S.cam.zoom };
  }
  function viewAnchor() {
    const mobile = mqMobile.matches;
    return mobile
      ? { x: window.innerWidth / 2, y: 54 + Math.max(120, window.innerHeight - 54 - 150) / 2 }
      : { x: window.innerWidth / 2, y: 58 + Math.max(160, window.innerHeight - 58 - 96) / 2 };
  }
  function applyBg() {
    els.board.dataset.bg = BG_MARKS;
    applyCam();
  }
  function applyCam() {
    const { x, y, zoom } = S.cam;
    els.world.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
    els.world.style.setProperty('--inv', String(1 / zoom));
    els.zoomVal.textContent = Math.round(zoom * 100) + '%';
    els.board.style.backgroundSize = `${36 * zoom}px ${36 * zoom}px`;
    els.board.style.backgroundPosition = `${x}px ${y}px`;
  }
  function zoomAt(sx, sy, z) {
    z = clamp(z, ZOOM_MIN, ZOOM_MAX);
    if (Math.abs(z - S.cam.zoom) < 0.0005) return;
    const w = screenToWorld(sx, sy);
    S.cam.zoom = z;
    S.cam.x = sx - w.x * z;
    S.cam.y = sy - w.y * z;
    applyCam();
  }
  function zoomStep(f) {
    const a = viewAnchor();
    zoomAt(a.x, a.y, S.cam.zoom * f);
  }

  // ---------- Геометрия объектов ----------
  function itemCorners(it) {
    const hw = it.w / 2, hh = it.h / 2;
    const r = (it.rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    const cx = it.x + hw, cy = it.y + hh;
    return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([lx, ly]) => ({ x: cx + lx * c - ly * s, y: cy + lx * s + ly * c }));
  }
  function itemAABB(it) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of itemCorners(it)) {
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
    }
    return { minX, minY, maxX, maxY };
  }
  function bboxOfItems(items) {
    if (!items || !items.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const it of items) {
      const b = itemAABB(it);
      if (b.minX < minX) minX = b.minX; if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX; if (b.maxY > maxY) maxY = b.maxY;
    }
    return { minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
  }
  function fitView() {
    const bb = bboxOfItems(S.board.items);
    const mobile = mqMobile.matches;
    if (!bb) {
      S.cam.zoom = 1;
      S.cam.x = window.innerWidth / 2;
      S.cam.y = window.innerHeight / 2;
      applyCam();
      return;
    }
    const padL = mobile ? 18 : 96, padR = mobile ? 18 : 110, padT = mobile ? 72 : 96, padB = mobile ? 250 : 190;
    const availW = Math.max(60, window.innerWidth - padL - padR);
    const availH = Math.max(60, window.innerHeight - padT - padB);
    const z = clamp(Math.min(availW / bb.w, availH / bb.h, 1.35), ZOOM_MIN, ZOOM_MAX);
    S.cam.zoom = z;
    S.cam.x = padL + availW / 2 - bb.cx * z;
    S.cam.y = padT + availH / 2 - bb.cy * z;
    applyCam();
  }
  function setGeom(el, it) {
    el.style.left = it.x + 'px';
    el.style.top = it.y + 'px';
    el.style.width = it.w + 'px';
    el.style.height = it.h + 'px';
    el.style.transform = `rotate(${it.rot || 0}deg)`;
    positionItemTags(el, it);
  }
  const itemEl = id => els.world.querySelector('.item[data-id="' + String(id).replace(/"/g, '\\"') + '"]');
  const itemsWithId = id => S.board.items.filter(i => i.id === id);
  const singleSelected = () => (S.selection.size === 1 ? S.board.items.find(i => S.selection.has(i.id)) || null : null);

  // ---------- Ссылки ----------
  function normalizeUrl(raw) {
    let s = String(raw || '').trim();
    if (!s) return null;
    if (s.startsWith('//')) s = 'https:' + s;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) {
      if (/^(localhost|[\w-]+(\.[\w-]+)+)(:\d+)?([/?#].*)?$/i.test(s)) s = 'https://' + s;
      else return null;
    }
    let u;
    try { u = new URL(s); } catch (_) { return null; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname) return null;
    return u.href;
  }
  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./i, ''); } catch (_) { return ''; }
  }
  function badgeLetter(title, host) {
    const m = String(title || host || '?').trim().match(/[\p{L}\p{N}]/u);
    return (m ? m[0] : '?').toUpperCase();
  }

  // ---------- Измерение текста ----------
  const _mctx = document.createElement('canvas').getContext('2d');
  function textFontCss(font, px) {
    if (font === 'serif') return `580 ${px}px "Source Serif 4", Georgia, "Times New Roman", serif`;
    if (font === 'mono') return `600 ${px}px ui-monospace, "Cascadia Mono", "SF Mono", Consolas, monospace`;
    return `650 ${px}px Inter, system-ui, -apple-system, "Segoe UI", sans-serif`;
  }
  function measureTextWidth(text, font, px) {
    let w = 0;
    try { _mctx.font = textFontCss(font, px); w = _mctx.measureText(text || '').width; } catch (_) {}
    return Number.isFinite(w) && w > 0 ? w : (text || '').length * px * 0.6;
  }
  function textLineHeight(it) { return (TEXT_SIZES[it.size] || 24) * 1.2; }

  // ---------- Сборка DOM объектов ----------
  function makeHandles() {
    const h = document.createElement('div');
    h.className = 'handles';
    for (const k of ['nw', 'ne', 'se', 'sw']) {
      const s = document.createElement('span');
      s.className = 'handle ' + k;
      s.dataset.handle = k;
      h.appendChild(s);
    }
    const r = document.createElement('span');
    r.className = 'handle rot';
    r.dataset.handle = 'rot';
    r.insertAdjacentHTML('beforeend', icon('rotate'));
    h.appendChild(r);
    return h;
  }

  function buildItem(it) {
    const el = document.createElement('div');
    el.className = 'item item-' + it.type;
    el.dataset.id = it.id;
    el.dataset.type = it.type;
    setGeom(el, it);
    if (it.type === 'image') {
      el.classList.add('bezel-' + (BEZELS[it.bezel] ? it.bezel : 'thin'));
      const ph = document.createElement('div');
      ph.className = 'photo';
      const a = S.assets.get(it.assetId);
      if (a && a.url) {
        const img = new Image();
        img.src = a.url;
        img.alt = '';
        img.draggable = false;
        img.decoding = 'async';
        ph.appendChild(img);
      } else {
        const miss = document.createElement('div');
        miss.className = 'img-missing';
        miss.textContent = 'Картинка не найдена';
        ph.appendChild(miss);
      }
      el.appendChild(ph);
    } else if (it.type === 'note') {
      const p = document.createElement('div');
      p.className = 'note-paper';
      p.style.setProperty('--tone', PAPER[it.tone] || PAPER.sand);
      const t = document.createElement('div');
      t.className = 'note-text size-' + (NOTE_SIZES[it.size] ? it.size : 'm');
      t.dataset.edit = '1';
      t.textContent = it.text || '';
      p.appendChild(t);
      el.appendChild(p);
    } else if (it.type === 'text') {
      const t = document.createElement('div');
      t.className = 'text-body font-' + (FONTS[it.font] ? it.font : 'sans') + ' size-' + (TEXT_SIZES[it.size] ? it.size : 'm');
      t.style.color = 'var(' + (TEXT_COLOR_VAR[it.color] || '--t-ink') + ')';
      t.dataset.edit = '1';
      t.textContent = it.text || '';
      el.appendChild(t);
    } else if (it.type === 'link') {
      const tone = LINK_TONES[it.tone] ? it.tone : 'chalk';
      const card = document.createElement('div');
      card.className = 'link-card tone-' + tone;
      const badge = document.createElement('span');
      badge.className = 'link-badge';
      badge.style.setProperty('--badge', LINK_BADGE[tone]);
      const host = hostOf(it.url) || 'ссылка';
      const title = it.title || host;
      badge.textContent = badgeLetter(title, host);
      const info = document.createElement('div');
      info.className = 'link-info';
      const hs = document.createElement('span');
      hs.className = 'link-host';
      hs.textContent = host;
      const ts = document.createElement('span');
      ts.className = 'link-title';
      ts.dataset.edit = '1';
      ts.textContent = title;
      info.append(hs, ts);
      card.append(badge, info);
      card.insertAdjacentHTML('beforeend', icon('open', 'link-arrow'));
      el.appendChild(card);
    } else if (it.type === 'swatch') {
      const card = document.createElement('div');
      card.className = 'swatch-card';
      const col = document.createElement('div');
      col.className = 'swatch-color';
      col.style.background = it.color;
      const lab = document.createElement('div');
      lab.className = 'swatch-label';
      lab.dataset.edit = '1';
      lab.textContent = it.label || it.color.toUpperCase();
      card.append(col, lab);
      el.appendChild(card);
    } else if (it.type === 'file') {
      const ext = (it.ext || 'FILE').toUpperCase().slice(0, 6);
      const card = document.createElement('div');
      card.className = 'file-card';
      const extEl = document.createElement('div');
      extEl.className = 'file-ext';
      extEl.textContent = ext;
      if (ext.length > 4) extEl.style.fontSize = '8.5px';
      const info = document.createElement('div');
      info.className = 'file-info';
      const name = document.createElement('div');
      name.className = 'file-name';
      name.textContent = it.name || 'Файл';
      const meta = document.createElement('div');
      meta.className = 'file-meta';
      meta.textContent = [it.size ? formatBytes(it.size) : '', ext].filter(Boolean).join(' · ');
      info.append(name, meta);
      card.append(extEl, info);
      el.appendChild(card);
    }
    const tagBoards = boardsOfBlock(it.id);
    if (tagBoards.length) {
      el.insertAdjacentHTML('beforeend', `<span class="item-tags">${tagBoards.map(tagHtml).join('')}</span>`);
      positionItemTags(el, it);
    }
    return el;
  }

  // ---------- Теги, пул и веер досок ----------
  function boardName(board) {
    const s = board && board.name != null ? String(board.name).trim() : '';
    return s || 'Без названия';
  }
  function boardHue(id) {
    const s = String(id || '');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) % 360;
  }
  function tagHtml(board) {
    const name = boardName(board);
    return `<button class="tag" type="button" data-tag-board="${escHtml(board.id)}" style="--tag-h:${boardHue(board.id)}" title="Открыть доску «${escHtml(name)}»"># ${escHtml(name)}</button>`;
  }
  function tagsListHtml(blockId) {
    return boardsOfBlock(blockId).map(tagHtml).join('');
  }
  function positionItemTags(el, it) {
    const tags = el && el.querySelector ? el.querySelector('.item-tags') : null;
    if (!tags) return;
    const ab = itemAABB(it);
    const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
    const tx = (ab.minX + ab.maxX) / 2 - cx;
    const ty = ab.maxY + 5 - cy;
    const r = (it.rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    const lx = tx * c + ty * s;
    const ly = -tx * s + ty * c;
    tags.style.left = (it.w / 2 + lx).toFixed(2) + 'px';
    tags.style.top = (it.h / 2 + ly).toFixed(2) + 'px';
    tags.style.transform = `rotate(${-(it.rot || 0)}deg) translate(-50%, 0)`;
  }
  function refreshTagsDOM() {
    if (S.board) {
      for (const it of S.board.items) {
        const el = itemEl(it.id);
        if (!el) continue;
        const ids = boardsOfBlock(it.id);
        let box = el.querySelector('.item-tags');
        if (!ids.length) { if (box) box.remove(); continue; }
        if (!box) {
          box = document.createElement('span');
          box.className = 'item-tags';
          el.appendChild(box);
        }
        box.innerHTML = ids.map(tagHtml).join('');
        positionItemTags(el, it);
      }
    }
    renderPool();
  }
  function openBoardFromTag(id) {
    if (!id || !S.board || id === S.board.id) return;
    if (!S.boards.some(b => b.id === id)) return;
    openBoardRoute(id);
  }
  function onBoardTagClick(e) {
    const tag = e.target && e.target.closest ? e.target.closest('.tag') : null;
    if (!tag || !els.board.contains(tag)) return;
    e.preventDefault();
    e.stopPropagation();
    const id = tag.dataset.tagBoard;
    if (id) openBoardFromTag(id);
  }

  function poolSummary(b) {
    if (!b) return '';
    const flat = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    if (b.type === 'note') return flat(b.text) || 'Пустая заметка';
    if (b.type === 'text') return flat(b.text) || 'Текст';
    if (b.type === 'link') return flat(b.title) || hostOf(b.url) || 'Ссылка';
    if (b.type === 'swatch') return flat(b.label) || String(b.color || '').toUpperCase() || 'Цвет';
    if (b.type === 'image') {
      const a = b.assetId ? S.assets.get(b.assetId) : null;
      return flat(a && a.name) || 'Картинка';
    }
    if (b.type === 'file') return flat(b.name) || 'Файл';
    return TYPE_NAMES[b.type] || 'Блок';
  }
  function poolThumbInner(b) {
    if (b.type === 'image') {
      const a = b.assetId ? S.assets.get(b.assetId) : null;
      if (a && a.url) return `<img class="pool-thumb-img" src="${escHtml(a.url)}" alt="" draggable="false">`;
    } else if (b.type === 'swatch') {
      return `<span class="pool-thumb-swatch" style="background:${normHex(b.color)}"></span>`;
    }
    return icon(b.type || 'file');
  }
  function poolThumbHtml(b) {
    return `<span class="pool-thumb">${poolThumbInner(b)}</span>`;
  }
  function poolCardHtml(b) {
    const name = poolSummary(b);
    const sel = S.poolSel === b.id;
    const tags = tagsListHtml(b.id);
    return `<div class="pool-card${sel ? ' is-selected' : ''}" role="listitem" tabindex="0" data-pool-id="${escHtml(b.id)}" title="${escHtml(name)}">
      ${poolThumbHtml(b)}
      <span class="pool-info">
        <span class="pool-type">${escHtml(TYPE_NAMES[b.type] || 'Блок')}</span>
        <span class="pool-text">${escHtml(name)}</span>
        ${tags ? `<span class="pool-tags">${tags}</span>` : ''}
      </span>
      <button class="ib danger pool-del" type="button" data-pool-del="${escHtml(b.id)}" aria-label="Убрать из доски" title="Убрать из доски">${icon('trash')}</button>
    </div>`;
  }
  function poolDefaultHint() {
    const n = S.board ? boardPoolBlocks(S.board).length : 0;
    return n ? 'Перетащите карточку на холст' : 'Стяните блок с холста сюда';
  }
  function resetPoolHint() {
    if (els.poolHint) els.poolHint.textContent = poolDefaultHint();
  }
  function renderPool() {
    if (!els.pool) return;
    const board = S.board;
    const list = board ? boardPoolBlocks(board) : [];
    if (S.poolSel && !list.some(b => b.id === S.poolSel)) S.poolSel = null;
    els.pool.classList.toggle('is-empty', list.length === 0);
    els.pool.classList.toggle('is-collapsed', !S.poolOpen);
    els.poolToggle.setAttribute('aria-expanded', S.poolOpen ? 'true' : 'false');
    els.poolEmpty.hidden = list.length > 0;
    els.poolCount.textContent = String(list.length);
    els.poolList.innerHTML = list.map(poolCardHtml).join('');
    if (!S.poolDrag) resetPoolHint();
  }
  function selectPoolCard(id) {
    if (!id) return;
    if (S.poolSel !== id) {
      S.poolSel = id;
      for (const el of $$('.pool-card', els.poolList)) el.classList.toggle('is-selected', el.dataset.poolId === id);
    }
    if (S.selection.size) {
      S.selection.clear();
      syncSelectionUI();
      renderInspector();
    }
  }
  function clearPoolSel() {
    if (!S.poolSel) return;
    S.poolSel = null;
    for (const el of $$('.pool-card', els.poolList)) el.classList.remove('is-selected');
  }
  async function deletePoolBlock(id, opts = {}) {
    if (!S.board || !S.blocks.has(id)) return false;
    const b = S.blocks.get(id);
    const others = boardsOfBlock(id).filter(x => x.id !== S.board.id);
    if (opts.confirm) {
      const ok = await askConfirm(others.length ? {
        title: 'Убрать из доски?',
        text: `Блок «${poolSummary(b)}» уберётся из «${boardName(S.board)}», но останется в других досках (${others.map(x => '«' + boardName(x) + '»').join(', ')}).`,
        okLabel: 'Убрать из доски', cancelLabel: 'Оставить',
      } : {
        title: 'Удалить блок?',
        text: `Блок «${poolSummary(b)}» будет удалён с этого компьютера. Отменить это будет нельзя.`,
        okLabel: 'Удалить', cancelLabel: 'Оставить',
      });
      if (!ok) return false;
    }
    const prev = snapshot();
    removeFromBoard(S.board, id);
    S.selection.delete(id);
    if (S.poolSel === id) S.poolSel = null;
    pushUndo(prev);
    renderItems();
    renderInspector();
    scheduleSave();
    return true;
  }
  function onPoolClick(e) {
    const t = e.target;
    const tag = t && t.closest ? t.closest('.tag') : null;
    if (tag && els.poolList.contains(tag)) {
      e.stopPropagation();
      const id = tag.dataset.tagBoard;
      if (id) openBoardFromTag(id);
      return;
    }
    const del = t && t.closest ? t.closest('[data-pool-del]') : null;
    if (del) {
      e.stopPropagation();
      deletePoolBlock(del.dataset.poolDel, { confirm: true }).catch(err => {
        console.warn('Кнопка: не удалось убрать блок из пула', err);
        toast('Не удалось удалить блок');
      });
      return;
    }
    if (S.suppressPoolClick) { S.suppressPoolClick = false; return; }
    const card = t && t.closest ? t.closest('[data-pool-id]') : null;
    if (card && els.poolList.contains(card)) selectPoolCard(card.dataset.poolId);
  }
  function onPoolKeyDown(e) {
    const t = e.target;
    const card = t && t.closest ? t.closest('[data-pool-id]') : null;
    if (!card || !els.poolList.contains(card)) return;
    if (t.closest('button')) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      selectPoolCard(card.dataset.poolId);
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      e.stopPropagation();
      deletePoolBlock(card.dataset.poolId, { confirm: false }).catch(err => {
        console.warn('Кнопка: не удалось удалить блок', err);
        toast('Не удалось удалить блок');
      });
    }
  }
  function poolHit(x, y, margin = 14) {
    if (!els.pool) return false;
    const r = els.pool.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    return x >= r.left - margin && x <= r.right + margin && y >= r.top - margin && y <= r.bottom + margin;
  }
  function overBoardCanvas(x, y) {
    if (!S.board) return false;
    if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
    const hit = document.elementFromPoint(x, y);
    return !!(hit && hit.closest && hit.closest('#board'));
  }
  function onPoolPointerDown(e) {
    if (S.gesture || S.poolDrag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const t = e.target;
    if (t && t.closest && (t.closest('.tag') || t.closest('[data-pool-del]'))) return;
    const card = t && t.closest ? t.closest('[data-pool-id]') : null;
    if (!card || !els.poolList.contains(card)) return;
    S.suppressPoolClick = false;
    S.poolDrag = {
      pointerId: e.pointerId, id: card.dataset.poolId, card,
      startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
      active: false, ghost: null,
    };
    try { card.setPointerCapture(e.pointerId); } catch (_) {}
  }
  function onPoolPointerMove(e) {
    const d = S.poolDrag;
    if (!d || e.pointerId !== d.pointerId) return;
    d.x = e.clientX; d.y = e.clientY;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 6) return;
      const b = S.blocks.get(d.id);
      if (!b) { finishPoolDrag(true); return; }
      d.active = true;
      clearPoolSel();
      closeFan(false);
      d.card.classList.add('is-drag-origin');
      document.body.classList.add('is-dragging');
      const g = document.createElement('div');
      g.className = 'pool-ghost';
      g.innerHTML = `<span class="pool-ghost-ic">${poolThumbInner(b)}</span><span>${escHtml(TYPE_NAMES[b.type] || 'Блок')}</span>`;
      document.body.appendChild(g);
      d.ghost = g;
    }
    e.preventDefault();
    d.ghost.style.left = e.clientX + 'px';
    d.ghost.style.top = e.clientY + 'px';
    const over = overBoardCanvas(e.clientX, e.clientY);
    els.board.classList.toggle('is-pool-drop', over);
    if (els.poolHint) els.poolHint.textContent = over ? 'Отпустите на холсте' : 'Перетащите карточку на холст';
  }
  function onPoolPointerUp(e) {
    const d = S.poolDrag;
    if (!d || e.pointerId !== d.pointerId) return;
    finishPoolDrag(false);
  }
  function onPoolPointerCancel(e) {
    const d = S.poolDrag;
    if (!d || e.pointerId !== d.pointerId) return;
    finishPoolDrag(true);
  }
  function finishPoolDrag(cancelled) {
    const d = S.poolDrag;
    if (!d) return;
    S.poolDrag = null;
    try { d.card.releasePointerCapture(d.pointerId); } catch (_) {}
    d.card.classList.remove('is-drag-origin');
    els.board.classList.remove('is-pool-drop');
    document.body.classList.remove('is-dragging');
    if (d.ghost) d.ghost.remove();
    if (!d.active) { resetPoolHint(); return; }
    S.suppressPoolClick = true;
    setTimeout(() => { S.suppressPoolClick = false; }, 0);
    const b = S.blocks.get(d.id);
    const over = !cancelled && !!b && overBoardCanvas(d.x, d.y);
    els.pool.classList.remove('is-drop-ready');
    if (!over) { resetPoolHint(); return; }
    const prev = snapshot();
    let dims = POOL_DIMS[b.type] || [240, 160];
    if (b.type === 'image') {
      const a = b.assetId ? S.assets.get(b.assetId) : null;
      if (a && a.w > 0 && a.h > 0) { const fit = fitImageSize(a.w, a.h); dims = [fit.w, fit.h]; }
    }
    const p = screenToWorld(d.x, d.y);
    placeBlockOnBoard(S.board, b.id, { x: p.x - dims[0] / 2, y: p.y - dims[1] / 2, w: dims[0], h: dims[1], rot: 0 });
    S.selection = new Set([b.id]);
    S.poolSel = null;
    S.lastClick = null;
    renderItems();
    const it = itemsWithId(b.id)[0];
    if (it) {
      if (it.type === 'note') fitNoteHeight(it);
      else if (it.type === 'text') { fitTextHeight(it); const el = itemEl(it.id); if (el) setGeom(el, it); }
    }
    pushUndo(prev);
    markNew([b.id]);
    renderInspector();
    scheduleSave();
  }

  function selectionScreenAnchor() {
    const items = S.board ? S.board.items.filter(it => S.selection.has(it.id)) : [];
    const bb = bboxOfItems(items);
    if (!bb) return viewAnchor();
    return {
      x: clamp(S.cam.x + bb.cx * S.cam.zoom, 20, Math.max(20, window.innerWidth - 20)),
      y: clamp(S.cam.y + bb.minY * S.cam.zoom, 64, Math.max(64, window.innerHeight - 20)),
    };
  }
  function openFan(blockIds, x, y) {
    if (!S.board || !els.fan) return;
    const ids = Array.from(new Set(blockIds || [])).filter(id => S.blocks.has(id));
    if (!ids.length) return;
    if (S.editing) finishEdit({ cancel: false });
    closeExportMenu(false);
    S.fan = { ids, x, y };
    els.fan.hidden = false;
    renderFan();
    const first = els.fan.querySelector('.fan-btn:not([aria-disabled="true"])') || els.fan.querySelector('.fan-btn');
    if (first) { try { first.focus({ preventScroll: true }); } catch (_) {} }
  }
  function closeFan(refocus = false) {
    if (!S.fan) return;
    S.fan = null;
    const active = document.activeElement;
    const hadFocus = !!(els.fan && active && els.fan.contains(active));
    if (els.fan) {
      els.fan.hidden = true;
      els.fan.innerHTML = '';
    }
    if (refocus && hadFocus) { try { active.blur(); } catch (_) {} }
  }
  function renderFan() {
    const f = S.fan;
    if (!f || !els.fan) return;
    const parts = [];
    S.boards.forEach((b, i) => {
      const cur = !!(S.board && b.id === S.board.id);
      const present = f.ids.filter(id => !!findMember(b, id)).length;
      const all = present === f.ids.length;
      const dis = cur || all;
      let mark = '';
      if (cur) mark = '<span class="fan-mark">текущая</span>';
      else if (all) mark = '<span class="fan-mark">уже есть</span>';
      else if (present > 0) mark = '<span class="fan-mark">частично</span>';
      const title = cur ? 'Текущая доска' : all ? 'Блок уже в этой доске' : (present > 0 ? 'Добавить недостающие блоки в пул доски' : 'Добавить в пул доски') + ' «' + boardName(b) + '»';
      parts.push(`<button class="fan-btn${cur ? ' is-current' : ''}${present > 0 ? ' is-has' : ''}" type="button" role="menuitem" data-fan-board="${escHtml(b.id)}" style="--tag-h:${boardHue(b.id)};--i:${i}" aria-disabled="${dis ? 'true' : 'false'}" title="${escHtml(title)}"><span class="fan-dot"></span><span class="fan-name">${escHtml(boardName(b))}</span>${mark}</button>`);
    });
    els.fan.innerHTML = parts.join('');
    layoutFan();
  }
  function layoutFan() {
    const f = S.fan;
    if (!f || !els.fan) return;
    const btns = $$('.fan-btn', els.fan);
    if (!btns.length) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const gap = 8, rowGap = 8, margin = 8;
    const bh = Math.max(34, btns[0].offsetHeight || 34);
    const maxW = Math.max(120, Math.min(vw - margin * 2, 820));
    const rows = [];
    let row = [], rowW = 0;
    for (const b of btns) {
      const bw = b.offsetWidth || 96;
      if (row.length && rowW + gap + bw > maxW) { rows.push({ items: row, w: rowW }); row = []; rowW = 0; }
      rowW += (row.length ? gap : 0) + bw;
      row.push(b);
    }
    if (row.length) rows.push({ items: row, w: rowW });
    const widest = Math.max(...rows.map(r => r.w), 40);
    const totalH = rows.length * bh + (rows.length - 1) * rowGap;
    const cx = clamp(f.x, margin + widest / 2, Math.max(margin + widest / 2, vw - margin - widest / 2));
    let top = f.y - 26 - totalH;
    if (top < 58) top = f.y + 26;
    top = clamp(top, 58, Math.max(58, vh - margin - totalH));
    rows.forEach((r, ri) => {
      let x = cx - r.w / 2;
      const cy = top + ri * (bh + rowGap) + bh / 2;
      r.items.forEach((b, ci) => {
        const bw = b.offsetWidth || 96;
        const t = r.items.length > 1 ? (ci / (r.items.length - 1)) * 2 - 1 : 0;
        const arc = (t * t) * 14 - 5;
        b.style.left = (x + bw / 2).toFixed(1) + 'px';
        b.style.top = (cy + arc).toFixed(1) + 'px';
        x += bw + gap;
      });
    });
  }
  function onFanClick(e) {
    if (!S.fan) return;
    const t = e.target;
    const btn = t && t.closest ? t.closest('[data-fan-board]') : null;
    if (!btn || !els.fan.contains(btn)) { closeFan(true); return; }
    e.preventDefault();
    e.stopPropagation();
    if (btn.getAttribute('aria-disabled') === 'true') return;
    const board = S.boards.find(b => b.id === btn.dataset.fanBoard);
    if (!board) return;
    const ids = S.fan.ids.slice();
    const missing = ids.filter(id => !findMember(board, id));
    if (!missing.length) return;
    const prev = snapshot();
    let added = 0;
    for (const id of missing) if (assignToPool(board, id)) added++;
    closeFan(true);
    if (!added) return;
    pushUndo(prev);
    refreshTagsDOM();
    scheduleSave();
    const name = boardName(board);
    toast(added > 1
      ? `Добавлено в «${name}»: ${pluralText(added, ['блок', 'блока', 'блоков'])}`
      : `Блок добавлен в пул доски «${name}»`);
  }
  function onBoardContextMenu(e) {
    if (!S.board) return;
    const t = e.target;
    const root = t && t.closest ? t.closest('.item') : null;
    if (root && els.world.contains(root)) {
      e.preventDefault();
      cancelLongPress();
      finishPoolDrag(true);
      if (S.editing) finishEdit({ cancel: false });
      const id = root.dataset.id;
      if (!S.blocks.has(id)) return;
      if (!S.selection.has(id)) {
        S.selection = new Set([id]);
        syncSelectionUI();
        renderInspector();
      }
      const ids = S.selection.has(id) ? Array.from(S.selection) : [id];
      openFan(ids, clamp(e.clientX, 16, Math.max(16, window.innerWidth - 16)), clamp(e.clientY, 16, Math.max(16, window.innerHeight - 16)));
      return;
    }
    if (S.fan) { e.preventDefault(); closeFan(true); }
  }
  function onPoolContextMenu(e) {
    const card = e.target && e.target.closest ? e.target.closest('[data-pool-id]') : null;
    if (!card || !els.poolList.contains(card)) return;
    e.preventDefault();
    finishPoolDrag(true);
    if (S.editing) finishEdit({ cancel: false });
    const id = card.dataset.poolId;
    if (!S.blocks.has(id)) return;
    selectPoolCard(id);
    openFan([id], clamp(e.clientX, 16, Math.max(16, window.innerWidth - 16)), clamp(e.clientY, 16, Math.max(16, window.innerHeight - 16)));
  }
  function startLongPress(g) {
    cancelLongPress();
    if (S.lastPointerType !== 'touch' && S.lastPointerType !== 'pen') return;
    const id = g.clickId, x0 = g.startX, y0 = g.startY;
    S.longPress = {
      pointerId: g.pointerId,
      timer: setTimeout(() => {
        if (!S.longPress || S.gesture !== g) return;
        S.longPress = null;
        if (S.fan) return;
        finishGesture(true);
        if (!S.blocks.has(id)) return;
        const ids = S.selection.has(id) ? Array.from(S.selection) : [id];
        openFan(ids, clamp(x0, 16, Math.max(16, window.innerWidth - 16)), clamp(y0, 16, Math.max(16, window.innerHeight - 16)));
      }, 520),
    };
  }
  function cancelLongPress() {
    if (!S.longPress) return;
    clearTimeout(S.longPress.timer);
    S.longPress = null;
  }
  function fanIbHtml() {
    return `<button class="ib ib-wide" type="button" data-ins="fan" aria-label="Добавить в доску" title="Добавить блок в пул выбранной доски"><svg class="ic" aria-hidden="true"><use href="#i-shelf"/></svg><span>В доску</span></button>`;
  }

  function syncSelectionUI() {
    for (const h of $$('.handles', els.world)) h.remove();
    for (const el of $$('.item', els.world)) {
      const id = el.dataset.id;
      el.classList.toggle('is-selected', S.selection.has(id));
      el.classList.toggle('is-editing', !!S.editing && S.editing.id === id);
    }
    if (S.selection.size === 1 && !S.editing) {
      const it = singleSelected();
      const el = it && itemEl(it.id);
      if (el) el.appendChild(makeHandles());
    }
  }

  function renderItems() {
    const frag = document.createDocumentFragment();
    for (const it of S.board.items) frag.appendChild(buildItem(it));
    els.world.replaceChildren(frag);
    syncSelectionUI();
    els.empty.hidden = S.board.items.length > 0;
    updateCount();
    renderPool();
  }

  function refreshItem(it) {
    const old = itemEl(it.id);
    if (!old) { renderItems(); return; }
    const fresh = buildItem(it);
    old.replaceWith(fresh);
    syncSelectionUI();
  }

  function fitTextHeight(it) {
    const box = itemEl(it.id);
    if (!box) return;
    const body = box.querySelector('.text-body');
    if (!body) return;
    body.style.height = 'auto';
    const need = Math.max(MIN.text[1], Math.ceil(body.scrollHeight || 0));
    body.style.height = '';
    it.h = need;
    box.style.height = need + 'px';
  }
  function fitNoteHeight(it) {
    const box = itemEl(it.id);
    if (!box) return;
    const t = box.querySelector('.note-text');
    if (!t) return;
    const need = Math.max(MIN.note[1], Math.ceil((t.scrollHeight || 0) + PAD_NOTE)); // только растёт
    if (need > it.h) {
      it.h = need;
      box.style.height = need + 'px';
    }
  }

  function updateEmpty() {
    els.empty.hidden = !!(S.board && S.board.items.length);
  }
  function updateCount() {
    const n = S.board ? S.board.items.length : 0;
    els.countText.textContent = pluralText(n, ['предмет', 'предмета', 'предметов']);
  }
  function setStatus(state) {
    els.status.dataset.state = state;
    els.statusText.textContent = state === 'saved' ? 'Сохранено' : state === 'saving' ? 'Сохраняем…' : 'Не сохраняется';
    els.status.title = state === 'error' ? 'Хранилище недоступно: изменения останутся только до закрытия вкладки' : '';
  }
  function updateHistoryUI() {
    els.undoBtn.disabled = S.undo.length === 0;
    els.redoBtn.disabled = S.redo.length === 0;
  }

  // ---------- История ----------
  function snapshot() {
    return JSON.stringify({
      blocks: Array.from(S.blocks.values()),
      boards: S.boards.map(boardRecord),
    });
  }
  function pushUndo(prev) {
    if (typeof prev !== 'string' || prev === snapshot()) return false;
    S.undo.push(prev);
    if (S.undo.length > UNDO_LIMIT) S.undo.shift();
    S.redo.length = 0;
    updateHistoryUI();
    return true;
  }
  function restoreSnapshot(str) {
    let d;
    try { d = JSON.parse(str); } catch (_) { return; }
    if (!d || !Array.isArray(d.blocks) || !Array.isArray(d.boards)) return;
    const curId = S.board ? S.board.id : null;
    S.blocks = new Map();
    for (const b of d.blocks) if (b && typeof b === 'object' && typeof b.id === 'string' && b.id) S.blocks.set(b.id, b);
    S.boards = [];
    for (const b of d.boards) {
      if (!b || typeof b !== 'object' || typeof b.id !== 'string' || !b.id) continue;
      S.boards.push({
        id: b.id,
        name: String(b.name == null ? '' : b.name),
        members: Array.isArray(b.members) ? b.members.filter(m => m && typeof m.blockId === 'string' && S.blocks.has(m.blockId)) : [],
        createdAt: Number(b.createdAt) || Date.now(),
        updatedAt: Number(b.updatedAt) || Date.now(),
      });
    }
    S.board = S.boards.find(b => b.id === curId) || S.boards[0] || makeBoard('Моя доска');
    if (!S.boards.length) S.boards.push(S.board);
    rebuildViews(S.board);
    if (els.title) els.title.value = S.board.name || '';
    cancelLongPress();
    finishPoolDrag(true);
    closeFan(false);
    S.poolSel = null;
    S.selection = new Set([...S.selection].filter(id => S.board.items.some(i => i.id === id)));
    S.colorEditBefore = null;
    // снимок мог изменить состав блоков и досок (включая удаления) — сохраняем всё состояние
    S.dirtyAll = true;
    S.dirtyBlocks.clear(); S.dirtyBoards.clear(); S.deletedBlocks.clear(); S.deletedBoards.clear();
    applyBg();
    renderItems();
    renderInspector();
    updateEmpty();
    updateCount();
    updateHistoryUI();
    if (S.view === 'home') renderHome();
    scheduleSave();
  }
  function doUndo() {
    if (S.editing) finishEdit({ cancel: true });
    if (!S.undo.length) return;
    const cur = snapshot();
    const prev = S.undo.pop();
    S.redo.push(cur);
    restoreSnapshot(prev);
  }
  function doRedo() {
    if (S.editing || !S.redo.length) return;
    const cur = snapshot();
    const next = S.redo.pop();
    S.undo.push(cur);
    restoreSnapshot(next);
  }

  // ---------- Выделение ----------
  function setSelection(ids) {
    S.selection = new Set((ids || []).filter(id => S.board.items.some(i => i.id === id)));
    syncSelectionUI();
    renderInspector();
  }
  function selectOnly(id) { setSelection([id]); }
  function clearSelection() {
    if (!S.selection.size) return;
    S.selection.clear();
    syncSelectionUI();
    renderInspector();
  }
  function selectAll() {
    if (S.editing) finishEdit({ cancel: false });
    setSelection(S.board.items.map(i => i.id));
  }
  function deleteSelection() {
    if (S.editing) finishEdit({ cancel: false });
    if (!S.selection.size) return;
    const prev = snapshot();
    for (const id of Array.from(S.selection)) removeFromBoard(S.board, id);
    S.selection.clear();
    pushUndo(prev);
    renderItems();
    renderInspector();
    updateEmpty();
    updateCount();
    scheduleSave();
  }
  function duplicateSelection() {
    if (S.editing) finishEdit({ cancel: false });
    if (!S.selection.size) return;
    const prev = snapshot();
    const copies = S.board.items.filter(it => S.selection.has(it.id)).map(it => {
      const c = clone(it);
      c.id = uid('i');
      c.x = round1(c.x + 18);
      c.y = round1(c.y + 18);
      return c;
    });
    const added = addItemsToBoard(S.board, copies);
    S.selection = new Set(added.map(m => m.blockId));
    pushUndo(prev);
    renderItems();
    renderInspector();
    scheduleSave();
  }
  function nudgeSelection(dx, dy, coalesce = false) {
    if (!S.selection.size) return;
    const prev = snapshot();
    for (const it of S.board.items) {
      if (!S.selection.has(it.id)) continue;
      it.x = round1(it.x + dx);
      it.y = round1(it.y + dy);
      const el = itemEl(it.id);
      if (el) setGeom(el, it);
    }
    if (!coalesce || !S.nudgeActive) pushUndo(prev);
    S.nudgeActive = true;
    clearTimeout(S.nudgeTimer);
    S.nudgeTimer = setTimeout(() => { S.nudgeActive = false; }, 650);
    scheduleSave();
  }

  // ---------- Сохранение ----------
  function scheduleSave() {
    S.saveSeq++;
    if (S.idbFailed) { setStatus('error'); return; }
    if (!S.dirtyAll && !S.dirtyBlocks.size && !S.dirtyBoards.size && !S.deletedBlocks.size && !S.deletedBoards.size) return;
    setStatus('saving');
    clearTimeout(S.saveTimer);
    S.saveTimer = setTimeout(() => { flushSave().catch(() => {}); }, 280);
  }
  async function flushSave() {
    if (S.saveTimer) { clearTimeout(S.saveTimer); S.saveTimer = 0; }
    const dirtyBlocks = Array.from(S.dirtyBlocks);
    const dirtyBoards = Array.from(S.dirtyBoards);
    const delBlocks = Array.from(S.deletedBlocks);
    const delBoards = Array.from(S.deletedBoards);
    const all = S.dirtyAll;
    if (!dirtyBlocks.length && !dirtyBoards.length && !delBlocks.length && !delBoards.length && !all) return;
    if (S.idbFailed || !S.db) { setStatus('error'); return; }
    const seq = S.saveSeq;
    const blocks = all
      ? Array.from(S.blocks.values())
      : dirtyBlocks.map(id => S.blocks.get(id)).filter(Boolean);
    const boards = all
      ? S.boards.map(boardRecord)
      : dirtyBoards.map(id => S.boards.find(b => b.id === id)).filter(Boolean).map(boardRecord);
    // запоминаем, что уже отдано в транзакцию, чтобы при ошибке вернуть в очередь
    S.dirtyBlocks.clear(); S.dirtyBoards.clear(); S.deletedBlocks.clear(); S.deletedBoards.clear(); S.dirtyAll = false;
    const payload = {
      replace: all,
      blocks, boards,
      delBlocks: all ? [] : delBlocks,
      delBoards: all ? [] : delBoards,
      meta: S.board ? { key: 'lastBoardId', value: S.board.id } : null,
    };
    try {
      await idbSaveBatch(payload);
      if (seq === S.saveSeq) setStatus('saved');
    } catch (err) {
      console.warn('Кнопка: не удалось сохранить изменения', err);
      S.dirtyAll = S.dirtyAll || all;
      for (const id of dirtyBlocks) if (S.blocks.has(id)) S.dirtyBlocks.add(id);
      for (const id of dirtyBoards) if (S.boards.some(b => b.id === id)) S.dirtyBoards.add(id);
      for (const id of delBlocks) if (!S.blocks.has(id)) S.deletedBlocks.add(id);
      for (const id of delBoards) if (!S.boards.some(b => b.id === id)) S.deletedBoards.add(id);
      if (seq === S.saveSeq) setStatus('error');
      throw err;
    }
  }

  // ---------- Редактирование текста на месте ----------
  const PLAINTEXT_OK = (() => {
    try { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only'; }
    catch (_) { return false; }
  })();

  function editFieldClass(type) {
    return type === 'note' ? 'note-text' : type === 'text' ? 'text-body' : type === 'link' ? 'link-title' : type === 'swatch' ? 'swatch-label' : null;
  }
  function readEditable(el, single) {
    let s = typeof el.innerText === 'string' ? el.innerText : (el.textContent || '');
    s = s.replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n');
    if (single) s = s.replace(/\n+/g, ' ');
    return s;
  }
  function setEditableText(el, text) {
    el.textContent = text;
    try {
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    } catch (_) {}
  }

  function handleEditInput(ed) {
    const it = itemsWithId(ed.id)[0];
    if (!it) return;
    const single = ed.type !== 'note' && ed.type !== 'text';
    let s = readEditable(ed.el, single);
    if (ed.type === 'link') {
      if (s.length > 80) { s = s.slice(0, 80); setEditableText(ed.el, s); }
      it.title = s;
    } else if (ed.type === 'swatch') {
      if (s.length > 24) { s = s.slice(0, 24); setEditableText(ed.el, s); }
      it.label = s;
    } else {
      it.text = s;
      if (ed.type === 'note') fitNoteHeight(it);
      else fitTextHeight(it);
    }
    scheduleSave();
  }

  function handleEditKeyDown(e, ed) {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      finishEdit({ cancel: true });
      return;
    }
    if (modKey(e) && e.key === 'Enter') {
      e.preventDefault();
      finishEdit({ cancel: false });
      return;
    }
    if (ed.type !== 'note' && ed.type !== 'text') {
      if (e.key === 'Enter') {
        e.preventDefault();
        finishEdit({ cancel: false });
        return;
      }
      // не даём вставлять перенос строки в однострочные подписи
      if (e.key === 'Enter' && e.shiftKey) e.preventDefault();
    }
  }

  function handleEditPaste(e, ed) {
    e.preventDefault();
    e.stopPropagation();
    const cd = e.clipboardData;
    let s = cd ? cd.getData('text/plain') || '' : '';
    s = s.replace(/\r\n?/g, '\n');
    if (ed.type !== 'note' && ed.type !== 'text') s = s.replace(/\s+/g, ' ').trim();
    let ok = false;
    try { ok = document.execCommand('insertText', false, s); } catch (_) {}
    if (!ok) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount) {
        const r = sel.getRangeAt(0);
        r.deleteContents();
        const node = document.createTextNode(s);
        r.insertNode(node);
        r.setStartAfter(node);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
      }
    }
    handleEditInput(ed);
  }

  function startEdit(it, opts = {}) {
    if (!it || !EDITABLE.has(it.type)) return;
    if (S.editing) {
      if (S.editing.id === it.id) return;
      finishEdit({ cancel: false });
      it = itemsWithId(it.id)[0];
      if (!it) return;
    }
    const root = itemEl(it.id);
    if (!root) return;
    const cls = editFieldClass(it.type);
    const target = cls && root.querySelector('.' + cls);
    if (!target) return;
    const before = opts.before || snapshot();
    const inputBefore = JSON.stringify(it);
    S.selection = new Set([it.id]);
    S.editing = {
      id: it.id,
      type: it.type,
      el: target,
      root,
      before,
      inputBefore,
      isNewEmpty: !!opts.isNewEmpty,
      cleanup: null,
    };
    const ed = S.editing;
    target.setAttribute('contenteditable', PLAINTEXT_OK ? 'plaintext-only' : 'true');
    target.spellcheck = false;
    target.setAttribute('autocapitalize', 'off');
    const onInput = () => { if (S.editing === ed) handleEditInput(ed); };
    const onKeyDown = e => { if (S.editing === ed) handleEditKeyDown(e, ed); };
    const onBlur = () => { if (S.editing === ed) finishEdit({ cancel: false }); };
    const onPaste = e => { if (S.editing === ed) handleEditPaste(e, ed); };
    const onDragStart = e => e.stopPropagation();
    target.addEventListener('input', onInput);
    target.addEventListener('keydown', onKeyDown);
    target.addEventListener('blur', onBlur);
    target.addEventListener('paste', onPaste);
    target.addEventListener('dragstart', onDragStart);
    ed.cleanup = () => {
      target.removeEventListener('input', onInput);
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('blur', onBlur);
      target.removeEventListener('paste', onPaste);
      target.removeEventListener('dragstart', onDragStart);
    };
    syncSelectionUI();
    renderInspector();
    try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); }
    try {
      const range = document.createRange();
      range.selectNodeContents(target);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (_) {}
  }

  function finishEdit(opts = {}) {
    const ed = S.editing;
    if (!ed) return;
    S.editing = null;
    if (ed.cleanup) ed.cleanup();
    const root = ed.root && ed.root.isConnected ? ed.root : itemEl(ed.id);
    if (ed.el && ed.el.isConnected) ed.el.removeAttribute('contenteditable');
    if (root) root.classList.remove('is-editing');

    if (opts.cancel) {
      restoreSnapshot(ed.before);
      return;
    }

    let it = itemsWithId(ed.id)[0];
    if (it && ed.el) {
      const single = ed.type !== 'note' && ed.type !== 'text';
      const s = readEditable(ed.el, single);
      if (ed.type === 'link') {
        const t = s.replace(/\s+/g, ' ').trim().slice(0, 80);
        it.title = (!t || t.toLowerCase() === hostOf(it.url).toLowerCase()) ? '' : t;
      } else if (ed.type === 'swatch') {
        const lab = s.replace(/\s+/g, ' ').trim().slice(0, 24);
        it.label = lab.toUpperCase() === String(it.color).toUpperCase() ? '' : lab;
      } else {
        it.text = s;
      }
    }

    if (it) {
      const text = String(it.text || '');
      if ((it.type === 'text' && !text.trim()) || (it.type === 'note' && ed.isNewEmpty && !text.trim())) {
        const goneId = it.id;
        removeFromBoard(S.board, goneId);
        S.selection.delete(goneId);
        if (root && root.isConnected) root.remove();
        it = null;
      } else if (it.type === 'note') {
        fitNoteHeight(it);
        refreshItem(it);
      } else if (it.type === 'text') {
        fitTextHeight(it);
        refreshItem(it);
      } else {
        refreshItem(it);
      }
    }
    pushUndo(ed.before);
    updateEmpty();
    updateCount();
    syncSelectionUI();
    renderInspector();
    scheduleSave();
  }

  // ---------- Жесты указателя ----------
  function capturePointer(pointerId) {
    try { els.board.setPointerCapture(pointerId); } catch (_) {}
  }
  function beginPan(e) {
    S.lastClick = null;
    S.gesture = { kind: 'pan', pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, camX: S.cam.x, camY: S.cam.y };
    els.board.classList.add('is-panning');
    capturePointer(e.pointerId);
    e.preventDefault();
  }
  function beginMove(e, it) {
    const items = [];
    for (const id of S.selection) {
      const obj = itemsWithId(id)[0];
      const el = itemEl(id);
      if (obj && el) { el.classList.add('is-lifted'); items.push({ id, x: obj.x, y: obj.y, el }); }
    }
    S.gesture = {
      kind: 'move', pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
      zoom: S.cam.zoom, items, before: snapshot(), moved: false, clickId: it.id, overPool: false,
    };
    capturePointer(e.pointerId);
  }
  function beginResize(e, it, el, handle) {
    const sx = (handle === 'se' || handle === 'ne') ? 1 : -1;
    const sy = (handle === 'se' || handle === 'sw') ? 1 : -1;
    const theta = (it.rot || 0) * Math.PI / 180, c = Math.cos(theta), s = Math.sin(theta);
    const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
    const alx = -sx * it.w / 2, aly = -sy * it.h / 2;
    const anchor = { x: cx + alx * c - aly * s, y: cy + alx * s + aly * c };
    S.lastClick = null;
    S.gesture = {
      kind: 'resize', pointerId: e.pointerId, id: it.id, sx, sy, theta, anchor, before: snapshot(), el,
      moved: false, startW: it.w, startH: it.h,
    };
    capturePointer(e.pointerId);
  }
  function beginRotate(e, it, el) {
    const wp = screenToWorld(e.clientX, e.clientY);
    const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
    S.lastClick = null;
    S.gesture = {
      kind: 'rotate', pointerId: e.pointerId, id: it.id, before: snapshot(), el, cx, cy,
      startAngle: Math.atan2(wp.y - cy, wp.x - cx), startRot: it.rot || 0, moved: false,
    };
    capturePointer(e.pointerId);
  }
  function openLinkItem(it) {
    if (!it || it.type !== 'link' || !it.url) return;
    try {
      const w = window.open(it.url, '_blank', 'noopener,noreferrer');
      if (w) { try { w.opener = null; } catch (_) {} }
    } catch (_) {}
  }

  function onPointerDown(e) {
    if (S.gesture) return;
    if (e.pointerType) S.lastPointerType = e.pointerType;
    const rawTarget = e.target;
    if (rawTarget && rawTarget.closest && rawTarget.closest('.tag')) return; // клик по тегу откроет доску
    if (S.editing && rawTarget && rawTarget.closest && rawTarget.closest('.item.is-editing')) return; // курсор внутри текста
    if (S.editing) finishEdit({ cancel: false });
    clearPoolSel();

    const target = rawTarget && rawTarget.closest ? rawTarget : (rawTarget && rawTarget.parentElement);
    const handleEl = target && target.closest ? target.closest('.handle') : null;
    const rootEl = handleEl ? handleEl.closest('.item') : (target && target.closest ? target.closest('.item') : null);

    const panFirst = e.button === 1 || S.space || S.tool === 'hand' || (e.pointerType === 'touch' && !rootEl);
    if (panFirst) { beginPan(e); return; }
    if (e.button !== 0 || S.tool !== 'select') return;

    if (handleEl && rootEl) {
      const it = itemsWithId(rootEl.dataset.id)[0];
      if (!it || S.selection.size !== 1) return;
      e.preventDefault();
      if (handleEl.dataset.handle === 'rot') beginRotate(e, it, rootEl);
      else beginResize(e, it, rootEl, handleEl.dataset.handle);
      return;
    }
    if (rootEl) {
      const it = itemsWithId(rootEl.dataset.id)[0];
      if (!it) return;
      if (modKey(e) && it.type === 'link') { e.preventDefault(); openLinkItem(it); return; }
      e.preventDefault();
      if (e.shiftKey) {
        if (S.selection.has(it.id)) S.selection.delete(it.id); else S.selection.add(it.id);
        S.lastClick = null;
        syncSelectionUI();
        renderInspector();
        return;
      }
      if (!S.selection.has(it.id)) {
        S.selection = new Set([it.id]);
        syncSelectionUI();
        renderInspector();
      }
      beginMove(e, it);
      startLongPress(S.gesture);
      return;
    }
    // Пустое место: рамка выделения (мышь/перо) или панорама (касание — обработано выше)
    e.preventDefault();
    if (!e.shiftKey) clearSelection();
    S.gesture = {
      kind: 'marquee', pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
      add: e.shiftKey, base: new Set(e.shiftKey ? S.selection : []), active: false,
    };
    capturePointer(e.pointerId);
  }

  function onPointerMove(e) {
    const g = S.gesture;
    if (!g || e.pointerId !== g.pointerId) return;
    if (g.kind === 'pan') {
      S.cam.x = g.camX + (e.clientX - g.startX);
      S.cam.y = g.camY + (e.clientY - g.startY);
      applyCam();
      return;
    }
    g.lastX = e.clientX;
    g.lastY = e.clientY;

    if (g.kind === 'move') {
      if (S.longPress && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 10) cancelLongPress();
      const z = g.zoom;
      let dx = (e.clientX - g.startX) / z, dy = (e.clientY - g.startY) / z;
      if (e.shiftKey) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0;
      }
      for (const ci of g.items) {
        const it = itemsWithId(ci.id)[0];
        if (!it) continue;
        it.x = round1(ci.x + dx);
        it.y = round1(ci.y + dy);
        setGeom(ci.el, it);
      }
      if (dx !== 0 || dy !== 0) g.moved = true;
      if (g.moved) {
        const over = poolHit(e.clientX, e.clientY);
        if (over !== !!g.overPool) {
          g.overPool = over;
          els.pool.classList.toggle('is-drop-ready', over);
          if (els.poolHint) els.poolHint.textContent = over ? 'Отпустите — блок уйдёт в пул' : poolDefaultHint();
        }
      }
      return;
    }

    if (g.kind === 'marquee') {
      const x1 = g.startX, y1 = g.startY, x2 = e.clientX, y2 = e.clientY;
      if (!g.active && Math.hypot(x2 - x1, y2 - y1) < 4) return;
      g.active = true;
      const l = Math.min(x1, x2), t = Math.min(y1, y2), rw = Math.abs(x2 - x1), rh = Math.abs(y2 - y1);
      els.marquee.hidden = false;
      els.marquee.style.left = l + 'px';
      els.marquee.style.top = t + 'px';
      els.marquee.style.width = rw + 'px';
      els.marquee.style.height = rh + 'px';
      const z = S.cam.zoom, cx = S.cam.x, cy = S.cam.y;
      const sel = new Set(g.base);
      for (const it of S.board.items) {
        const b = itemAABB(it);
        const sx1 = cx + b.minX * z, sx2 = cx + b.maxX * z, sy1 = cy + b.minY * z, sy2 = cy + b.maxY * z;
        if (sx2 >= l && sx1 <= l + rw && sy2 >= t && sy1 <= t + rh) sel.add(it.id);
      }
      S.selection = sel;
      for (const el of $$('.item', els.world)) el.classList.toggle('is-selected', sel.has(el.dataset.id));
      return;
    }

    if (g.kind === 'resize') {
      const it = itemsWithId(g.id)[0];
      if (!it) return;
      const pw = screenToWorld(e.clientX, e.clientY);
      const dx = pw.x - g.anchor.x, dy = pw.y - g.anchor.y;
      const c = Math.cos(g.theta), s = Math.sin(g.theta);
      const lx = dx * c + dy * s, ly = -dx * s + dy * c;
      let nw = 1, nh = 1;
      const min = MIN[it.type] || [40, 30];
      const lock = e.shiftKey;
      if (lock) {
        const r = g.startW / g.startH;
        const candW = Math.max(min[0], g.sx * lx), candH = Math.max(min[1], g.sy * ly);
        if (candW / candH >= r) {
          nw = candW; nh = nw / r;
          if (nh < min[1]) { nh = min[1]; nw = nh * r; }
        } else {
          nh = candH; nw = nh * r;
          if (nw < min[0]) { nw = min[0]; nh = nw / r; }
        }
      } else {
        nw = clamp(g.sx * lx, min[0], 6000);
        nh = clamp(g.sy * ly, min[1], 6000);
      }
      if (nw > 6000 || nh > 6000) { const f = 6000 / Math.max(nw, nh); nw *= f; nh *= f; }
      const ncx = g.anchor.x + (g.sx * nw / 2) * c - (g.sy * nh / 2) * s;
      const ncy = g.anchor.y + (g.sx * nw / 2) * s + (g.sy * nh / 2) * c;
      it.w = round1(nw);
      it.h = round1(nh);
      it.x = round1(ncx - it.w / 2);
      it.y = round1(ncy - it.h / 2);
      setGeom(g.el, it);
      g.moved = true;
      return;
    }

    if (g.kind === 'rotate') {
      const it = itemsWithId(g.id)[0];
      if (!it) return;
      const pw = screenToWorld(e.clientX, e.clientY);
      const ang = Math.atan2(pw.y - g.cy, pw.x - g.cx);
      let deg = g.startRot + (ang - g.startAngle) * 180 / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      it.rot = round1(normRot(deg));
      g.el.style.transform = `rotate(${it.rot}deg)`;
      positionItemTags(g.el, it);
      g.moved = true;
    }
  }

  function onPointerUp(e) {
    const g = S.gesture;
    if (!g || e.pointerId !== g.pointerId) return;
    e.preventDefault();
    finishGesture(false);
  }
  function onPointerCancel(e) {
    const g = S.gesture;
    if (!g || e.pointerId !== g.pointerId) return;
    finishGesture(true);
  }

  function handleClickOrDouble(clickId, x, y, cancelled) {
    if (cancelled) { S.lastClick = null; return; }
    const now = performance.now();
    const lc = S.lastClick;
    if (lc && lc.id === clickId && now - lc.time < 380 && Math.hypot(x - lc.x, y - lc.y) < 9) {
      S.lastClick = null;
      handleDoubleActivate(clickId, x, y);
      return;
    }
    S.lastClick = { id: clickId, time: now, x, y };
    if (clickId && S.selection.size > 1 && S.selection.has(clickId)) {
      S.selection = new Set([clickId]);
      syncSelectionUI();
      renderInspector();
    }
  }
  function handleDoubleActivate(clickId, x, y) {
    if (S.tool !== 'select') return;
    if (clickId) {
      const it = itemsWithId(clickId)[0];
      if (it && EDITABLE.has(it.type)) startEdit(it);
    } else {
      const wp = screenToWorld(x, y);
      createNoteAt(wp, { empty: true, edit: true });
    }
  }

  function finishGesture(cancelled) {
    const g = S.gesture;
    if (!g) return;
    S.gesture = null;
    cancelLongPress();
    try { els.board.releasePointerCapture(g.pointerId); } catch (_) {}
    els.board.classList.remove('is-panning');

    if (g.kind === 'pan') return;

    if (g.kind === 'move') {
      for (const ci of g.items) ci.el.classList.remove('is-lifted');
      const intoPool = !cancelled && !!g.overPool;
      if (g.overPool) {
        els.pool.classList.remove('is-drop-ready');
        resetPoolHint();
      }
      if (g.moved) {
        if (intoPool) {
          const ids = g.items.map(ci => ci.id);
          const moved = [];
          for (const id of ids) if (unplaceBlock(S.board, id)) moved.push(id);
          S.lastClick = null;
          if (moved.length) {
            S.selection.clear();
            pushUndo(g.before);
            renderItems();
            renderInspector();
            scheduleSave();
            toast(moved.length > 1 ? pluralText(moved.length, ['блок', 'блока', 'блоков']) + ' — в пуле доски' : 'Блок — в пуле доски');
          }
        } else {
          pushUndo(g.before);
          scheduleSave();
        }
      } else {
        handleClickOrDouble(g.clickId, g.lastX, g.lastY, cancelled);
      }
      return;
    }

    if (g.kind === 'marquee') {
      els.marquee.hidden = true;
      if (g.active) {
        S.lastClick = null;
        syncSelectionUI();
        renderInspector();
      } else {
        handleClickOrDouble(null, g.lastX, g.lastY, cancelled);
      }
      return;
    }

    if (g.kind === 'resize') {
      const it = itemsWithId(g.id)[0];
      if (it && g.moved) {
        if (it.type === 'text') fitTextHeight(it);
        pushUndo(g.before);
        scheduleSave();
      }
      if (!cancelled) S.lastClick = null;
      syncSelectionUI();
      return;
    }

    if (g.kind === 'rotate') {
      if (g.moved) { pushUndo(g.before); scheduleSave(); }
      if (!cancelled) S.lastClick = null;
      syncSelectionUI();
    }
  }

  function onWheel(e) {
    if (S.gesture) { e.preventDefault(); return; }
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const k = e.deltaMode === 1 ? 0.05 : e.deltaMode === 2 ? 0.5 : 0.0018;
      zoomAt(e.clientX, e.clientY, S.cam.zoom * Math.exp(-e.deltaY * k));
      return;
    }
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
    if (e.shiftKey && !e.deltaX) S.cam.x -= e.deltaY * k;
    else { S.cam.x -= e.deltaX * k; S.cam.y -= e.deltaY * k; }
    applyCam();
  }

  function onBoardDragStart(e) {
    const t = e.target;
    if (t && t.closest && t.closest('[contenteditable]')) return;
    e.preventDefault();
  }

  // ---------- Создание объектов ----------
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function normHex(s) {
    s = String(s || '').trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(s)) return s;
    if (/^#[0-9a-f]{3}$/.test(s)) return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    return '#000000';
  }
  function nextSpawn(spread = 1) {
    const a = viewAnchor();
    const p = screenToWorld(a.x, a.y);
    const k = (S.cascade++ % 9) - 4;
    return { x: round1(p.x + k * 15 * spread), y: round1(p.y + k * 13 * spread) };
  }
  function markNew(ids, ms = 280) {
    for (const id of ids) {
      const el = itemEl(id);
      if (!el) continue;
      el.classList.add('is-new');
      setTimeout(() => { if (el.isConnected) el.classList.remove('is-new'); }, ms);
    }
  }

  function addItemsBatch(items, before) {
    if (!items || !items.length) return [];
    const prev = before || snapshot();
    const prevIds = new Set(S.board.items.map(i => i.id));
    addItemsToBoard(S.board, items);
    const views = S.board.items.filter(v => !prevIds.has(v.id));
    S.selection = new Set(views.map(i => i.id));
    renderItems();
    if (views.length) markNew(views.map(i => i.id));
    pushUndo(prev);
    renderInspector();
    scheduleSave();
    return views;
  }
  function addItemWithHistory(it, before) { return addItemsBatch([it], before)[0]; }

  function createNoteAt(wp, opts = {}) {
    if (S.editing) finishEdit({ cancel: false });
    const w = opts.w || 252;
    const empty = !!opts.empty;
    const text = empty ? '' : (opts.text != null ? String(opts.text) : 'Новая заметка');
    const h = opts.h || (empty ? 150 : 180);
    const plain = {
      id: uid('i'), type: 'note', x: round1(wp.x - w / 2), y: round1(wp.y - h / 2), w, h, rot: 0,
      text, tone: opts.tone || 'sand', size: opts.size || 'm',
    };
    const prev = snapshot();
    addItemsToBoard(S.board, [plain]);
    const it = itemsWithId(plain.id)[0];
    if (!it) return null;
    S.selection = new Set([it.id]);
    renderItems();
    if (opts.edit) {
      startEdit(it, { before: prev, isNewEmpty: empty && !text });
      return it;
    }
    if (text) fitNoteHeight(it);
    pushUndo(prev);
    renderInspector();
    scheduleSave();
    markNew([it.id]);
    return it;
  }
  function newNote() {
    const p = nextSpawn();
    return createNoteAt(p, { text: 'Новая заметка' });
  }
  function addText() {
    if (S.editing) finishEdit({ cancel: false });
    const font = 'sans', size = 'm', color = 'ink', text = 'Текст';
    const p = nextSpawn();
    const w = Math.max(200, Math.ceil(measureTextWidth(text, font, TEXT_SIZES[size])) + 12);
    const h = Math.max(MIN.text[1], Math.ceil(TEXT_SIZES[size] * 1.2));
    const it = {
      id: uid('i'), type: 'text', x: round1(p.x - w / 2), y: round1(p.y - h / 2), w, h, rot: 0,
      text, font, size, color,
    };
    addItemWithHistory(it);
    const el = itemEl(it.id);
    if (el) setGeom(el, it);
    return it;
  }
  function addSwatch() {
    const color = SWATCH_PRESETS[S.swatchIdx % SWATCH_PRESETS.length];
    S.swatchIdx++;
    const w = 136, h = 166;
    const p = nextSpawn();
    const it = { id: uid('i'), type: 'swatch', x: round1(p.x - w / 2), y: round1(p.y - h / 2), w, h, rot: 0, color, label: '' };
    return addItemWithHistory(it);
  }
  function addLinkItem(url, title, point) {
    if (S.editing) finishEdit({ cancel: false });
    const w = 300, h = 104;
    const p = point || nextSpawn();
    const host = hostOf(url);
    const clean = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const it = {
      id: uid('i'), type: 'link', x: round1(p.x - w / 2), y: round1(p.y - h / 2), w, h, rot: 0,
      url, title: (clean && clean.toLowerCase() !== host.toLowerCase()) ? clean : '', tone: 'chalk',
    };
    return addItemWithHistory(it);
  }
  function pickImage() {
    els.fileInput.value = '';
    els.fileInput.click();
  }

  // ---------- Диалог ссылки ----------
  function showLinkError(msg) {
    els.linkError.textContent = msg;
    els.linkError.hidden = false;
    try { els.linkUrl.focus(); } catch (_) {}
  }
  function openLinkDialog() {
    if (S.editing) finishEdit({ cancel: false });
    if (els.linkDialog.open) return;
    S.linkPoint = nextSpawn(0.6);
    els.linkForm.reset();
    els.linkError.hidden = true;
    els.linkError.textContent = '';
    try { els.linkDialog.showModal(); } catch (_) { els.linkDialog.setAttribute('open', ''); }
    setTimeout(() => { try { els.linkUrl.focus(); els.linkUrl.select(); } catch (_) {} }, 20);
  }
  function submitLinkForm() {
    const raw = els.linkUrl.value.trim();
    if (!raw) { showLinkError('Вставьте адрес сайта — например, https://example.com'); return; }
    const url = normalizeUrl(raw);
    if (!url) { showLinkError('Это не похоже на адрес сайта. Нужна ссылка вида https://example.com'); return; }
    if (url.length > 2000) { showLinkError('Слишком длинная ссылка — до 2000 символов'); return; }
    els.linkError.hidden = true;
    const title = els.linkTitle.value;
    const point = S.linkPoint || nextSpawn(0.6);
    S.linkPoint = null;
    els.linkDialog.close('ok');
    addLinkItem(url, title, point);
  }

  // ---------- Инспектор ----------
  function segHtml(dataIns, val, label, on, cls = '', title = '', dataVal = true) {
    const attrs = dataVal ? ` data-ins="${dataIns}" data-val="${escHtml(val)}"` : ` data-ins="${dataIns}"`;
    return `<button class="seg-btn${cls ? ' ' + cls : ''}${on ? ' is-on' : ''}" type="button"${attrs} aria-pressed="${on ? 'true' : 'false'}"${title ? ` title="${escHtml(title)}"` : ''}>${label}</button>`;
  }
  function dotHtml(dataIns, val, cssColor, on, title) {
    return `<button class="dot${on ? ' is-on' : ''}" type="button" data-ins="${dataIns}" data-val="${escHtml(val)}" style="--dot:${escHtml(cssColor)}" aria-label="${escHtml(title)}" title="${escHtml(title)}" aria-pressed="${on ? 'true' : 'false'}"></button>`;
  }
  function ibHtml(dataIns, iconName, label, extra = '') {
    return `<button class="ib${extra}" type="button" data-ins="${dataIns}" aria-label="${escHtml(label)}" title="${escHtml(label)}">${icon(iconName)}</button>`;
  }

  function renderInspector() {
    const box = els.inspector;
    if (!S.board) { box.innerHTML = ''; return; }
    if (S.editing) {
      box.innerHTML = `<span class="ins-hint">Ctrl+Enter — закончить · Esc — отменить</span>`;
      return;
    }
    const ids = [...S.selection];
    if (!ids.length) {
      box.innerHTML = `<span class="ins-hint">Двойной щелчок по холсту — заметка</span>`;
      return;
    }
    const actions = `<span class="ins-sep"></span><div class="ins-group">${fanIbHtml()}${ibHtml('dup', 'copy', 'Дублировать · Ctrl+D')}${ibHtml('del', 'trash', 'Удалить · Delete', ' danger')}</div>`;
    if (ids.length > 1) {
      box.innerHTML = `<span class="ins-count">Выбрано: ${ids.length}</span>${actions}`;
      return;
    }
    const it = S.board.items.find(i => i.id === ids[0]);
    if (!it) { box.innerHTML = ''; return; }
    const parts = [];
    const label = t => `<span class="ins-label">${t}</span>`;
    const sep = '<span class="ins-sep"></span>';
    if (it.type === 'image') {
      const bez = BEZELS[it.bezel] ? it.bezel : 'thin';
      parts.push(label('Оправа'), `<div class="seg" role="group" aria-label="Оправа картинки">${Object.keys(BEZELS).map(k => segHtml('bezel', k, BEZELS[k], bez === k)).join('')}</div>`);
    } else if (it.type === 'note') {
      parts.push(label('Бумага'), `<div class="dots" role="group" aria-label="Цвет бумаги">${Object.keys(PAPER).map(k => dotHtml('tone', k, PAPER[k], it.tone === k, PAPER_NAMES[k])).join('')}</div>`, sep);
      parts.push(label('Кегль'), `<div class="seg" role="group" aria-label="Размер текста заметки">${Object.keys(NOTE_SIZES).map(k => segHtml('note-size', k, NOTE_SIZE_NAMES[k], it.size === k)).join('')}</div>`);
    } else if (it.type === 'text') {
      parts.push(label('Шрифт'), `<div class="seg" role="group" aria-label="Шрифт">${Object.keys(FONTS).map(k => segHtml('font', k, FONTS[k], it.font === k, 'font-preview font-' + k)).join('')}</div>`, sep);
      parts.push(label('Размер'), `<div class="seg" role="group" aria-label="Размер текста">${Object.keys(TEXT_SIZES).map(k => segHtml('text-size', k, k.toUpperCase(), it.size === k, '', TEXT_SIZE_NAMES[k])).join('')}</div>`, sep);
      parts.push(label('Цвет'), `<div class="dots" role="group" aria-label="Цвет текста">${Object.keys(TEXT_COLORS).map(k => dotHtml('text-color', k, 'var(' + TEXT_COLOR_VAR[k] + ')', it.color === k, TEXT_COLORS[k])).join('')}</div>`);
    } else if (it.type === 'link') {
      parts.push(label('Тон'), `<div class="seg" role="group" aria-label="Тон карточки">${Object.keys(LINK_TONES).map(k => segHtml('link-tone', k, LINK_TONES[k], it.tone === k)).join('')}</div>`, sep);
      parts.push(`<div class="ins-group"><button class="ib" type="button" data-ins="open" aria-label="Открыть ссылку в новой вкладке" title="Открыть ссылку">${icon('open')}</button></div>`);
    } else if (it.type === 'swatch') {
      const hex = normHex(it.color);
      const pres = SWATCH_PRESETS.map((c, i) => dotHtml('swatch-preset', c, c, String(it.color).toLowerCase() === c, SWATCH_NAMES[i] || c)).join('');
      parts.push(label('Цвет'), `<div class="dots" role="group" aria-label="Цветовые пресеты">${pres}</div>`,
        `<label class="color-well" style="--dot:${escHtml(hex)}" title="Свой цвет"><input type="color" value="${escHtml(hex)}" data-swatch-color aria-label="Свой цвет"></label>`,
        `<span class="color-hex">${escHtml(hex.toUpperCase())}</span>`);
    } else if (it.type === 'file') {
      parts.push(label('Файл'), `<span class="ins-hint" title="${escHtml(it.name || '')}">${escHtml(it.name || 'Файл')}</span>`);
    }
    box.innerHTML = parts.join('') + actions;
  }

  function onInspectorClick(e) {
    const btn = e.target.closest ? e.target.closest('[data-ins]') : null;
    if (!btn || !els.inspector.contains(btn)) return;
    if (btn.tagName === 'INPUT') return;
    const action = btn.dataset.ins, val = btn.dataset.val;
    if (action === 'dup') { duplicateSelection(); return; }
    if (action === 'del') { deleteSelection(); return; }
    if (action === 'fan') {
      if (!S.selection.size) return;
      if (S.editing) finishEdit({ cancel: false });
      const a = selectionScreenAnchor();
      openFan(Array.from(S.selection), a.x, a.y);
      return;
    }
    const it = singleSelected();
    if (!it) return;
    if (S.editing) finishEdit({ cancel: false });
    if (action === 'open' && it.type === 'link') { openLinkItem(it); return; }
    const before = snapshot();
    let changed = false;
    if (action === 'bezel' && it.type === 'image' && BEZELS[val] && it.bezel !== val) { it.bezel = val; changed = true; }
    else if (action === 'tone' && it.type === 'note' && PAPER[val] && it.tone !== val) { it.tone = val; changed = true; }
    else if (action === 'note-size' && it.type === 'note' && NOTE_SIZES[val] && it.size !== val) { it.size = val; changed = true; }
    else if (action === 'font' && it.type === 'text' && FONTS[val] && it.font !== val) { it.font = val; changed = true; }
    else if (action === 'text-size' && it.type === 'text' && TEXT_SIZES[val] && it.size !== val) { it.size = val; changed = true; }
    else if (action === 'text-color' && it.type === 'text' && TEXT_COLORS[val] && it.color !== val) { it.color = val; changed = true; }
    else if (action === 'link-tone' && it.type === 'link' && LINK_TONES[val] && it.tone !== val) { it.tone = val; changed = true; }
    else if (action === 'swatch-preset' && it.type === 'swatch') {
      const c = normHex(val);
      if (it.color !== c) { it.color = c; changed = true; }
    }
    if (!changed) return;
    refreshItem(it);
    if (it.type === 'text') fitTextHeight(it);
    if (it.type === 'note') fitNoteHeight(it);
    pushUndo(before);
    scheduleSave();
    renderInspector();
  }

  function onInspectorInput(e) {
    const inp = e.target.closest ? e.target.closest('input[data-swatch-color]') : null;
    if (!inp) return;
    const it = singleSelected();
    if (!it || it.type !== 'swatch') return;
    if (!S.colorEditBefore) S.colorEditBefore = snapshot();
    const c = normHex(inp.value);
    it.color = c;
    const el = itemEl(it.id);
    if (el) {
      const col = el.querySelector('.swatch-color');
      if (col) col.style.background = c;
      const lab = el.querySelector('.swatch-label');
      if (lab && !String(it.label || '').trim()) lab.textContent = c.toUpperCase();
    }
    const well = inp.closest('.color-well');
    if (well) well.style.setProperty('--dot', c);
    const hex = els.inspector.querySelector('.color-hex');
    if (hex) hex.textContent = c.toUpperCase();
    scheduleSave();
  }
  function onInspectorChange(e) {
    const inp = e.target.closest ? e.target.closest('input[data-swatch-color]') : null;
    if (!inp) return;
    const before = S.colorEditBefore;
    S.colorEditBefore = null;
    if (!before) return;
    pushUndo(before);
    renderInspector();
    scheduleSave();
  }

  function setTool(tool) {
    if (tool !== 'select' && tool !== 'hand') tool = 'select';
    if (S.editing) finishEdit({ cancel: false });
    if (S.tool !== tool) S.lastClick = null;
    S.tool = tool;
    els.board.dataset.tool = tool;
    for (const b of $$('[data-tool]', els.rail)) {
      const on = b.dataset.tool === tool;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function doRailAct(act) {
    if (act === 'add-note') newNote();
    else if (act === 'add-text') addText();
    else if (act === 'add-image') pickImage();
    else if (act === 'add-link') openLinkDialog();
    else if (act === 'add-swatch') addSwatch();
  }

  // ---------- Тост, тема, меню экспорта ----------
  function toast(msg, ms = 2800) {
    els.toast.textContent = msg;
    els.toast.classList.add('is-on');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => els.toast.classList.remove('is-on'), ms);
  }

  function applyThemeUI() {
    const dark = els.root.dataset.theme === 'dark';
    els.themeToggle.setAttribute('aria-checked', dark ? 'true' : 'false');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#151718' : '#e5e1da');
  }
  function setTheme(theme) {
    theme = theme === 'dark' ? 'dark' : 'light';
    els.root.dataset.theme = theme;
    applyThemeUI();
    try { localStorage.setItem('knopka-theme', theme); } catch (_) {}
  }
  function toggleTheme() {
    setTheme(els.root.dataset.theme === 'dark' ? 'light' : 'dark');
  }

  function openExportMenu() {
    if (S.menuOpen) return;
    S.menuOpen = true;
    els.exportMenu.hidden = false;
    els.exportBtn.setAttribute('aria-expanded', 'true');
    const first = els.exportMenu.querySelector('.menu-item');
    if (first) { try { first.focus({ preventScroll: true }); } catch (_) {} }
  }
  function closeExportMenu(refocus = false) {
    if (!S.menuOpen) return;
    S.menuOpen = false;
    els.exportMenu.hidden = true;
    els.exportBtn.setAttribute('aria-expanded', 'false');
    if (refocus) { try { els.exportBtn.focus({ preventScroll: true }); } catch (_) {} }
  }
  function toggleExportMenu() {
    if (S.menuOpen) closeExportMenu(false); else openExportMenu();
  }

  // ---------- Диалоги ----------
  let confirmState = null;
  function askConfirm(opts = {}) {
    return new Promise(resolve => {
      if (confirmState) { const prev = confirmState; confirmState = null; prev.resolve(false); }
      confirmState = { resolve };
      els.confirmTitle.textContent = opts.title || 'Удалить?';
      els.confirmText.textContent = opts.text || '';
      els.confirmOk.textContent = opts.okLabel || 'Удалить';
      els.confirmCancel.textContent = opts.cancelLabel || 'Оставить';
      if (els.confirmDialog.open) els.confirmDialog.close('cancel');
      els.confirmDialog.returnValue = 'cancel';
      try { els.confirmDialog.showModal(); } catch (_) { els.confirmDialog.setAttribute('open', ''); }
      try { els.confirmCancel.focus({ preventScroll: true }); } catch (_) {}
    });
  }
  function closeTransientDialogs() {
    for (const d of [els.linkDialog, els.confirmDialog]) {
      if (!d || !d.open) continue;
      try { d.close('cancel'); } catch (_) {
        d.removeAttribute('open');
        d.dispatchEvent(new Event('close'));
      }
    }
  }

  // ---------- Название доски ----------
  function onTitleFocus() {
    S.titleUndoBase = S.board ? snapshot() : null;
  }
  function onTitleInput() {
    if (!S.board) return;
    S.board.name = els.title.value.slice(0, 60);
    touchBoard(S.board);
    scheduleSave();
  }
  function onTitleBlur() {
    const base = S.titleUndoBase;
    S.titleUndoBase = null;
    if (!S.board) return;
    const v = els.title.value.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (els.title.value !== v) els.title.value = v;
    if (S.board.name !== v) { S.board.name = v; touchBoard(S.board); scheduleSave(); }
    if (base) pushUndo(base);
  }

  // ---------- Клавиатура ----------
  function isTypingTarget(t) {
    if (!t || !t.tagName) return false;
    const tag = t.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
  }
  function endNudgeBurst() {
    if (S.nudgeActive) { S.nudgeActive = false; clearTimeout(S.nudgeTimer); }
  }
  function onKeyDown(e) {
    if (e.defaultPrevented) return;
    const t = e.target;
    if (isTypingTarget(t)) {
      if (t === els.title && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); t.blur(); }
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    if (S.fan) {
      if (e.key === 'Escape') { e.preventDefault(); closeFan(true); }
      return;
    }
    if (S.menuOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeExportMenu(true); }
      return;
    }
    const mod = modKey(e);
    if (mod) {
      const k = e.key.toLowerCase();
      if (!e.altKey) {
        if (k === 'z' && !e.shiftKey) { e.preventDefault(); endNudgeBurst(); doUndo(); return; }
        if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); endNudgeBurst(); doRedo(); return; }
        if (S.view !== 'board') return;
        if (k === 'd') { e.preventDefault(); endNudgeBurst(); if (S.selection.size) duplicateSelection(); return; }
        if (k === 'a') { e.preventDefault(); selectAll(); return; }
        if (k === '0') { e.preventDefault(); fitView(); return; }
        if (k === '=' || k === '+') { e.preventDefault(); zoomStep(1.2); return; }
        if (k === '-' || k === '_') { e.preventDefault(); zoomStep(1 / 1.2); return; }
      }
      return;
    }
    if (S.view !== 'board' || !S.board) return;
    if (e.code === 'Space' || e.key === ' ') {
      if (t.closest && t.closest('button, a, [role="button"]')) return; // не мешаем нативной активации с клавиатуры
      e.preventDefault();
      if (!S.space) { S.space = true; els.board.classList.add('is-space'); S.lastClick = null; }
      return;
    }
    if (e.altKey) return;
    const key = e.key;
    if (key === 'Escape') {
      if (S.poolSel) { e.preventDefault(); clearPoolSel(); return; }
      if (S.selection.size) { e.preventDefault(); clearSelection(); }
      return;
    }
    if (key === 'Delete' || key === 'Backspace') {
      e.preventDefault();
      if (S.selection.size) { endNudgeBurst(); deleteSelection(); }
      else if (S.poolSel) {
        const id = S.poolSel;
        deletePoolBlock(id, { confirm: false }).catch(() => toast('Не удалось удалить блок'));
      }
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
      if (!S.selection.size) return;
      e.preventDefault();
      const step = (e.shiftKey ? 10 : 1) / S.cam.zoom;
      if (key === 'ArrowLeft') nudgeSelection(-step, 0, true);
      else if (key === 'ArrowRight') nudgeSelection(step, 0, true);
      else if (key === 'ArrowUp') nudgeSelection(0, -step, true);
      else nudgeSelection(0, step, true);
      return;
    }
    if (e.repeat) return;
    const k = key.toLowerCase();
    if (k === 'v') { setTool('select'); return; }
    if (k === 'h') { setTool('hand'); return; }
    if (k === 'n') { doRailAct('add-note'); return; }
    if (k === 't') { doRailAct('add-text'); return; }
    if (k === 'i') { doRailAct('add-image'); return; }
    if (k === 'l') { doRailAct('add-link'); return; }
    if (k === 'c') { doRailAct('add-swatch'); return; }
    if (k === '0') { fitView(); return; }
    if (k === '1') { const a = viewAnchor(); zoomAt(a.x, a.y, 1); return; }
    if (k === 'enter') {
      const it = singleSelected();
      if (it && EDITABLE.has(it.type)) { e.preventDefault(); startEdit(it); }
      return;
    }
    if (k === '+' || k === '=') { zoomStep(1.2); return; }
    if (k === '-' || k === '_') { zoomStep(1 / 1.2); return; }
  }
  function onKeyUp(e) {
    if (e.code === 'Space' || e.key === ' ') {
      S.space = false;
      els.board.classList.remove('is-space');
    }
  }
  function resetTransientInput() {
    S.space = false;
    els.board.classList.remove('is-space', 'is-panning');
    cancelLongPress();
    if (S.gesture) finishGesture(true);
    finishPoolDrag(true);
    cancelHomeDrag();
    closeFan(false);
  }

  // ---------- Импорт: файлы, картинки, буфер, перетаскивание ----------
  function extOf(name, mime) {
    const m = /\.([a-z0-9]{1,8})$/i.exec(String(name || '').trim());
    if (m) return m[1].toUpperCase().slice(0, 6);
    const mt = String(mime || '').split('/')[1];
    if (mt) return mt.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6) || 'FILE';
    return 'FILE';
  }
  function fileCardItem(file) {
    return {
      id: uid('i'), type: 'file', x: 0, y: 0, w: 252, h: 90, rot: 0,
      name: (file && file.name) || 'Файл', ext: extOf(file && file.name, file && file.type), size: (file && file.size) || 0,
    };
  }
  function cleanTitle(title, url) {
    const t = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const h = hostOf(url);
    return (!t || t.toLowerCase() === h.toLowerCase()) ? '' : t;
  }
  function layoutGrid(items, base) {
    const n = items.length;
    if (!n) return;
    if (n === 1) {
      const it = items[0];
      it.x = round1(base.x - it.w / 2);
      it.y = round1(base.y - it.h / 2);
      return;
    }
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), cellW = 304, cellH = 236;
    for (let i = 0; i < n; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      const cx = base.x + (col - (cols - 1) / 2) * cellW;
      const cy = base.y + (row - (rows - 1) / 2) * cellH;
      items[i].x = round1(cx - items[i].w / 2);
      items[i].y = round1(cy - items[i].h / 2);
    }
  }
  // Размер по оригинальным пропорциям: длинная сторона 140–300, но короткая не меньше MIN.image.
  function fitImageSize(nw, nh) {
    const w = Math.max(1, Number(nw) || 1), h = Math.max(1, Number(nh) || 1);
    const long = Math.max(w, h);
    const min = MIN.image;
    let s = clamp(long, 140, 300) / long;
    s = Math.max(s, min[0] / w, min[1] / h);
    s = Math.min(s, 6000 / w, 6000 / h);
    return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
  }

  async function decodeImage(blob) {
    if (typeof createImageBitmap === 'function') {
      try {
        const bmp = await createImageBitmap(blob);
        return { source: bmp, width: bmp.width, height: bmp.height, close: () => { try { bmp.close(); } catch (_) {} } };
      } catch (_) {}
    }
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => rej(new Error('Не удалось раскодировать изображение'));
        im.src = url;
      });
      return { source: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height, close: () => URL.revokeObjectURL(url) };
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  }

  async function prepareImageBlob(blob) {
    if (!blob || !blob.size) throw new Error('Пустой файл');
    const dec = await decodeImage(blob);
    const nw = dec.width, nh = dec.height;
    if (!nw || !nh) { dec.close(); throw new Error('Нулевой размер изображения'); }
    let out = { blob, width: nw, height: nh, type: blob.type || 'image/png' };
    const tooBig = nw > MAX_IMAGE_SIDE || nh > MAX_IMAGE_SIDE || blob.size > MAX_IMAGE_BYTES;
    if (tooBig) {
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(nw, nh));
      const w = Math.max(1, Math.round(nw * scale)), h = Math.max(1, Math.round(nh * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(dec.source, 0, 0, w, h);
      let converted = null;
      for (const mime of ['image/webp', 'image/jpeg']) {
        try { converted = await new Promise(res => canvas.toBlob(b => res(b), mime, 0.9)); } catch (_) { converted = null; }
        if (converted && converted.size) break;
      }
      if (!converted || !converted.size) { dec.close(); throw new Error('Не удалось сжать изображение'); }
      out = { blob: converted, width: w, height: h, type: converted.type || 'image/webp' };
    }
    dec.close();
    return out;
  }

  async function storeAsset(blob, type, name, w, h) {
    const id = uid('a');
    const rec = { id, blob, type, name, w, h, url: URL.createObjectURL(blob) };
    S.assets.set(id, rec);
    try { await idbPut('assets', { id, blob, type, name, w, h, createdAt: Date.now() }); }
    catch (err) { console.warn('Кнопка: не удалось сохранить картинку в хранилище', err); }
    return rec;
  }

  async function importImageBlobItem(blob, center, name) {
    const p = await prepareImageBlob(blob);
    const rec = await storeAsset(p.blob, p.type, name || 'Картинка', p.width, p.height);
    const dim = fitImageSize(p.width, p.height);
    const it = {
      id: uid('i'), type: 'image', x: round1(center.x - dim.w / 2), y: round1(center.y - dim.h / 2),
      w: dim.w, h: dim.h, rot: 0, assetId: rec.id, bezel: 'thin',
    };
    return it;
  }

  async function addFiles(fileList, center) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (S.editing) finishEdit({ cancel: false });
    if (files.length === 1 && /\.knopka$/i.test(files[0].name || '')) {
      await importBoardFile(files[0]);
      return;
    }
    const toPool = S.view === 'home' || !S.board;
    const base = center || nextSpawn(0.6);
    const items = [];
    let failed = 0;
    for (const file of files) {
      const name = file.name || 'Файл';
      const isRaster = /^image\//i.test(file.type || '') && !/svg|gif/i.test(file.type || '');
      if (isRaster) {
        try {
          const it = await importImageBlobItem(file, { x: 0, y: 0 }, name);
          items.push(it);
        } catch (err) {
          console.warn('Кнопка: картинка не открылась', name, err);
          failed++;
          if (failed <= 3) toast('Не удалось открыть картинку «' + name + '» — добавлена карточкой файла');
          items.push(fileCardItem(file));
        }
      } else {
        items.push(fileCardItem(file));
      }
    }
    if (!items.length) return;
    const before = snapshot();
    if (toPool) {
      const added = addPoolBlocks(items, before);
      if (added.length) toast(added.length > 1
        ? 'В общий пул добавлено: ' + pluralText(added.length, ['блок', 'блока', 'блоков'])
        : 'Блок добавлен в общий пул');
      return;
    }
    layoutGrid(items, base);
    addItemsBatch(items, before);
  }

  function extractUrlsFromText(text) {
    const out = [];
    for (const line of String(text || '').replace(/\r/g, '').split('\n')) {
      const s = line.trim();
      if (!s || s.length > 2000) continue;
      const u = normalizeUrl(s);
      if (u) out.push(u);
    }
    return out;
  }
  function parseHtmlFragment(html) {
    const out = { imgs: [], links: [] };
    if (!html || typeof DOMParser === 'undefined') return out;
    let doc;
    try { doc = new DOMParser().parseFromString(String(html), 'text/html'); } catch (_) { return out; }
    const seen = new Set();
    for (const img of Array.from(doc.querySelectorAll('img'))) {
      const src = (img.getAttribute('src') || '').trim();
      if (!src || seen.has(src)) continue;
      if (/^data:image\/svg/i.test(src)) continue;
      if (!/^data:image\//i.test(src) && !/^https?:\/\//i.test(src) && !src.startsWith('//')) continue;
      seen.add(src);
      out.imgs.push(src);
      if (out.imgs.length >= 4) break;
    }
    for (const a of Array.from(doc.querySelectorAll('a[href]'))) {
      const href = (a.getAttribute('href') || '').trim();
      if (!href) continue;
      let abs;
      try { abs = new URL(href, document.baseURI).href; } catch (_) { continue; }
      const u = normalizeUrl(abs);
      if (!u) continue;
      const title = (a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      out.links.push({ url: u, title });
      if (out.links.length >= 6) break;
    }
    return out;
  }

  async function fetchImageBlob(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const res = await fetch(url, { mode: 'cors', credentials: 'omit', signal: ctrl.signal, referrerPolicy: 'no-referrer' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const blob = await res.blob();
      if (!blob.size) throw new Error('Пустой ответ');
      if (blob.size > 60 * 1024 * 1024) throw new Error('Слишком большая картинка');
      const type = (blob.type || '').toLowerCase();
      if (type && !/^image\//.test(type)) throw new Error('Ответ — не картинка');
      if (/svg|gif/.test(type)) throw new Error('Формат не поддерживается');
      return blob;
    } finally { clearTimeout(timer); }
  }

  async function dataURLToBlob(dataUrl) {
    const s = String(dataUrl || '');
    const m = /^data:([^;,]{0,80})(;base64)?,(.*)$/s.exec(s);
    if (!m) throw new Error('Неверный data URL');
    if (s.length > 45 * 1024 * 1024) throw new Error('Слишком большие данные');
    if (m[2]) {
      const bin = atob(m[3]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: m[1] || 'application/octet-stream' });
    }
    return new Blob([decodeURIComponent(m[3])], { type: m[1] || 'text/plain' });
  }

  async function importPayload(payload, base) {
    if (S.editing) finishEdit({ cancel: false });
    const html = payload.html || '', text = payload.text || '', uri = payload.uri || '';
    if (!html && !text && !uri) return [];
    const parsed = parseHtmlFragment(html);
    const items = [];
    let linkUsed = false;
    const imgUrls = parsed.imgs.slice(0, 4);
    for (const src of imgUrls) {
      try {
        let blob;
        if (/^data:/i.test(src)) blob = await dataURLToBlob(src);
        else {
          let abs = src;
          if (abs.startsWith('//')) abs = location.protocol + abs;
          else if (!/^https?:\/\//i.test(abs)) abs = new URL(abs, document.baseURI).href;
          blob = await fetchImageBlob(abs);
        }
        items.push(await importImageBlobItem(blob, { x: 0, y: 0 }, 'Картинка'));
      } catch (err) {
        const u = normalizeUrl(src);
        if (u) {
          items.push({ id: uid('i'), type: 'link', x: 0, y: 0, w: 300, h: 104, rot: 0, url: u, title: '', tone: 'chalk' });
          linkUsed = true;
        }
      }
    }
    const imgImported = items.some(i => i.type === 'image');
    if (!imgImported && !linkUsed) {
      const candidates = [];
      for (const a of parsed.links) candidates.push({ url: a.url, title: a.title });
      if (uri) {
        for (const line of uri.split(/\r?\n/)) {
          const s = line.trim();
          if (s && !s.startsWith('#')) { const u = normalizeUrl(s); if (u) candidates.push({ url: u, title: '' }); }
        }
      }
      if (!candidates.length && text) for (const u of extractUrlsFromText(text)) candidates.push({ url: u, title: '' });
      const seen = new Set();
      let added = 0;
      for (const c of candidates) {
        if (!c.url || seen.has(c.url) || added >= 3) continue;
        seen.add(c.url);
        items.push({ id: uid('i'), type: 'link', x: 0, y: 0, w: 300, h: 104, rot: 0, url: c.url, title: cleanTitle(c.title, c.url), tone: 'chalk' });
        added++;
      }
    }
    if (!items.length) {
      let noteText = text;
      if (!noteText && html) {
        try { noteText = new DOMParser().parseFromString(String(html), 'text/html').body.textContent || ''; } catch (_) { noteText = ''; }
      }
      noteText = String(noteText || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (noteText) {
        if (noteText.length > 8000) noteText = noteText.slice(0, 8000);
        items.push({ id: uid('i'), type: 'note', x: 0, y: 0, w: 252, h: 180, rot: 0, text: noteText, tone: 'sand', size: 'm' });
      }
    }
    if (!items.length) {
      if (imgUrls.length) toast('Не удалось загрузить картинку: сайт запрещает загрузку. Сохраните её или перетащите файлом.');
      return [];
    }
    const before = snapshot();
    if (S.view === 'home' || !S.board) {
      const added = addPoolBlocks(items, before);
      if (added.length) toast(added.length > 1
        ? 'В общий пул добавлено: ' + pluralText(added.length, ['блок', 'блока', 'блоков'])
        : 'Блок добавлен в общий пул');
      return added;
    }
    layoutGrid(items, base);
    const views = addItemsBatch(items, before);
    const plainNote = items.find(i => i.type === 'note');
    const note = plainNote ? views.find(v => v.id === plainNote.id) : null;
    if (note) fitNoteHeight(note);
    return views;
  }

  function onPaste(e) {
    const t = e.target;
    if (isTypingTarget(t)) return;
    if (document.querySelector('dialog[open]')) return;
    const cd = e.clipboardData;
    if (!cd) return;
    const files = [];
    for (const item of Array.from(cd.items || [])) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length) {
      e.preventDefault();
      addFiles(files, nextSpawn(0.5)).catch(err => { console.warn('Кнопка: вставка файлов не удалась', err); toast('Не удалось вставить файлы'); });
      return;
    }
    const html = cd.getData('text/html') || '';
    const text = cd.getData('text/plain') || '';
    const uri = cd.getData('text/uri-list') || '';
    if (!html && !text && !uri) return;
    e.preventDefault();
    importPayload({ html, text, uri }, nextSpawn(0.5)).catch(err => { console.warn('Кнопка: вставка не удалась', err); toast('Не удалось вставить содержимое буфера'); });
  }

  // ---------- Перетаскивание извне ----------
  let dragDepth = 0;
  function showDropVeil() {
    if (els.dropText) els.dropText.textContent = S.view === 'home' ? 'Отпустите — добавим в общий пул' : 'Отпустите — прикрепим к доске';
    els.dropVeil.classList.add('is-on');
    els.dropVeil.setAttribute('aria-hidden', 'false');
  }
  function hideDropVeil() {
    dragDepth = 0;
    els.dropVeil.classList.remove('is-on');
    els.dropVeil.setAttribute('aria-hidden', 'true');
  }
  function dragTypes(e) {
    const dt = e.dataTransfer;
    if (!dt) return [];
    return Array.from(dt.types || []);
  }
  function canAcceptDrag(e) {
    if (document.querySelector('dialog[open]')) return false;
    const types = dragTypes(e);
    return types.includes('Files') || types.includes('text/html') || types.includes('text/uri-list') || types.includes('text/plain');
  }
  function dragInsideEditor(e) {
    return !!(S.editing && e.target && e.target.closest && e.target.closest('.item.is-editing'));
  }
  function dropWorldPoint(sx, sy) {
    const mobile = mqMobile.matches;
    const x = clamp(sx, 12, window.innerWidth - 12);
    const y = mobile ? clamp(sy, 62, window.innerHeight - 160) : clamp(sy, 70, window.innerHeight - 90);
    const p = screenToWorld(x, y);
    return { x: round1(p.x), y: round1(p.y) };
  }
  function onDragEnter(e) {
    if (!canAcceptDrag(e)) return;
    if (dragTypes(e).includes('Files')) {
      if (dragInsideEditor(e)) return;
      dragDepth++;
      showDropVeil();
    }
  }
  function onDragOver(e) {
    if (!canAcceptDrag(e)) return;
    const dt = e.dataTransfer;
    if (dragTypes(e).includes('Files')) {
      if (dragInsideEditor(e)) return;
      e.preventDefault();
      dt.dropEffect = 'copy';
      showDropVeil();
    } else {
      if (dragInsideEditor(e)) return;
      e.preventDefault();
      dt.dropEffect = 'copy';
    }
  }
  function onDragLeave(e) {
    if (!e.relatedTarget) { hideDropVeil(); return; }
    if (dragDepth > 0) { dragDepth--; if (dragDepth === 0) hideDropVeil(); }
  }
  function onDragEnd() { hideDropVeil(); }
  function onDrop(e) {
    const accepted = canAcceptDrag(e);
    const insideEditor = dragInsideEditor(e);
    const dt = e.dataTransfer;
    hideDropVeil();
    if (!accepted || !dt) return;
    const files = Array.from(dt.files || []);
    if (insideEditor && !files.length) return; // пусть браузер вставит текст в редактируемый объект
    const base = dropWorldPoint(e.clientX, e.clientY);
    if (files.length) {
      e.preventDefault();
      if (S.editing) finishEdit({ cancel: false });
      addFiles(files, base).catch(err => { console.warn('Кнопка: перетаскивание файлов не удалось', err); toast('Не удалось добавить файлы'); });
      return;
    }
    const html = dt.getData('text/html') || '';
    const text = dt.getData('text/plain') || '';
    const uri = dt.getData('text/uri-list') || '';
    if (!html && !text && !uri) return;
    e.preventDefault();
    importPayload({ html, text, uri }, base).catch(err => { console.warn('Кнопка: перетаскивание не удалось', err); toast('Не удалось добавить содержимое'); });
  }

  // ---------- Доски и полка ----------
  function makeBoard(name = 'Моя доска') {
    const now = Date.now();
    return { id: uid('b'), name, members: [], items: [], createdAt: now, updatedAt: now };
  }
  const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
  function formatBoardDate(ts) {
    const d = new Date(ts || Date.now());
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'сегодня';
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'вчера';
    return dateFmt.format(d).replace('.', '');
  }
  // ---------- Главный экран: доски, веер, общий пул, корзина ----------
  function boardHash(id) { return '#/b/' + encodeURIComponent(id); }

  function fanCardHtml(b, p) {
    if (!b) return '';
    const pos = `--dx:${p.dx}px;--dy:${p.dy || 0}px;--rot:${p.rot}deg;--z:${p.z};`;
    if (b.type === 'note') {
      const tone = PAPER[b.tone] ? b.tone : 'sand';
      const text = String(b.text == null ? '' : b.text).replace(/\s+/g, ' ').trim() || 'Заметка';
      return `<span class="bf-card bf-note" style="${pos}background:${PAPER[tone]}"><span>${escHtml(text)}</span></span>`;
    }
    if (b.type === 'text') {
      const text = String(b.text == null ? '' : b.text).replace(/\s+/g, ' ').trim() || 'Текст';
      return `<span class="bf-card bf-text" style="${pos}"><span>${escHtml(text)}</span></span>`;
    }
    if (b.type === 'swatch') {
      const label = String(b.label || '').trim() || String(b.color || '').toUpperCase();
      return `<span class="bf-card bf-swatch" style="${pos}--sw:${normHex(b.color)}">${label ? `<span>${escHtml(label)}</span>` : ''}</span>`;
    }
    if (b.type === 'image') {
      const a = b.assetId ? S.assets.get(b.assetId) : null;
      if (a && a.url) return `<span class="bf-card bf-image" style="${pos}"><img src="${escHtml(a.url)}" alt="" draggable="false"></span>`;
      return `<span class="bf-card bf-plain" style="${pos}">${icon('image')}</span>`;
    }
    if (b.type === 'link') {
      const cap = String(b.title || '').trim() || hostOf(b.url) || 'Ссылка';
      return `<span class="bf-card bf-link" style="${pos}">${icon('link')}<span class="bf-cap">${escHtml(cap)}</span></span>`;
    }
    if (b.type === 'file') {
      const ext = String(b.ext || extOf(b.name || '', '')).toUpperCase() || 'FILE';
      const cap = String(b.name || '').trim() || 'Файл';
      return `<span class="bf-card bf-file" style="${pos}"><b>${escHtml(ext)}</b><span class="bf-cap">${escHtml(cap)}</span></span>`;
    }
    return `<span class="bf-card bf-plain" style="${pos}">${icon(b.type || 'file')}</span>`;
  }
  function boardFanHtml(b) {
    const blocks = sortedMemberBlocks(b).slice(0, 3);
    if (!blocks.length) return `<span class="bcard-fan-empty">${icon('inbox')}<span>Пока пусто</span></span>`;
    const pos = blocks.length === 1 ? [{ dx: 0, dy: -2, rot: -2, z: 1 }]
      : blocks.length === 2 ? [{ dx: 15, dy: -4, rot: 6, z: 2 }, { dx: -16, dy: 4, rot: -7, z: 1 }]
      : [{ dx: 0, dy: -3, rot: 0, z: 3 }, { dx: -21, dy: 4, rot: -8, z: 2 }, { dx: 21, dy: 4, rot: 8, z: 1 }];
    let html = '';
    for (let i = blocks.length - 1; i >= 0; i--) html += fanCardHtml(blocks[i], pos[i]);
    return html;
  }
  function boardCardHtml(b) {
    const name = boardName(b);
    const n = (b.members || []).length;
    const meta = pluralText(n, ['блок', 'блока', 'блоков']) + ' · ' + formatBoardDate(b.updatedAt || b.createdAt);
    return `<article class="bcard" role="listitem" data-board-id="${escHtml(b.id)}">
      <a class="bcard-open" href="${escHtml(boardHash(b.id))}" data-open-board="${escHtml(b.id)}" aria-label="Открыть доску «${escHtml(name)}»">
        <span class="bcard-fan" aria-hidden="true">${boardFanHtml(b)}</span>
        <span class="bcard-info"><span class="bcard-name">${escHtml(name)}</span><span class="bcard-meta">${escHtml(meta)}</span></span>
      </a>
      <span class="bcard-actions">
        <button class="bcard-act" type="button" data-rename-board="${escHtml(b.id)}" aria-label="Переименовать доску «${escHtml(name)}»" title="Переименовать">${icon('pencil')}</button>
        <button class="bcard-act danger" type="button" data-del-board="${escHtml(b.id)}" aria-label="Удалить доску «${escHtml(name)}»" title="Удалить">${icon('trash')}</button>
      </span>
    </article>`;
  }
  function renderHomeBoards() {
    const list = S.boards.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || (b.createdAt || 0) - (a.createdAt || 0));
    const tile = `<button class="bcard-new" type="button" role="listitem" data-new-board><span class="bcard-new-plus">${icon('plus')}</span><span>Новая доска</span></button>`;
    els.boardsGrid.innerHTML = list.map(boardCardHtml).join('') + tile;
    if (els.homeBoardsSub) els.homeBoardsSub.textContent = pluralText(list.length, ['доска', 'доски', 'досок']);
  }
  // Превью для карточки-«карты» общего пула (4:3, название снизу)
  function gpoolPreviewHtml(b) {
    if (b.type === 'note') {
      const tone = PAPER[b.tone] ? b.tone : 'sand';
      const text = String(b.text == null ? '' : b.text).replace(/\s+/g, ' ').trim() || 'Заметка';
      return `<span class="gpool-prev gpool-prev-note" style="background:${PAPER[tone]}"><span>${escHtml(text)}</span></span>`;
    }
    if (b.type === 'text') {
      const text = String(b.text == null ? '' : b.text).replace(/\s+/g, ' ').trim() || 'Текст';
      return `<span class="gpool-prev gpool-prev-text"><span>${escHtml(text)}</span></span>`;
    }
    if (b.type === 'swatch') {
      const hex = normHex(b.color);
      const label = String(b.label || '').trim() || hex.toUpperCase();
      return `<span class="gpool-prev gpool-prev-swatch" style="background:${escHtml(hex)}"><span>${escHtml(label)}</span></span>`;
    }
    if (b.type === 'image') {
      const a = b.assetId ? S.assets.get(b.assetId) : null;
      if (a && a.url) return `<span class="gpool-prev gpool-prev-image"><img src="${escHtml(a.url)}" alt="" draggable="false"></span>`;
      return `<span class="gpool-prev">${icon('image')}</span>`;
    }
    if (b.type === 'link') {
      const host = hostOf(b.url) || '';
      const cap = String(b.title || '').trim() || host || 'Ссылка';
      const sub = host && host.toLowerCase() !== cap.toLowerCase() ? `<small>${escHtml(host)}</small>` : '';
      return `<span class="gpool-prev gpool-prev-link">${icon('link')}<b>${escHtml(cap)}</b>${sub}</span>`;
    }
    if (b.type === 'file') {
      const ext = String(b.ext || extOf(b.name || '', '')).toUpperCase() || 'FILE';
      const name = String(b.name || '').trim() || 'Файл';
      return `<span class="gpool-prev gpool-prev-file"><b>${escHtml(ext)}</b><span>${escHtml(name)}</span></span>`;
    }
    return `<span class="gpool-prev">${icon(b.type || 'file')}</span>`;
  }
  function homePoolCardHtml(b) {
    const name = poolSummary(b);
    return `<div class="gpool-card" role="listitem" tabindex="0" data-gpool-id="${escHtml(b.id)}" title="${escHtml(name)}">
      ${gpoolPreviewHtml(b)}
      <span class="gpool-info">
        <span class="gpool-type">${escHtml(TYPE_NAMES[b.type] || 'Блок')}</span>
        <span class="gpool-name">${escHtml(name)}</span>
      </span>
      <button class="ib danger pool-del" type="button" data-gpool-del="${escHtml(b.id)}" aria-label="Удалить блок" title="Удалить блок">${icon('trash')}</button>
    </div>`;
  }
  function renderHomePool() {
    const list = globalPoolBlocks();
    els.homePoolList.innerHTML = list.map(homePoolCardHtml).join('');
    els.homePoolList.hidden = list.length === 0;
    els.homePoolEmpty.hidden = list.length > 0;
    if (els.homePoolSub) els.homePoolSub.textContent = list.length ? pluralText(list.length, ['блок', 'блока', 'блоков']) : '';
  }
  function renderHome() {
    renderHomeBoards();
    renderHomePool();
  }
  function addPoolBlocks(plainItems, before) {
    const added = [];
    for (const raw of plainItems || []) {
      if (!raw || typeof raw !== 'object') continue;
      added.push(addPoolBlock(raw));
    }
    if (added.length) {
      pushUndo(before);
      scheduleSave();
      renderHome();
    }
    return added;
  }
  async function deleteGlobalPoolBlock(id, opts = {}) {
    const b = S.blocks.get(id);
    if (!b) return false;
    if (opts.confirm) {
      const ok = await askConfirm({
        title: 'Удалить блок?',
        text: `Блок «${poolSummary(b)}» будет удалён с этого компьютера. Отменить это будет нельзя.`,
        okLabel: 'Удалить', cancelLabel: 'Оставить',
      });
      if (!ok) return false;
    }
    if (!S.blocks.has(id)) return false;
    const prev = snapshot();
    deleteBlockRecord(id);
    pushUndo(prev);
    scheduleSave();
    renderHome();
    toast('Блок удалён');
    return true;
  }
  function openRenameDialog(id) {
    const b = S.boards.find(x => x.id === id);
    if (!b) return;
    S.renameBoardId = id;
    els.renameInput.value = b.name || '';
    if (els.renameDialog && typeof els.renameDialog.showModal === 'function') {
      if (!els.renameDialog.open) els.renameDialog.showModal();
    } else if (els.renameDialog) els.renameDialog.setAttribute('open', '');
    setTimeout(() => { try { els.renameInput.focus({ preventScroll: true }); els.renameInput.select(); } catch (_) {} }, 0);
  }
  function closeRenameDialog() {
    S.renameBoardId = null;
    if (els.renameDialog && els.renameDialog.open) {
      try { els.renameDialog.close('cancel'); } catch (_) { els.renameDialog.removeAttribute('open'); }
    }
  }
  function submitRename() {
    const id = S.renameBoardId;
    const b = id ? S.boards.find(x => x.id === id) : null;
    const name = String(els.renameInput.value || '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Без названия';
    S.renameBoardId = null;
    try { els.renameDialog.close('ok'); } catch (_) { try { els.renameDialog.removeAttribute('open'); } catch (__) {} }
    if (!b || b.name === name) return;
    const prev = snapshot();
    b.name = name;
    touchBoard(b);
    if (S.board && S.board.id === b.id) els.title.value = b.name;
    pushUndo(prev);
    scheduleSave();
    renderHome();
    toast('Доска переименована');
  }
  async function confirmDeleteBoard(id) {
    const b = S.boards.find(x => x.id === id);
    if (!b) return;
    const name = boardName(b);
    const ids = new Set((b.members || []).map(m => m.blockId));
    let removed = 0;
    for (const bid of ids) if (!S.boards.some(o => o.id !== id && findMember(o, bid))) removed++;
    const kept = ids.size - removed;
    let text;
    if (!ids.size) text = `Пустая доска «${name}» будет удалена с этого компьютера.`;
    else {
      text = `Доска «${name}» будет удалена с этого компьютера.`;
      if (removed) text += ` Её блоки (${pluralText(removed, ['блок', 'блока', 'блоков'])}) тоже удалятся.`;
      if (kept) text += ` Блоки, которые есть в других досках (${kept}), останутся.`;
    }
    const ok = await askConfirm({ title: 'Удалить доску?', text: text + ' Отменить это будет нельзя.', okLabel: 'Удалить доску', cancelLabel: 'Оставить' });
    if (!ok) return;
    await deleteBoard(id);
  }
  function onBoardsGridClick(e) {
    const t = e.target;
    if (!t || !t.closest) return;
    const del = t.closest('[data-del-board]');
    if (del) {
      e.preventDefault(); e.stopPropagation();
      confirmDeleteBoard(del.dataset.delBoard).catch(err => { console.warn('Кнопка: не удалось удалить доску', err); toast('Не удалось удалить доску'); });
      return;
    }
    const ren = t.closest('[data-rename-board]');
    if (ren) { e.preventDefault(); e.stopPropagation(); openRenameDialog(ren.dataset.renameBoard); return; }
    const nw = t.closest('[data-new-board]');
    if (nw) {
      e.preventDefault();
      createNewBoard().catch(err => { console.warn('Кнопка: не удалось создать доску', err); toast('Не удалось создать доску'); });
    }
  }
  function onHomePoolClick(e) {
    const t = e.target;
    if (!t || !t.closest) return;
    const del = t.closest('[data-gpool-del]');
    if (del) {
      e.stopPropagation();
      deleteGlobalPoolBlock(del.dataset.gpoolDel, { confirm: true }).catch(err => { console.warn('Кнопка: не удалось удалить блок', err); toast('Не удалось удалить блок'); });
    }
  }
  function onHomePoolKeyDown(e) {
    const t = e.target;
    const card = t && t.closest ? t.closest('[data-gpool-id]') : null;
    if (!card || !els.homePoolList.contains(card)) return;
    if (t.closest('button')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteGlobalPoolBlock(card.dataset.gpoolId, { confirm: true }).catch(() => toast('Не удалось удалить блок'));
    }
  }
  function homeDropTargetAt(x, y) {
    const out = { boardId: null, trash: false };
    const tz = els.trashZone ? els.trashZone.getBoundingClientRect() : null;
    if (tz && tz.width && x >= tz.left && x <= tz.right && y >= tz.top && y <= tz.bottom) { out.trash = true; return out; }
    const hit = document.elementFromPoint(x, y);
    const card = hit && hit.closest ? hit.closest('.bcard[data-board-id]') : null;
    if (card && els.boardsGrid.contains(card)) out.boardId = card.dataset.boardId;
    return out;
  }
  function cancelHomeDrag() {
    const d = S.homeDrag;
    if (!d) return;
    S.homeDrag = null;
    try { d.card.releasePointerCapture(d.pointerId); } catch (_) {}
    d.card.classList.remove('is-drag-origin');
    document.body.classList.remove('is-dragging-home');
    if (d.overEl) d.overEl.classList.remove('is-drop-target');
    if (els.trashZone) els.trashZone.classList.remove('is-over');
    if (d.ghost) d.ghost.remove();
  }
  function onHomePoolPointerDown(e) {
    if (S.homeDrag || S.poolDrag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const t = e.target;
    if (t && t.closest && t.closest('button')) return;
    const card = t && t.closest ? t.closest('[data-gpool-id]') : null;
    if (!card || !els.homePoolList.contains(card)) return;
    S.homeDrag = {
      pointerId: e.pointerId, id: card.dataset.gpoolId, card,
      startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
      active: false, ghost: null, overEl: null, overTrash: false,
    };
    try { card.setPointerCapture(e.pointerId); } catch (_) {}
  }
  function onHomePoolPointerMove(e) {
    const d = S.homeDrag;
    if (!d || e.pointerId !== d.pointerId) return;
    d.x = e.clientX; d.y = e.clientY;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 6) return;
      const b = S.blocks.get(d.id);
      if (!b) { cancelHomeDrag(); return; }
      d.active = true;
      d.card.classList.add('is-drag-origin');
      document.body.classList.add('is-dragging-home');
      const g = document.createElement('div');
      g.className = 'pool-ghost';
      g.innerHTML = `<span class="pool-ghost-ic">${poolThumbInner(b)}</span><span>${escHtml(poolSummary(b))}</span>`;
      document.body.appendChild(g);
      d.ghost = g;
    }
    e.preventDefault();
    d.ghost.style.left = e.clientX + 'px';
    d.ghost.style.top = e.clientY + 'px';
    const tgt = homeDropTargetAt(e.clientX, e.clientY);
    const cardEl = tgt.boardId ? els.boardsGrid.querySelector('.bcard[data-board-id="' + tgt.boardId + '"]') : null;
    if (d.overEl !== cardEl) {
      if (d.overEl) d.overEl.classList.remove('is-drop-target');
      if (cardEl) cardEl.classList.add('is-drop-target');
      d.overEl = cardEl;
    }
    if (d.overTrash !== tgt.trash) {
      d.overTrash = tgt.trash;
      els.trashZone.classList.toggle('is-over', tgt.trash);
    }
  }
  function onHomePoolPointerUp(e) {
    const d = S.homeDrag;
    if (!d || e.pointerId !== d.pointerId) return;
    finishHomeDrag(false).catch(err => { console.warn('Кнопка: перетаскивание блока не удалось', err); toast('Не удалось переместить блок'); });
  }
  function onHomePoolPointerCancel(e) {
    const d = S.homeDrag;
    if (!d || e.pointerId !== d.pointerId) return;
    cancelHomeDrag();
  }
  async function finishHomeDrag(cancelled) {
    const d = S.homeDrag;
    if (!d) return;
    if (cancelled || !d.active) { cancelHomeDrag(); return; }
    const tgt = homeDropTargetAt(d.x, d.y);
    const id = d.id;
    cancelHomeDrag();
    const b = S.blocks.get(id);
    if (!b) return;
    if (tgt.boardId) {
      const board = S.boards.find(x => x.id === tgt.boardId);
      if (!board) return;
      if (findMember(board, id)) { toast(`Блок уже есть в доске «${boardName(board)}»`); return; }
      const prev = snapshot();
      if (assignToPool(board, id)) {
        pushUndo(prev);
        scheduleSave();
        renderHome();
        toast(`Блок добавлен в пул доски «${boardName(board)}»`);
      }
      return;
    }
    if (tgt.trash) await deleteGlobalPoolBlock(id, { confirm: true });
  }

  // ---------- Маршруты: #/ — главная, #/b/<id> — доска ----------
  function parseRoute() {
    const h = String(location.hash || '');
    const m = /^#\/b\/([^/?#]+)$/.exec(h);
    if (m) {
      try { return { view: 'board', id: decodeURIComponent(m[1]) }; } catch (_) { return { view: 'home', id: null }; }
    }
    return { view: 'home', id: null };
  }
  function normalizeHomeHash() {
    if (location.hash === '#/') return;
    try { history.replaceState(null, '', location.pathname + location.search + '#/'); }
    catch (_) { try { location.hash = '#/'; } catch (__) {} }
  }
  function openHome() {
    if (parseRoute().view === 'home') { normalizeHomeHash(); applyRoute().catch(() => {}); return; }
    try { history.pushState(null, '', location.pathname + location.search + '#/'); }
    catch (_) { location.hash = '#/'; return; }
    applyRoute().catch(() => {});
  }
  async function openBoardRoute(id, opts = {}) {
    if (!id || !S.boards.some(b => b.id === id)) return false;
    const h = boardHash(id);
    if (location.hash !== h) {
      try { history.pushState(null, '', location.pathname + location.search + h); }
      catch (_) { location.hash = h; }
    }
    return openBoardNow(id, opts);
  }
  async function applyRoute() {
    const r = parseRoute();
    if (r.view === 'board') {
      const target = S.boards.find(b => b.id === r.id);
      if (target) {
        if (S.view === 'board' && S.board && S.board.id === target.id && !S.pendingFocusTitle) {
          els.home.hidden = true;
          document.body.dataset.view = 'board';
          return true;
        }
        return openBoardNow(target.id);
      }
    }
    normalizeHomeHash();
    await showHomeView();
    return true;
  }
  async function showHomeView() {
    const fromBoard = S.view === 'board';
    if (S.editing) finishEdit({ cancel: false });
    resetTransientInput();
    closeTransientDialogs();
    closeExportMenu(false);
    closeRenameDialog();
    S.view = 'home';
    document.body.dataset.view = 'home';
    els.home.hidden = false;
    S.poolSel = null;
    S.selection.clear();
    syncSelectionUI();
    renderInspector();
    if (fromBoard && S.board) {
      try { await flushSave(); } catch (_) {}
      if (!S.idbFailed && S.db) {
        try { await idbPut('meta', { key: 'lastBoardId', value: S.board.id }); } catch (_) {}
      }
    }
    renderHome();
  }
  async function openBoardNow(id, opts = {}) {
    if (S.editing) finishEdit({ cancel: false });
    closeTransientDialogs();
    const target = S.boards.find(b => b.id === id);
    if (!target) return false;
    // сначала показываем вид доски: заголовок (board-only) должен быть видим для фокуса
    const prevView = S.view;
    S.view = 'board';
    document.body.dataset.view = 'board';
    els.home.hidden = true;
    closeRenameDialog();
    const ok = await loadBoard(id, opts);
    if (!ok) {
      S.view = prevView;
      document.body.dataset.view = prevView;
      els.home.hidden = prevView === 'board';
      return false;
    }
    return true;
  }

  async function loadBoard(id, opts = {}) {
    const target = S.boards.find(b => b.id === id);
    if (!target) return false;
    cancelLongPress();
    finishPoolDrag(true);
    closeFan(false);
    S.poolSel = null;
    els.pool.classList.remove('is-drop-ready');
    if (!S.board || S.board.id !== id) {
      if (S.editing) finishEdit({ cancel: false });
      if (S.board) { try { await flushSave(); } catch (_) {} }
      S.board = target;
    }
    rebuildViews(S.board);
    S.undo = [];
    S.redo = [];
    S.selection.clear();
    S.lastClick = null;
    S.editing = null;
    S.colorEditBefore = null;
    S.nudgeActive = false;
    clearTimeout(S.nudgeTimer);
    S.cascade = 0;
    S.gesture = null;
    els.marquee.hidden = true;
    els.board.classList.remove('is-panning');
    els.title.value = S.board.name || '';
    updateHistoryUI();
    renderItems();
    applyBg();
    fitView();
    renderInspector();
    updateEmpty();
    updateCount();
    if (!S.idbFailed && S.db) {
      try { await idbPut('meta', { key: 'lastBoardId', value: S.board.id }); } catch (_) {}
    }
    setStatus(S.idbFailed ? 'error' : 'saved');
    if (opts.focusTitle || S.pendingFocusTitle) {
      S.pendingFocusTitle = false;
      try { els.title.focus({ preventScroll: true }); els.title.select(); } catch (_) {}
    }
    return true;
  }

  async function createNewBoard() {
    if (S.creatingBoard) return null;
    S.creatingBoard = true;
    try {
      if (S.editing) finishEdit({ cancel: false });
      try { await flushSave(); } catch (_) {}
      const nb = makeBoard('Новая доска');
      S.boards.push(nb);
      S.dirtyBoards.add(nb.id);
      S.pendingFocusTitle = true;
      try { await flushSave(); } catch (_) {}
      await openBoardRoute(nb.id);
      return nb;
    } finally {
      S.creatingBoard = false;
    }
  }

  async function deleteBoard(id) {
    const target = S.boards.find(b => b.id === id);
    if (!target) return false;
    const wasCurrent = !!(S.board && S.board.id === id);
    if (wasCurrent && S.editing) finishEdit({ cancel: false });
    if (wasCurrent) S.board = null;
    deleteBoardRecord(target);
    S.undo = [];
    S.redo = [];
    S.poolSel = null;
    closeFan(false);
    updateHistoryUI();
    try { await flushSave(); } catch (err) { console.warn('Кнопка: не удалось сохранить удаление доски', err); }
    if (wasCurrent) {
      if (!S.boards.length) {
        const nb = makeBoard('Моя доска');
        S.boards.push(nb);
        S.dirtyBoards.add(nb.id);
        try { await flushSave(); } catch (_) {}
      }
      S.board = S.boards.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || (b.createdAt || 0) - (a.createdAt || 0))[0];
      rebuildViews(S.board);
    }
    if (S.view === 'board') {
      if (wasCurrent && S.board) {
        try { history.replaceState(null, '', location.pathname + location.search + boardHash(S.board.id)); }
        catch (_) { try { location.hash = boardHash(S.board.id); } catch (__) {} }
        await openBoardNow(S.board.id);
      } else {
        refreshTagsDOM();
      }
    } else {
      renderHome();
    }
    return true;
  }

  // ---------- Файлы: чтение и скачивание ----------
  function readFileAsText(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result || ''));
      fr.onerror = () => rej(fr.error || new Error('Не удалось прочитать файл'));
      fr.readAsText(file);
    });
  }
  function blobToDataURL(blob) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result || ''));
      fr.onerror = () => rej(fr.error || new Error('Не удалось прочитать данные'));
      fr.readAsDataURL(blob);
    });
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 10000);
  }
  function loadImageEl(url) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('Не удалось загрузить картинку'));
      im.src = url;
    });
  }

  // ---------- Экспорт .knopka ----------
  async function exportBoardFile() {
    if (S.exporting) return;
    if (S.editing) finishEdit({ cancel: false });
    S.exporting = true;
    try {
      const members = clone((S.board.members || []).filter(m => m && S.blocks.has(m.blockId)));
      const blocks = {};
      const used = new Set();
      for (const m of members) {
        const b = S.blocks.get(m.blockId);
        if (!b) continue;
        blocks[b.id] = clone(b);
        if (b.type === 'image' && b.assetId) used.add(b.assetId);
      }
      const assets = {};
      for (const id of used) {
        const a = S.assets.get(id);
        if (!a || !a.blob) continue;
        try { assets[id] = await blobToDataURL(a.blob); }
        catch (err) { console.warn('Кнопка: не удалось выгрузить картинку', err); }
      }
      const board = { name: S.board.name || '', members };
      const doc = { format: 'knopka-board', version: 2, exportedAt: new Date().toISOString(), board, blocks, assets };
      const blob = new Blob([JSON.stringify(doc)], { type: 'application/json' });
      const fname = safeFileName(board.name) + '.knopka';
      downloadBlob(blob, fname);
      toast('Файл доски сохранён: ' + fname);
    } catch (err) {
      console.warn('Кнопка: экспорт файла не удался', err);
      toast('Не удалось сохранить файл доски');
    } finally { S.exporting = false; }
  }

  // ---------- Импорт .knopka ----------
  function impNum(v, def, min, max) {
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? clamp(n, min, max) : def;
  }
  function impGeom(raw, type, defW, defH) {
    const min = MIN[type] || [20, 20];
    return {
      x: Math.round(impNum(raw.x, 0, -1e6, 1e6) * 10) / 10,
      y: Math.round(impNum(raw.y, 0, -1e6, 1e6) * 10) / 10,
      w: Math.round(impNum(raw.w, defW, min[0], 6000) * 10) / 10,
      h: Math.round(impNum(raw.h, defH, min[1], 6000) * 10) / 10,
      rot: round1(normRot(impNum(raw.rot, 0, -1e5, 1e5))),
    };
  }
  async function sanitizeImportedItem(raw, assetsIn, cache, budget) {
    if (!raw || typeof raw !== 'object') return null;
    const type = String(raw.type || '');
    if (type === 'image') {
      const oldId = String(raw.assetId || '');
      if (!oldId) return null;
      let newId = cache.has(oldId) ? cache.get(oldId) : undefined;
      if (newId === undefined) {
        newId = null;
        const dataUrl = assetsIn[oldId];
        if (typeof dataUrl === 'string' && /^data:image\//i.test(dataUrl) && dataUrl.length <= 60 * 1024 * 1024) {
          try {
            const blob = await dataURLToBlob(dataUrl);
            if (!/^image\//i.test(blob.type) || /svg|gif/i.test(blob.type)) throw new Error('Формат не поддерживается');
            if (budget.bytes + blob.size > budget.limit) throw new Error('Слишком много картинок');
            budget.bytes += blob.size;
            const p = await prepareImageBlob(blob);
            const rec = await storeAsset(p.blob, p.type, 'импорт', p.width, p.height);
            newId = rec.id;
          } catch (err) {
            console.warn('Кнопка: картинка из файла пропущена', err);
            newId = null;
          }
        }
        cache.set(oldId, newId);
      }
      if (!newId) return null;
      return { id: uid('i'), type, ...impGeom(raw, 'image', 240, 180), assetId: newId, bezel: BEZELS[raw.bezel] ? raw.bezel : 'thin' };
    }
    if (type === 'note') {
      return {
        id: uid('i'), type, ...impGeom(raw, 'note', 252, 180),
        text: String(raw.text == null ? '' : raw.text).replace(/\r\n?/g, '\n').slice(0, 8000),
        tone: PAPER[raw.tone] ? raw.tone : 'sand', size: NOTE_SIZES[raw.size] ? raw.size : 'm',
      };
    }
    if (type === 'text') {
      return {
        id: uid('i'), type, ...impGeom(raw, 'text', 200, 30),
        text: String(raw.text == null ? '' : raw.text).replace(/\r\n?/g, '\n').slice(0, 4000),
        font: FONTS[raw.font] ? raw.font : 'sans', size: TEXT_SIZES[raw.size] ? raw.size : 'm',
        color: TEXT_COLORS[raw.color] ? raw.color : 'ink',
      };
    }
    if (type === 'link') {
      const url = normalizeUrl(raw.url);
      if (!url) return null;
      return {
        id: uid('i'), type, ...impGeom(raw, 'link', 300, 104),
        url, title: cleanTitle(String(raw.title == null ? '' : raw.title), url), tone: LINK_TONES[raw.tone] ? raw.tone : 'chalk',
      };
    }
    if (type === 'swatch') {
      const c = String(raw.color || '').trim();
      const color = /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : (/^#[0-9a-f]{3}$/i.test(c) ? normHex(c) : '');
      if (!color) return null;
      return {
        id: uid('i'), type, ...impGeom(raw, 'swatch', 136, 166),
        color, label: String(raw.label == null ? '' : raw.label).replace(/\s+/g, ' ').trim().slice(0, 24),
      };
    }
    if (type === 'file') {
      const name = String(raw.name == null ? '' : raw.name).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 180) || 'Файл';
      const ext = /^[a-z0-9]{1,6}$/i.test(String(raw.ext || '')) ? String(raw.ext).toUpperCase() : extOf(name, '');
      return { id: uid('i'), type, ...impGeom(raw, 'file', 252, 90), name, ext, size: Math.round(impNum(raw.size, 0, 0, 1e15)) };
    }
    return null;
  }

  async function importBoardFile(file) {
    if (!file) return false;
    if (file.size > 150 * 1024 * 1024) { toast('Файл больше 150 МБ — слишком большой для импорта'); return false; }
    try {
      let doc;
      try { doc = JSON.parse(await readFileAsText(file)); }
      catch (_) { throw new Error('Файл повреждён или это не доска .knopka'); }
      if (!doc || doc.format !== 'knopka-board' || !doc.board || typeof doc.board !== 'object' || Array.isArray(doc.board)) {
        throw new Error('Это не файл доски .knopka');
      }
      const ver = Number(doc.version);
      if (ver !== 1 && ver !== 2) throw new Error('Файл создан другой версией Кнопки — обновите приложение');
      if (ver === 2) {
        if (!Array.isArray(doc.board.members) || !doc.blocks || typeof doc.blocks !== 'object' || Array.isArray(doc.blocks)) {
          throw new Error('Файл доски повреждён: нет блоков доски');
        }
      } else if (!Array.isArray(doc.board.items)) {
        throw new Error('Это не файл доски .knopka');
      }
      if (S.editing) finishEdit({ cancel: false });
      const rb = doc.board;
      const assetsIn = (doc.assets && typeof doc.assets === 'object' && !Array.isArray(doc.assets)) ? doc.assets : {};
      const cache = new Map();
      const budget = { bytes: 0, limit: 260 * 1024 * 1024 };
      const items = [];
      let skipped = 0;
      if (ver === 2) {
        const rawMembers = rb.members.slice(0, 1000);
        skipped += Math.max(0, rb.members.length - rawMembers.length);
        for (const m of rawMembers) {
          const blk = (m && typeof m === 'object') ? doc.blocks[String(m.blockId)] : null;
          if (!blk || typeof blk !== 'object') { skipped++; continue; }
          const placed = typeof m.x === 'number' && typeof m.y === 'number' && Number.isFinite(m.x) && Number.isFinite(m.y);
          const raw = Object.assign({}, blk);
          if (placed) { raw.x = m.x; raw.y = m.y; raw.w = m.w; raw.h = m.h; raw.rot = m.rot; }
          let it = null;
          try { it = await sanitizeImportedItem(raw, assetsIn, cache, budget); }
          catch (err) { console.warn('Кнопка: блок из файла пропущен', err); }
          if (!it) { skipped++; continue; }
          if (!placed) { delete it.x; delete it.y; delete it.w; delete it.h; delete it.rot; }
          items.push(it);
        }
      } else {
        const rawItems = rb.items.slice(0, 1000);
        skipped += Math.max(0, rb.items.length - rawItems.length);
        for (const raw of rawItems) {
          let it = null;
          try { it = await sanitizeImportedItem(raw, assetsIn, cache, budget); }
          catch (err) { console.warn('Кнопка: предмет из файла пропущен', err); }
          if (it) items.push(it); else skipped++;
        }
      }
      const name = String(rb.name == null ? '' : rb.name).replace(/\s+/g, ' ').trim().slice(0, 60) || 'Импортированная доска';
      try { await flushSave(); } catch (_) {}
      const nb = makeBoard(name);
      S.boards.push(nb);
      S.dirtyBoards.add(nb.id);
      addItemsToBoard(nb, items);
      closeExportMenu(false);
      await openBoardRoute(nb.id);
      for (const it of S.board.items) {
        if (it.type === 'note') fitNoteHeight(it);
        else if (it.type === 'text') { fitTextHeight(it); const el = itemEl(it.id); if (el) setGeom(el, it); }
      }
      if (S.dirtyAll || S.dirtyBoards.size || S.dirtyBlocks.size || S.deletedBlocks.size) scheduleSave();
      else setStatus(S.idbFailed ? 'error' : 'saved');
      const n = items.length;
      if (skipped > 0 && n === 0) toast('Доска импортирована, но её предметы не удалось прочитать');
      else if (skipped > 0) toast('Доска импортирована: ' + pluralText(n, ['предмет', 'предмета', 'предметов']) + ', пропущено ' + skipped);
      else toast('Доска импортирована: ' + pluralText(n, ['предмет', 'предмета', 'предметов']));
      return true;
    } catch (err) {
      console.warn('Кнопка: импорт не удался', err);
      const msg = err && err.message && /^[А-Яа-яЁё]/.test(err.message) ? err.message : 'Не удалось открыть файл доски';
      toast(msg);
      return false;
    }
  }

  // ---------- Экспорт PNG ----------
  Object.assign(LINK_PALETTE, {
    chalk: { bg1: '#fbf8f2', bg2: '#eae4d9', ink: '#241f1a', soft: '#766e62', edge: '#bbb3a6', edge2: '#948c7f', hi: 'rgba(255,255,255,.85)', line: 'rgba(50,40,25,.18)', bottom: 'rgba(50,40,25,.10)' },
    graphite: { bg1: '#3c4044', bg2: '#26292c', ink: '#f0ece5', soft: '#a39d93', edge: '#0d0f10', edge2: '#050606', hi: 'rgba(255,255,255,.18)', line: 'rgba(0,0,0,.42)', bottom: 'rgba(0,0,0,.30)' },
    coral: { bg1: '#ffe7df', bg2: '#f2c7b8', ink: '#3a1e17', soft: '#965b4a', edge: '#c79281', edge2: '#9f6b5a', hi: 'rgba(255,255,255,.62)', line: 'rgba(100,40,20,.2)', bottom: 'rgba(100,40,20,.14)' },
  });
  const CV_UI = 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif';

  function parseCssColor(s) {
    s = String(s || '').trim();
    let m = /^#([0-9a-f]{6})$/i.exec(s);
    if (m) { const n = parseInt(m[1], 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 }; }
    m = /^#([0-9a-f]{3})$/i.exec(s);
    if (m) return { r: parseInt(m[1][0] + m[1][0], 16), g: parseInt(m[1][1] + m[1][1], 16), b: parseInt(m[1][2] + m[1][2], 16), a: 1 };
    m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/i.exec(s);
    if (m) {
      let a = 1;
      if (m[4] != null) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return { r: +m[1], g: +m[2], b: +m[3], a: clamp(Number.isFinite(a) ? a : 1, 0, 1) };
    }
    return { r: 0, g: 0, b: 0, a: 1 };
  }
  function cvMix(a, b, t) {
    const ca = typeof a === 'string' ? parseCssColor(a) : a;
    const cb = typeof b === 'string' ? parseCssColor(b) : b;
    const r = Math.round(ca.r + (cb.r - ca.r) * t), g = Math.round(ca.g + (cb.g - ca.g) * t), bl = Math.round(ca.b + (cb.b - ca.b) * t);
    const al = ca.a + (cb.a - ca.a) * t;
    return al >= 0.999 ? `rgb(${r}, ${g}, ${bl})` : `rgba(${r}, ${g}, ${bl}, ${al.toFixed(3)})`;
  }
  function cvAlpha(color, a) {
    const c = typeof color === 'string' ? parseCssColor(color) : color;
    return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${clamp(a * c.a, 0, 1).toFixed(3)})`;
  }
  function cvRR(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function cvFillRR(ctx, x, y, w, h, r, fill) {
    if (w <= 0 || h <= 0) return;
    cvRR(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  }
  function cvStrokeRR(ctx, x, y, w, h, r, stroke, lw) {
    if (w <= 0 || h <= 0) return;
    cvRR(ctx, x, y, w, h, r); ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke();
  }
  function cvShape(ctx, x, y, w, h, r, fill, shadow) {
    ctx.save();
    if (shadow) {
      ctx.shadowColor = shadow.c || 'rgba(30,24,15,.34)';
      ctx.shadowBlur = shadow.blur == null ? 14 : shadow.blur;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = shadow.oy == null ? 8 : shadow.oy;
    }
    cvFillRR(ctx, x, y, w, h, r, fill);
    ctx.restore();
  }
  function cvLinGrad(ctx, x, y, w, h, deg, stops) {
    const th = deg * Math.PI / 180, dx = Math.sin(th), dy = -Math.cos(th);
    const len = (Math.abs(dx) * w + Math.abs(dy) * h) / 2;
    const cx = x + w / 2, cy = y + h / 2;
    const g = ctx.createLinearGradient(cx - dx * len, cy - dy * len, cx + dx * len, cy + dy * len);
    for (const s of stops) g.addColorStop(s[0], s[1]);
    return g;
  }
  function cvTrack(ctx, px) { try { ctx.letterSpacing = px ? px.toFixed(3) + 'px' : '0px'; } catch (_) {} }
  function cvFont(ctx, weight, px, family) {
    ctx.font = weight + ' ' + px + 'px ' + (family || CV_UI);
    cvTrack(ctx, 0);
  }

  function drawCardBase(ctx, x, y, w, h, r, o) {
    const lip1 = o.lip1 == null ? 2 : o.lip1, lip2 = o.lip2 == null ? 4 : o.lip2;
    const hasEdge = !!(o.edge2 || o.edge1);
    if (o.edge2) cvShape(ctx, x, y + lip2, w, h, r, o.edge2, o.shadow || null);
    if (o.edge1) cvShape(ctx, x, y + lip1, w, h, r, o.edge1, null);
    cvShape(ctx, x, y, w, h, r, o.face, hasEdge ? null : (o.shadow || null));
    if (o.hi) {
      ctx.save(); ctx.strokeStyle = o.hi; ctx.lineWidth = o.hiW || 1.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + r, y + 1.3); ctx.lineTo(x + w - r, y + 1.3); ctx.stroke(); ctx.restore();
    }
    if (o.bottom) {
      ctx.save(); ctx.strokeStyle = o.bottom; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + r, y + h - 1.7); ctx.lineTo(x + w - r, y + h - 1.7); ctx.stroke(); ctx.restore();
    }
    if (o.line) cvStrokeRR(ctx, x + .5, y + .5, w - 1, h - 1, Math.max(0, r - .5), o.line, 1);
  }

  function drawFittedImage(ctx, img, x, y, w, h, radius, tok, rim) {
    const r = Math.min(radius, w / 2, h / 2);
    if (!img || !img.naturalWidth) {
      cvFillRR(ctx, x, y, w, h, r, tok.well);
      cvStrokeRR(ctx, x + .5, y + .5, w - 1, h - 1, Math.max(0, r - .5), 'rgba(0,0,0,.22)', 1);
      const fs = clamp(Math.min(w, h) * 0.1, 9, 12);
      ctx.save(); cvRR(ctx, x, y, w, h, r); ctx.clip();
      cvFont(ctx, 600, fs); ctx.fillStyle = tok.ink3; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Картинка не найдена', x + w / 2, y + h / 2);
      ctx.restore();
      return;
    }
    const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
    if (nw > 0 && nh > 0) {
      // Растягиваем на весь прямоугольник: пропорции кадра задал пользователь при ресайзе.
      ctx.save(); cvRR(ctx, x, y, w, h, r); ctx.clip();
      try { ctx.drawImage(img, 0, 0, nw, nh, x, y, w, h); } catch (_) {}
      const top = Math.min(h, 10);
      const g = ctx.createLinearGradient(0, y, 0, y + top);
      g.addColorStop(0, 'rgba(0,0,0,.30)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, top);
      ctx.restore();
    }
    cvStrokeRR(ctx, x + .5, y + .5, w - 1, h - 1, Math.max(0, r - .5), rim || 'rgba(0,0,0,.35)', 1);
  }

  function wrapCanvasLines(text, maxW, measure) {
    const out = [];
    const paras = String(text == null ? '' : text).split(/\r\n?|\n/);
    maxW = Math.max(4, maxW);
    for (const para of paras) {
      if (!para) { out.push(''); continue; }
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        if (line && measure(line + ' ' + word) <= maxW) { line += ' ' + word; continue; }
        if (measure(word) <= maxW) {
          if (line) out.push(line);
          line = word;
          continue;
        }
        if (line) { out.push(line); line = ''; }
        let chunk = '';
        for (const ch of Array.from(word)) {
          if (chunk && measure(chunk + ch) > maxW) { out.push(chunk); chunk = ch; }
          else chunk += ch;
        }
        line = chunk;
      }
      out.push(line);
    }
    return out;
  }
  function truncateCanvas(ctx, text, maxW) {
    text = String(text == null ? '' : text);
    if (maxW <= 0) return '';
    if (ctx.measureText(text).width <= maxW) return text;
    const ell = '…';
    if (ctx.measureText(ell).width > maxW) return '';
    let lo = 0, hi = text.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ctx.measureText(text.slice(0, mid) + ell).width <= maxW) lo = mid; else hi = mid - 1;
    }
    return text.slice(0, lo).replace(/\s+$/, '') + ell;
  }

  function readCanvasTokens() {
    const cs = getComputedStyle(document.documentElement);
    const v = n => cs.getPropertyValue(n).trim();
    return {
      dark: els.root.dataset.theme === 'dark',
      canvas: v('--canvas'),
      ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'), paperInk: v('--paper-ink'),
      tInk: v('--t-ink'), tAccent: v('--t-accent'), tBlue: v('--t-blue'), tTeal: v('--t-teal'), tPlum: v('--t-plum'),
      keyFace: v('--key-face'), keyFaceHover: v('--key-face-hover'), keyFace2: v('--key-face-2'),
      keyEdge: v('--key-edge'), keySide: v('--key-side'), keyHi: v('--key-hi'), well: v('--well'),
    };
  }

  function drawCanvasBackground(ctx, tok, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = tok.canvas;
    ctx.fillRect(x, y, w, h);
    {
      const sp = 36;
      ctx.strokeStyle = tok.dark ? 'rgba(236,231,220,.28)' : 'rgba(33,31,27,.3)';
      ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      ctx.beginPath();
      const gy0 = Math.floor((y - 18) / sp), gy1 = Math.ceil((y + h - 18) / sp);
      const gx0 = Math.floor((x - 18) / sp), gx1 = Math.ceil((x + w - 18) / sp);
      for (let gy = gy0; gy <= gy1; gy++) {
        const cy = 18 + gy * sp;
        if (cy < y - 6 || cy > y + h + 6) continue;
        for (let gx = gx0; gx <= gx1; gx++) {
          const cx = 18 + gx * sp;
          if (cx < x - 6 || cx > x + w + 6) continue;
          ctx.moveTo(cx, cy - 4.5); ctx.lineTo(cx, cy + 4.5);
          ctx.moveTo(cx - 4.5, cy); ctx.lineTo(cx + 4.5, cy);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCImage(ctx, it, w, h, tok, imgs) {
    const bezel = BEZELS[it.bezel] ? it.bezel : 'thin';
    const img = it.assetId ? imgs.get(it.assetId) : null;
    if (bezel === 'none') {
      cvShape(ctx, 0, 2, w, h, 16, 'rgba(35,28,18,.30)', { c: 'rgba(35,28,18,.36)', blur: 14, oy: 8 });
      cvFillRR(ctx, 0, 0, w, h, 16, '#8f887c');
      drawFittedImage(ctx, img, 0, 0, w, h, 16, tok, 'rgba(0,0,0,.22)');
      return;
    }
    let pad, stops, edge1, edge2, hi, line, rim = 'rgba(0,0,0,.35)', imgR;
    if (bezel === 'thick') {
      pad = 11; stops = [[0, '#42464b'], [.55, '#2d3033'], [1, '#1f2123']];
      edge1 = '#0c0d0e'; edge2 = '#050606'; hi = 'rgba(255,255,255,.22)'; line = 'rgba(0,0,0,.55)'; rim = 'rgba(0,0,0,.55)'; imgR = 10;
    } else if (bezel === 'inset') {
      pad = 12; stops = [[0, tok.keyFace2], [1, tok.keyFace]];
      edge1 = tok.keyEdge; edge2 = null; hi = null; line = tok.keyEdge; imgR = 9;
    } else {
      pad = 7; stops = [[0, '#fbf9f4'], [.52, '#e2ded6'], [1, '#c9c3b8']];
      edge1 = '#857f73'; edge2 = '#aaa396'; hi = 'rgba(255,255,255,.95)'; line = 'rgba(80,70,55,.28)'; imgR = 10;
    }
    const face = cvLinGrad(ctx, 0, 0, w, h, 155, stops);
    const soft = { c: 'rgba(35,28,18,.38)', blur: 16, oy: 10 };
    if (bezel === 'inset') {
      cvShape(ctx, 0, 1, w, h, 16, tok.keyHi, { c: 'rgba(35,28,18,.36)', blur: 14, oy: 9 });
      cvShape(ctx, 0, 0, w, h, 16, face, null);
      cvStrokeRR(ctx, .5, .5, w - 1, h - 1, 15.5, line, 1);
    } else {
      drawCardBase(ctx, 0, 0, w, h, 16, { edge2, edge1, face, line, hi, bottom: null, shadow: soft, lip1: 2, lip2: 4 });
    }
    const iw = w - pad * 2, ih = h - pad * 2;
    if (iw < 6 || ih < 6) return;
    drawFittedImage(ctx, img, pad, pad, iw, ih, imgR, tok, rim);
    if (bezel === 'inset') {
      ctx.save(); cvRR(ctx, pad, pad, iw, ih, imgR); ctx.clip();
      const g = ctx.createLinearGradient(0, pad, 0, pad + Math.min(ih, 12));
      g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(pad, pad, iw, Math.min(ih, 12));
      ctx.restore();
      cvStrokeRR(ctx, pad + .75, pad + .75, iw - 1.5, ih - 1.5, Math.max(0, imgR - .75), 'rgba(0,0,0,.4)', 1.5);
    }
  }

  function drawCNote(ctx, it, w, h, tok) {
    const tone = PAPER[it.tone] || PAPER.sand;
    const face = cvLinGrad(ctx, 0, 0, w, h, 158, [[0, cvMix(tone, '#ffffff', .16)], [.44, tone], [1, cvMix(tone, '#000000', .15)]]);
    drawCardBase(ctx, 0, 0, w, h, 16, {
      edge2: cvMix(tone, '#000000', .56), edge1: cvMix(tone, '#000000', .42), face,
      line: cvMix(tone, '#000000', .30), bottom: 'rgba(50,35,15,.16)',
      hi: 'rgba(255,255,255,.42)', hiW: 1.5,
      shadow: { c: 'rgba(40,30,15,.34)', blur: 16, oy: 10 },
    });
    // Планка-углубление слева сверху
    cvFillRR(ctx, 20, 12, 26, 4, 2, cvAlpha(cvMix(tone, '#000000', .45), .55));
    cvFillRR(ctx, 21, 12.6, 24, 1, .5, 'rgba(0,0,0,.22)');
    cvFillRR(ctx, 20, 16.4, 26, 1, .5, 'rgba(255,255,255,.30)');
    // Текст заметки
    const px = NOTE_SIZES[it.size] || NOTE_SIZES.m;
    const lh = px * 1.42;
    const tx = 20, ty = 26;
    ctx.save();
    cvRR(ctx, 0, 0, w, h, 16); ctx.clip();
    ctx.beginPath(); ctx.rect(tx - 1, ty, Math.max(1, w - tx * 2 + 2), Math.max(0, h - 24 - ty)); ctx.clip();
    cvFont(ctx, 580, px, '"Source Serif 4", Georgia, "Times New Roman", serif');
    cvTrack(ctx, px * -0.006);
    ctx.fillStyle = tok.paperInk; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const lines = wrapCanvasLines(it.text || '', w - 40, s => ctx.measureText(s).width);
    for (let i = 0; i < lines.length; i++) {
      const cy = ty + lh * (i + 0.5);
      if (cy - lh / 2 >= h - 24 - ty) break;
      ctx.fillText(lines[i], tx, cy);
    }
    ctx.restore();
  }

  function drawCText(ctx, it, w, h, tok) {
    const px = TEXT_SIZES[it.size] || TEXT_SIZES.m;
    const fontKey = FONTS[it.font] ? it.font : 'sans';
    const col = ({ ink: tok.tInk, accent: tok.tAccent, blue: tok.tBlue, teal: tok.tTeal, plum: tok.tPlum })[it.color] || tok.tInk;
    const lh = px * 1.2;
    const spacing = fontKey === 'sans' ? -0.028 : fontKey === 'serif' ? -0.014 : -0.03;
    ctx.save();
    ctx.beginPath(); ctx.rect(-4, -2, w + 8, h + 4); ctx.clip();
    ctx.font = textFontCss(fontKey, px);
    cvTrack(ctx, px * spacing);
    ctx.fillStyle = col; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    let lines = wrapCanvasLines(it.text || '', w, s => ctx.measureText(s).width);
    const maxLines = Math.max(1, Math.ceil((h + 0.5) / lh));
    if (lines.length > maxLines) lines = lines.slice(0, maxLines);
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], 0, lh * (i + 0.5));
    ctx.restore();
  }

  function drawCLink(ctx, it, w, h) {
    const tone = LINK_TONES[it.tone] ? it.tone : 'chalk';
    const pal = LINK_PALETTE[tone] || LINK_PALETTE.chalk;
    const face = cvLinGrad(ctx, 0, 0, w, h, 158, [[0, pal.bg1], [1, pal.bg2]]);
    drawCardBase(ctx, 0, 0, w, h, 16, {
      edge2: pal.edge2, edge1: pal.edge, face, line: pal.line, hi: pal.hi, bottom: pal.bottom,
      shadow: { c: 'rgba(30,24,15,.32)', blur: 16, oy: 10 },
    });
    ctx.save();
    cvRR(ctx, 0, 0, w, h, 16); ctx.clip();
    // Бейдж
    const badge = LINK_BADGE[tone] || '#e2502f';
    const bx = 14, bs = 46, by = (h - bs) / 2;
    cvShape(ctx, bx, by + 2, bs, bs, 13, cvMix(badge, '#000000', .45), { c: 'rgba(0,0,0,.32)', blur: 5, oy: 3 });
    const bFace = cvLinGrad(ctx, 0, by, 0, by + bs, 180, [[0, cvMix(badge, '#ffffff', .14)], [.5, badge], [1, cvMix(badge, '#000000', .06)]]);
    cvFillRR(ctx, bx, by, bs, bs, 13, bFace);
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx + 9, by + 1.2); ctx.lineTo(bx + bs - 9, by + 1.2); ctx.stroke(); ctx.restore();
    const host = hostOf(it.url) || 'ссылка';
    const title = it.title || host;
    cvFont(ctx, 700, 18); ctx.fillStyle = '#fff8f0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(badgeLetter(title, host), bx + bs / 2, by + bs / 2 + 0.8);
    // Информация
    const ix = bx + bs + 12, iw = Math.max(16, w - ix - 24);
    const hostPx = 9.5, titlePx = 15.5, hostLh = hostPx * 1.2, titleLh = titlePx * 1.28;
    cvFont(ctx, 650, hostPx); cvTrack(ctx, hostPx * 0.1);
    ctx.fillStyle = pal.soft; ctx.textAlign = 'left';
    const hostTxt = truncateCanvas(ctx, host.toUpperCase(), iw);
    cvFont(ctx, 600, titlePx); cvTrack(ctx, titlePx * -0.015);
    ctx.fillStyle = pal.ink;
    let tl = wrapCanvasLines(title, iw, s => ctx.measureText(s).width);
    if (tl.length > 2) { tl = tl.slice(0, 2); tl[1] = truncateCanvas(ctx, tl[1] + '…', iw); }
    const infoH = hostLh + 4 + titleLh * tl.length;
    const top = (h - infoH) / 2;
    cvFont(ctx, 650, hostPx); cvTrack(ctx, hostPx * 0.1);
    ctx.fillStyle = pal.soft;
    ctx.fillText(hostTxt, ix, top + hostLh / 2);
    cvFont(ctx, 600, titlePx); cvTrack(ctx, titlePx * -0.015);
    ctx.fillStyle = pal.ink;
    for (let i = 0; i < tl.length; i++) ctx.fillText(tl[i], ix, top + hostLh + 4 + titleLh * (i + 0.5));
    // Стрелка «открыть»
    ctx.save();
    ctx.globalAlpha = .7; ctx.translate(w - 24, 11); ctx.scale(13 / 24, 13 / 24);
    ctx.strokeStyle = pal.soft; ctx.lineWidth = 1.9 * 24 / 13; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    try { ctx.stroke(new Path2D('M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5')); } catch (_) {}
    ctx.restore();
    ctx.restore();
  }

  function drawCSwatch(ctx, it, w, h, tok) {
    const col = normHex(it.color);
    const face = cvLinGrad(ctx, 0, 0, w, h, 160, [[0, tok.keyFaceHover], [.45, tok.keyFace], [1, tok.keyFace2]]);
    drawCardBase(ctx, 0, 0, w, h, 20, {
      edge2: tok.keySide, edge1: tok.keyEdge, face, line: tok.keyEdge, hi: tok.keyHi, bottom: tok.keyEdge,
      shadow: { c: 'rgba(30,24,15,.32)', blur: 16, oy: 10 },
    });
    const pad = 9, inner = Math.max(4, w - 18), colH = Math.max(8, h - 18 - 34);
    const cx0 = pad, cy0 = pad, cr = Math.min(13, inner / 2, colH / 2);
    ctx.save(); cvRR(ctx, cx0, cy0, inner, colH, cr); ctx.clip();
    ctx.fillStyle = col; ctx.fillRect(cx0, cy0, inner, colH);
    ctx.fillStyle = cvLinGrad(ctx, cx0, cy0, inner, colH, 162, [[0, 'rgba(255,255,255,.40)'], [.35, 'rgba(255,255,255,.08)'], [.52, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.12)']]);
    ctx.fillRect(cx0, cy0, inner, colH);
    const tH = Math.min(colH, 5);
    const tg = ctx.createLinearGradient(0, cy0, 0, cy0 + tH);
    tg.addColorStop(0, 'rgba(255,255,255,.32)'); tg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = tg; ctx.fillRect(cx0, cy0, inner, tH);
    const bH = Math.min(colH, 12);
    const bgd = ctx.createLinearGradient(0, cy0 + colH - bH, 0, cy0 + colH);
    bgd.addColorStop(0, 'rgba(0,0,0,0)'); bgd.addColorStop(1, 'rgba(0,0,0,.22)');
    ctx.fillStyle = bgd; ctx.fillRect(cx0, cy0 + colH - bH, inner, bH);
    ctx.restore();
    cvStrokeRR(ctx, cx0 + .5, cy0 + .5, inner - 1, colH - 1, Math.max(0, cr - .5), 'rgba(0,0,0,.22)', 1);
    // Блик под цветным полем
    ctx.save(); ctx.strokeStyle = tok.keyHi; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx0 + cr, cy0 + colH + 0.9); ctx.lineTo(cx0 + inner - cr, cy0 + colH + 0.9); ctx.stroke(); ctx.restore();
    // Подпись
    const label = String(it.label || it.color || '').toUpperCase();
    ctx.save(); cvRR(ctx, 0, 0, w, h, 20); ctx.clip();
    cvFont(ctx, 650, 10.5); cvTrack(ctx, 10.5 * 0.09);
    ctx.fillStyle = tok.ink2; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(truncateCanvas(ctx, label, w - 26), w / 2 + 0.4, cy0 + colH + 1 + 17);
    ctx.restore();
  }

  function drawCFile(ctx, it, w, h, tok) {
    const face = cvLinGrad(ctx, 0, 0, w, h, 160, [[0, tok.keyFaceHover], [.45, tok.keyFace], [1, tok.keyFace2]]);
    drawCardBase(ctx, 0, 0, w, h, 16, {
      edge2: tok.keySide, edge1: tok.keyEdge, face, line: tok.keyEdge, hi: tok.keyHi, bottom: tok.keyEdge,
      shadow: { c: 'rgba(30,24,15,.32)', blur: 16, oy: 10 },
    });
    ctx.save(); cvRR(ctx, 0, 0, w, h, 16); ctx.clip();
    const ex = 14, ew = 46, eh = 50, ey = (h - eh) / 2;
    cvShape(ctx, ex, ey + 3, ew, eh, 12, '#050606', { c: 'rgba(0,0,0,.35)', blur: 5, oy: 3 });
    cvFillRR(ctx, ex, ey + 1, ew, eh, 12, '#0c0d0e');
    cvFillRR(ctx, ex, ey, ew, eh, 12, cvLinGrad(ctx, ex, ey, ew, eh, 160, [[0, '#3b4046'], [1, '#25282b']]));
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ex + 10, ey + 1.2); ctx.lineTo(ex + ew - 10, ey + 1.2); ctx.stroke(); ctx.restore();
    const extTxt = String(it.ext || 'FILE').toUpperCase().slice(0, 6);
    const extPx = extTxt.length > 4 ? 8.5 : 10.5;
    cvFont(ctx, 700, extPx); cvTrack(ctx, extTxt.length > 4 ? 0.2 : 0.52);
    ctx.fillStyle = '#f2eee7'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(truncateCanvas(ctx, extTxt, ew - 6), ex + ew / 2 + 0.2, ey + eh / 2 + 0.6);
    // Имя и мета
    const ix = ex + ew + 12, iw = Math.max(16, w - ix - 14);
    const nameLh = 13.5 * 1.28, metaH = 9.5 * 1.2;
    cvFont(ctx, 600, 13.5); cvTrack(ctx, 13.5 * -0.012);
    let nl = wrapCanvasLines(it.name || 'Файл', iw, s => ctx.measureText(s).width);
    if (nl.length > 2) { nl = nl.slice(0, 2); nl[1] = truncateCanvas(ctx, nl[1] + '…', iw); }
    const infoH = nameLh * nl.length + 4 + metaH;
    const top = (h - infoH) / 2;
    ctx.fillStyle = tok.ink; ctx.textAlign = 'left';
    for (let i = 0; i < nl.length; i++) ctx.fillText(nl[i], ix, top + nameLh * (i + 0.5));
    const meta = [it.size ? formatBytes(it.size) : '', extTxt].filter(Boolean).join(' · ').toUpperCase();
    cvFont(ctx, 650, 9.5); cvTrack(ctx, 9.5 * 0.08);
    ctx.fillStyle = tok.ink3;
    ctx.fillText(truncateCanvas(ctx, meta, iw), ix, top + nameLh * nl.length + 4 + metaH / 2);
    ctx.restore();
  }

  function drawCanvasTags(ctx, it, tok) {
    const list = boardsOfBlock(it.id);
    if (!list.length) return;
    const ab = itemAABB(it);
    const H = 20, PAD = 9, GAP = 5, MAXW = 150, PX = 10.5;
    ctx.save();
    cvFont(ctx, 650, PX, CV_UI);
    cvTrack(ctx, 0);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const chips = list.map(board => {
      const full = '# ' + boardName(board);
      const maxText = MAXW - PAD * 2;
      const text = ctx.measureText(full).width > maxText ? truncateCanvas(ctx, full, maxText) : full;
      const tw = Math.ceil(ctx.measureText(text).width);
      return { board, text, w: Math.min(MAXW, Math.max(H, tw + PAD * 2)) };
    });
    const total = chips.reduce((s, c) => s + c.w, 0) + GAP * Math.max(0, chips.length - 1);
    let x = (ab.minX + ab.maxX) / 2 - total / 2;
    const y = ab.maxY + 5;
    for (const c of chips) {
      const hue = boardHue(c.board.id);
      const bg = tok.dark ? `hsl(${hue} 32% 24%)` : `hsl(${hue} 62% 90%)`;
      const fg = tok.dark ? `hsl(${hue} 55% 86%)` : `hsl(${hue} 42% 28%)`;
      const bd = tok.dark ? `hsl(${hue} 28% 38%)` : `hsl(${hue} 38% 74%)`;
      cvFillRR(ctx, x, y + 1.5, c.w, H, 10, 'rgba(40,30,20,.2)');
      cvFillRR(ctx, x, y, c.w, H, 10, bg);
      cvStrokeRR(ctx, x + 0.5, y + 0.5, c.w - 1, H - 1, 9.5, bd, 1);
      ctx.fillStyle = fg;
      ctx.fillText(truncateCanvas(ctx, c.text, c.w - PAD * 2), x + PAD, y + H / 2 + 0.5);
      x += c.w + GAP;
    }
    ctx.restore();
  }

  function drawCanvasItem(ctx, it, tok, imgs) {
    const w = Math.max(1, it.w), h = Math.max(1, it.h);
    ctx.save();
    ctx.translate(it.x + w / 2, it.y + h / 2);
    if (it.rot) ctx.rotate((it.rot || 0) * Math.PI / 180);
    ctx.translate(-w / 2, -h / 2);
    try {
      if (it.type === 'image') drawCImage(ctx, it, w, h, tok, imgs);
      else if (it.type === 'note') drawCNote(ctx, it, w, h, tok);
      else if (it.type === 'text') drawCText(ctx, it, w, h, tok);
      else if (it.type === 'link') drawCLink(ctx, it, w, h);
      else if (it.type === 'swatch') drawCSwatch(ctx, it, w, h, tok);
      else if (it.type === 'file') drawCFile(ctx, it, w, h, tok);
    } catch (err) {
      console.warn('Кнопка: предмет не нарисован при экспорте', it && it.type, err);
    }
    ctx.restore();
  }

  async function loadFontsForCanvas() {
    if (!document.fonts) return;
    const sample = 'Проверка ABC 123';
    const jobs = [];
    for (const f of ['650 24px Inter', '600 24px Inter', '700 24px Inter', '580 24px "Source Serif 4"']) {
      try { jobs.push(document.fonts.load(f, sample).catch(() => null)); } catch (_) {}
    }
    try { await Promise.all(jobs); } catch (_) {}
    try { await document.fonts.ready; } catch (_) {}
  }

  async function renderBoardCanvas() {
    const board = S.board;
    const items = board.items || [];
    const pad = 72;
    const bb = bboxOfItems(items);
    let baseW, baseH, minX, minY, scale;
    if (!bb) {
      baseW = 960; baseH = 600; minX = 0; minY = 0; scale = 1;
    } else {
      baseW = bb.w + pad * 2; baseH = bb.h + pad * 2;
      minX = bb.minX - pad; minY = bb.minY - pad;
      scale = 2;
      const maxSide = Math.max(baseW, baseH) * scale;
      if (maxSide > 6000) scale *= 6000 / maxSide;
      const area = baseW * baseH * scale * scale;
      if (area > 32e6) scale *= Math.sqrt(32e6 / area);
      scale = clamp(scale, 0.05, 2);
    }
    const cw = clamp(Math.round(baseW * scale), 1, 6000);
    const ch = clamp(Math.round(baseH * scale), 1, 6000);
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas недоступен');
    const tok = readCanvasTokens();
    ctx.setTransform(cw / baseW, 0, 0, ch / baseH, -minX * (cw / baseW), -minY * (ch / baseH));
    const bg = BG_MARKS;
    drawCanvasBackground(ctx, tok, minX, minY, baseW, baseH);
    if (items.length) {
      const imgs = new Map();
      for (const it of items) {
        if (it.type !== 'image' || !it.assetId || imgs.has(it.assetId)) continue;
        const a = S.assets.get(it.assetId);
        let img = null;
        if (a && a.url) { try { img = await loadImageEl(a.url); } catch (_) { img = null; } }
        imgs.set(it.assetId, img);
      }
      for (const it of items) drawCanvasItem(ctx, it, tok, imgs);
      for (const it of items) {
        try { drawCanvasTags(ctx, it, tok); }
        catch (err) { console.warn('Кнопка: теги не нарисованы при экспорте', err); }
      }
    }
    return { canvas, w: cw, h: ch };
  }

  async function exportBoardPNG() {
    if (S.exporting || !S.board) return false;
    if (S.editing) finishEdit({ cancel: false });
    S.exporting = true;
    closeExportMenu(false);
    els.exportBtn.disabled = true;
    document.body.classList.add('is-exporting');
    try {
      await loadFontsForCanvas();
      const { canvas, w, h } = await renderBoardCanvas();
      const blob = await new Promise((res, rej) => {
        try { canvas.toBlob(b => b ? res(b) : rej(new Error('Пустой PNG')), 'image/png'); }
        catch (err) { rej(err); }
      });
      const fname = safeFileName(S.board.name) + '.png';
      downloadBlob(blob, fname);
      toast('PNG сохранён · ' + w + '×' + h + ' px');
      return true;
    } catch (err) {
      console.warn('Кнопка: не удалось сохранить PNG', err);
      toast('Не удалось сохранить PNG — попробуйте ещё раз');
      return false;
    } finally {
      S.exporting = false;
      document.body.classList.remove('is-exporting');
      if (S.board) els.exportBtn.disabled = false;
    }
  }

  // ---------- Привязка событий ----------
  function bindEvents() {
    // Заголовок доски
    els.title.addEventListener('focus', onTitleFocus);
    els.title.addEventListener('input', onTitleInput);
    els.title.addEventListener('blur', onTitleBlur);

    // Инструменты слева
    els.rail.addEventListener('click', e => {
      const b = e.target.closest ? e.target.closest('[data-tool],[data-act]') : null;
      if (!b || !els.rail.contains(b)) return;
      if (b.dataset.tool) setTool(b.dataset.tool);
      else if (b.dataset.act) doRailAct(b.dataset.act);
    });

    // Инспектор
    els.inspector.addEventListener('click', onInspectorClick);
    els.inspector.addEventListener('input', onInspectorInput);
    els.inspector.addEventListener('change', onInspectorChange);

    // Холст: жесты и масштаб
    els.board.addEventListener('pointerdown', onPointerDown);
    els.board.addEventListener('pointermove', onPointerMove);
    els.board.addEventListener('pointerup', onPointerUp);
    els.board.addEventListener('pointercancel', onPointerCancel);
    els.board.addEventListener('lostpointercapture', onPointerCancel);
    els.board.addEventListener('click', onBoardTagClick);
    els.board.addEventListener('contextmenu', onBoardContextMenu);
    els.board.addEventListener('wheel', onWheel, { passive: false });
    els.board.addEventListener('dragstart', onBoardDragStart);
    els.board.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
    els.board.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });

    // Пул доски, теги и веер
    els.pool.addEventListener('pointerdown', onPoolPointerDown);
    els.pool.addEventListener('click', onPoolClick);
    els.pool.addEventListener('contextmenu', onPoolContextMenu);
    els.poolList.addEventListener('keydown', onPoolKeyDown);
    els.poolToggle.addEventListener('click', () => { S.poolOpen = !S.poolOpen; renderPool(); });
    window.addEventListener('pointermove', onPoolPointerMove);
    window.addEventListener('pointerup', onPoolPointerUp);
    window.addEventListener('pointercancel', onPoolPointerCancel);
    els.fan.addEventListener('click', onFanClick);
    els.fan.addEventListener('contextmenu', e => { e.preventDefault(); closeFan(true); });

    // История
    els.undoBtn.addEventListener('click', () => { endNudgeBurst(); doUndo(); });
    els.redoBtn.addEventListener('click', () => { endNudgeBurst(); doRedo(); });

    // Меню экспорта
    els.exportBtn.addEventListener('click', e => { e.stopPropagation(); toggleExportMenu(); });
    els.exportMenu.addEventListener('click', e => {
      const item = e.target.closest ? e.target.closest('[data-export]') : null;
      if (!item) return;
      const act = item.dataset.export;
      closeExportMenu(true);
      if (act === 'png') { exportBoardPNG(); }
      else if (act === 'file') { exportBoardFile(); }
      else if (act === 'import') { els.importInput.value = ''; els.importInput.click(); }
    });
    document.addEventListener('pointerdown', e => {
      if (!S.menuOpen) return;
      if (e.target && e.target.closest && e.target.closest('.menu-wrap')) return;
      closeExportMenu(false);
    }, true);

    // Тема
    els.themeToggle.addEventListener('click', toggleTheme);

    // Главный экран: доски, общий пул, переименование, маршруты
    els.backBtn.addEventListener('click', openHome);
    els.homeImportBtn.addEventListener('click', () => { els.importInput.value = ''; els.importInput.click(); });
    els.boardsGrid.addEventListener('click', onBoardsGridClick);
    els.homePoolList.addEventListener('click', onHomePoolClick);
    els.homePoolList.addEventListener('keydown', onHomePoolKeyDown);
    els.homePoolList.addEventListener('pointerdown', onHomePoolPointerDown);
    window.addEventListener('pointermove', onHomePoolPointerMove);
    window.addEventListener('pointerup', onHomePoolPointerUp);
    window.addEventListener('pointercancel', onHomePoolPointerCancel);
    els.renameForm.addEventListener('submit', e => { e.preventDefault(); submitRename(); });
    els.renameDialog.addEventListener('click', e => {
      const closer = e.target && e.target.closest ? e.target.closest('[data-close-rename]') : null;
      if (closer) { closeRenameDialog(); return; }
      if (e.target === els.renameDialog) closeRenameDialog();
    });
    els.renameDialog.addEventListener('close', () => { S.renameBoardId = null; });
    window.addEventListener('hashchange', () => {
      applyRoute().catch(err => { console.warn('Кнопка: не удалось применить маршрут', err); });
    });

    // Скрытые input=file
    els.fileInput.addEventListener('change', () => {
      const files = Array.from(els.fileInput.files || []);
      els.fileInput.value = '';
      if (!files.length) return;
      addFiles(files, nextSpawn(0.5)).catch(err => { console.warn('Кнопка: не удалось добавить файлы', err); toast('Не удалось добавить файлы'); });
    });
    els.importInput.addEventListener('change', () => {
      const f = els.importInput.files && els.importInput.files[0];
      els.importInput.value = '';
      if (f) importBoardFile(f).catch(() => {});
    });

    // Диалог ссылки
    els.linkForm.addEventListener('submit', e => { e.preventDefault(); submitLinkForm(); });
    els.linkDialog.addEventListener('click', e => {
      const closer = e.target.closest ? e.target.closest('[data-close-dialog]') : null;
      if (closer) { els.linkDialog.close('cancel'); return; }
      if (e.target === els.linkDialog) els.linkDialog.close('cancel');
    });
    const clearLinkError = () => { if (!els.linkError.hidden) { els.linkError.hidden = true; els.linkError.textContent = ''; } };
    els.linkUrl.addEventListener('input', clearLinkError);
    els.linkTitle.addEventListener('input', clearLinkError);
    els.linkDialog.addEventListener('close', () => {
      S.linkPoint = null;
      els.linkError.hidden = true;
      els.linkError.textContent = '';
    });

    // Диалог подтверждения
    els.confirmDialog.addEventListener('close', () => {
      const st = confirmState;
      confirmState = null;
      if (st) st.resolve(els.confirmDialog.returnValue === 'ok');
    });
    els.confirmDialog.addEventListener('click', e => {
      if (e.target === els.confirmDialog) els.confirmDialog.close('cancel');
    });

    // Клавиатура и вставка
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('paste', onPaste);
    window.addEventListener('blur', resetTransientInput);

    // Сброс несохранённого при уходе со страницы
    const flushNow = () => {
      if (S.editing) finishEdit({ cancel: false });
      try { const p = flushSave(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
    };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });
    window.addEventListener('pagehide', flushNow);

    // Перетаскивание извне
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('dragend', onDragEnd);

    // Масштаб
    els.zoomOut.addEventListener('click', () => zoomStep(1 / 1.2));
    els.zoomIn.addEventListener('click', () => zoomStep(1.2));
    els.zoomVal.addEventListener('click', () => { const a = viewAnchor(); zoomAt(a.x, a.y, 1); });
    els.zoomFit.addEventListener('click', fitView);
    let resizeRaf = 0;
    window.addEventListener('resize', () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; applyCam(); });
    });

    // После клика мышью снимаем фокус с кнопки, чтобы пробел снова двигал холст, а не нажимал её
    document.addEventListener('click', e => {
      if (!e.detail || e.detail <= 0) return;
      const b = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!b || (b.closest && b.closest('dialog'))) return;
      try { b.blur(); } catch (_) {}
    });
  }

  // ---------- Запуск ----------
  function validStoredItem(it) {
    if (!it || typeof it !== 'object') return false;
    if (typeof it.id !== 'string' || !it.id) return false;
    if (!EDITABLE.has(it.type) && it.type !== 'image' && it.type !== 'file') return false;
    if (![it.x, it.y, it.w, it.h].every(v => typeof v === 'number' && Number.isFinite(v))) return false;
    if (it.w < 1 || it.h < 1) return false;
    return true;
  }

  async function boot() {
    applyThemeUI();
    document.body.dataset.view = 'home';
    let loaded = null, blockRecs = [], assetRecs = [], last = null, fail = false;
    try {
      S.db = await openDB();
      loaded = await idbGetAll('boards');
      blockRecs = await idbGetAll('blocks');
      assetRecs = await idbGetAll('assets');
      last = await idbGet('meta', 'lastBoardId');
    } catch (err) {
      console.warn('Кнопка: локальное хранилище недоступно — работаем до закрытия вкладки', err);
      fail = true;
    }

    let needRewrite = false;
    if (fail) {
      S.db = null;
      S.idbFailed = true;
      S.blocks = new Map();
      S.boards = [makeBoard('Моя доска')];
      S.board = S.boards[0];
      rebuildViews(S.board);
    } else {
      S.blocks = new Map();
      for (const b of blockRecs || []) {
        if (!b || typeof b !== 'object' || typeof b.id !== 'string' || !b.id) continue;
        if (!EDITABLE.has(b.type) && b.type !== 'image' && b.type !== 'file') continue;
        S.blocks.set(b.id, b);
      }
      S.boards = [];
      for (const b of loaded || []) {
        if (!b || typeof b.id !== 'string' || !b.id) continue;
        const now = Date.now();
        const createdAt = Number(b.createdAt) || now;
        const updatedAt = Number(b.updatedAt) || createdAt;
        const members = [];
        if (Array.isArray(b.members)) {
          for (const m of b.members) {
            if (!m || typeof m !== 'object' || typeof m.blockId !== 'string' || !S.blocks.has(m.blockId)) continue;
            const mr = { blockId: m.blockId, addedAt: Number(m.addedAt) || createdAt };
            if (isPlaced(m) && Number.isFinite(m.w) && Number.isFinite(m.h) && m.w >= 1 && m.h >= 1) {
              mr.x = round1(m.x); mr.y = round1(m.y); mr.w = round1(m.w); mr.h = round1(m.h); mr.rot = round1(normRot(Number(m.rot) || 0));
            }
            members.push(mr);
          }
        } else if (Array.isArray(b.items)) {
          // запасной путь, если в хранилище осталась доска старого формата
          needRewrite = true;
          for (const it of b.items) {
            if (!validStoredItem(it)) continue;
            const { block, member } = splitPlainItem(it);
            block.createdAt = createdAt; block.updatedAt = now;
            if (!S.blocks.has(block.id)) S.blocks.set(block.id, block);
            member.addedAt = createdAt;
            members.push(member);
          }
        }
        const seen = new Set();
        S.boards.push({
          id: b.id,
          name: String(b.name == null ? '' : b.name).slice(0, 60),
          members: members.filter(m => !seen.has(m.blockId) && seen.add(m.blockId)),
          createdAt, updatedAt,
        });
      }
      for (const rec of assetRecs || []) {
        if (!rec || typeof rec.id !== 'string' || !rec.id || !rec.blob) continue;
        S.assets.set(rec.id, {
          id: rec.id, blob: rec.blob, type: rec.type || rec.blob.type || 'image/png', name: rec.name || '',
          w: rec.w || 0, h: rec.h || 0, url: URL.createObjectURL(rec.blob),
        });
      }
      let start = null;
      if (last && typeof last.value === 'string') start = S.boards.find(b => b.id === last.value) || null;
      if (!start && S.boards.length) start = S.boards.slice().sort((a, b) => (b.updatedAt - a.updatedAt) || (b.createdAt - a.createdAt))[0];
      let newBoard = false;
      if (!start) { start = makeBoard('Моя доска'); S.boards.push(start); newBoard = true; }
      S.board = start;
      rebuildViews(S.board);
      if (newBoard) S.dirtyBoards.add(start.id);
      if (needRewrite) S.dirtyAll = true;
      // Уборка осиротевших картинок (только на старте, когда нет истории отмены)
      try {
        const used = new Set();
        for (const b of S.blocks.values()) if (b.type === 'image' && b.assetId) used.add(b.assetId);
        for (const [id, a] of Array.from(S.assets)) {
          if (used.has(id)) continue;
          S.assets.delete(id);
          try { URL.revokeObjectURL(a.url); } catch (_) {}
          try { await idbDelete('assets', id); } catch (_) {}
        }
      } catch (_) {}
    }

    els.title.value = S.board.name || '';
    S.undo.length = 0; S.redo.length = 0; S.selection.clear(); S.cascade = 0; S.lastClick = null;
    renderItems();
    applyBg();
    fitView();
    renderInspector();
    updateEmpty();
    updateCount();
    updateHistoryUI();
    setStatus(fail ? 'error' : 'saved');

    if (!fail && S.db) {
      if (S.dirtyAll || S.dirtyBoards.size || S.dirtyBlocks.size) {
        try { await flushSave(); } catch (err) { console.warn('Кнопка: не удалось сохранить стартовые данные', err); }
      } else {
        try { await idbSaveBatch({ meta: { key: 'lastBoardId', value: S.board.id } }); } catch (_) {}
      }
      try {
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      } catch (_) {}
    }

    try { await applyRoute(); } catch (err) { console.warn('Кнопка: не удалось открыть маршрут', err); }

    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      try { navigator.serviceWorker.register('./sw.js').catch(() => {}); } catch (_) {}
    }
  }

  function init() {
    bindEvents();
    boot().catch(err => {
      console.warn('Кнопка: запуск не удался', err);
      S.idbFailed = true;
      if (!S.board) {
        S.boards = [makeBoard('Моя доска')];
        S.board = S.boards[0];
        rebuildViews(S.board);
      }
      els.title.value = S.board.name || '';
      renderItems();
      applyBg();
      fitView();
      renderInspector();
      updateEmpty();
      updateCount();
      updateHistoryUI();
      setStatus('error');
      S.view = 'home';
      document.body.dataset.view = 'home';
      els.home.hidden = false;
      try { renderHome(); } catch (_) {}
    });
  }

  init();
})();
