/* 講義示意圖：網頁和紙本共用。每個函式回傳一段 SVG。
   顏色全用 CSS 變數：--lv 階段主色、--lvbg 淺色塊、--lvbg2 中色塊、--ink 文字、--muted 次要文字、--rose 重點。 */
window.DIAGRAMS = (() => {
const svg = (w, h, body, label) => `<svg class="dg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const T = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${s}</text>`;
const card = (x, y, w, id, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-w / 2 - 2}" y="${-2}" width="${w + 4}" height="${w * 1.756 + 4}" rx="5" class="f-card"/><image href="cards/${id}.jpg" x="${-w / 2}" y="0" width="${w}" height="${w * 1.756}" preserveAspectRatio="xMidYMid slice"/></g>`;
const miniCard = (x, y, mark) => `<g transform="translate(${x} ${y})"><rect x="-17" y="-28" width="34" height="56" rx="4" class="f-lv2 s-lv"/><text x="0" y="6" text-anchor="middle" class="t-lv b">${mark}</text></g>`;

/* 1 歷史時間軸 */
function timeline() {
  const N = [
    ['約 1440–1460', '義大利・米蘭', '貴族玩的紙牌遊戲', '維斯康提—斯福爾扎牌', '♛'],
    ['17–18 世紀', '法國', '馬賽塔羅', '成為通行的版型', '✦'],
    ['18 世紀末', '法國', '神秘學者開始', '拿塔羅來占卜', '☾'],
    ['1909', '英國・倫敦', '偉特與史密斯', '出版偉特塔羅', '☀']
  ];
  let b = `<line x1="40" y1="108" x2="700" y2="108" class="s-lv" stroke-width="3"/>`;
  N.forEach((n, i) => {
    const x = 95 + i * 177, last = i === 3;
    b += miniCard(x, 46, n[4]);
    b += `<circle cx="${x}" cy="108" r="${last ? 11 : 8}" class="${last ? 'f-lv' : 'f-bg s-lv'}" stroke-width="3"/>`;
    b += T(x, 142, n[0], 'b t-lv big') + T(x, 164, n[1], 't-mu sm') + T(x, 188, n[2]) + T(x, 208, n[3]);
  });
  b += `<rect x="560" y="218" width="160" height="26" rx="13" class="f-lv"/>` + T(640, 236, '這門課用的牌', 't-on sm');
  return svg(740, 250, b, '塔羅歷史時間軸：15 世紀義大利紙牌遊戲、17–18 世紀馬賽塔羅、18 世紀末開始占卜、1909 年偉特塔羅');
}

/* 2 78 張結構：大牌一排、宮廷四組、數字四排 */
function structure() {
  let b = '';
  const R = (x, y, w, h, cls) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" class="${cls}"/>`;
  const head = (y, n, t, sub, cls) => `<rect x="30" y="${y - 15}" width="14" height="18" rx="3" class="${cls}"/>` + T(52, y, n, 'b t-lv big', 'start') + T(84, y, t, 'b', 'start') + T(84 + t.length * 16 + 10, y, sub, 't-mu sm', 'start');
  /* 大牌 22：一排 */
  b += head(24, '22', '大阿爾克那', '人生的大課題', 'f-lv');
  for (let i = 0; i < 22; i++) b += R(30 + i * 30, 38, 26, 44, 'f-lv') + T(43 + i * 30, 98, i, 't-mu xs');
  /* 宮廷 16：四組，每組 4 張 */
  b += head(140, '16', '宮廷牌', '人物、個性：侍衛、騎士、皇后、國王', 'f-rose');
  const SU = ['權杖', '聖杯', '寶劍', '五角'];
  SU.forEach((su, g) => { const x0 = 30 + g * 168; for (let k = 0; k < 4; k++) b += R(x0 + k * 32, 154, 28, 46, 'f-rose'); b += T(x0 + 62, 220, su, 't-mu sm'); });
  /* 數字 40：每個花色一排 10 張 */
  b += head(262, '40', '數字牌', '日常生活的劇本：王牌到 10', 'f-lv2');
  SU.forEach((su, r) => { const y = 276 + r * 40; b += T(30, y + 22, su, 't-mu sm', 'start'); for (let k = 0; k < 10; k++) b += R(84 + k * 34, y, 30, 32, 'f-lv2'); });
  for (let k = 0; k < 10; k++) b += T(99 + k * 34, 450, k ? k + 1 : '王', 't-mu xs');
  b += `<rect x="460" y="300" width="230" height="110" rx="16" class="f-lvbg"/>` + T(575, 340, '小阿爾克那 56 張', 'b t-lv') + T(575, 366, '＝宮廷 16＋數字 40', 't-mu sm') + T(575, 390, '第二階再學', 't-mu sm');
  return svg(720, 462, b, '78 張牌的結構：大阿爾克那 22 張排成一排；宮廷牌 16 張分成權杖、聖杯、寶劍、五角四組；數字牌 40 張每個花色一排 10 張');
}

/* 3 集體潛意識冰山 */
function iceberg() {
  let b = `<rect x="0" y="80" width="380" height="270" rx="8" class="f-sea"/>`;
  b += `<path d="M 130 80 L 172 18 L 196 34 L 222 8 L 258 80 Z" class="f-bg s-lv" stroke-width="2"/>`;
  b += `<path d="M 130 80 L 258 80 L 296 148 L 92 148 Z" class="f-lv2"/>`;
  b += `<path d="M 92 148 L 296 148 L 356 340 L 32 340 Z" class="f-lv"/>`;
  b += `<line x1="0" y1="80" x2="380" y2="80" class="s-lv" stroke-dasharray="6 5"/>`;
  b += T(194, 68, '意識', 'b t-lv big') + T(194, 122, '個人潛意識', 'b t-lv big') + T(194, 236, '集體潛意識', 'b t-on huge2') + T(194, 268, '全人類共通的「原型」', 't-on');
  b += T(8, 30, '自己知道的', 't-mu', 'start') + T(8, 104, '忘了、壓下的', 't-mu', 'start');
  const A = [['M03', '母親', '皇后'], ['M09', '智者', '隱士'], ['M07', '英雄', '戰車'], ['M00', '天真的人', '愚人']];
  b += T(530, 24, '原型出現在牌上', 'b t-lv big');
  A.forEach((a, i) => {
    const x = 420 + (i % 2) * 150, y = 44 + Math.floor(i / 2) * 150;
    b += card(x + 26, y, 52, a[0]) + T(x + 60, y + 44, a[1], 'b', 'start') + T(x + 60, y + 66, a[2], 't-mu', 'start');
    b += `<line x1="330" y1="${250 + i * 16}" x2="${x}" y2="${y + 46}" class="s-lv" stroke-dasharray="3 4" opacity=".5"/>`;
  });
  return svg(720, 350, b, '冰山圖：水面上是意識，水面下是個人潛意識，最深處是集體潛意識；原型如母親、智者、英雄、天真的人，出現在皇后、隱士、戰車、愚人牌上');
}

/* 4 共時性 */
function sync() {
  let b = '';
  b += `<circle cx="130" cy="96" r="70" class="f-rose-bg s-rose" stroke-width="2"/>`;
  b += `<circle cx="130" cy="78" r="16" class="f-rose"/><path d="M 100 128 Q 130 92 160 128 Z" class="f-rose"/>`;
  b += `<g transform="translate(150 40)"><circle r="14" class="f-bg s-rose"/><text y="5" text-anchor="middle" class="t-rose b">?</text></g>`;
  b += T(130, 192, '你心裡的問題', 'b');
  b += card(560, 30, 72, 'M10') + T(560, 192, '翻開的牌', 'b');
  b += `<path d="M 205 70 C 300 0 440 0 515 70" fill="none" class="s-lv" stroke-width="2.5" stroke-dasharray="7 6"/>` + `<rect x="310" y="44" width="100" height="30" rx="15" class="f-lvbg"/>` + T(360, 65, '意義相連', 'b t-lv');
  b += `<line x1="210" y1="124" x2="508" y2="124" class="s-mu" stroke-width="2"/><path d="M 508 124 l -10 -6 v 12 z" class="f-mu"/>`;
  b += `<g transform="translate(360 124)"><circle r="15" class="f-bg s-mu" stroke-width="2"/><path d="M -7 -7 L 7 7 M 7 -7 L -7 7" class="s-mu" stroke-width="2.5"/></g>` + T(360, 160, '不是因果：牌不會讓事情發生', 't-mu sm');
  const S = ['帶著問題', '洗牌、抽牌', '看見符號', '讀出意義'], sub = ['', '偶然', '', '有意義'];
  S.forEach((s, i) => {
    const x = 40 + i * 172;
    b += `<rect x="${x}" y="214" width="140" height="44" rx="22" class="${i === 1 ? 'f-lv2' : 'f-lvbg'}"/>` + T(x + 70, 241, s, 'b t-lv');
    if (sub[i]) b += T(x + 70, 278, sub[i], 't-mu sm');
    if (i < 3) b += `<path d="M ${x + 146} 236 h 20 m -6 -6 l 6 6 l -6 6" fill="none" class="s-lv" stroke-width="2"/>`;
  });
  b += `<path d="M 40 292 v 8 h 652 v -8" fill="none" class="s-rose" stroke-width="2"/>` + T(366, 324, '把偶然變成「可控制的巧合」', 'b t-rose');
  return svg(730, 334, b, '共時性示意：心裡的問題和翻開的牌以意義相連，不是因果；帶著問題、洗牌抽牌、看見符號、讀出意義，把偶然變成可控制的巧合');
}

/* 5 符號學：能指與所指（索緒爾），白話是「看到的／想到的」 */
function semiotic() {
  let b = card(360, 14, 104, 'M01');
  b += `<rect x="20" y="20" width="250" height="168" rx="14" class="f-lvbg"/>` + T(40, 52, '能指（signifier）', 'b t-lv', 'start') + T(40, 74, '白話：看到的。牌面上的圖像', 't-mu sm', 'start');
  ['高舉的手', '桌上的杯、劍、杖、五角', '頭上的無限符號'].forEach((s, i) => b += `<circle cx="48" cy="${103 + i * 28}" r="4" class="f-lv"/>` + T(62, 108 + i * 28, s, '', 'start'));
  b += `<rect x="450" y="20" width="250" height="168" rx="14" class="f-lv"/>` + T(470, 52, '所指（signified）', 'b t-on', 'start') + T(470, 74, '白話：想到的。圖像指向的意思', 't-on sm', 'start');
  ['我可以開始了', '需要的資源都在手上', '把想法變成行動'].forEach((s, i) => b += `<circle cx="478" cy="${103 + i * 28}" r="4" class="f-bg"/>` + T(492, 108 + i * 28, s, 't-on', 'start'));
  b += `<path d="M 274 104 h 26" class="s-lv" stroke-width="2.5"/><path d="M 420 104 h 24 m -8 -7 l 8 7 l -8 7" fill="none" class="s-lv" stroke-width="2.5"/>`;
  return svg(720, 210, b, '符號學示意：以魔術師為例，能指是看到的圖像，所指是圖像指向的意思');
}

/* 6 解牌三層次（階梯） */
function layers() {
  const L = [['第一層次', '圖像・外延', '看', '他站在懸崖邊，抬頭看天，腳邊有一隻小狗'], ['第二層次', '故事・內涵', '說', '他太興奮了，沒注意到前面就是懸崖'], ['第三層次', '引申・連到生活', '用', '你正要開始新的事：衝吧，但記得看路']];
  let b = card(64, 22, 92, 'M00') + T(64, 200, '0 愚人', 't-mu sm');
  L.forEach((l, i) => {
    const x = 140 + i * 196, h = 70 + i * 50, y = 190 - h;
    b += `<rect x="${x}" y="${y}" width="186" height="${h}" rx="12" class="${['f-lvbg', 'f-lv2', 'f-lv'][i]}"/>`;
    const on = i === 2 ? 't-on' : 't-lv';
    b += `<circle cx="${x + 30}" cy="${y + 30}" r="18" class="${i === 2 ? 'f-bg' : 'f-lv'}"/>` + T(x + 30, y + 36, l[2], `b ${i === 2 ? 't-lv' : 't-on'}`);
    b += T(x + 56, y + 28, l[0], `b ${on}`, 'start') + T(x + 56, y + 48, l[1], `sm ${on}`, 'start');
  });
  L.forEach((l, i) => b += `<foreignObject x="${140 + i * 196}" y="200" width="186" height="64"><div xmlns="http://www.w3.org/1999/xhtml" class="dgq">「${l[3]}」</div></foreignObject>`);
  return svg(740, 262, b, '解牌三層次階梯：第一層次圖像（看）、第二層次故事（說）、第三層次引申（用），以愚人為例');
}

/* 7 位置定義：同樣三個位置的不同讀法 */
function positions(rows) {
  rows = rows || [['時間之流', '過去', '現在', '未來'], ['身心靈', '身', '心', '靈'], ['因果', '因為', '所以', '結果'], ['行動', '現況', '想法', '行動']];
  let b = '';
  [0, 1, 2].forEach(c => b += `<rect x="${170 + c * 180}" y="6" width="56" height="88" rx="6" class="f-card s-lv" stroke-dasharray="5 4"/>` + T(198 + c * 180, 58, c + 1, 'b t-lv big'));
  rows.forEach((r, i) => {
    const y = 120 + i * 52;
    b += T(20, y + 24, r[0], 't-mu sm', 'start');
    [1, 2, 3].forEach(c => b += `<rect x="${130 + (c - 1) * 180}" y="${y}" width="136" height="38" rx="19" class="${i === 0 ? 'f-lv' : 'f-lvbg'}"/>` + T(198 + (c - 1) * 180, y + 25, r[c], `b ${i === 0 ? 't-on' : 't-lv'}`));
  });
  return svg(680, 120 + rows.length * 52, b, '三張牌陣的位置定義：' + rows.map(r => r[0] + '：' + r.slice(1).join('、')).join('；'));
}

/* 8 占卜流程五步 */
function flow() {
  const S = [['洗牌', '盡量碰到每一張牌，順著同一個方向洗'], ['切牌', '問卜者或占卜師切都可以'], ['交牌', '整疊轉 180 度，交給占卜師'], ['展牌', '扇形攤開，方便問卜者抽'], ['抽牌', '抽到的順序，就是解牌的順序']];
  const icon = [
    `<path d="M -16 -6 a 16 16 0 0 1 28 -6 m 0 0 l 2 -9 m -2 9 l -9 -1 M 16 6 a 16 16 0 0 1 -28 6 m 0 0 l -2 9 m 2 -9 l 9 1" fill="none" class="s-on" stroke-width="2.5"/>`,
    `<rect x="-16" y="-14" width="14" height="22" rx="2" class="f-bg"/><rect x="2" y="-8" width="14" height="22" rx="2" class="f-bg"/>`,
    `<rect x="-8" y="-12" width="16" height="24" rx="2" class="f-bg"/><path d="M -16 14 a 18 18 0 0 0 32 0 m 0 0 l 1 -8 m -1 8 l -8 -2" fill="none" class="s-on" stroke-width="2"/>`,
    `<g class="f-bg">${[-30, -15, 0, 15, 30].map(a => `<rect x="-5" y="-18" width="10" height="18" rx="2" transform="rotate(${a} 0 4)"/>`).join('')}</g>`,
    `<rect x="-14" y="-6" width="28" height="18" rx="2" class="f-bg" opacity=".6"/><rect x="-7" y="-20" width="14" height="22" rx="2" class="f-bg"/><path d="M 0 -26 v -6 m -5 5 l 5 -5 l 5 5" fill="none" class="s-on" stroke-width="2"/>`
  ];
  let b = `<line x1="70" y1="50" x2="650" y2="50" class="s-lv2" stroke-width="4"/>`;
  S.forEach((s, i) => {
    const x = 70 + i * 145;
    b += `<g transform="translate(${x} 50)"><circle r="34" class="f-lv"/>${icon[i]}</g>` + T(x, 112, `${i + 1}・${s[0]}`, 'b t-lv');
    b += `<foreignObject x="${x - 64}" y="122" width="128" height="80"><div xmlns="http://www.w3.org/1999/xhtml" class="dgs">${s[1]}</div></foreignObject>`;
  });
  return svg(720, 204, b, '占卜流程五步：洗牌、切牌、交牌、展牌、抽牌');
}

/* 巴特的兩層意義，加上老師的第三層次 */
function barthes() {
  const box = (x, y, w, h, cls, t1, t2, on) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" class="${cls}"/>` + T(x + 14, y + 26, t1, `b ${on ? 't-on' : 't-lv'}`, 'start') + T(x + 14, y + 50, t2, `sm ${on ? 't-on' : ''}`, 'start');
  let b = '';
  b += `<rect x="20" y="16" width="190" height="78" rx="12" class="f-lvbg"/>` + card(46, 22, 36, 'M00') + T(76, 42, '能指', 'b t-lv', 'start') + T(76, 64, '畫面：年輕人、', 'sm', 'start') + T(76, 82, '懸崖、白玫瑰、狗', 'sm', 'start');
  b += box(220, 16, 190, 78, 'f-lvbg', '所指', '一個人走到懸崖邊');
  b += `<rect x="424" y="38" width="128" height="34" rx="17" class="f-lv2"/>` + T(488, 60, '外延・第一層次', 'b t-lv sm');
  b += `<rect x="20" y="112" width="390" height="78" rx="12" class="f-bg s-lv" stroke-dasharray="6 5" stroke-width="1.5"/>` + T(34, 140, '能指', 'b t-lv', 'start') + T(34, 164, '整個第一層的符號，成了新的「看到的」', 'sm', 'start');
  b += box(420, 112, 180, 78, 'f-lv', '所指', '天真、冒險、新的開始', true);
  b += `<rect x="610" y="134" width="100" height="34" rx="17" class="f-lv2"/>` + T(660, 156, '內涵・第二層次', 'b t-lv sm');
  b += `<path d="M 215 94 v 14" class="s-lv" stroke-width="2"/><path d="M 510 190 v 22 m -6 -6 l 6 6 l 6 -6" fill="none" class="s-rose" stroke-width="2"/>`;
  b += `<rect x="330" y="216" width="380" height="62" rx="14" class="f-rose"/>` + T(346, 242, '第三層次・引申（老師加的一步）', 'b t-on', 'start') + T(346, 264, '連到問卜者：你正要開始新的事，記得看路', 'sm t-on', 'start');
  b += T(20, 236, '巴特只講到內涵；', 't-mu sm', 'start') + T(20, 258, '占卜還要把內涵連到眼前這個人。', 't-mu sm', 'start');
  return svg(720, 290, b, '巴特的兩層意義：第一層能指（畫面）加所指（字面意思）是外延；整個第一層成為新的能指，帶出內涵；塔羅解牌再加第三層次，把內涵連到問卜者的生活');
}

/* 大牌工作頁的結構：每張牌都照這個順序讀 */
function worksheet() {
  const R = [['第一層次・外延', '畫面上有什麼'], ['第二層次・內涵', '這個畫面在說什麼故事'], ['第三層次・引申', '連到生活，牌義是什麼'], ['不同位置的解釋', '放在現況、阻礙、結果……'], ['建議時的解釋', '放在建議位置怎麼說']];
  let b = card(70, 16, 100, 'M01') + T(70, 210, '一張大牌', 't-mu sm');
  R.forEach((r, i) => {
    const y = 14 + i * 46, cls = i < 3 ? ['f-lvbg', 'f-lv2', 'f-lv'][i] : 'f-rose-bg';
    b += `<rect x="150" y="${y}" width="430" height="38" rx="10" class="${cls}"/>` + T(166, y + 25, r[0], `b ${i === 2 ? 't-on' : i > 2 ? 't-rose' : 't-lv'}`, 'start') + T(330, y + 25, r[1], `sm ${i === 2 ? 't-on' : ''}`, 'start');
  });
  b += `<path d="M 592 16 h 10 v 218 h -10" fill="none" class="s-lv" stroke-width="2"/>` + T(614, 112, '正位讀一次', 'b t-lv', 'start') + T(614, 138, '逆位再讀一次', 'b t-rose', 'start');
  return svg(720, 244, b, '大牌工作頁的順序：第一層次外延、第二層次內涵、第三層次引申，接著是不同位置的解釋和建議時的解釋；正位讀一次，逆位再讀一次');
}

/* 八種位置定義（第一階講義「占卜的可能性」） */
function positions8() {
  return positions([['時間之流', '過去', '現在', '未來'], ['身心靈', '身', '心', '靈'], ['因果', '因為', '所以', '結果'], ['行動', '現況', '想法', '行動'], ['阻礙與期待', '阻礙', '希望', '恐懼'], ['感受', '感受', '預期', '潛在原因'], ['資源', '機會', '資源', '內在動機'], ['指引', '建議', '指引', '支持']]);
}

return { positions8, timeline, structure, iceberg, sync, semiotic, layers, positions, flow, barthes, worksheet };
})();
