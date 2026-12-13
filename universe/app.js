// 塔羅宇宙資料庫：只讀 data/*.json，所有內容都來自資料檔。
// 路徑：首頁心智圖（map.js）→ 點一條線 → 進入只含這條線的宇宙 → 隨時退回心智圖。
// 3D 沿用塔羅宇宙原型的作法：節點有世界座標，自己算透視投影；只平移縮放不旋轉，所以牌面永遠朝前。
'use strict';
(async function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const load = (n) => fetch(`data/${n}.json`).then((r) => { if (!r.ok) throw new Error(n); return r.json(); });

  let D;
  try {
    const [cards, relations, sources, people, works, influences, meta, guide] = await Promise.all(['cards', 'relations', 'sources', 'people', 'works', 'influences', 'meta', 'guide'].map(load));
    D = { cards, relations, sources, people, works, influences, meta, guide };
  } catch (e) {
    $('#panel').hidden = false; $('#panel').innerHTML = '<h2>資料讀取失敗</h2><p>請用「啟動.command」開啟（資料檔要透過本機伺服器讀取，不能直接雙擊 HTML）。</p>';
    return;
  }

  const M = D.meta;
  const cardBy = Object.fromEntries(D.cards.map((c) => [c.id, c]));
  const sephBy = Object.fromEntries(M.sephiroth.map((s) => [s.id, s]));
  const personBy = Object.fromEntries(D.people.map((p) => [p.id, p]));
  const workBy = Object.fromEntries(D.works.map((w) => [w.id, w]));
  const sourceBy = Object.fromEntries(D.sources.map((s) => [s.id, s]));
  const typeBy = Object.fromEntries(M.relation_types.map((t) => [t.key, t]));
  const ELEM_COLOR = { fire: '#e0784f', water: '#569fd0', air: '#7fb8b0', earth: '#d3ab4f' };
  const SUIT_COLOR = { wands: ELEM_COLOR.fire, cups: ELEM_COLOR.water, swords: ELEM_COLOR.air, pentacles: ELEM_COLOR.earth };
  const REGION_COLOR = { 義大利: '#7fc7a6', 法國: '#6ab0de', 英國: '#b392f0', 美國: '#e8a24a', 德語圈: '#9aa7c7', 其他: '#ef8fa8', 日本: '#f08d6e', 台灣: '#f2d06b' };
  const LANG_ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

  const relByNode = {};
  D.relations.forEach((r) => { [r.from, r.to].forEach((id) => { (relByNode[id] = relByNode[id] || []).push(r); }); });
  const infByNode = {};
  D.influences.forEach((r) => { [r.from, r.to].forEach((id) => { (infByNode[id] = infByNode[id] || []).push(r); }); });

  // 心智圖節點索引
  const gBy = {}; const gParent = {};
  (function walk(n, p) { gBy[n.id] = n; gParent[n.id] = p; (n.children || []).forEach((c) => walk(c, n)); }(D.guide.tree, null));
  const gPath = (id) => { const out = []; let c = gBy[id]; while (c) { out.unshift(c); c = gParent[c.id]; } return out; };
  const gAll = Object.values(gBy);

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 狀態 ----------
  const S = {
    view: 'map', entry: null, scope: null, trail: [], row: null, open: {}, mapPanel: false,
    mode: 'wheel', sel: null, hoverRow: null,
    yaw: 0, pitch: 0.5, tyaw: 0, tpitch: 0.85, zoom: 1, tzoom: 1, mz: 0.4, tmz: 0.4, lastDrag: -1e9,
    cx: 0, cy: 0, tcx: 0, tcy: 0, fx: 0, fy: 0, px: 0, py: 0,
  };
  const VIEW = {
    wheel: { yaw: 0, pitch: 0.82 },
    tree: { yaw: 0.5, pitch: 0.05 },
    spiral: { yaw: 0.3, pitch: 0.14 },
    lineage: { yaw: 0, pitch: 0.02 },
    grid: { yaw: 0.1, pitch: 0.05 },
    panorama: { yaw: 0, pitch: 0.16 },
  };
  // 宇宙全景同時含兩個星系，不屬於任何一邊：點任何一點都走進它平常所在的那一頁
  const GALAXY = { wheel: 'cards', tree: 'cards', spiral: 'cards', grid: 'cards', lineage: 'lineage', panorama: 'all' };
  const curView = () => (S.entry && S.entry.enter.view) || VIEW[S.mode];

  // ---------- 節點 ----------
  const space = $('#space'); const cv = $('#lines'); const ctx = cv.getContext('2d');
  const nodes = []; const byId = {};
  let moved = false;
  function addNode(id, cls, html, kind, group) {
    const el = document.createElement('div');
    el.className = `node ${cls}`; el.innerHTML = html;
    space.appendChild(el);
    const n = { id, el, kind, group, cur: [(Math.random() - 0.5) * 2600, (Math.random() - 0.5) * 2000, 1200 + Math.random() * 1400], tgt: [0, 0, 0], s: 1, sc: 0.8, a: 0, at: 0, q: null };
    nodes.push(n); byId[id] = n;
    n.cap = el.querySelector('.cap'); n.push = 0;
    if (kind !== 'label') el.addEventListener('click', (e) => { e.stopPropagation(); if (!moved) stageClick(id); });
    return n;
  }
  D.cards.forEach((c) => {
    const title = c.arcana === 'major' ? `${LANG_ROMAN[c.number]} ${c.name_zh}` : c.name_zh;
    // 星座、行星只在占星區域顯示（由 space 的 astrocaps 控制），其他地方只有牌名
    const astroCap = c.arcana === 'major' ? c.astro.zh : (c.decan ? `${c.decan.planet_zh}在${c.decan.sign_zh}` : '');
    const n = addNode(c.id, 'card', `<img src="${esc(c.image)}" alt="${esc(c.name_zh)}" decoding="async"><div class="cap">${esc(title)}${astroCap ? `<small>${esc(astroCap)}</small>` : ''}</div>`, 'card', 'cards');
    // 圖片載入失敗時重試兩次，避免牌面變成黑卡
    const img = n.el.querySelector('img'); let tries = 0;
    img.addEventListener('error', () => { if (tries++ < 2) setTimeout(() => { img.src = `${c.image}?r=${tries}`; }, 400 * tries); });
  });
  M.sephiroth.forEach((s) => addNode(s.id, 'seph', esc(s.zh), 'seph', 'tree'));
  M.signs.forEach((s) => addNode(`lb_${s.key}`, 'label', `${esc(s.glyph)}&#xFE0E; ${esc(s.zh)}`, 'label', 'wheel'));
  [['lb_tree_wa', '權杖', '原型界'], ['lb_tree_cu', '聖杯', '創造界'], ['lb_tree_sw', '寶劍', '形成界'], ['lb_tree_pe', '錢幣', '物質界'], ['lb_tree_ma', '大牌＝路徑', '22 條']]
    .forEach(([id, a, b]) => addNode(id, 'label', `${esc(a)}<small>${esc(b)}</small>`, 'label', 'tree'));
  [['lb_sp_w', '權杖', 'wands'], ['lb_sp_c', '聖杯', 'cups'], ['lb_sp_s', '寶劍', 'swords'], ['lb_sp_p', '錢幣', 'pentacles']]
    .forEach(([id, a]) => addNode(id, 'label', esc(a), 'label', 'spiral'));

  // 思想星系：人物，以及沒有作者的史料或牌組
  const lineageItems = [
    ...D.people.map((p) => ({ id: p.id, zh: p.zh.replace(/（.*$/, ''), region: p.region, year: p.year, label: p.year_label, isdoc: false })),
    ...D.works.filter((w) => !w.authors.length).map((w) => ({ id: w.id, zh: w.title_zh, region: w.region, year: w.sort, label: w.year, isdoc: true })),
  ];
  lineageItems.forEach((it) => {
    const n = addNode(it.id, `person${it.isdoc ? ' isdoc' : ''}`, `${esc(it.zh)}<small>${esc(String(it.label).replace(/[；（：].*$/, ''))}</small>`, 'person', 'lineage');
    n.el.style.setProperty('--c', REGION_COLOR[it.region]);
  });
  const SUIT_ORDER = M.suits.map((s) => s.key);
  const SUFFIX_ALL = [...Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, '0')), 'pa', 'kn', 'qu', 'ki'];
  M.regions.forEach((r) => addNode(`lane_${r}`, 'label lane', esc(r), 'label', 'lineage'));
  const TICKS = [1450, 1600, 1700, 1800, 1850, 1900, 1950, 2000];
  for (let y = 1400; y <= 2025; y += 25) addNode(`tick_${y}`, 'label tick', String(y), 'label', 'lineage');
  const T0 = D.guide.tree;
  addNode('pano_core', 'label core', `<b>${esc(T0.title)}</b><small>${esc(T0.short)}</small>`, 'label', 'pano');
  T0.children.forEach((g) => addNode(`pano_${g.side}`, 'label galaxy', `${esc(g.title)}<small>${esc(g.short)}</small>`, 'label', 'pano'));
  const ensureLabel = (id, text) => byId[id] || addNode(id, 'label', esc(text), 'label', 'grid');

  // ---------- 佈局：回傳每個節點的位置與骨架線 ----------
  const circle = (r, y, seg = 96) => Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const LAYOUT = {
    wheel() {
      const pos = {}; const lines = [];
      const R3 = 1060; const R2 = 700; const R1 = 340;
      const ang = (deg) => ((deg - 90) * Math.PI) / 180;
      const at = (r, deg, y = 0) => [Math.cos(ang(deg)) * r, y, Math.sin(ang(deg)) * r];
      M.signs.forEach((s, i) => {
        pos[s.major] = { p: at(R3, i * 30 + 15), s: 0.7 };
        pos[`lb_${s.key}`] = { p: at(R3 + 170, i * 30 + 15), s: 1 };
      });
      D.cards.forEach((c) => {
        if (!c.decan) return;
        const si = M.signs.findIndex((s) => s.key === c.decan.sign);
        pos[c.id] = { p: at(R2, si * 30 + (c.decan.index - 1) * 10 + 5), s: 0.48 };
      });
      Object.values(M.planets).forEach((p, i) => { pos[p.major] = { p: at(R1, (i / 7) * 360), s: 0.55 }; });
      // 中軸：三個元素大牌在盤面之上；王牌與宮廷牌尚未納入旬，排在盤面之下
      [['ar00', 0], ['ar12', 120], ['ar20', 240]].forEach(([id, deg]) => { pos[id] = { p: at(110, deg, -260), s: 0.5 }; });
      M.suits.forEach((s, i) => {
        pos[`${s.key}01`] = { p: at(95, i * 90 + 45, 150), s: 0.3 };
        ['pa', 'kn', 'qu', 'ki'].forEach((r, j) => { pos[`${s.key}${r}`] = { p: at(205, i * 90 + j * 22.5 + 11, 210), s: 0.28 }; });
      });
      lines.push({ tag: 'sign', pts: circle(R3, 0), c: 'rgba(232,162,74,.26)' }, { tag: 'decan', pts: circle(R2, 0), c: 'rgba(242,208,107,.2)' }, { tag: 'planet', pts: circle(R1, 0), c: 'rgba(200,180,240,.22)' });
      for (let i = 0; i < 12; i++) lines.push({ tag: 'sign', pts: [at(R2 - 120, i * 30), at(R3 + 120, i * 30)], c: 'rgba(244,239,228,.1)' });
      return { pos, lines };
    },
    tree() {
      const pos = {}; const lines = [];
      const SE = { 1: [0, -760], 2: [360, -560], 3: [-360, -560], 4: [360, -200], 5: [-360, -200], 6: [0, -20], 7: [360, 180], 8: [-360, 180], 9: [0, 380], 10: [0, 720] };
      const FRONT = -620; const LAYER = { wa: -220, cu: 120, sw: 460, pe: 800 };
      // 兩條路徑在畫面上交叉時，把牌放在路徑上不同位置，避免疊在一起
      // 女祭司（13，王冠—美）放在智慧—理解那條橫線和力量（19）之間，三張都不重疊
      const T = { 13: 0.46, 14: 0.5, 17: 0.3, 15: 0.3, 22: 0.3, 20: 0.3, 25: 0.5 };
      D.cards.filter((c) => c.arcana === 'major').forEach((c) => {
        const a = SE[Number(c.tree.from.slice(2))]; const b = SE[Number(c.tree.to.slice(2))];
        const t = T[c.tree.path] != null ? T[c.tree.path] : 0.5;
        const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, FRONT];
        pos[c.id] = { p, s: 0.46 };
        lines.push({ tag: 'ma', pts: [[a[0], a[1], FRONT], [b[0], b[1], FRONT]], c: 'rgba(179,146,240,.55)', w: 1.5 });
      });
      M.sephiroth.forEach((s) => { pos[s.id] = { p: [SE[s.n][0], SE[s.n][1], FRONT + 1], s: 0.8 }; });
      M.suits.forEach((su) => {
        const z = LAYER[su.key];
        for (let n = 1; n <= 10; n++) pos[`${su.key}${String(n).padStart(2, '0')}`] = { p: [SE[n][0], SE[n][1], z], s: 0.4 };
        ['pa', 'kn', 'qu', 'ki'].forEach((r, i) => { pos[`${su.key}${r}`] = { p: [(i - 1.5) * 92 + 0, 1010, z], s: 0.34 }; });
        D.cards.filter((c) => c.arcana === 'major').forEach((c) => {
          const a = SE[Number(c.tree.from.slice(2))]; const b = SE[Number(c.tree.to.slice(2))];
          lines.push({ tag: su.key, pts: [[a[0], a[1], z], [b[0], b[1], z]], c: `${SUIT_COLOR[su.suit]}30` });
        });
        pos[`lb_tree_${su.key}`] = { p: [0, -960, z], s: 0.85 };
      });
      pos.lb_tree_ma = { p: [0, -960, FRONT], s: 0.85 };
      return { pos, lines };
    },
    spiral() {
      const pos = {}; const lines = [];
      const Y0 = 760; const STEP = 118; const R = 580;
      const point = (n, si, r = R) => { const a = n * 0.64 + si * (Math.PI / 2); return [Math.cos(a) * r, Y0 - (n - 1) * STEP, Math.sin(a) * r]; };
      M.suits.forEach((su, si) => {
        const strand = [];
        for (let n = 1; n <= 10; n++) { const p = point(n, si); pos[`${su.key}${String(n).padStart(2, '0')}`] = { p, s: 0.46 }; strand.push(p); }
        ['pa', 'kn', 'qu', 'ki'].forEach((r, i) => { const p = point(11 + i, si, R - (i + 1) * 45); pos[`${su.key}${r}`] = { p, s: 0.42 }; strand.push(p); });
        lines.push({ tag: su.key, pts: strand, c: `${SUIT_COLOR[su.suit]}88`, w: 1.6 });
        pos[`lb_sp_${su.key[0]}`] = { p: point(0.25, si, R + 90), s: 0.9 };
      });
      D.cards.filter((c) => c.arcana === 'major').forEach((c) => {
        const a = c.number * 1.25;
        pos[c.id] = { p: [Math.cos(a) * 130, Y0 + 90 - c.number * 86, Math.sin(a) * 130], s: 0.4 };
      });
      const axis = [0, 1, 2].map((i) => [0, Y0 + 130 - i * 1050, 0]);
      lines.push({ tag: 'ma', pts: axis, c: 'rgba(179,146,240,.35)' });
      return { pos, lines };
    },
    // 卡片平鋪：一列一個分組，最容易看懂的佈局
    grid() {
      const pos = {}; const lines = [];
      const rows = S.entry.enter.rows; const s = 0.62; const SX = 124; const SY = 232;
      const cols = Math.max(...rows.map((r) => r.ids.length));
      const x0 = -((cols - 1) * SX) / 2; const y0 = -((rows.length - 1) * SY) / 2;
      rows.forEach((r, i) => {
        const y = y0 + i * SY;
        r.ids.forEach((id, j) => { pos[id] = { p: [x0 + j * SX, y, 0], s }; });
        const lb = `lb_g_${S.entry.id}_${i}`; ensureLabel(lb, r.label);
        pos[lb] = { p: [x0 - 96 - byId[lb].el.offsetWidth * 0.32, y, 0], s: 0.68 };
      });
      return { pos, lines };
    },
    // 宇宙全景：塔羅宇宙是球心，思想星系分布在左半球（越上面越早），牌卡星系在右半球（大牌在上，四花色依序往下）
    panorama() {
      const pos = {}; const lines = []; const R = 1150;
      // 半球：先在畫面上的半個圓盤裡均勻取點（向日葵排法），中間留一道縫分出左右；
      // 再由上往下排序，前後交錯推到球面上，看起來有深度，字也不會疊在一起
      const hemi = (n, side) => {
        let pts = []; let m = n * 2;
        for (;;) {
          pts = [];
          for (let i = 0; i < m; i++) { const r = Math.sqrt((i + 0.5) / m) * 0.97; const a = i * 2.399963; const x = r * Math.cos(a); if (x * side > 0.08) pts.push([x, r * Math.sin(a)]); }
          if (pts.length >= n) break;
          m++;
        }
        return pts.slice(0, n).sort((a, b) => a[1] - b[1]).map(([x, y], i) => [x * R, y * R, (i % 2 ? 1 : -1) * Math.sqrt(Math.max(0, 1 - x * x - y * y)) * R * 0.8]);
      };
      const thought = [...lineageItems].sort((a, b) => a.year - b.year);
      hemi(thought.length, -1).forEach((p, i) => { pos[thought[i].id] = { p, s: 0.62 }; });
      const deck = [...D.cards.filter((c) => c.arcana === 'major').map((c) => c.id), ...SUIT_ORDER.flatMap((k) => SUFFIX_ALL.map((x) => `${k}${x}`))];
      hemi(deck.length, 1).forEach((p, i) => { pos[deck[i]] = { p, s: 0.42 }; });
      pos.pano_core = { p: [0, 0, 0], s: 1 };
      pos.pano_left = { p: [-R * 0.55, -R - 150, 0], s: 1 };
      pos.pano_right = { p: [R * 0.55, -R - 150, 0], s: 1 };
      lines.push({ pts: circle(R, 0), c: 'rgba(246,226,166,.16)' });
      lines.push({ pts: Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * Math.PI * 2; return [0, Math.sin(a) * R, Math.cos(a) * R]; }), c: 'rgba(179,146,240,.22)' });
      return { pos, lines };
    },
    lineage() {
      const pos = {}; const lines = [];
      const items = S.scope ? lineageItems.filter((it) => S.scope.has(it.id)) : lineageItems;
      const regions = M.regions.filter((r) => items.some((it) => it.region === r));
      // 完整圖：近代放大的時間軸；單一條線：只看這段時間，均勻展開
      const XK = [[1400, -1040], [1600, -820], [1760, -560], [1850, -300], [1900, -60], [1950, 220], [1990, 620], [2030, 1080]];
      const yMin = Math.min(...items.map((it) => it.year)); const yMax = Math.max(...items.map((it) => it.year));
      const span = Math.max(yMax - yMin, 20);
      // 人少時時間軸縮短，鏡頭才能拉近，字也比較大
      const halfW = Math.min(820, 200 + items.length * 70);
      const X = S.scope ? (y) => -halfW + 2 * halfW * ((y - yMin) / span) : (y) => {
        for (let i = 0; i < XK.length - 1; i++) {
          const [a, xa] = XK[i]; const [b, xb] = XK[i + 1];
          if (y <= b) return xa + (xb - xa) * ((y - a) / (b - a));
        }
        return XK[XK.length - 1][1];
      };
      // 每個地區一條泳道；同泳道太擠時往下一層排，避免文字相疊
      const ROW = S.scope ? 76 : 58; const PAD = S.scope ? 60 : 14;
      const laneRows = {};
      regions.forEach((r) => {
        const rowEnd = []; const list = items.filter((it) => it.region === r).sort((a, b) => a.year - b.year);
        list.forEach((it) => {
          const x = X(it.year); const hw = byId[it.id].el.offsetWidth / 2;
          let row = rowEnd.findIndex((e) => x - hw - e > PAD); if (row < 0) { row = rowEnd.length; rowEnd.push(-1e9); }
          rowEnd[row] = x + hw; it._x = x; it._row = row;
        });
        laneRows[r] = Math.max(1, rowEnd.length);
      });
      const total = regions.reduce((a, r) => a + laneRows[r] * ROW + 18, 0);
      const laneX = S.scope ? -halfW - 270 : -1300; const lineL = S.scope ? -halfW - 200 : -1240; const lineR = S.scope ? halfW + 180 : 1100;
      let y = -total / 2;
      regions.forEach((r, ri) => {
        const z = (ri - 3.5) * 30;
        items.filter((it) => it.region === r).forEach((it) => { pos[it.id] = { p: [it._x, y + it._row * ROW + ROW / 2, z], s: 1 }; });
        const h = laneRows[r] * ROW;
        pos[`lane_${r}`] = { p: [laneX, y + h / 2, z], s: 0.9 };
        lines.push({ pts: [[lineL, y + h + 9, z], [lineR, y + h + 9, z]], c: 'rgba(244,239,228,.1)' });
        y += h + 18;
      });
      const step = span > 200 ? 100 : span > 80 ? 50 : 25;
      const ticks = S.scope ? Array.from({ length: 26 }, (_, i) => 1400 + i * 25).filter((t) => t % step === 0 && t >= yMin - 5 && t <= yMax + 5) : TICKS;
      ticks.forEach((t) => {
        pos[`tick_${t}`] = { p: [X(t), -total / 2 - 34, -100], s: 0.9 };
        lines.push({ pts: [[X(t), -total / 2 - 14, -100], [X(t), total / 2, 100]], c: 'rgba(244,239,228,.1)' });
      });
      return { pos, lines };
    },
  };

  let skeleton = [];
  let W = innerWidth; let H = innerHeight;
  // 依目前視窗可用範圍，算出剛好放得下這個佈局的縮放與中心點
  const DIST = 2600;
  function safeRect() {
    if (W <= 820) return { l: 8, r: W - 8, t: 60, b: H - 70 - H * 0.4 - 6 };
    return { l: 16, r: W - 404, t: 62, b: H - 76 };
  }
  function viewProject(p, yaw, pitch) {
    const cy = Math.cos(yaw); const sy = Math.sin(yaw); const cp = Math.cos(pitch); const sp = Math.sin(pitch);
    const x1 = p[0] * cy + p[2] * sy; const z1 = -p[0] * sy + p[2] * cy;
    const y2 = p[1] * cp - z1 * sp; const z2 = p[1] * sp + z1 * cp;
    const per = DIST / Math.max(300, DIST + z2);
    return { x: x1 * per, y: y2 * per, z: z2, per };
  }
  function fit(pos) {
    const v = curView(); const r = safeRect();
    let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
    Object.entries(pos).forEach(([id, e]) => {
      const n = byId[id]; const q = viewProject(e.p, v.yaw, v.pitch);
      const hw = (n.el.offsetWidth * e.s * q.per) / 2; const hh = (n.el.offsetHeight * e.s * q.per) / 2;
      x0 = Math.min(x0, q.x - hw); x1 = Math.max(x1, q.x + hw); y0 = Math.min(y0, q.y - hh); y1 = Math.max(y1, q.y + hh);
    });
    // 常駐牌名要算進高度，否則最下面一列的牌名會被擋住
    const capRoom = space.classList.contains('fewcaps') ? (astroCaps() ? 48 : 30) : 0;
    const scale = Math.min((r.r - r.l) / (x1 - x0), (r.b - r.t - capRoom) / (y1 - y0));
    // 手機版的傳承圖太寬，改以高度為準，再用拖曳平移
    const narrowLineage = W <= 820 && S.mode === 'lineage';
    const sc = Math.min(narrowLineage ? Math.max(scale, 0.3) : scale, S.mode === 'grid' ? 1.7 : 1.25);
    S.tmz = sc;
    S.tcx = (r.l + r.r) / 2 - ((x0 + x1) / 2) * sc;
    S.tcy = (r.t + r.b - capRoom) / 2 - ((y0 + y1) / 2) * sc;
  }
  // 單一條線的範圍：只留下這條線的節點、標籤與骨架
  const scopeCards = () => [...S.scope].map((id) => cardBy[id]).filter(Boolean);
  function labelInScope(id) {
    if (id.startsWith('lb_g_') || id.startsWith('lane_') || id.startsWith('tick_')) return true;
    const list = scopeCards();
    if (id === 'lb_tree_ma') return list.some((c) => c.arcana === 'major') || [...S.scope].some((x) => sephBy[x]);
    if (id.startsWith('lb_tree_')) return list.some((c) => c.id.startsWith(id.slice(8)));
    if (id.startsWith('lb_sp_')) return list.some((c) => c.suit && c.suit[0] === id.slice(6));
    // 牌名下面已經寫了星座時，圈外就不再重複標一次
    if (space.classList.contains('fewcaps')) return false;
    const key = id.slice(3);
    return list.some((c) => (c.astro && c.astro.key === key) || (c.decan && c.decan.sign === key));
  }
  function lineInScope(l) {
    if (!l.tag) return true;
    const list = scopeCards();
    if (l.tag === 'sign') return list.some((c) => c.astro && c.astro.type === 'sign');
    if (l.tag === 'planet') return list.some((c) => c.astro && c.astro.type === 'planet');
    if (l.tag === 'decan') return list.some((c) => c.decan);
    if (l.tag === 'ma') return list.some((c) => c.arcana === 'major') || [...S.scope].some((x) => sephBy[x]);
    return list.some((c) => c.id.startsWith(l.tag));
  }
  const astroCaps = () => S.mode === 'wheel' || Boolean(S.entry && S.entry.enter.caps === 'astro');
  function layout() {
    const scoped = Boolean(S.scope);
    space.classList.toggle('scoped', scoped);
    space.classList.toggle('fewcaps', scoped && S.scope.size <= 24);
    space.classList.toggle('astrocaps', astroCaps());
    const L = LAYOUT[S.mode]();
    if (scoped) Object.keys(L.pos).forEach((id) => {
      const n = byId[id];
      if (n.kind === 'label' ? !labelInScope(id) : !S.scope.has(id)) delete L.pos[id];
    });
    skeleton = scoped ? L.lines.filter(lineInScope) : L.lines;
    fit(L.pos);
    nodes.forEach((n) => {
      const entry = L.pos[n.id];
      n.vis = Boolean(entry);
      if (entry) { n.tgt = entry.p; n.base = entry.s; }
    });
    applySelection();
  }

  // ---------- 舞台：點一張牌時，牌依固定結構就位 ----------
  // 大牌：中央主體，左右是前後張。數字牌與宮廷牌：左側主體，上下是同花色前後張，右側是另外三個花色。
  // 不寫死在畫面上的關聯（旬、路徑、符號⋯⋯）是「鏡頭」：右欄點開哪一種，那些牌才上舞台。
  const STRUCT = new Set(['same_suit', 'same_number', 'same_rank', 'major_sequence']);
  const typeIndex = Object.fromEntries(M.relation_types.map((t, i) => [t.key, i]));
  const otherEnd = (r, id) => (r.from === id ? r.to : r.from);
  const SUFFIX = [...Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, '0')), 'pa', 'kn', 'qu', 'ki'];
  const SUIT_KEYS = M.suits.map((s) => s.key);
  const ROMAN_OF = (id) => (cardBy[id].arcana === 'major' ? `${LANG_ROMAN[cardBy[id].number]} ` : '');
  // 生命之樹：不套用單張牌的 T 字，改成照樹的層次把同一組拉出來（質點／大牌層在最前，依序權杖、聖杯、寶劍、錢幣）
  const LAYERS = ['wa', 'cu', 'sw', 'pe'];
  const worldOf = (cid) => cardBy[cid].world.split(' ')[0];
  function treeStructure(id) {
    const c = cardBy[id];
    if (sephBy[id]) {
      const n = String(sephBy[id].n).padStart(2, '0');
      return { kind: 'tree', seq: [id, ...LAYERS.map((k) => k + n)], title: `落在「${sephBy[id].zh}」的四張牌：四個世界各一張` };
    }
    if (c.arcana === 'major') {
      return { kind: 'tree', seq: [c.tree.from, id, c.tree.to], title: `第 ${c.tree.path} 條路徑：連接「${sephBy[c.tree.from].zh}」與「${sephBy[c.tree.to].zh}」` };
    }
    const suf = id.slice(2);
    if (c.rank) return { kind: 'tree', seq: LAYERS.map((k) => k + suf), title: '同階級：四個世界各一張（宮廷牌還沒接到質點）' };
    return { kind: 'tree', seq: [c.sephira, ...LAYERS.map((k) => k + suf)], title: `數字 ${c.number} 落在「${sephBy[c.sephira].zh}」：四個世界各一張` };
  }
  const treeTag = (nid) => (sephBy[nid] ? '質點' : cardBy[nid].arcana === 'major' ? '路徑' : worldOf(nid));
  function structureOf(id) {
    if (S.mode === 'tree' && (sephBy[id] || cardBy[id])) return treeStructure(id);
    if (sephBy[id]) return { kind: 'seph', row: D.cards.filter((c) => c.sephira === id).map((c) => c.id) };
    const c = cardBy[id];
    if (!c) return { kind: 'person' };
    if (c.arcana === 'major') {
      const at = (n) => D.cards.find((x) => x.arcana === 'major' && x.number === n);
      return { kind: 'major', prev: at(c.number - 1) && at(c.number - 1).id, next: at(c.number + 1) && at(c.number + 1).id };
    }
    const key = id.slice(0, 2); const suf = id.slice(2); const i = SUFFIX.indexOf(suf);
    const row = S.row && S.row.length === 3 && S.row.every((x) => x.slice(2) === suf) && !S.row.includes(id) ? S.row : SUIT_KEYS.filter((k) => k !== key).map((k) => k + suf);
    return { kind: 'minor', up: i > 0 ? key + SUFFIX[i - 1] : null, down: i < SUFFIX.length - 1 ? key + SUFFIX[i + 1] : null, row };
  }
  function lensGroups(id) {
    const open = S.open.sub && S.open.sub.startsWith('rel:') ? [S.open.sub.slice(4)] : null;
    // 舞台只放使用者自己在右欄點開的那一種關聯，不因為從哪個主題進來就預設打開
    const types = open || [];
    return types.map((t) => ({ type: typeBy[t], ids: [...new Set((relByNode[id] || []).filter((r) => r.type === t).map((r) => otherEnd(r, id)))] })).filter((g) => g.ids.length);
  }
  const RATIO = 150 / 258;
  // 同一種關聯，站在大牌和小牌的角度叫法不同
  const typeName = (t, id) => (t.key === 'major_number' ? (cardBy[id] && cardBy[id].arcana === 'major' ? '對應小牌' : '對應大牌') : t.zh);
  function stageLayout(id, structure, groups) {
    const r = safeRect(); const small = W <= 820; const R = r.b - r.t;
    const capH = (small ? 22 : 30) + (astroCaps() ? 16 : 0); const titleH = small ? 18 : 24;
    const capSel = (small ? 30 : 42) + (astroCaps() ? 18 : 0);
    const slots = {}; const labels = [];
    const put = (nid, x, y, h, delay, color, soft) => { if (nid) slots[nid] = { x, y, h: sephBy[nid] ? h * 0.62 : h, delay, color, soft }; };
    const grey = 'rgba(216,206,240,.5)'; const hasLens = groups.length > 0;
    let area; let mainSize = 0;
    if (structure.kind === 'tree') {
      // 一列，順序就是樹的層次；點的那一張比其他大一號
      const seq = structure.seq; const others = 0.72; const gap = small ? 8 : 30;
      const wOf = (nid) => (sephBy[nid] ? 0.62 : RATIO);
      const unit = seq.reduce((a, nid) => a + wOf(nid) * (nid === id ? 1 : others), 0);
      const topH = hasLens ? R * 0.58 : R;
      const mainH = Math.min(topH - capSel - titleH * 3, 440, (r.r - r.l - 24 - gap * (seq.length - 1)) / unit);
      mainSize = mainH;
      const totalW = mainH * unit + gap * (seq.length - 1);
      const rowY = hasLens ? r.t + titleH * 3.2 + mainH / 2 : r.t + titleH * 1.6 + (topH - capSel) / 2;
      let x = (r.l + r.r) / 2 - totalW / 2;
      const mainIdx = seq.indexOf(id);
      seq.forEach((nid, i) => {
        const h = nid === id ? mainH : mainH * others; const w = h * wOf(nid);
        const delay = nid === id ? 0 : 280 + Math.abs(i - mainIdx) * 110;
        put(nid, x + w / 2, rowY, h, delay, 'rgba(179,146,240,.75)');
        // 一條線串起整列：每張接到前一張，第一張接到第二張
        if (nid !== id) slots[nid].from = i ? seq[i - 1] : seq[1];
        const vh = sephBy[nid] ? h * 0.62 : h;
        labels.push({ x: x + w / 2, y: rowY - vh / 2 - titleH / 2 - 2, t: treeTag(nid), delay: delay + 300 });
        x += w + gap;
      });
      labels.push({ x: (r.l + r.r) / 2, y: rowY - mainH / 2 - titleH * 2.5, t: structure.title, delay: 700 });
      area = { x0: r.l, x1: r.r, y0: rowY + mainH / 2 + capSel, y1: r.b };
    } else if (structure.kind === 'major') {
      const topH = hasLens ? R * 0.6 : R;
      const sideGap = small ? 8 : 40;
      // 主牌不能大到把前後張擠出畫面
      const mainH = Math.min(topH - capSel - 4, 470, (r.r - r.l - sideGap * 2) / (RATIO * 2.2)); const sideH = mainH * 0.6;
      const cx = (r.l + r.r) / 2; const cy = hasLens ? r.t + mainH / 2 + 2 : r.t + (topH - capSel) / 2;
      const off = (mainH * RATIO) / 2 + sideGap + (sideH * RATIO) / 2;
      mainSize = mainH;
      put(id, cx, cy, mainH, 0);
      if (structure.prev) { put(structure.prev, cx - off, cy, sideH, 280, grey); labels.push({ x: cx - off, y: cy - sideH / 2 - titleH / 2, t: '前一張', delay: 620 }); }
      if (structure.next) { put(structure.next, cx + off, cy, sideH, 360, grey); labels.push({ x: cx + off, y: cy - sideH / 2 - titleH / 2, t: '後一張', delay: 700 }); }
      area = { x0: r.l, x1: r.r, y0: cy + mainH / 2 + capSel, y1: r.b };
    } else {
      const isSeph = structure.kind === 'seph';
      // 由上往下依序是：前一張與牌名、主牌與牌名、後一張與牌名，三者都要放得下
      const avail = R - capH * 2 - capSel - 6;
      const mainH = isSeph ? Math.min(R * 0.5, 300) : Math.min(avail * 0.56, 460); const sideH = avail * 0.22;
      const mainW = isSeph ? mainH * 0.62 : mainH * RATIO;
      const colX = r.l + mainW / 2 + (small ? 4 : 28); const cy = isSeph ? r.t + (R - capSel) / 2 : r.t + sideH + capH + mainH / 2 + 2;
      mainSize = isSeph ? 400 : mainH;
      put(id, colX, cy, mainH, 0);
      if (structure.up) {
        const y = cy - mainH / 2 - capH - sideH / 2; const lx = colX + (sideH * RATIO) / 2 + 10;
        put(structure.up, colX, y, sideH, 280, typeBy.same_suit.color);
        labels.push({ x: lx, y, t: small || hasLens ? '前一張' : '同花色・前一張', delay: 620, left: true });
      }
      if (structure.down) {
        const y = cy + mainH / 2 + capSel + sideH / 2; const lx = colX + (sideH * RATIO) / 2 + 10;
        put(structure.down, colX, y, sideH, 360, typeBy.same_suit.color);
        labels.push({ x: lx, y, t: small || hasLens ? '後一張' : '同花色・後一張', delay: 700, left: true });
      }
      const x0 = colX + mainW / 2 + (small ? 12 : 72); const width = r.r - x0;
      const gap = small ? 6 : 26; const n = structure.row.length;
      const rowZone = hasLens ? R * 0.5 : R * 0.7;
      // 主牌永遠最大，其他牌都小一號跟在旁邊
      const h = Math.min(rowZone - capH - titleH - 8, (width - gap * (n - 1)) / n / RATIO, isSeph ? 260 : mainH * 0.66);
      const rowY = hasLens ? r.t + titleH + 6 + h / 2 : r.t + (R - capH) / 2;
      const w = h * RATIO; const startX = x0 + w / 2;
      // 只用一條線：主牌連到第一張，後面一張接一張串起來
      structure.row.forEach((nid, i) => { put(nid, startX + i * (w + gap), rowY, h, 440 + i * 90, isSeph ? grey : typeBy[cardBy[id].rank ? 'same_rank' : 'same_number'].color); slots[nid].from = i ? structure.row[i - 1] : id; });
      const midX = startX + ((n - 1) * (w + gap)) / 2;
      const rowTitle = isSeph ? `落在「${sephBy[id].zh}」的四張牌` : cardBy[id].rank ? '同階級・另外三個花色' : `同數字・另外三個花色`;
      labels.push({ x: midX, y: rowY - h / 2 - titleH / 2, t: rowTitle, delay: 820 });
      // 整組（主牌、上下張、右側一列）在可用範圍內置中，不靠左
      const right = startX + (n - 1) * (w + gap) + w / 2; const left = colX - Math.max(mainW, sideH * RATIO) / 2;
      const dx = Math.max(0, ((r.l + r.r) / 2 - (left + right) / 2));
      if (dx) { Object.values(slots).forEach((v) => { v.x += dx; }); labels.forEach((l) => { l.x += dx; }); }
      area = { x0: x0 + dx, x1: r.r, y0: rowY + h / 2 + capH + 8, y1: r.b };
    }
    if (hasLens) {
      const flat = groups.reduce((a, g) => a + g.ids.filter((x) => !slots[x]).length, 0);
      const gGap = small ? 14 : 34; const gap = small ? 5 : 16;
      const totalGap = gap * Math.max(0, flat - groups.length) + gGap * Math.max(0, groups.length - 1);
      const h = Math.min(area.y1 - area.y0 - capH - titleH - 4, (area.x1 - area.x0 - totalGap) / Math.max(1, flat) / RATIO, 230, mainSize * 0.66);
      const w = h * RATIO; const totalW = flat * w + totalGap;
      let x = area.x0 + Math.max(0, (area.x1 - area.x0 - totalW) / 2);
      const y = area.y0 + titleH + h / 2 + 2;
      groups.forEach((g, gi) => {
        const ids = g.ids.filter((v) => !slots[v]); if (!ids.length) return;
        const start = x;
        ids.forEach((nid, i) => {
          const rel = (relByNode[id] || []).find((rr) => rr.type === g.type.key && otherEnd(rr, id) === nid);
          put(nid, x + w / 2, y, h, 200 + gi * 180 + i * 90, g.type.color, M.confidences[rel.confidence].tone !== 'solid');
          slots[nid].from = i ? ids[i - 1] : id;
          x += w + gap;
        });
        x += gGap - gap;
        labels.push({ x: (start + x - gGap) / 2, y: y - h / 2 - titleH / 2, t: typeName(g.type, id), c: g.type.color, delay: 200 + gi * 180 });
      });
    }
    return { slots, labels };
  }
  const stageLabels = $('#stagelabels');
  function renderStageLabels(labels, instant) {
    stageLabels.innerHTML = labels.map((l) => `<span class="${l.left ? 'left' : ''}" style="left:${l.x.toFixed(0)}px;top:${l.y.toFixed(0)}px;${l.c ? `color:${l.c};` : ''}animation-delay:${instant ? 0 : l.delay}ms">${esc(l.t)}</span>`).join('');
  }
  function neighbours(id) {
    if (!id) return new Set();
    const s = new Set();
    (infByNode[id] || []).forEach((r) => { s.add(r.from); s.add(r.to); });
    s.delete(id);
    return s;
  }
  let lastMain = null;
  function applySelection() {
    const sel = S.sel && byId[S.sel] ? S.sel : null;
    const cardsMode = GALAXY[S.mode] === 'cards';
    const st = sel && cardsMode ? stageLayout(sel, structureOf(sel), lensGroups(sel)) : null;
    const mainChanged = lastMain !== sel;
    lastMain = sel;
    const sync = S.syncMove; S.syncMove = false;
    const nb = sel && !cardsMode ? neighbours(sel) : new Set();
    const now = performance.now();
    nodes.forEach((n) => {
      const isSel = n.id === sel; const slot = st && st.slots[n.id];
      const isRel = Boolean(slot && !isSel) || nb.has(n.id);
      const next = slot ? { ...slot, s: slot.h / n.el.offsetHeight } : null;
      const changed = (next && (!n.slot || Math.abs(n.slot.x - next.x) + Math.abs(n.slot.y - next.y) + Math.abs(n.slot.h - next.h) > 1)) || (!next && n.slot);
      if (changed && !reduceMotion && n.dx != null) {
        // 翻閱前後張時所有牌同一刻開始、同一刻結束；從列表點開時才一張接一張就位
        n.tw = sync ? { fx: n.dx, fy: n.dy, fs: n.ds, start: now, dur: 700 } : { fx: n.dx, fy: n.dy, fs: n.ds, start: now + (next ? (mainChanged ? next.delay : next.delay * 0.4) : 0), dur: isSel ? 760 : 680 };
      }
      n.slot = next;
      n.shown = n.vis || Boolean(next);
      n.el.classList.toggle('sel', isSel); n.el.classList.toggle('rel', isRel);
      n.el.classList.toggle('dim', Boolean(sel) && !isSel && !isRel && n.shown);
      if (next && next.color) n.el.style.setProperty('--rc', next.color);
      if (!n.shown) { n.at = 0; n.push = 0; return; }
      const label = n.kind === 'label'; const dimmed = sel && !isSel && !isRel;
      n.at = sel ? (dimmed ? (label ? 0.1 : n.kind === 'person' ? 0.2 : 0.09) : 1) : 1;
      n.s = (n.base || 1) * (isSel ? 1.35 : isRel ? 1.1 : dimmed ? (n.kind === 'person' ? 0.8 : 0.5) : 1);
      n.push = dimmed && n.kind !== 'person' ? 1000 : 0;
      n.boost = isSel ? 3000 : isRel ? 2000 : 0;
    });
    renderStageLabels(st ? st.labels : [], !mainChanged || sync);
  }

  // 找到這個節點平常住在哪一條線，從心智圖以外的地方（搜尋）進來時用
  function homeOf(id) {
    if (sephBy[id]) return 'ka_sephira';
    const c = cardBy[id];
    if (!c) return 'history';
    if (c.arcana === 'major') return 'st_major';
    return c.rank ? 'st_court' : 'st_minor';
  }
  const inGalaxy = (id) => (cardBy[id] || sephBy[id] ? GALAXY[S.mode] === 'cards' : GALAXY[S.mode] === 'lineage');
  function select(id, opts = {}) {
    closeTip();
    if (id && (S.view !== 'uni' || !inGalaxy(id))) {
      goEntry(homeOf(id), { sel: id, open: opts.open, noHash: opts.noHash, trail: [...S.trail, hereLoc()] });
      return;
    }
    // 傳承圖裡點到這條線以外的人：把他加進圖上，不離開這條線，回來的路才不會斷
    if (id && GALAXY[S.mode] === 'lineage' && S.scope && !S.scope.has(id)) { S.scope.add(id); S.sel = null; layout(); }
    const prev = S.sel;
    if (opts.ext && prev && id && prev !== id) S.trail.push(hereLoc());
    if (!id) S.trail = [];
    // 同數字列的順序：點到的牌換到主體，原本的主體排到最後（往回走則排到最前）
    if (id && prev && S.mode !== 'lineage' && cardBy[id] && cardBy[prev] && !opts.ext) {
      const st = structureOf(prev);
      if (st.kind === 'minor' && st.row.includes(id)) {
        const rest = st.row.filter((x) => x !== id);
        S.row = opts.rev ? [prev, ...rest] : [...rest, prev];
      } else if (id.slice(2) !== prev.slice(2)) S.row = null;
    } else if (opts.ext || !id) S.row = null;
    S.sel = id; S.open = opts.open || {}; S.syncMove = Boolean(opts.sync);
    applySelection(); renderPanel(); renderBar();
    if (!opts.noHash) syncHash(Boolean(opts.ext));
    closeDrawer();
  }
  function selectWork(wid) {
    const w = workBy[wid];
    if (!w.authors.length) { select(wid, { ext: true }); return; }
    select(w.authors[0], { ext: S.view === 'uni' && inGalaxy(w.authors[0]), open: { top: 'works', sub: `w:${wid}` } });
  }
  // 回上一頁：左上角唯一的返回。每次換頁都把現在的位置記下來，跨頁也回得來
  const hereLoc = () => (S.view === 'map' ? { map: S.mapFocus } : { entry: S.entry.id, sel: S.sel, open: { ...S.open } });
  const locName = (l) => (l.map ? (l.map === 'root' ? '首頁' : gBy[l.map].title) : l.sel ? nodeName(l.sel) : gParent[l.entry] ? gBy[l.entry].title : gBy[l.entry].enter.label);
  function restore(loc, opts = {}) {
    const keep = S.trail.slice(0, -1);
    if (loc.map) { goMap(loc.map, { noHash: opts.noHash, panel: loc.map !== 'root' }); S.trail = []; return; }
    if (S.view === 'uni' && S.entry && S.entry.id === loc.entry) { select(loc.sel, { open: loc.open, noHash: opts.noHash }); S.trail = keep; renderBar(); return; }
    goEntry(loc.entry, { sel: loc.sel, open: loc.open, noHash: opts.noHash, trail: keep });
  }
  function backTarget() {
    if (S.trail.length) {
      const last = S.trail[S.trail.length - 1];
      return { t: `回到 ${locName(last)}`, run: () => restore(last) };
    }
    if (S.sel) return { t: `回到 ${S.entry.title}`, run: () => select(null) };
    if (S.entry && !gParent[S.entry.id]) return { t: '回到首頁', run: () => goMap('root') };
    return { t: '退出宇宙', run: () => goMap(S.entry ? S.entry.id : 'root') };
  }
  const goBack = () => { closeTip(); backTarget().run(); };
  // 換頁：主畫面切換到那一頁，並記住回來的路
  function goPage(id) {
    closeTip();
    if (S.view === 'uni' && S.entry.id === id) return;
    if (!gBy[id].enter) { goMap(id); return; }
    goEntry(id, { trail: [...S.trail, hereLoc()] });
  }

  // ---------- 路徑：心智圖 ↔ 宇宙 ----------
  const hashNow = () => {
    if (S.view === 'map') return S.mapFocus && S.mapFocus !== 'root' ? `#map/${S.mapFocus}` : '#map';
    return `#go/${S.entry.id}${S.sel ? `/${S.sel}` : ''}`;
  };
  function syncHash(push) {
    const h = hashNow();
    if (location.hash === h) return;
    if (push) history.pushState(null, '', h); else history.replaceState(null, '', h);
  }
  function setView(v) { S.view = v; document.body.dataset.view = v; MM.pause(v !== 'map'); }
  function setPanelOpen(v) { $('#panel').hidden = !v; document.body.classList.toggle('panelopen', v); }
  function goMap(id = 'root', opts = {}) {
    closeDrawer();
    let target = gBy[id] ? id : 'root'; let mark = null;
    if (!gBy[target].children) { mark = target; target = gParent[target].id; }
    closeTip();
    S.mapFocus = target; S.open = {}; S.trail = [];
    S.mapPanel = opts.panel !== false && (S.mapFocus !== 'root' || Boolean(opts.panel));
    document.body.classList.toggle('mapfocus', S.mapFocus !== 'root');
    setPanelOpen(S.mapPanel);
    stageLabels.innerHTML = '';
    setView('map');
    MM.focus(S.mapFocus, mark);
    renderPanel();
    if (!opts.noHash) syncHash(true);
  }
  // 每次進入宇宙，節點都從遠方飛進來
  function arrive() {
    nodes.forEach((n) => {
      n.cur = [(Math.random() - 0.5) * 1800, (Math.random() - 0.5) * 1400, 1500 + Math.random() * 1500];
      n.a = 0; n.sc = 0.6; n.tw = null; n.slot = null; n.dx = null;
    });
    S.px = 0; S.py = 0; S.fx = 0; S.fy = 0; S.tzoom = 1; S.zoom = 1;
    S.mz = S.tmz; S.cx = S.tcx; S.cy = S.tcy;
  }
  function goNode(id) { if (gBy[id].children) goMap(id); else goEntry(id); }
  function goEntry(id, opts = {}) {
    const node = gBy[id];
    if (!node || !node.enter) { goMap(id, opts); return; }
    closeDrawer();
    S.entry = node; S.mode = node.enter.mode;
    S.scope = node.enter.ids ? new Set(node.enter.ids) : null;
    closeTip();
    S.trail = opts.trail || []; S.row = null; S.open = opts.open || {}; S.sel = opts.sel || null; lastMain = null;
    if (S.sel && S.scope && node.enter.mode === 'lineage') S.scope.add(S.sel);
    setPanelOpen(true);
    setView('uni');
    const v = curView();
    S.tyaw = v.yaw; S.tpitch = v.pitch; S.yawOff = 0; S.yaw = v.yaw; S.pitch = v.pitch; S.lastDrag = -1e9;
    const wanted = S.sel; S.sel = null;
    layout(); arrive();
    S.sel = wanted;
    applySelection(); renderPanel(); renderBar();
    if (!opts.noHash) syncHash(true);
  }
  function stepOf() {
    const e = S.entry;
    const route = e.enter.route;
    const sibs = gParent[e.id] ? gParent[e.id].children.filter((c) => c.enter) : [];
    const si = sibs.indexOf(e);
    const sibPrev = sibs[si - 1]; const sibNext = sibs[si + 1];
    if (route) {
      const i = route.indexOf(S.sel);
      return {
        at: i >= 0 ? `第 ${i + 1}／${route.length} 站` : '',
        prev: i > 0 ? { t: '‹ 上一站', sel: route[i - 1] } : (i < 0 && sibPrev ? { t: '‹ 上一條線', entry: sibPrev.id } : null),
        next: i < route.length - 1 ? { t: i < 0 ? '出發 ›' : '下一站 ›', sel: route[i + 1] } : (sibNext ? { t: '下一條線 ›', entry: sibNext.id } : null),
      };
    }
    return { at: '', prev: sibPrev ? { t: '‹ 上一段', entry: sibPrev.id } : null, next: sibNext ? { t: `下一段：${sibNext.title} ›`, entry: sibNext.id } : null };
  }
  const bar = $('#routebar'); const exitNav = $('#exit');
  function renderBar() {
    if (S.view !== 'uni') return;
    const b = backTarget();
    const trail = gParent[S.entry.id] ? gPath(S.entry.id).slice(1).map((n) => n.title) : [S.entry.enter.label];
    if (S.sel) trail.push(nodeName(S.sel));
    exitNav.innerHTML = `<button class="exit" data-back>‹ ${esc(b.t)}</button><div class="crumb">${trail.map((t, i) => (i === trail.length - 1 ? `<b>${esc(t)}</b>` : `<span>${esc(t)}</span><i>›</i>`)).join('')}</div>`;
    let html = '';
    const onCard = S.sel && GALAXY[S.mode] === 'cards';
    if (onCard) {
      const k = structureOf(S.sel).kind;
      // 手機沒有方向鍵，直接點牌就好
      if (W > 820) html = k === 'major' ? '<span class="keys">← → 前後張</span>' : k === 'minor' ? '<span class="keys">↑ ↓ 同花色　← → 同數字</span>' : k === 'tree' ? '<span class="keys">← → 沿著這一列</span>' : '';
    } else {
      const st = stepOf();
      const btn = (x) => (x ? `<button ${x.entry ? `data-entry="${esc(x.entry)}"` : `data-sel="${esc(x.sel || '')}"`}>${esc(x.t)}</button>` : '');
      if (!S.sel || st.at) html = `${btn(st.prev)}${st.at ? `<span class="step">${esc(st.at)}</span>` : ''}${btn(st.next)}`;
    }
    bar.innerHTML = html;
    bar.hidden = !html;
  }
  exitNav.addEventListener('click', (e) => { if (e.target.closest('[data-back]')) goBack(); });
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.entry) goEntry(b.dataset.entry);
    else if ('sel' in b.dataset) select(b.dataset.sel || null);
  });

  // ---------- 右欄：所有內容分層收合，同一層一次只開一項 ----------
  const panel = $('#panel');
  const badge = (t, cls = '') => `<span class="badge ${cls}">${esc(t)}</span>`;
  const confBadge = (c) => { const x = M.confidences[c]; return `<span class="badge ${x.tone}" title="${esc(x.about)}">${esc(x.zh)}</span>`; };
  const termLink = (k) => (D.guide.terms[k] ? `<button class="termlink" data-tip="${esc(D.guide.terms[k])}">${esc(k)}</button>` : esc(k));
  const levelBadge = (l) => badge(M.levels[l] || l, l === 'L1' ? 'solid' : l === 'L2' ? 'soft' : 'warn');
  // 值本身也是名詞時（母字母、創造界），一樣點得開說明
  const tipWord = (text, node) => `<button class="termlink" data-tip="${esc(node)}">${esc(text)}</button>`;
  const srcLink = (id) => { const s = sourceBy[id]; if (!s) return ''; return s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : esc(s.title); };
  const nodeName = (id) => (cardBy[id] ? ROMAN_OF(id) + cardBy[id].name_zh : sephBy[id] ? `質點・${sephBy[id].zh}` : personBy[id] ? personBy[id].zh : workBy[id] ? workBy[id].title_zh : id);
  function acc(group, key, title, body, count) {
    if (!body) return '';
    const open = S.open[group] === key;
    return `<div class="acc lv-${group}${open ? ' open' : ''}" data-g="${group}" data-k="${esc(key)}"><button class="acch" aria-expanded="${open}"><span>${title}</span>${count != null ? `<em>${count}</em>` : ''}<i aria-hidden="true">›</i></button><div class="accb"><div class="accin">${body}</div></div></div>`;
  }
  function toggleAcc(item) {
    const g = item.dataset.g; const k = item.dataset.k;
    const willOpen = S.open[g] !== k;
    const scope = item.parentElement.closest('.accin') || panel;
    scope.querySelectorAll(`.acc[data-g="${g}"]`).forEach((x) => { if (x.parentElement.closest('.accin') === item.parentElement.closest('.accin')) { x.classList.remove('open'); x.querySelector('.acch').setAttribute('aria-expanded', 'false'); } });
    // 收起上層時，底下各層一併收起
    const lower = { top: ['sub', 'src'], sub: ['src'], src: [] }[g];
    lower.forEach((l) => { delete S.open[l]; panel.querySelectorAll(`.acc[data-g="${l}"]`).forEach((x) => { x.classList.remove('open'); x.querySelector('.acch').setAttribute('aria-expanded', 'false'); }); });
    if (willOpen) { S.open[g] = k; item.classList.add('open'); item.querySelector('.acch').setAttribute('aria-expanded', 'true'); } else delete S.open[g];
    syncFlat();
    if (S.view === 'uni' && S.sel && GALAXY[S.mode] === 'cards' && g !== 'src') applySelection();
    if (willOpen) setTimeout(() => item.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' }), 280);
  }
  // 原則：收合是為了「從幾項裡挑一項」。一個收合裡如果只剩一個條目、沒有別的內容可挑，
  // 打開上一層就等於打開它，所以直接攤開顯示（保留小標題當說明），不再多一次點擊。
  // 兩個以上才需要收合。這條規則套在所有層級（含最外層），不是只針對某一區。
  function flattenSingles(root) {
    root.querySelectorAll('.accs, .accin').forEach((ct) => {
      const items = [...ct.querySelectorAll('.acc')].filter((a) => a.parentElement.closest('.accin, .accs') === ct);
      if (items.length !== 1) return;
      const a = items[0];
      // 同一層還有其他正文（例如牌義的正逆位）時，這個收合是「附帶的細節」，保留收合
      if ([...ct.children].some((el) => el !== a && !el.matches('h5, p.src'))) return;
      a.classList.add('flat');
      const h = a.querySelector(':scope > .acch');
      const d = document.createElement('div');
      d.className = 'acch'; d.innerHTML = h.innerHTML; d.querySelector(':scope > i')?.remove();
      h.replaceWith(d);
    });
  }
  // 攤開的條目，只要它所在的那一層看得到，就算是「打開」的（關聯牌會照常上舞台）
  function syncFlat() {
    const shown = (a) => { const p = a.parentElement.closest('.acc'); return !p || ((p.classList.contains('open') || p.classList.contains('flat')) && shown(p)); };
    let changed = false;
    panel.querySelectorAll('.acc.flat').forEach((a) => {
      if (shown(a)) { if (S.open[a.dataset.g] !== a.dataset.k) { S.open[a.dataset.g] = a.dataset.k; changed = true; } }
      else if (S.open[a.dataset.g] === a.dataset.k) { delete S.open[a.dataset.g]; changed = true; }
    });
    return changed;
  }
  const rowsFor = (id, list) => list.map((r) => {
    const other = otherEnd(r, id); const c = cardBy[other]; const s = sephBy[other];
    const thumb = c ? `<img src="${esc(c.image)}" alt="" loading="lazy">` : `<span class="gl">${s ? s.n : ''}</span>`;
    return `<button class="rrow" data-go="${esc(other)}" data-hover="${esc(other)}">${thumb}<span><span class="t">${esc(nodeName(other))}</span><span class="d">${esc(r.label_zh)}</span></span></button>`;
  }).join('');
  function relationsSec(id) {
    const all = (relByNode[id] || []).filter((r) => !STRUCT.has(r.type));
    const types = M.relation_types.filter((t) => all.some((r) => r.type === t.key));
    if (!types.length) return '';
    const froms = [...new Set(types.map((t) => t.from))];
    const body = froms.map((f) => `<h5>${esc(f)}</h5>${types.filter((t) => t.from === f).map((t) => {
      const list = all.filter((r) => r.type === t.key); const r0 = list[0];
      const src = `<p>${confBadge(r0.confidence)} ${esc(M.schools[r0.school] || r0.school)}</p><p class="src">出處：${srcLink(r0.source_id)}</p><button class="linkbtn" data-tip="${esc(t.guide)}">這是什麼意思？</button>`;
      return acc('sub', `rel:${t.key}`, `<b class="dot" style="--c:${t.color}"></b>${esc(typeName(t, id))}`, `<p class="plain">${esc(t.plain)}</p>${rowsFor(id, list)}${acc('src', `src:${t.key}`, '這個說法的來源', src)}`, list.length);
    }).join('')}`).join('');
    return acc('top', 'rel', '關聯', body, types.length);
  }
  function cardHtml(c) {
    const rows = [];
    if (c.arcana === 'major') {
      rows.push(['編號', c.number ? `${LANG_ROMAN[c.number]}（${c.number}）` : '0']);
      rows.push(['占星', `${c.astro.glyph ? c.astro.glyph + '︎ ' : ''}${esc(c.astro.zh)}`]);
      rows.push(['字母', `<span class="hb">${esc(c.letter.glyph)}</span> ${esc(c.letter.en)}（${tipWord(c.letter.class, 'ka_letter')}）`]);
      rows.push(['路徑', `第 ${c.tree.path} 條：${esc(sephBy[c.tree.from].zh)}—${esc(sephBy[c.tree.to].zh)}`]);
    } else {
      rows.push(['花色', `${esc(M.suits.find((s) => s.suit === c.suit).zh)}（${esc(M.elements[c.element])}）`]);
      rows.push(['世界', tipWord(c.world, 'ka_world')]);
      if (c.decan) rows.push(['旬', `${c.decan.planet_glyph}︎ ${esc(c.decan.planet_zh)}在 ${c.decan.sign_glyph}︎ ${esc(c.decan.sign_zh)} ${esc(c.decan.deg)}`]);
      if (c.sephira) rows.push(['質點', `${sephBy[c.sephira].n}・${esc(sephBy[c.sephira].zh)}`]);
    }
    const kicker = c.arcana === 'major' ? '大牌' : c.rank ? `${M.suits.find((s) => s.suit === c.suit).zh}・宮廷牌` : `${M.suits.find((s) => s.suit === c.suit).zh}・${c.number === 1 ? '王牌' : '數字牌'}`;
    const mean = c.meanings[0];
    const line = (lbl, zh, en) => (en ? `<div class="mean"><b>${lbl}</b><span class="zh">${esc(zh || en)}</span></div>` : `<div class="mean"><b>${lbl}</b>Waite 原文未列逆位。</div>`);
    const orig = `${mean.up_zh ? `<p class="orig"><b>正位</b> ${esc(mean.up_en)}</p>${mean.rev_en ? `<p class="orig"><b>逆位</b> ${esc(mean.rev_en)}</p>` : ''}` : ''}${mean.desc_en ? `<p class="orig"><b>牌面描述</b> ${esc(mean.desc_en)}</p>` : ''}<p class="src">出處：${srcLink(mean.source_id)}</p><div class="badges">${levelBadge('L1')}${badge(mean.status === 'ai_draft' ? '中文：AI 初譯，待審' : '中文待譯，先列原文', 'warn')}</div>`;
    const N = M.notes || {};
    const era = N.waite_meaning ? `<p class="plain">${esc(N.waite_meaning)}${N.waite_meaning_link && gBy[N.waite_meaning_link] ? ` <button class="linkbtn" data-page="${esc(N.waite_meaning_link)}">${esc(gBy[N.waite_meaning_link].title)} ›</button>` : ''}</p>` : '';
    const meaning = `${era}${line('正位', mean.up_zh, mean.up_en)}${line('逆位', mean.rev_zh, mean.rev_en)}${acc('sub', 'orig', 'Waite 原文與出處', orig)}`;
    const variant = (relByNode[c.id] || []).find((r) => r.type === 'numbering_variant');
    const rel = relationsSec(c.id);
    // 沒有關聯的牌（目前是宮廷牌）要說明原因，不然看起來像漏了
    const courtNote = c.rank && !rel && M.notes && M.notes.court_no_relation ? `<p class="note">${esc(M.notes.court_no_relation)}</p>` : '';
    const history = `<dl class="facts">${rows.map(([k, v]) => `<dt>${termLink(k)}</dt><dd>${v}</dd>`).join('')}</dl>
      ${c.aliases.length ? `<p class="src">也稱：${c.aliases.map(esc).join('、')}</p>` : ''}
      ${variant ? `<p>${esc(variant.label_zh)}</p>` : ''}
      ${acc('sub', 'title', 'Book T 頭銜', `<p>${esc(c.title_gd.zh)}</p><p class="orig">${esc(c.title_gd.en)}</p><div class="badges">${levelBadge('L1')}${badge('中文：AI 初譯，待審', 'warn')}</div><p class="src">出處：${srcLink('book_t')}</p>`)}`;
    const single = S.view === 'uni' && S.mode === 'tree' ? `<button class="linkbtn single" data-single="${esc(c.id)}">看這張牌的單張畫面 ›</button>` : '';
    return `<div class="kicker">${esc(kicker)}</div><h2>${esc(nodeName(c.id))}</h2><div class="en">${esc(c.name_en)}</div>${single}
      <div class="accs">${acc('top', 'mean', '牌義', meaning)}${acc('top', 'hist', '對應', history)}${rel}</div>${courtNote}`;
  }
  function sephHtml(s) {
    return `<div class="kicker">生命之樹・質點 ${s.n}</div><h2>${esc(s.zh)}</h2><div class="en">${esc(s.en)}</div>
      <div class="accs">${acc('top', 'about', '這是什麼', `<p>四張數字 ${s.n} 的牌落在這個質點，分屬四個世界。</p><button class="linkbtn" data-tip="ka_sephira">什麼是質點？</button>`)}${relationsSec(s.id)}</div>`;
  }
  function workBody(w) {
    const authors = w.authors.filter((a) => a !== S.sel);
    return `${w.title_orig ? `<p class="orig">${esc(w.title_orig)}</p>` : ''}<div class="badges">${badge(w.year)}${badge(w.type)}${levelBadge(w.level)}</div>${w.summary ? `<p>${esc(w.summary)}</p>` : ''}${w.license_note ? `<p class="src">${esc(w.license_note)}</p>` : ''}${authors.length ? `<p class="src">作者：${authors.map((a) => `<button class="linkbtn" data-go="${esc(a)}">${esc(personBy[a].zh)}</button>`).join('、')}</p>` : ''}${w.url ? `<p class="src"><a href="${esc(w.url)}" target="_blank" rel="noopener">線上來源</a></p>` : ''}`;
  }
  function influenceSec(id) {
    const list = infByNode[id] || [];
    if (!list.length) return '';
    const row = (e, dir) => {
      const other = dir === 'in' ? e.from : e.to;
      return `<button class="rrow" data-go="${esc(other)}" data-hover="${esc(other)}"><span><span class="t">${esc(nodeName(other))}</span><span class="d">${esc(e.kind)}：${esc(e.note)}</span><span class="badges">${confBadge(e.confidence)}</span></span></button>`;
    };
    const inn = list.filter((e) => e.to === id); const out = list.filter((e) => e.from === id);
    return acc('top', 'inf', '傳承線', `${acc('sub', 'in', '受誰影響', inn.map((e) => row(e, 'in')).join(''), inn.length)}${acc('sub', 'out', '影響了誰', out.map((e) => row(e, 'out')).join(''), out.length)}<p class="src">出處：${esc(sourceBy.bibliography_v1.title)}（尚未逐條核對）</p>`, list.length);
  }
  function personHtml(p) {
    const works = p.works.map((id) => workBy[id]);
    const r = S.entry && S.entry.enter.route; const i = r ? r.indexOf(p.id) : -1;
    return `<div class="kicker">${esc(p.region)}・${esc(p.role)}</div><h2>${esc(p.zh)}</h2><div class="en">${esc(p.orig || '')}${p.orig ? '・' : ''}${esc(p.year_label)}</div>
      <div class="accs">${acc('top', 'about', '簡介', `<p>${esc(p.summary)}</p>${p.todo ? `<p class="note">待查：${esc(p.todo)}</p>` : ''}`)}
      ${works.length ? acc('top', 'works', '代表著作', works.map((w) => acc('sub', `w:${w.id}`, esc(w.title_zh), workBody(w))).join(''), works.length) : ''}
      ${influenceSec(p.id)}</div>`;
  }
  function docHtml(w) {
    return `<div class="kicker">${esc(w.type)}${w.region ? `・${esc(w.region)}` : ''}</div><h2>${esc(w.title_zh)}</h2><div class="en">${esc(w.title_orig || '')}${w.title_orig ? '・' : ''}${esc(w.year)}</div>
      <div class="accs">${acc('top', 'about', '簡介', workBody(w))}${influenceSec(w.id)}</div>`;
  }
  // 名詞說明：心智圖、進入宇宙後的導言、條目裡點名詞，都用同一份
  function guideHtml(n, ctx) {
    const o = n.origin;
    const originBody = o ? `${o.school ? `<p>流派：<button class="linkbtn" data-tip="${esc(o.school_id)}">${esc(o.school)}</button></p>` : ''}
      ${o.who ? `<p>${esc(o.who)}${o.when ? `（${esc(o.when)}）` : ''}</p>` : (o.when ? `<p>${esc(o.when)}</p>` : '')}
      <p>${confBadge(o.confidence)} <small>${esc(M.confidences[o.confidence].about)}</small></p>
      ${o.source ? `<p class="src">出處：${o.source.map(srcLink).filter(Boolean).join('、')}</p>` : ''}${o.note ? `<p class="src">${esc(o.note)}</p>` : ''}` : '';
    const facts = n.facts ? `<dl class="facts">${n.facts.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : '';
    const body = `${n.body.map((b) => `<p>${esc(b)}</p>`).join('')}${facts}`;
    const examples = n.examples ? `<div class="chips">${n.examples.map((id) => `<button class="chip" data-go="${esc(id)}">${esc(cardBy[id].name_zh)}</button>`).join('')}</div>` : '';
    const links = n.links ? `<div class="chips">${n.links.map((l) => `<button class="chip" data-page="${esc(l)}">${esc(gBy[l].title)} ›</button>`).join('')}</div>` : '';
    const works = n.enter && n.enter.list && ctx !== 'map' ? n.enter.list.map((id) => acc('sub', `w:${id}`, esc(workBy[id].title_zh), workBody(workBy[id]))).join('') : '';
    const legend = n.enter && n.enter.mode === 'lineage' && ctx === 'intro' ? M.lineage_legend.map(([t, d, cls]) => `<div class="lrow"><span class="swatch ${esc(cls)}"></span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></div>`).join('') : '';
    // 有下一層的節點才需要這顆按鈕；最後一層點了就直接進來了
    const cta = n.enter && n.children && ctx === 'map' ? `<button class="cta" data-enter="${esc(n.id)}">${esc(n.enter.label)} ›</button>` : '';
    const close = ctx === 'map' ? '<button class="close" data-closemap aria-label="關閉這則說明">×</button>' : '';
    const lead = ctx === 'intro' && n.enter ? n.enter.see : n.short;
    return `${close}<h2>${esc(n.title)}</h2>${n.aka ? `<div class="en">${esc(n.aka)}</div>` : ''}<p class="lead">${esc(lead)}</p>${cta}
      <div class="accs">${acc('top', 'body', '這是什麼', body)}${acc('top', 'origin', '這個說法從哪來', originBody)}${acc('top', 'ex', '看例子', examples)}${acc('top', 'works', '收錄的著作與牌組', works, n.enter && n.enter.list ? n.enter.list.length : null)}${acc('top', 'legend', '圖上的線與框是什麼', legend)}${acc('top', 'links', '相關', links)}</div>`;
  }
  function renderPanel() {
    const id = S.sel;
    if (S.view === 'map') {
      if (S.mapPanel) { panel.innerHTML = guideHtml(gBy[S.mapFocus], 'map'); flattenSingles(panel); syncFlat(); panel.scrollTop = 0; }
      return;
    }
    if (!id) panel.innerHTML = guideHtml(S.entry, 'intro');
    else if (cardBy[id]) panel.innerHTML = cardHtml(cardBy[id]);
    else if (sephBy[id]) panel.innerHTML = sephHtml(sephBy[id]);
    else if (personBy[id]) panel.innerHTML = personHtml(personBy[id]);
    else if (workBy[id]) panel.innerHTML = docHtml(workBy[id]);
    flattenSingles(panel);
    if (syncFlat() && S.view === 'uni' && S.sel && GALAXY[S.mode] === 'cards') applySelection();
    panel.scrollTop = 0;
  }
  panel.addEventListener('click', (e) => {
    const h = e.target.closest('.acch');
    if (h) { if (!h.parentElement.classList.contains('flat')) toggleAcc(h.parentElement); return; }
    const b = e.target.closest('button'); if (!b) return;
    if ('closemap' in b.dataset) { S.mapPanel = false; setPanelOpen(false); MM.relayout(); }
    else if (b.dataset.tip) openTip(b.dataset.tip, b);
    else if (b.dataset.page) goPage(b.dataset.page);
    else if (b.dataset.enter) goEntry(b.dataset.enter);
    else if (b.dataset.single) goEntry(homeOf(b.dataset.single), { sel: b.dataset.single, trail: [...S.trail, hereLoc()] });
    else if (b.dataset.go) select(b.dataset.go, { ext: true });
  });
  // 名詞小視窗：只是一次性的說明，右欄和主畫面都留在原地；裡面的延伸頁面點了才換頁
  const tip = $('#tip');
  function openTip(id, anchor) {
    const n = gBy[id]; const o = n.origin; const here = S.view === 'uni' && S.entry.id === id;
    const srcs = o && o.source ? o.source.map(srcLink).filter(Boolean).join('、') : '';
    tip.innerHTML = `<div class="tiphead"><div><h3>${esc(n.title)}</h3>${n.aka ? `<small>${esc(n.aka)}</small>` : ''}</div><button class="close" data-closetip aria-label="關閉">×</button></div>
      <div class="tipbody">${n.body.map((b) => `<p>${esc(b)}</p>`).join('')}
      ${o ? `<p class="src">${o.school ? `${esc(o.school)}・` : ''}${esc(M.confidences[o.confidence].zh)}${srcs ? `｜${srcs}` : ''}</p>` : ''}</div>
      ${n.enter && !here ? `<div class="tipfoot"><button class="chip go" data-page="${esc(id)}">前往「${esc(n.title)}」 ›</button></div>` : ''}`;
    tip.hidden = false;
    if (W > 820) {
      const a = anchor.getBoundingClientRect(); const pr = panel.getBoundingClientRect();
      const top = Math.max(64, Math.min(a.top - 12, H - tip.offsetHeight - 16));
      tip.style.left = `${Math.max(16, pr.left - tip.offsetWidth - 12)}px`; tip.style.top = `${top}px`;
    }
    tip.querySelector('[data-closetip]').focus();
    tip.dataset.from = '';
    tipAnchor = anchor;
  }
  let tipAnchor = null;
  function closeTip(refocus) {
    if (tip.hidden) return;
    tip.hidden = true;
    if (refocus && tipAnchor && tipAnchor.isConnected) tipAnchor.focus();
  }
  tip.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('closetip' in b.dataset) closeTip(true);
    else if (b.dataset.page) goPage(b.dataset.page);
  });
  addEventListener('pointerdown', (e) => { if (!tip.hidden && !tip.contains(e.target) && !(e.target.closest && e.target.closest('[data-tip]'))) closeTip(); });
  panel.addEventListener('pointerover', (e) => { const r = e.target.closest('[data-hover]'); S.hoverRow = r ? r.dataset.hover : null; });
  panel.addEventListener('pointerleave', () => { S.hoverRow = null; });

  // ---------- 目錄與搜尋 ----------
  const drawer = $('#drawer'); const q = $('#q'); const dirbtn = $('#dirbtn');
  const entries = [
    ...gAll.filter((n) => n.id !== 'root').map((n) => ({ map: n.id, id: n.id, group: '名詞與導覽', title: n.title, sub: n.short, hay: [n.title, n.aka, n.short].filter(Boolean).join(' ') })),
    ...D.cards.map((c) => ({ id: c.id, group: c.arcana === 'major' ? '大牌' : M.suits.find((s) => s.suit === c.suit).zh, title: c.name_zh, sub: c.name_en, img: c.image, hay: [c.name_zh, c.name_en, c.alt_en, ...c.aliases, c.astro && c.astro.zh, c.decan && c.decan.sign_zh, c.decan && c.decan.planet_zh, c.title_gd && c.title_gd.zh].filter(Boolean).join(' ') })),
    ...D.people.map((p) => ({ id: p.id, group: `人物・${p.region}`, title: p.zh, sub: p.year_label.replace(/（.*$/, ''), hay: [p.zh, p.orig, p.role, p.region, p.summary].join(' ') })),
    ...D.works.map((w) => ({ id: w.id, group: `著作與牌組・${w.type}`, title: w.title_zh, sub: w.year.length > 10 ? w.year.slice(0, 9) + '…' : w.year, hay: [w.title_zh, w.title_orig, w.type, w.year].join(' ') })),
  ];
  function renderDrawer() {
    const needle = q.value.trim().toLowerCase();
    const list = needle ? entries.filter((e) => e.hay.toLowerCase().includes(needle)) : entries;
    if (!list.length) { drawer.innerHTML = `<p class="empty">找不到「${esc(q.value)}」。目前資料庫只收 78 張牌與第一版書目。</p>`; return; }
    let last = null; let html = '';
    list.forEach((e) => {
      if (e.group !== last) { html += `<h3>${esc(e.group)}</h3>`; last = e.group; }
      html += `<button class="item" ${e.map ? `data-map="${esc(e.map)}"` : `data-go="${esc(e.id)}"`}>${e.img ? `<img src="${esc(e.img)}" alt="" loading="lazy">` : ''}<span>${esc(e.title)}</span><span class="sub">${esc(e.sub)}</span></button>`;
    });
    drawer.innerHTML = html;
  }
  function openDrawer() { renderDrawer(); drawer.hidden = false; dirbtn.setAttribute('aria-expanded', 'true'); document.body.classList.add('searching'); }
  function closeDrawer() { drawer.hidden = true; dirbtn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('searching'); }
  q.addEventListener('input', () => { if (q.value.trim()) openDrawer(); else if (!drawer.hidden) renderDrawer(); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const first = drawer.querySelector('[data-go],[data-map]'); if (first) { first.click(); q.blur(); } }
  });
  dirbtn.addEventListener('click', () => { if (drawer.hidden) openDrawer(); else closeDrawer(); });
  drawer.addEventListener('click', (e) => {
    const m = e.target.closest('[data-map]');
    if (m) { const g = gBy[m.dataset.map]; if (g.children && !g.enter) goMap(g.id); else if (g.children) goMap(g.id); else goPage(g.id); closeDrawer(); return; }
    const b = e.target.closest('[data-go]'); if (!b) return;
    const id = b.dataset.go;
    if (workBy[id]) { selectWork(id); return; }
    select(id, { ext: S.view === 'uni' && inGalaxy(id) });
  });
  // 舞台上點牌：主體旁的前後張、同數字是「翻閱」；鏡頭裡的牌是延伸閱讀，要記得回來的路
  function stageClick(id) {
    if (!S.sel || id === S.sel || GALAXY[S.mode] !== 'cards') { if (id !== S.sel) select(id); return; }
    const st = structureOf(S.sel);
    const browse = id === st.prev || id === st.next || id === st.up || id === st.down || (st.row && st.row.includes(id) && st.kind === 'minor') || (st.seq && st.seq.includes(id));
    select(id, browse ? { sync: true } : { ext: true });
  }
  $('#brand').addEventListener('click', () => goMap('root'));
  addEventListener('keydown', (e) => {
    if (e.target.matches && e.target.matches('input')) { if (e.key === 'Escape') closeDrawer(); return; }
    if (e.key === 'Escape') {
      if (!drawer.hidden) { closeDrawer(); return; }
      if (!tip.hidden) { closeTip(true); return; }
      if (S.view === 'map') { const p = gParent[S.mapFocus]; if (p) goMap(p.id, { panel: p.id !== 'root' }); return; }
      goBack();
      return;
    }
    if (S.view !== 'uni' || !S.sel || GALAXY[S.mode] !== 'cards') return;
    const st = structureOf(S.sel);
    let to = null; let rev = false;
    if (st.kind === 'major') to = e.key === 'ArrowLeft' ? st.prev : e.key === 'ArrowRight' ? st.next : null;
    if (st.kind === 'tree') { const i = st.seq.indexOf(S.sel); to = e.key === 'ArrowLeft' ? st.seq[i - 1] : e.key === 'ArrowRight' ? st.seq[i + 1] : null; }
    if (st.kind === 'minor') {
      if (e.key === 'ArrowUp') to = st.up; else if (e.key === 'ArrowDown') to = st.down;
      else if (e.key === 'ArrowRight') to = st.row[0]; else if (e.key === 'ArrowLeft') { to = st.row[st.row.length - 1]; rev = true; }
    }
    if (to) { e.preventDefault(); select(to, { rev, sync: true }); } else if (e.key.startsWith('Arrow')) e.preventDefault();
  });

  // ---------- 投影與繪製 ----------
  function resize() {
    W = innerWidth; H = innerHeight; const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (S.view === 'uni') layout(); else if (typeof MM !== 'undefined') MM.relayout();
  }
  function project(p) {
    const q = viewProject(p, S.yaw, S.pitch);
    const m = S.zoom * S.mz; const k = q.per * m;
    // 縮放以可視範圍中心為準
    const r = safeRect(); const mx = (r.l + r.r) / 2; const my = (r.t + r.b) / 2;
    const bx = S.cx + q.x * S.mz; const by = S.cy + q.y * S.mz;
    return { x: mx + (bx - mx) * S.zoom + S.fx + S.px, y: my + (by - my) * S.zoom + S.fy + S.py, z: q.z, k };
  }
  const stars = Array.from({ length: 240 }, () => {
    const a = Math.random() * Math.PI * 2; const b = Math.acos(2 * Math.random() - 1); const r = 2600 + Math.random() * 2200;
    return { p: [r * Math.sin(b) * Math.cos(a), r * Math.sin(b) * Math.sin(a), r * Math.cos(b)], s: 0.4 + Math.random() * 1.1, o: 0.2 + Math.random() * 0.6 };
  });
  const lerp = (a, b, t) => a + (b - a) * t;
  function strokePath(pts, color, width, dash) {
    if (pts.length < 2) return;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
  function arrow(A, B, color) {
    const mx = A.x + (B.x - A.x) * 0.6; const my = A.y + (B.y - A.y) * 0.6;
    const a = Math.atan2(B.y - A.y, B.x - A.x); const r = 7;
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(mx + Math.cos(a) * r, my + Math.sin(a) * r);
    ctx.lineTo(mx + Math.cos(a + 2.5) * r, my + Math.sin(a + 2.5) * r); ctx.lineTo(mx + Math.cos(a - 2.5) * r, my + Math.sin(a - 2.5) * r); ctx.fill();
  }
  const t0 = performance.now();
  function frame(t) {
    if (S.view !== 'uni') { requestAnimationFrame(frame); return; }
    const speed = reduceMotion ? 1 : 0.08;
    const idle = t - S.lastDrag > 3000;
    if (idle && !reduceMotion && t - t0 > 1500) S.tyaw = curView().yaw + S.yawOff + Math.sin(t / 5200) * 0.05;
    S.yaw = lerp(S.yaw, S.tyaw, speed); S.pitch = lerp(S.pitch, S.tpitch, speed);
    S.zoom = lerp(S.zoom, S.tzoom, reduceMotion ? 1 : 0.14); S.mz = lerp(S.mz, S.tmz, speed);
    S.cx = lerp(S.cx, S.tcx, speed); S.cy = lerp(S.cy, S.tcy, speed);
    // 被選中的節點如果超出可視範圍，把整個畫面移過去
    let tfx = 0; let tfy = 0;
    const selNode = S.sel && byId[S.sel];
    if (selNode && selNode.vis && selNode.q && !selNode.focus) {
      const r = safeRect(); const q0 = selNode.q; const ks = q0.k * selNode.sc;
      const hw = (selNode.el.offsetWidth * ks) / 2 + 14; const hh = (selNode.el.offsetHeight * ks) / 2 + 40;
      const x = q0.x - S.fx - S.px; const y = q0.y - S.fy - S.py;
      if (x - hw < r.l) tfx = r.l - (x - hw); else if (x + hw > r.r) tfx = r.r - (x + hw);
      if (y - hh < r.t) tfy = r.t - (y - hh); else if (y + hh > r.b) tfy = r.b - (y + hh);
    }
    S.fx = lerp(S.fx, tfx, speed); S.fy = lerp(S.fy, tfy, speed);
    ctx.clearRect(0, 0, W, H);

    // 星空
    ctx.setLineDash([]);
    stars.forEach((st) => {
      const q2 = project(st.p); if (q2.z < -2200) return;
      ctx.globalAlpha = st.o; ctx.fillStyle = '#e9e4ff';
      ctx.fillRect(q2.x, q2.y, st.s, st.s);
    });

    // 節點
    nodes.forEach((n) => {
      for (let i = 0; i < 3; i++) n.cur[i] = lerp(n.cur[i], n.tgt[i] + (i === 2 ? n.push : 0), speed);
      n.sc = lerp(n.sc, n.shown ? n.s : 0.3, reduceMotion ? 1 : 0.1);
      // 等到輪到自己才開始亮起來，牌才會一張一張依序就位
      if (!n.tw || t >= n.tw.start) n.a = lerp(n.a, n.at, reduceMotion ? 1 : 0.11);
      const qq = project(n.cur);
      let x = n.slot ? n.slot.x : qq.x; let y = n.slot ? n.slot.y : qq.y; let scale = n.slot ? n.slot.s : qq.k * n.sc;
      n.te = 1;
      if (n.tw) {
        const raw = Math.max(0, Math.min(1, (t - n.tw.start) / n.tw.dur));
        const e = raw < 0.5 ? 4 * raw * raw * raw : 1 - ((-2 * raw + 2) ** 3) / 2;
        x = lerp(n.tw.fx, x, e); y = lerp(n.tw.fy, y, e); scale = lerp(n.tw.fs, scale, e);
        n.te = e;
        if (raw >= 1) n.tw = null;
      }
      n.dx = x; n.dy = y; n.ds = scale;
      qq.x = x; qq.y = y; n.q = qq;
      const fog = Math.max(0.42, Math.min(1, 1 - (qq.z - 500) / 2600));
      const op = n.a * (n.boost ? 1 : fog);
      const hidden = op < 0.012;
      n.el.style.visibility = hidden ? 'hidden' : 'visible';
      if (hidden) return;
      n.el.style.opacity = op.toFixed(3);
      n.el.style.pointerEvents = n.at > 0.05 && n.shown && n.kind !== 'label' ? 'auto' : 'none';
      n.el.style.zIndex = String(Math.round(6000 - qq.z) + (n.boost || 0));
      // 文字節點有最小尺寸；牌名固定在讀得舒服的大小，不跟著牌放大縮小
      // 手機上的全景是展示用：字的最小尺寸放寬，讓整顆宇宙縮得進螢幕、不互相疊住
      const tiny = W <= 820 && S.mode === 'panorama';
      const shown = n.kind === 'label' ? Math.max(scale, tiny ? 0.26 : 0.48) : n.kind === 'person' ? Math.max(scale, tiny ? 0.24 : 0.5) : scale;
      n.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${shown.toFixed(4)})`;
      if (n.cap) {
        const cs = ((n.id === S.sel ? (W <= 820 ? 15 : 18) : (W <= 820 ? 12 : 14)) / (25 * scale)).toFixed(3);
        if (cs !== n.capScale) { n.cap.style.transform = `translateX(-50%) scale(${cs})`; n.capScale = cs; }
      }
    });

    // 骨架
    const dimmed = S.sel && byId[S.sel] && byId[S.sel].shown;
    ctx.globalAlpha = dimmed ? 0.12 : 1;
    skeleton.forEach((l) => strokePath(l.pts.map(project), l.c, l.w || 1));

    // 傳承圖：平時就顯示所有傳承線；選取時只亮相關的
    if (S.mode === 'lineage') {
      const route = S.entry && S.entry.enter.route;
      const onRoute = (e) => route && route.some((id, i) => i && ((route[i - 1] === e.from && id === e.to) || (route[i - 1] === e.to && id === e.from)));
      D.influences.forEach((e) => {
        const A = byId[e.from]; const B = byId[e.to];
        if (!A || !B || !A.vis || !B.vis) return;
        const on = dimmed && (e.from === S.sel || e.to === S.sel);
        const warn = e.confidence === 'to_verify';
        const trail = onRoute(e);
        if (dimmed && !on && !trail) return;
        const hov = S.hoverRow && on && (e.from === S.hoverRow || e.to === S.hoverRow);
        const color = on || trail ? '#f6e2a6' : (warn ? 'rgba(230,179,92,.3)' : 'rgba(216,206,240,.3)');
        ctx.globalAlpha = dimmed && !on ? 0.45 : 1;
        strokePath([A.q, B.q], color, hov ? 3 : on || trail ? 2.2 : 1.1, warn ? [5, 5] : []);
        if (on || trail) arrow(A.q, B.q, color);
      });
    } else if (dimmed) {
      // 線跟著牌一起出現：牌飛到一半才開始畫，到位時才完整
      nodes.forEach((n) => {
        if (!n.slot || n.id === S.sel || !n.slot.color) return;
        const A = byId[n.slot.from || S.sel];
        const hov = S.hoverRow === n.id;
        ctx.globalAlpha = Math.max(0, n.te * 2 - 1) * (S.hoverRow && !hov ? 0.3 : 1);
        strokePath([A.q, n.q], n.slot.color, hov ? 3.2 : 1.8, n.slot.soft ? [6, 5] : []);
      });
    }
    ctx.globalAlpha = 1; ctx.setLineDash([]);
    requestAnimationFrame(frame);
  }

  // ---------- 拖曳、縮放 ----------
  let drag = null; const pointers = new Map(); let pinch = null;
  space.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: S.tzoom }; drag = null; moved = true; return;
    }
    drag = { x: e.clientX, y: e.clientY, yaw: S.tyaw, pitch: S.tpitch, px: S.px, py: S.py }; moved = false;
    space.classList.add('drag');
  });
  addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      S.tzoom = Math.max(0.5, Math.min(4, pinch.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d)));
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
    if (moved && S.mode === 'lineage') { S.px = drag.px + dx; S.py = drag.py + dy; return; }
    if (moved) {
      S.tyaw = drag.yaw + dx * 0.0055; S.tpitch = Math.max(-1.35, Math.min(1.35, drag.pitch + dy * 0.0045));
      S.yawOff = S.tyaw - curView().yaw; S.lastDrag = performance.now();
    }
  });
  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    drag = null; space.classList.remove('drag');
    setTimeout(() => { moved = false; }, 0);
  };
  addEventListener('pointerup', endPointer); addEventListener('pointercancel', endPointer);
  space.addEventListener('click', () => { if (!moved) { if (!drawer.hidden) closeDrawer(); else if (S.sel) goBack(); } });
  space.addEventListener('wheel', (e) => { e.preventDefault(); S.tzoom = Math.max(0.5, Math.min(4, S.tzoom * Math.exp(-e.deltaY * 0.0014))); }, { passive: false });
  addEventListener('resize', resize);

  // ---------- 啟動：網址決定在哪裡 ----------
  S.yawOff = 0;
  const MM = window.createMindMap({
    tree: D.guide.tree,
    host: $('#mindmap'),
    getRect: () => {
      const open = S.mapPanel;
      if (W <= 820) return { l: 8, r: W - 8, t: 60, b: open ? H * 0.54 : H - 40 };
      return { l: 16, r: open ? W - 404 : W - 16, t: 64, b: H - 40 };
    },
    onPanorama: () => goEntry('root'),
    onPick: (id) => {
      if (id === 'root' && S.mapFocus === 'root' && S.mapPanel) goMap('root', { panel: false });
      else if (gBy[id].children) goMap(id, { panel: true });
      else goEntry(id);
    },
  });
  // 舊網址（#wheel 等）對應到各自的入口
  const LEGACY = { wheel: 'astro', tree: 'kabbalah', spiral: 'st_suit', lineage: 'history' };
  function applyHash() {
    if (S.booted && location.hash === hashNow()) return;
    const first = !S.booted; S.booted = true;
    const [head, a, b] = location.hash.slice(1).split('/');
    const known = (x) => cardBy[x] || sephBy[x] || personBy[x] || workBy[x];
    const entry = head === 'go' && gBy[a] && gBy[a].enter ? a : LEGACY[head];
    const sel = head === 'go' ? b : a;
    const want = known(sel) ? sel : null;
    const last = S.trail[S.trail.length - 1];
    if (!first && last && ((entry && last.entry === entry && (last.sel || null) === want) || (!entry && last.map === (gBy[a] ? a : 'root')))) { restore(last, { noHash: true }); return; }
    if (entry) {
      if (!first && S.view === 'uni' && S.entry && S.entry.id === entry) select(want, { noHash: true });
      else goEntry(entry, { sel: want, noHash: true });
    } else goMap(gBy[a] ? a : 'root', { noHash: true, panel: Boolean(gBy[a]) && a !== 'root' });
  }
  resize();
  applyHash();
  addEventListener('popstate', applyHash);
  addEventListener('hashchange', applyHash);
  requestAnimationFrame(frame);
  window.__DB_READY__ = { nodes: nodes.length, relations: D.relations.length, select, goMap, goEntry };
}());
