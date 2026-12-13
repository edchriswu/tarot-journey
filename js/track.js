/* 點擊追蹤（和異塔、找塔共用同一份 Google 試算表；「網站」欄記 data-site）
   用法：<script src="js/track.js" data-site="模擬占" data-ver="2026-12-04"></script>
   - 只記：隨機玩家編號、按了哪個按鈕／連結（文字）、在哪個畫面、進站與離開。
   - 不記：玩家打的任何文字（輸入框內容不會送出）。
   - 本機預覽（localhost）不送；玩家可以在回饋視窗關掉。 */
(function () {
  const TRACK_URL = 'https://script.google.com/macros/s/AKfycbwH9jAZZhIvMfTpQpHZo5G9hNckomjZyy-z4j8nPm7eMS6fhiNlPE4OC17nU6lMjNQB/exec';
  const FEEDBACK_PAGE = 'https://docs.google.com/forms/d/e/1FAIpQLScVEKyWkLRa3yTUaHmGSAKw3dO8Md3FdPD-kJATd9uHJkngVA/viewform';
  const FEEDBACK_ID_ENTRY = 'entry.1558851972';
  const me = document.currentScript;
  const SITE = (me && me.dataset.site) || '模擬占';
  const VER = (me && me.dataset.ver) || '';
  const KEY = 'tarot-visitor', OFF = 'tarot-notrack';
  let vid = null, off = false;
  try { vid = localStorage.getItem(KEY); off = localStorage.getItem(OFF) === '1'; } catch (e) {}
  if (!vid) {
    vid = 'P' + Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
    try { localStorage.setItem(KEY, vid); } catch (e) {}
  }
  const sid = Math.random().toString(36).slice(2, 8);
  const local = /^(localhost|127\.|\[::1\]|$)/.test(location.hostname);
  let q = [], at = '', n = 0, timer = null;
  const on = () => !!TRACK_URL && !off && !local;
  function flush() {
    clearTimeout(timer);
    if (!on() || !q.length) return;
    const body = JSON.stringify({ v: vid, s: sid, site: SITE, ver: VER, ev: q });
    q = [];
    try {
      if (!(navigator.sendBeacon && navigator.sendBeacon(TRACK_URL, body)))
        fetch(TRACK_URL, { method: 'POST', body, mode: 'no-cors', keepalive: true }).catch(() => {});
    } catch (e) {}
  }
  function log(type, detail) {
    if (!on()) return;
    q.push({ t: new Date().toISOString(), n: ++n, type, at: at || document.title, d: String(detail || '').replace(/\s+/g, ' ').trim().slice(0, 120) });
    if (q.length >= 20) flush();
    else { clearTimeout(timer); timer = setTimeout(flush, 8000); }
  }
  const Track = window.Track = {
    id: vid, log, flush, local,
    place(p) { at = p; },
    get off() { return off; },
    setOff(v) { off = !!v; try { v ? localStorage.setItem(OFF, '1') : localStorage.removeItem(OFF); } catch (e) {} },
    feedbackUrl() { return FEEDBACK_PAGE + (FEEDBACK_ID_ENTRY ? `?usp=pp_url&${FEEDBACK_ID_ENTRY}=${encodeURIComponent(vid)}` : ''); },
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button, a, [role=button], summary, label');
    if (!b) return;
    // 只記按鈕上的字；輸入框裡玩家打的內容不會被讀到
    const t = b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || b.className;
    log('點擊', t);
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { log('離開'); flush(); } else log('回來');
  });
  window.addEventListener('pagehide', flush);
  const inFrame = window.top !== window.self;
  log(inFrame ? '畫面' : '進站', inFrame ? '占卜（場景內）' : (document.referrer ? '來源 ' + (document.referrer.split('/')[2] || '') : ''));
})();
