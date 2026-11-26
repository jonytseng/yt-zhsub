// ==UserScript==
// @name         YouTube 中文學習字幕（Claude 整理）完整版
// @namespace    jony.zhsub
// @version      2.3
// @description  雙語學習字幕＋控制面板＋筆記面板＋雲端自動同步，一個腳本全包。左上角「字幕 ⚙」調大小／背景／位置；字幕上的把手可拖曳移動、縮放；右下角「筆記」看學習筆記（可拖曳、縮放、調字體）。Alt+Z 字幕開關、Alt+X 英文開關、Alt+N 筆記開關。
// @match        https://www.youtube.com/*
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/jonytseng/yt-zhsub/main/scripts/yt-zhsub.user.js
// @downloadURL  https://raw.githubusercontent.com/jonytseng/yt-zhsub/main/scripts/yt-zhsub.user.js
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      raw.githubusercontent.com
// ==/UserScript==

// ===== 1. 字幕顯示＋筆記面板 =====
(function () {
  'use strict';

  // 字幕：localStorage "zhsub:<影片ID>" = [[秒數, "中文（術語用【】）", "English"], ...]
  // 筆記：localStorage "zhnotes:<影片ID>" = Markdown 文字
  const KEY = (id) => 'zhsub:' + id;
  const NKEY = (id) => 'zhnotes:' + id;
  const MAX_SHOW = 30; // 一句字幕最多顯示幾秒（下一句出現就換）

  let cues = [], raw = '', vid = null, last = -2, n = 0;
  let enabled = true;
  let showEn = localStorage.getItem('zhsub:showEn') !== '0';

  const style = document.createElement('style');
  style.textContent = `
    .zhsub-active .ytp-caption-window-container{display:none!important}
    #zhsub-box{position:absolute;left:50%;bottom:9%;transform:translateX(-50%);max-width:84%;z-index:60;
      pointer-events:none;text-align:center;background:rgba(0,0,0,.72);padding:6px 14px 7px;border-radius:6px;display:none}
    #zhsub-box .zh{font:500 26px/1.45 "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif;color:#fff}
    #zhsub-box .en{font:400 18px/1.4 "Helvetica Neue",Arial,sans-serif;color:#cfd3d8;margin-top:2px}
    .ytp-fullscreen #zhsub-box .zh{font-size:34px}
    .ytp-fullscreen #zhsub-box .en{font-size:24px}
    #zhsub-box .term{color:#ffd54a;font-weight:700}
    #zhsub-box .en .term{color:#ffe082}

    #zhn-btn{position:fixed;right:24px;bottom:24px;z-index:2147483000;background:#ffd54a;color:#111;border:none;border-radius:22px;
      padding:10px 18px;font:700 15px "PingFang TC","Noto Sans TC",sans-serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.4);display:none}
    #zhn-panel{position:fixed;right:24px;bottom:76px;width:440px;max-width:90vw;height:70vh;z-index:2147483000;display:none;flex-direction:column;
      background:#181818;color:#eee;border:1px solid #333;border-radius:12px;box-shadow:0 6px 30px rgba(0,0,0,.6);
      font:14px/1.65 "PingFang TC","Noto Sans TC",sans-serif}
    #zhn-panel.open{display:flex}
    #zhn-panel{resize:both;overflow:hidden;min-width:280px;min-height:200px;box-sizing:border-box}
    #zhn-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px 12px;border-bottom:1px solid #333;font-weight:700;cursor:move;user-select:none;flex:none}
    #zhn-head .zt{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #zhn-head button{background:none;border:1px solid #444;color:#ccc;font-size:13px;cursor:pointer;border-radius:6px;padding:2px 8px;height:26px}
    #zhn-head button:hover{background:#333}
    #zhn-head .zx{border:none;font-size:18px;color:#aaa}
    #zhn-head .znow{border-color:#ffd54a;color:#ffd54a}
    #zhn-body .zhn-hit{background:rgba(255,213,74,.22);border-radius:4px;transition:background 1.5s}
    #zhn-body{overflow:auto;padding:10px 16px 24px;flex:1}
    #zhn-grip{position:absolute;right:2px;bottom:2px;width:14px;height:14px;pointer-events:none;
      background:linear-gradient(135deg,transparent 50%,#ffd54a 50%,#ffd54a 60%,transparent 60%,transparent 70%,#ffd54a 70%,#ffd54a 80%,transparent 80%)}
    #zhn-body h1{font-size:18px;margin:18px 0 8px;color:#ffd54a}
    #zhn-body h2{font-size:16px;margin:16px 0 6px;color:#ffd54a}
    #zhn-body h3{font-size:15px;margin:14px 0 6px;color:#fff}
    #zhn-body table{border-collapse:collapse;width:100%;margin:6px 0;font-size:12.5px}
    #zhn-body td,#zhn-body th{border:1px solid #333;padding:3px 5px;vertical-align:top}
    #zhn-body th{background:#242424}
    #zhn-body a{color:#7cc4ff;cursor:pointer;text-decoration:none}
    #zhn-body ul{margin:4px 0;padding-left:20px}
    #zhn-body blockquote{margin:6px 0;padding-left:10px;border-left:3px solid #555;color:#bbb}
    #zhn-body code{background:#2a2a2a;padding:0 4px;border-radius:3px}
    #zhn-body details{background:#222;border-radius:6px;padding:4px 8px;margin:4px 0}
    #zhn-body summary{cursor:pointer;color:#ffd54a}
    #zhn-body hr{border:none;border-top:1px solid #333;margin:14px 0}`;
  document.head.appendChild(style);

  const videoId = () => new URLSearchParams(location.search).get('v');

  // ---------- 字幕 ----------
  function load(force) {
    const id = videoId();
    const r = id ? (localStorage.getItem(KEY(id)) || '') : '';
    if (!force && id === vid && r === raw) return;
    vid = id; raw = r; last = -2;
    try { cues = r ? JSON.parse(r) : []; } catch (e) { cues = []; }
    if (!Array.isArray(cues)) cues = [];
    cues.sort((a, b) => a[0] - b[0]);
  }

  function box(player) {
    let b = document.getElementById('zhsub-box');
    if (!b || b.parentElement !== player) {
      b?.remove();
      b = document.createElement('div');
      b.id = 'zhsub-box';
      player.appendChild(b);
    }
    return b;
  }

  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function line(cls, text, terms) {
    const div = document.createElement('div');
    div.className = cls;
    let parts;
    if (text.includes('【')) {
      parts = text.split(/(【[^】]+】)/).map((p) => p.startsWith('【') ? [p.slice(1, -1), true] : [p, false]);
    } else if (terms.length) {
      const re = new RegExp('(' + terms.map(esc).sort((a, b) => b.length - a.length).join('|') + ')', 'gi');
      parts = text.split(re).map((p, i) => [p, i % 2 === 1]);
    } else {
      parts = [[text, false]];
    }
    parts.forEach(([p, isTerm]) => {
      if (!p) return;
      const sp = document.createElement('span');
      if (isTerm) sp.className = 'term';
      sp.textContent = p;
      div.appendChild(sp);
    });
    return div;
  }

  function show(b, cue) {
    b.textContent = '';
    const zh = cue[1] || '';
    const terms = [...zh.matchAll(/【([^】]+)】/g)].map((m) => m[1]).filter((t) => /[A-Za-z]/.test(t));
    b.appendChild(line('zh', zh, []));
    if (showEn && cue[2]) b.appendChild(line('en', cue[2], terms));
    b.style.display = 'block';
  }

  function tick() {
    if (++n % 10 === 0 || videoId() !== vid) { load(false); notesTick(); syncFromCloud(videoId()); }
    const player = document.querySelector('#movie_player');
    const video = player?.querySelector('video');
    if (!player || !video) return;
    const active = enabled && cues.length > 0;
    player.classList.toggle('zhsub-active', active);
    const b = box(player);
    if (!active) { b.style.display = 'none'; last = -2; return; }

    const t = video.currentTime;
    let i = -1;
    for (let k = 0; k < cues.length; k++) { if (cues[k][0] <= t) i = k; else break; }
    const end = i >= 0 ? Math.min(cues[i + 1] ? cues[i + 1][0] : Infinity, cues[i][0] + MAX_SHOW) : 0;
    const idx = i >= 0 && t < end ? i : -1;
    if (idx === last) return;
    last = idx;
    if (idx < 0) { b.style.display = 'none'; return; }
    show(b, cues[idx]);
  }

  // ---------- 筆記面板（簡易 Markdown，不用 innerHTML） ----------
  let notesRaw = null;
  const btn = document.createElement('button');
  btn.id = 'zhn-btn'; btn.textContent = '筆記';
  const panel = document.createElement('div');
  panel.id = 'zhn-panel';
  const head = document.createElement('div'); head.id = 'zhn-head';
  const title = document.createElement('span'); title.className = 'zt'; title.textContent = '筆記（拖這裡移動）';
  const fMinus = document.createElement('button'); fMinus.textContent = 'A−'; fMinus.title = '字小一點';
  const fPlus = document.createElement('button'); fPlus.textContent = 'A+'; fPlus.title = '字大一點';
  const fReset = document.createElement('button'); fReset.textContent = '重設'; fReset.title = '回到預設位置和大小';
  const fNow = document.createElement('button'); fNow.className = 'znow'; fNow.textContent = '⏱ 跳到現在'; fNow.title = '筆記捲到影片目前播放的段落（Alt+J）';
  const close = document.createElement('button'); close.className = 'zx'; close.textContent = '✕';
  head.append(title, fNow, fMinus, fPlus, fReset, close);
  const body = document.createElement('div'); body.id = 'zhn-body';
  const grip = document.createElement('div'); grip.id = 'zhn-grip';
  panel.append(head, body, grip);
  document.body.append(btn, panel);
  btn.onclick = () => panel.classList.toggle('open');
  close.onclick = () => panel.classList.remove('open');

  // 筆記面板：拖曳移動、右下角拉大小、字體縮放（設定會記住）
  const NUI = 'zhnotes:ui';
  let ui = {}; try { ui = JSON.parse(localStorage.getItem(NUI) || '{}') || {}; } catch (e) { ui = {}; }
  const saveUi = () => { try { localStorage.setItem(NUI, JSON.stringify(ui)); } catch (e) {} };
  function applyUi() {
    body.style.fontSize = (14 * (ui.f || 1)) + 'px';
    if (ui.l != null) {
      const l = Math.min(Math.max(0, ui.l), innerWidth - 120), t = Math.min(Math.max(0, ui.t), innerHeight - 60);
      Object.assign(panel.style, { left: l + 'px', top: t + 'px', right: 'auto', bottom: 'auto' });
    } else Object.assign(panel.style, { left: '', top: '', right: '', bottom: '' });
    if (ui.w) { panel.style.width = ui.w + 'px'; panel.style.height = ui.h + 'px'; }
    else { panel.style.width = ''; panel.style.height = ''; }
  }
  applyUi();
  const setF = (f) => { ui.f = Math.min(2, Math.max(0.6, Math.round(f * 10) / 10)); saveUi(); applyUi(); };
  fMinus.onclick = () => setF((ui.f || 1) - 0.1);
  fPlus.onclick = () => setF((ui.f || 1) + 0.1);
  fReset.onclick = () => { ui = { f: ui.f }; saveUi(); applyUi(); };
  let nd = null;
  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const r = panel.getBoundingClientRect();
    nd = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    e.preventDefault();
  });
  document.addEventListener('pointermove', (e) => {
    if (!nd) return;
    ui.l = e.clientX - nd.dx; ui.t = e.clientY - nd.dy; applyUi();
  });
  document.addEventListener('pointerup', () => { if (nd) { nd = null; saveUi(); } });
  // 右下角拖曳改大小（CSS resize）：放開滑鼠時記住大小
  const saveSize = () => {
    if (!panel.classList.contains('open')) return;
    const r = panel.getBoundingClientRect();
    if (!r.width) return;
    if (Math.abs(r.width - (ui.w || 0)) > 2 || Math.abs(r.height - (ui.h || 0)) > 2) {
      if (ui.w || panel.style.width) { ui.w = Math.round(r.width); ui.h = Math.round(r.height); saveUi(); }
    }
  };
  panel.addEventListener('mouseup', saveSize);
  setInterval(saveSize, 1500);

  function seekTo(sec) {
    const v = document.querySelector('#movie_player video');
    if (v) { v.currentTime = sec; v.play(); }
  }

  // 行內：**粗體**、`code`、[文字](連結)
  function inline(parent, text) {
    const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
    text.split(re).forEach((p) => {
      if (!p) return;
      if (p.startsWith('**')) { const s = document.createElement('strong'); inline(s, p.slice(2, -2)); parent.appendChild(s); }
      else if (p.startsWith('`')) { const c = document.createElement('code'); c.textContent = p.slice(1, -1); parent.appendChild(c); }
      else if (p.startsWith('[')) {
        const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        const a = document.createElement('a');
        a.textContent = m[1];
        const tm = m[2].match(/[?&]v=([\w-]+).*[?&]t=(\d+)s?/);
        if (tm && tm[1] === videoId()) { a.dataset.sec = tm[2]; a.onclick = (e) => { e.preventDefault(); seekTo(+tm[2]); }; }
        else { a.href = m[2]; a.target = '_blank'; }
        parent.appendChild(a);
      } else parent.appendChild(document.createTextNode(p));
    });
  }

  function render(md) {
    body.textContent = '';
    const lines = md.split('\n');
    let i = 0, ul = null;
    const flushUl = () => { ul = null; };
    while (i < lines.length) {
      const l = lines[i];
      const det = l.match(/<details><summary>(.*?)<\/summary>(.*)$/);
      if (det) {
        flushUl();
        const d = document.createElement('details');
        const s = document.createElement('summary'); s.textContent = det[1];
        d.appendChild(s);
        let rest = det[2];
        while (!rest.includes('</details>') && i + 1 < lines.length) { i++; rest += '\n' + lines[i]; }
        rest.replace('</details>', '').split(/<br>|\n/).forEach((t) => {
          if (!t.trim()) return;
          const p = document.createElement('div'); inline(p, t.trim()); d.appendChild(p);
        });
        body.appendChild(d); i++; continue;
      }
      if (/^\s*\|/.test(l)) {
        flushUl();
        const table = document.createElement('table');
        let first = true;
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          const row = lines[i].trim();
          if (!/^\|[\s\-:|]+\|$/.test(row)) {
            const tr = document.createElement('tr');
            row.replace(/^\||\|$/g, '').split('|').forEach((c) => {
              const cell = document.createElement(first ? 'th' : 'td'); inline(cell, c.trim()); tr.appendChild(cell);
            });
            table.appendChild(tr); first = false;
          }
          i++;
        }
        body.appendChild(table); continue;
      }
      const h = l.match(/^(#{1,3})\s+(.*)$/);
      if (h) { flushUl(); const el = document.createElement('h' + h[1].length); inline(el, h[2]); body.appendChild(el); i++; continue; }
      if (/^---+\s*$/.test(l)) { flushUl(); body.appendChild(document.createElement('hr')); i++; continue; }
      if (/^>\s?/.test(l)) { flushUl(); const q = document.createElement('blockquote'); inline(q, l.replace(/^>\s?/, '')); body.appendChild(q); i++; continue; }
      const li = l.match(/^(\s*)(?:[-*]|\d+\.)\s+(.*)$/);
      if (li) {
        if (!ul) { ul = document.createElement('ul'); body.appendChild(ul); }
        const item = document.createElement('li');
        if (li[1].length >= 2) item.style.marginLeft = (li[1].length * 6) + 'px';
        inline(item, li[2]); ul.appendChild(item); i++; continue;
      }
      if (!l.trim()) { flushUl(); i++; continue; }
      flushUl();
      const p = document.createElement('p'); p.style.margin = '6px 0'; inline(p, l); body.appendChild(p); i++;
    }
  }

  // 筆記捲到影片目前播放位置對應的段落
  function jumpToNow() {
    const v = document.querySelector('#movie_player video');
    if (!v) return;
    const t = v.currentTime;
    let best = null, bestSec = -1;
    body.querySelectorAll('a[data-sec]').forEach((a) => {
      const s = +a.dataset.sec;
      if (s <= t + 1 && s >= bestSec) {
        // 同一個時間點優先用標題，其次用最早出現的那個
        const isH = !!a.closest('h1,h2,h3');
        if (s > bestSec || (isH && !(best && best.closest('h1,h2,h3')))) { best = a; bestSec = s; }
      }
    });
    if (!best) { body.scrollTop = 0; return; }
    let blk = best;
    while (blk.parentElement && blk.parentElement !== body) blk = blk.parentElement;
    body.scrollTop = blk.offsetTop - body.offsetTop - 8;
    blk.classList.add('zhn-hit');
    setTimeout(() => blk.classList.remove('zhn-hit'), 1800);
  }
  fNow.onclick = jumpToNow;
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.code === 'KeyJ' && notesRaw) { panel.classList.add('open'); jumpToNow(); e.preventDefault(); }
  });

  function notesTick() {
    const id = videoId();
    const md = id ? (localStorage.getItem(NKEY(id)) || '') : '';
    btn.style.display = md ? 'block' : 'none';
    if (!md) panel.classList.remove('open');
    if (md !== notesRaw) { notesRaw = md; if (md) render(md); }
  }


  // ---------- 雲端自動同步（GitHub）----------
  // 每支影片打開時，自動到雲端抓這支影片的字幕和筆記；雲端有更新的版本就自動覆蓋。
  const SYNC_BASE = 'https://raw.githubusercontent.com/jonytseng/yt-zhsub/main/videos/';
  const REVKEY = (id) => 'zhsubrev:' + id;
  const synced = new Set();
  function syncFromCloud(id) {
    if (!id || synced.has(id) || typeof GM_xmlhttpRequest !== 'function') return;
    synced.add(id);
    GM_xmlhttpRequest({
      method: 'GET',
      url: SYNC_BASE + id + '.json?t=' + Date.now(),
      onload: (res) => {
        if (res.status !== 200) return;
        try {
          const data = JSON.parse(res.responseText);
          const rev = String(data.updated || '');
          const hasLocal = !!localStorage.getItem(KEY(id));
          if (hasLocal && rev && localStorage.getItem(REVKEY(id)) === rev) return; // 已是最新
          if (Array.isArray(data.cues) && data.cues.length) localStorage.setItem(KEY(id), JSON.stringify(data.cues));
          if (typeof data.notes === 'string' && data.notes) localStorage.setItem(NKEY(id), data.notes);
          if (rev) localStorage.setItem(REVKEY(id), rev);
          if (id === videoId()) { load(true); notesRaw = null; notesTick(); }
        } catch (e) {}
      },
    });
  }

  // ---------- 快捷鍵 ----------
  document.addEventListener('keydown', (e) => {
    if (!e.altKey) return;
    if (e.code === 'KeyZ') { enabled = !enabled; last = -2; }
    if (e.code === 'KeyX') { showEn = !showEn; localStorage.setItem('zhsub:showEn', showEn ? '1' : '0'); last = -2; }
    if (e.code === 'KeyN' && e.isTrusted && btn.style.display !== 'none') panel.classList.toggle('open');
  });

  // ---------- Tampermonkey 選單 ----------
  function importFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json,.md,text/markdown';
    input.onchange = () => {
      const f = input.files[0];
      if (!f) return;
      f.text().then((txt) => {
        try {
          if (/\.md$/i.test(f.name)) {
            const id = videoId();
            if (!id) throw new Error('請在影片頁匯入');
            localStorage.setItem(NKEY(id), txt);
            notesRaw = null; notesTick();
            alert('已匯入筆記（影片 ' + id + '）');
            return;
          }
          const data = JSON.parse(txt);
          const id = data.videoId || videoId();
          const list = Array.isArray(data) ? data : data.cues;
          if (!id || !Array.isArray(list)) throw new Error('格式不對');
          localStorage.setItem(KEY(id), JSON.stringify(list));
          if (typeof data.notes === 'string' && data.notes) { localStorage.setItem(NKEY(id), data.notes); notesRaw = null; notesTick(); }
          load(true);
          alert('已匯入 ' + list.length + ' 句字幕' + (data.notes ? '＋學習筆記' : '') + '（影片 ' + id + '）');
        } catch (err) {
          alert('匯入失敗：' + err.message);
        }
      });
    };
    input.click();
  }

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('匯入字幕檔（.zhsub.json）或筆記（.md）', importFile);
    GM_registerMenuCommand('清除這支影片的字幕', () => {
      const id = videoId();
      if (id && confirm('確定清除這支影片的中文字幕？')) { localStorage.removeItem(KEY(id)); load(true); }
    });
  }

  load(true);
  notesTick();
  syncFromCloud(videoId());
  setInterval(tick, 200);
})();

// ===== 2. 字幕控制面板 =====
(function () {
  'use strict';
  if (window.__zhsubCtl2) return;
  window.__zhsubCtl2 = true;

  const LS = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  let scale = LS.get('zhsub:scale', 0.75);
  let pos = LS.get('zhsub:pos', null); // {x: 中心 %, y: 上緣 %}
  let bg = LS.get('zhsub:bg', 0.55);

  const mk = (tag, cls, txt, a) => { const el = document.createElement(tag); if (cls) el.className = cls; if (txt) el.textContent = txt; if (a) el.dataset.a = a; return el; };
  const fmt = (s) => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

  // ---------- 樣式 ----------
  const css = mk('style');
  css.textContent = `
    #zhsub-box{pointer-events:none!important;cursor:default!important;max-width:70%!important;outline:none!important;
      background:rgba(0,0,0,var(--zbg2,.55))!important}
    #zhsub-box .zh{font-size:calc(26px*var(--zs2,1))!important}
    #zhsub-box .en{font-size:calc(18px*var(--zs2,1))!important}
    .ytp-fullscreen #zhsub-box .zh{font-size:calc(34px*var(--zs2,1))!important}
    .ytp-fullscreen #zhsub-box .en{font-size:calc(24px*var(--zs2,1))!important}

    #zhframe{position:absolute;z-index:65;pointer-events:none;display:none;box-sizing:border-box;border-radius:8px}
    #zhframe.show{display:block;border:1.5px dashed rgba(255,213,74,.8)}
    #zhframe .h{position:absolute;pointer-events:auto;background:#ffd54a;color:#111;font:600 12px/1 "PingFang TC","Noto Sans TC",sans-serif;
      border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,.5);user-select:none;display:flex;align-items:center;justify-content:center}
    #zhframe .mv{left:50%;top:-30px;transform:translateX(-50%);height:24px;padding:0 12px;cursor:grab;white-space:nowrap}
    #zhframe .rs{right:-13px;bottom:-13px;width:26px;height:26px;cursor:nwse-resize;font-size:15px}
    #zhframe.drag .h{cursor:grabbing}

    #zhctl{position:absolute;top:12px;left:12px;z-index:70;font:14px/1.4 "PingFang TC","Noto Sans TC",sans-serif;color:#fff;transition:opacity .2s}
    #movie_player.ytp-autohide #zhctl:not(.open){opacity:0}
    #zhctl .b2{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:30px;min-width:40px;padding:0 10px;
      background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:6px;cursor:pointer;white-space:nowrap}
    #zhctl .b2:hover{background:rgba(255,213,74,.3)}
    #zhctl .b2.main{background:rgba(0,0,0,.7)}
    #zhctl .p2{display:none;margin-top:6px;background:rgba(18,18,18,.95);border-radius:10px;padding:12px 14px;width:280px;box-sizing:border-box}
    #zhctl.open .p2{display:block}
    #zhctl .r2{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:38px}
    #zhctl .r2 + .r2{border-top:1px solid rgba(255,255,255,.07)}
    #zhctl .r2 > span{display:flex;align-items:center;gap:6px}
    #zhctl .v2{display:inline-block;min-width:44px;text-align:center;opacity:.9}
    #zhctl .st{font-size:12px;line-height:1.6;padding:6px 0 2px;color:#ffd54a}
    #zhctl .hn{opacity:.55;font-size:12px;margin-top:6px;line-height:1.7}`;
  document.head.appendChild(css);
  const posCss = mk('style'); // 用 !important 樣式表控制位置，不和其他腳本搶 inline style
  document.head.appendChild(posCss);

  const root = document.documentElement;
  const cuesInfo = () => {
    const id = new URLSearchParams(location.search).get('v');
    let c = []; try { c = JSON.parse(localStorage.getItem('zhsub:' + id) || '[]'); } catch (e) {}
    return c.length ? { n: c.length, from: c[0][0], to: c[c.length - 1][0] } : null;
  };

  function apply() {
    root.style.setProperty('--zs2', scale);
    root.style.setProperty('--zbg2', bg);
    posCss.textContent = pos
      ? `#zhsub-box{left:${pos.x}%!important;top:${pos.y}%!important;bottom:auto!important;transform:translateX(-50%)!important}`
      : `#zhsub-box{left:50%!important;top:auto!important;bottom:9%!important;transform:translateX(-50%)!important}`;
    const q = (s) => document.querySelector('#zhctl ' + s);
    if (q('.zvs')) q('.zvs').textContent = Math.round(scale * 100) + '%';
    if (q('.zvbg')) q('.zvbg').textContent = Math.round(bg * 100) + '%';
    if (q('.zven')) q('.zven').textContent = localStorage.getItem('zhsub:showEn') !== '0' ? '開' : '關';
    if (q('.st')) {
      const i = cuesInfo(), v = document.querySelector('#movie_player video');
      if (!i) q('.st').textContent = '這支影片還沒有字幕';
      else {
        const out = v && (v.currentTime < i.from - 1 || v.currentTime > i.to + 15);
        q('.st').textContent = `字幕範圍：${fmt(i.from)}–${fmt(i.to)}（${i.n} 句）` + (out ? '\n⚠️ 目前播放位置還沒有字幕' : '');
        q('.st').style.whiteSpace = 'pre-line';
      }
    }
  }
  const setScale = (s) => { scale = Math.min(2, Math.max(0.4, Math.round(s * 100) / 100)); LS.set('zhsub:scale', scale); apply(); };
  const setBg = (v) => { bg = Math.min(0.9, Math.max(0, Math.round(v * 20) / 20)); LS.set('zhsub:bg', bg); apply(); };
  const fireKey = (code) => document.dispatchEvent(new KeyboardEvent('keydown', { code, altKey: true, bubbles: true }));
  const resetPos = () => { pos = null; LS.set('zhsub:pos', null); apply(); };
  const stop = (el) => ['click', 'mousedown', 'pointerdown', 'dblclick', 'mouseup'].forEach((ev) => el.addEventListener(ev, (e) => e.stopPropagation()));

  // ---------- 面板 ----------
  function buildCtl(player) {
    let c = document.getElementById('zhctl');
    if (c && c.querySelector('.p2')) return;
    if (c) c.remove(); // 移除舊版面板
    c = mk('div'); c.id = 'zhctl';
    c.appendChild(mk('span', 'b2 main', '字幕 ⚙'));
    const p = mk('div', 'p2');
    const row = (label, items) => { const r = mk('div', 'r2', label); const s = mk('span'); items.forEach((i) => s.appendChild(i)); r.appendChild(s); p.appendChild(r); };
    row('字幕', [mk('span', 'b2', '開／關（Alt+Z）', 'on')]);
    row('英文', [mk('span', 'b2', '切換', 'en'), mk('span', 'v2 zven')]);
    row('大小', [mk('span', 'b2', 'A−', 's-'), mk('span', 'v2 zvs'), mk('span', 'b2', 'A+', 's+')]);
    row('背景', [mk('span', 'b2', '淡', 'b-'), mk('span', 'v2 zvbg'), mk('span', 'b2', '深', 'b+')]);
    row('位置', [mk('span', 'b2', '回到預設位置', 'reset')]);
    p.appendChild(mk('div', 'st'));
    const hn = mk('div', 'hn');
    ['滑鼠移到字幕上會出現把手：', '上方「✥ 移動」→ 拖曳換位置', '右下角「⤡」→ 拖曳放大縮小'].forEach((l, i) => { if (i) hn.appendChild(mk('br')); hn.appendChild(document.createTextNode(l)); });
    p.appendChild(hn);
    c.appendChild(p);
    stop(c);
    c.addEventListener('click', (e) => {
      const t = e.target.closest('.b2'); if (!t) return;
      if (t.classList.contains('main')) { c.classList.toggle('open'); apply(); return; }
      const a = t.dataset.a;
      if (a === 'on') fireKey('KeyZ');
      if (a === 'en') { fireKey('KeyX'); setTimeout(apply, 50); }
      if (a === 's-') setScale(scale - 0.05);
      if (a === 's+') setScale(scale + 0.05);
      if (a === 'b-') setBg(bg - 0.1);
      if (a === 'b+') setBg(bg + 0.1);
      if (a === 'reset') resetPos();
    });
    player.appendChild(c);
    apply();
  }

  // ---------- 把手：移動 & 縮放 ----------
  let frame = null, drag = null, hideT = 0;
  function buildFrame(player) {
    if (frame && frame.parentElement === player) return;
    frame?.remove();
    frame = mk('div'); frame.id = 'zhframe';
    const mv = mk('div', 'h mv', '✥ 移動'); mv.title = '拖曳移動字幕';
    const rs = mk('div', 'h rs', '⤡'); rs.title = '拖曳放大縮小';
    frame.append(mv, rs);
    stop(frame);
    const begin = (type) => (e) => {
      const b = document.getElementById('zhsub-box'); if (!b) return;
      const r = b.getBoundingClientRect();
      drag = { type, x0: e.clientX, y0: e.clientY, s0: scale, w0: r.width, pr: player.getBoundingClientRect(),
        dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - r.top };
      frame.classList.add('drag', 'show');
      e.preventDefault(); e.stopPropagation();
    };
    mv.addEventListener('pointerdown', begin('move'));
    rs.addEventListener('pointerdown', begin('size'));
    player.appendChild(frame);
  }
  document.addEventListener('pointermove', (e) => {
    if (drag) {
      if (drag.type === 'move') {
        const p = drag.pr;
        const x = ((e.clientX - drag.dx - p.left) / p.width) * 100;
        const y = ((e.clientY - drag.dy - p.top) / p.height) * 100;
        pos = { x: Math.min(95, Math.max(5, x)), y: Math.min(92, Math.max(2, y)) };
        apply();
      } else {
        setScale(drag.s0 * (drag.w0 + (e.clientX - drag.x0) * 2) / drag.w0);
      }
      return;
    }
    // 滑鼠靠近字幕時顯示把手
    const b = document.getElementById('zhsub-box');
    if (!b || !frame || getComputedStyle(b).display === 'none') return;
    const r = b.getBoundingClientRect(), pad = 30;
    if (e.clientX > r.left - pad && e.clientX < r.right + pad && e.clientY > r.top - pad - 20 && e.clientY < r.bottom + pad) {
      frame.classList.add('show');
      clearTimeout(hideT);
      hideT = setTimeout(() => { if (!drag) frame.classList.remove('show'); }, 1500);
    }
  }, true);
  document.addEventListener('pointerup', () => {
    if (!drag) return;
    if (drag.type === 'move') LS.set('zhsub:pos', pos);
    drag = null;
    frame.classList.remove('drag');
  }, true);

  function syncFrame() {
    const b = document.getElementById('zhsub-box');
    if (!frame) return;
    if (!b || getComputedStyle(b).display === 'none') { if (!drag) frame.classList.remove('show'); frame.style.visibility = 'hidden'; return; }
    frame.style.visibility = '';
    const pr = b.parentElement.getBoundingClientRect(), r = b.getBoundingClientRect();
    Object.assign(frame.style, { left: (r.left - pr.left - 4) + 'px', top: (r.top - pr.top - 4) + 'px', width: (r.width + 8) + 'px', height: (r.height + 8) + 'px' });
  }

  // ---------- 快捷鍵 ----------
  document.addEventListener('keydown', (e) => {
    if (!e.altKey || !e.isTrusted) return;
    if (e.code === 'ArrowUp') { setScale(scale + 0.05); e.preventDefault(); }
    if (e.code === 'ArrowDown') { setScale(scale - 0.05); e.preventDefault(); }
    if (e.code === 'KeyR') { resetPos(); e.preventDefault(); }
    if (e.code === 'KeyX') setTimeout(apply, 50);
  });

  setInterval(() => {
    const player = document.querySelector('#movie_player');
    if (player) { buildCtl(player); buildFrame(player); }
    apply();
  }, 500);
  (function loop() { syncFrame(); requestAnimationFrame(loop); })();
})();
