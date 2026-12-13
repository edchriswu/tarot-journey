// 首頁心智圖：只負責畫樹、展開收合、鏡頭。內容來自 guide.json，點選後的行為交給 app.js。
'use strict';
window.createMindMap = function ({ tree, host, getRect, onPick, onPanorama }) {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const world = document.createElement('div'); world.id = 'mm-world';
  const svg = document.createElementNS(NS, 'svg'); svg.id = 'mm-edges';
  world.appendChild(svg); host.appendChild(world);

  const items = []; const by = {};
  function add(n, parent, depth, side) {
    const s = n.side || side;
    // 根節點是一顆星球：標題、小標，第三行是「宇宙全景」的入口。兩顆按鈕各做各的事，不巢狀
    const el = document.createElement(depth === 0 ? 'div' : 'button');
    if (depth) el.type = 'button';
    el.className = `mm-node d${depth}${n.children ? '' : ' leaf'} off`;
    if (!n.children) el.title = '進入宇宙';
    el.innerHTML = depth === 0
      ? `<button type="button" class="mm-core"><b>${esc(n.title)}</b><span>${esc(n.short)}</span></button>${n.enter ? `<button type="button" class="mm-pano">${esc(n.enter.label)}</button>` : ''}`
      : `${n.flag ? `<i>${esc(n.flag)}</i>` : ''}<b>${esc(n.title)}</b><span>${esc(n.short)}</span>`;
    world.appendChild(el);
    const path = document.createElementNS(NS, 'path'); svg.appendChild(path);
    const it = { id: n.id, n, parent, depth, side: s, el, path, kids: [], x: 0, y: 0, tx: 0, ty: 0, on: false };
    items.push(it); by[n.id] = it;
    if (parent) parent.kids.push(it);
    el.addEventListener('click', (e) => {
      if (dragged) return;
      if (e.target.closest('.mm-pano')) { if (onPanorama) onPanorama(); return; }
      onPick(n.id);
    });
    (n.children || []).forEach((c) => add(c, it, depth + 1, s));
  }
  add(tree, null, 0, null);

  let focus = 'root'; let mark = null; let cam = { x: 0, y: 0, k: 1 }; let camT = { x: 0, y: 0, k: 1 }; let pan = { x: 0, y: 0 };
  let dragged = false; let raf = 0; let paused = false;

  const pathSet = () => { const s = new Set(); let c = by[focus]; while (c) { s.add(c.id); c = c.parent; } return s; };
  function visible(it, onPath) {
    if (!it.parent) return true;
    if (onPath.has(it.parent.id)) return true;
    return focus === 'root' && it.depth <= 2;
  }
  const kidsOf = (it) => it.kids.filter((k) => k.on);
  const GAP_Y = 12; const GAP_X = 66;
  function heightOf(it) {
    const ks = kidsOf(it); const own = it.el.offsetHeight;
    if (!ks.length) return own;
    return Math.max(own, ks.reduce((a, k) => a + heightOf(k), 0) + GAP_Y * (ks.length - 1));
  }
  function placeH(it, side) {
    const ks = kidsOf(it); if (!ks.length) return;
    const total = ks.reduce((a, k) => a + heightOf(k), 0) + GAP_Y * (ks.length - 1);
    let y = it.ty - total / 2;
    ks.forEach((k) => {
      const h = heightOf(k);
      k.tx = it.tx + side * (it.el.offsetWidth / 2 + GAP_X + k.el.offsetWidth / 2);
      k.ty = y + h / 2; y += h + GAP_Y;
      placeH(k, side);
    });
  }
  // 三角鼎立：塔羅宇宙在上方頂點，兩個星系在下方左右兩角，各自的分支往外展開
  function placeRoot() {
    const root = by.root; root.tx = 0; root.ty = 0;
    root.kids.forEach((g) => {
      const side = g.side === 'left' ? -1 : 1;
      g.tx = side * (g.el.offsetWidth / 2 + 44);
      g.ty = root.el.offsetHeight / 2 + 70 + g.el.offsetHeight / 2;
      placeH(g, side);
    });
  }
  // 手機：改成由上往下的大綱，不用左右展開
  function placeOutline() {
    let y = 0;
    (function walk(it) {
      it.tx = it.depth * 14 + it.el.offsetWidth / 2; it.ty = y + it.el.offsetHeight / 2;
      y += it.el.offsetHeight + 8;
      kidsOf(it).forEach(walk);
    }(by.root));
  }
  const narrow = () => innerWidth <= 820;
  function bbox(list) {
    let a = Infinity; let b = -Infinity; let c = Infinity; let d = -Infinity;
    list.forEach((it) => {
      const w = it.el.offsetWidth / 2; const h = it.el.offsetHeight / 2;
      a = Math.min(a, it.tx - w); b = Math.max(b, it.tx + w); c = Math.min(c, it.ty - h); d = Math.max(d, it.ty + h);
    });
    return { l: a, r: b, t: c, b: d };
  }
  function relayout() {
    const onPath = pathSet();
    items.forEach((it) => {
      const was = it.on;
      it.on = visible(it, onPath);
      // 剛出現的節點從父節點長出來
      if (it.on && !was && it.parent) { it.x = it.parent.x; it.y = it.parent.y; }
    });
    const cur = by[focus];
    items.forEach((it) => {
      it.el.classList.toggle('off', !it.on);
      it.el.tabIndex = it.on ? 0 : -1;
      it.el.setAttribute('aria-hidden', it.on ? 'false' : 'true');
      it.el.classList.toggle('now', it.id === focus);
      it.el.classList.toggle('mark', it.id === mark);
      it.el.classList.toggle('path', onPath.has(it.id) && it.id !== focus);
      it.el.classList.toggle('kid', it.parent === cur);
      // 同一層的兄弟是接下來可以走的路，只淡一點；更遠的才退到後面
      const sib = it.parent && cur.parent === it.parent && it.id !== focus;
      it.el.classList.toggle('sib', Boolean(sib));
      it.el.classList.toggle('far', focus !== 'root' && it.on && !onPath.has(it.id) && it.parent !== cur && !sib);
      it.path.setAttribute('class', `${!it.on ? 'off ' : ''}${onPath.has(it.id) ? 'trail ' : ''}${it.parent === cur ? 'kid ' : ''}`);
    });
    if (narrow()) placeOutline(); else placeRoot();
    const r = getRect(); const vis = items.filter((i) => i.on);
    if (narrow()) {
      camT.k = 1; camT.x = r.l;
      camT.y = r.t + 8 - Math.max(0, cur.ty - 120);
    } else {
      const bb = bbox(vis);
      let k = Math.min(1, (r.r - r.l) / (bb.r - bb.l + 40), (r.b - r.t) / (bb.b - bb.t + 40));
      let center = bb;
      if (k < 0.66) { k = Math.max(0.66, k); center = bbox([cur, ...kidsOf(cur)]); }
      camT.k = k;
      camT.x = (r.l + r.r) / 2 - ((center.l + center.r) / 2) * k;
      camT.y = (r.t + r.b) / 2 - ((center.t + center.b) / 2) * k;
    }
    pan = { x: 0, y: 0 };
    kick();
  }
  function edge(it) {
    const p = it.parent; if (!p) return;
    if (narrow()) {
      const sx = p.x - p.el.offsetWidth / 2 + 7; const sy = p.y + p.el.offsetHeight / 2;
      const ex = it.x - it.el.offsetWidth / 2; const ey = it.y;
      it.path.setAttribute('d', `M${sx} ${sy} L${sx} ${ey} L${ex} ${ey}`);
      return;
    }
    if (!p.parent) {
      // 從星球底部往下接到星系頂端
      const sx = p.x + (it.x >= p.x ? 1 : -1) * p.el.offsetWidth * 0.18; const sy = p.y + p.el.offsetHeight / 2 - 6;
      const ex = it.x; const ey = it.y - it.el.offsetHeight / 2; const my = (sy + ey) / 2;
      it.path.setAttribute('d', `M${sx} ${sy} C${sx} ${my} ${ex} ${my} ${ex} ${ey}`);
      return;
    }
    const dir = it.x >= p.x ? 1 : -1;
    const sx = p.x + dir * p.el.offsetWidth / 2; const ex = it.x - dir * it.el.offsetWidth / 2;
    const m = (sx + ex) / 2;
    it.path.setAttribute('d', `M${sx} ${p.y} C${m} ${p.y} ${m} ${it.y} ${ex} ${it.y}`);
  }
  function tick() {
    raf = 0;
    if (paused) return;
    const s = reduce ? 1 : 0.17; let moving = false;
    items.forEach((it) => {
      if (!it.on) return;
      const dx = it.tx - it.x; const dy = it.ty - it.y;
      if (Math.abs(dx) + Math.abs(dy) > 0.3) moving = true;
      it.x += dx * s; it.y += dy * s;
      it.el.style.transform = `translate(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px) translate(-50%,-50%)`;
      edge(it);
    });
    const tx = camT.x + pan.x; const ty = camT.y + pan.y;
    if (Math.abs(tx - cam.x) + Math.abs(ty - cam.y) + Math.abs(camT.k - cam.k) * 100 > 0.3) moving = true;
    cam.x += (tx - cam.x) * s; cam.y += (ty - cam.y) * s; cam.k += (camT.k - cam.k) * s;
    world.style.transform = `translate(${cam.x.toFixed(1)}px,${cam.y.toFixed(1)}px) scale(${cam.k.toFixed(4)})`;
    if (moving) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }

  // 拖曳平移（內容超出畫面時用）、滾輪捲動
  let start = null;
  host.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; dragged = false; });
  addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x; const dy = e.clientY - start.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) dragged = true;
    if (dragged) { pan.x = start.px + dx; pan.y = start.py + dy; kick(); }
  });
  addEventListener('pointerup', () => { start = null; setTimeout(() => { dragged = false; }, 0); });
  host.addEventListener('wheel', (e) => { e.preventDefault(); pan.x -= e.deltaX; pan.y -= e.deltaY; kick(); }, { passive: false });

  return {
    focus(id, markId) { focus = by[id] ? id : 'root'; mark = markId || null; relayout(); },
    relayout,
    pause(v) { paused = v; if (!v) { relayout(); } },
    get current() { return focus; },
  };
};
