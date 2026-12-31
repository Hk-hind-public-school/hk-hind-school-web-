/* H.K. Hind Public School — Shared Pure JS Helpers, Logo, Clock, Sounds & Sky */
(function (global) {
  'use strict';

  var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var SESSION_KEY = 'hk_school_session_v1';
  var PREVIEW_KEY = 'hk_sky_preview_v1';
  var SOUND_KEY = 'hk_sound_enabled_v1';
  var logoCounter = 0;
  var audioCtx = null;

  function pad(n) { return String(n).padStart(2, '0'); }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    var p = String(iso).split('-').map(Number);
    if (p.length !== 3 || isNaN(p[0])) return iso;
    return pad(p[2]) + ' ' + MONS[p[1] - 1] + ' ' + p[0];
  }

  function timeToMin(hhmm) {
    if (!hhmm) return 0;
    var p = String(hhmm).split(':').map(Number);
    return (p[0] || 0) * 60 + (p[1] || 0);
  }

  function fmtClock12(hhmm) {
    if (!hhmm) return '—';
    var p = String(hhmm).split(':').map(Number);
    var h = p[0] || 0, m = p[1] || 0;
    var ap = h >= 12 ? 'PM' : 'AM';
    var hr = h % 12 === 0 ? 12 : h % 12;
    return hr + ':' + pad(m) + ' ' + ap;
  }

  function inr(n) {
    return '₹' + (Number(n) || 0).toLocaleString('en-IN');
  }

  function clsLabel(c) {
    return c === 'Nursery' || c === 'LKG' || c === 'UKG' ? c : 'Class ' + c;
  }

  function whatsappUrl(phone, text) {
    var digits = String(phone || '').replace(/\D/g, '');
    var full = digits.length === 10 ? '91' + digits : digits;
    return 'https://wa.me/' + full + '?text=' + encodeURIComponent(text || '');
  }

  function parseChaptersText(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map(function (line) {
        return line
          .trim()
          .replace(/^(chapter|ch\.?|lesson|unit|पाठ|अध्याय)\s*[\d०-९]+[.:)\-\s]*/i, '')
          .replace(/^[\d०-९]+[.)\-:\s]+/, '')
          .replace(/\s+/g, ' ')
          .trim();
      })
      .filter(function (l) { return l.length >= 2; });
  }

  /* ── Session Management ── */
  function getSession() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function saveSession(session, remember) {
    try {
      var val = JSON.stringify(session);
      sessionStorage.setItem(SESSION_KEY, val);
      if (remember) localStorage.setItem(SESSION_KEY, val);
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  /* ── Preview Mode (Live / Morning / Day / Closed / Night / Sunday) ── */
  function getPreviewMode() {
    try { return localStorage.getItem(PREVIEW_KEY) || 'live'; } catch (e) { return 'live'; }
  }
  function setPreviewMode(mode) {
    try { localStorage.setItem(PREVIEW_KEY, mode); } catch (e) {}
  }

  function getClockState(settings) {
    var mode = getPreviewMode();
    var now = new Date();
    var startMin = timeToMin((settings && settings.startTime) || '08:00');
    var cutoffMin = timeToMin((settings && settings.cutoff) || '09:15');
    var lockMin = timeToMin((settings && settings.lock) || '15:00');

    var hour = now.getHours();
    var min = now.getMinutes();
    var dow = now.getDay();
    var isSunday = dow === 0;
    var phase = hour >= 5 && hour < 10 ? 'morning' : hour >= 10 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'evening' : 'night';

    if (mode === 'morning') { hour = 8; min = 15; isSunday = false; phase = 'morning'; }
    else if (mode === 'day') { hour = 11; min = 30; isSunday = false; phase = 'day'; }
    else if (mode === 'closed') { hour = 16; min = 20; isSunday = false; phase = 'evening'; }
    else if (mode === 'night') { hour = 21; min = 15; isSunday = false; phase = 'night'; }
    else if (mode === 'sunday') { hour = 10; min = 30; isSunday = true; phase = 'day'; }

    var curMin = hour * 60 + min;
    var status = 'open';
    if (isSunday) status = 'holiday';
    else if (curMin < startMin || curMin >= lockMin) status = 'closed';
    else if (curMin > cutoffMin) status = 'half';

    var ap = now.getHours() >= 12 ? 'PM' : 'AM';
    var h12 = now.getHours() % 12 === 0 ? 12 : now.getHours() % 12;
    return {
      now: now,
      mode: mode,
      phase: phase,
      status: status,
      isSunday: isSunday,
      timeStr: pad(h12) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()) + ' ' + ap,
      dateStr: DOW[now.getDay()].slice(0, 3) + ', ' + now.getDate() + ' ' + MONS[now.getMonth()] + ' ' + now.getFullYear(),
      greeting: hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening',
      curMin: curMin,
      cutoffMin: cutoffMin,
      lockMin: lockMin,
    };
  }

  /* ── Web Audio Sounds (Bell, Chalk, Door Chime, Success) ── */
  function isSoundEnabled() {
    try { return localStorage.getItem(SOUND_KEY) !== 'false'; } catch (e) { return true; }
  }
  function setSoundEnabled(v) {
    try { localStorage.setItem(SOUND_KEY, v ? 'true' : 'false'); } catch (e) {}
  }

  function getAudioCtx() {
    if (!isSoundEnabled()) return null;
    try {
      if (!audioCtx) {
        var Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        audioCtx = new Ctor();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
      return audioCtx;
    } catch (e) { return null; }
  }

  function playBell() {
    var ctx = getAudioCtx();
    if (!ctx) return;
    function strike(offset, vol) {
      var t = ctx.currentTime + offset;
      [{ f: 880, g: 0.45, d: 1.7 }, { f: 1760, g: 0.24, d: 1.2 }, { f: 2430, g: 0.16, d: 0.8 }].forEach(function (h) {
        var osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(h.f, t);
        osc.frequency.exponentialRampToValueAtTime(h.f * 0.996, t + h.d);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(h.g * vol, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + h.d);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + h.d + 0.05);
      });
    }
    strike(0, 0.26);
    strike(0.28, 0.2);
  }

  function playChalk() {
    var ctx = getAudioCtx();
    if (!ctx) return;
    var t = ctx.currentTime, dur = 0.048;
    var count = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, count, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < count; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / count) * Math.PI) * 0.35;
    }
    var src = ctx.createBufferSource(); src.buffer = buf;
    var flt = ctx.createBiquadFilter(); flt.type = 'bandpass';
    flt.frequency.setValueAtTime(2200 + Math.random() * 1400, t); flt.Q.setValueAtTime(2.6, t);
    var gain = ctx.createGain(); gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(gain); gain.connect(ctx.destination);
    src.start(t); src.stop(t + dur + 0.01);
  }

  function playDoorChime() {
    var ctx = getAudioCtx();
    if (!ctx) return;
    var t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach(function (freq, i) {
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'triangle';
      var s = t + i * 0.065;
      osc.frequency.setValueAtTime(freq, s);
      gain.gain.setValueAtTime(0.001, s);
      gain.gain.linearRampToValueAtTime(0.09, s + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.42);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(s); osc.stop(s + 0.45);
    });
  }

  function playSuccess() {
    var ctx = getAudioCtx();
    if (!ctx) return;
    var t = ctx.currentTime;
    [587.33, 880].forEach(function (freq, i) {
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine';
      var s = t + i * 0.09;
      osc.frequency.setValueAtTime(freq, s);
      gain.gain.setValueAtTime(0.001, s);
      gain.gain.linearRampToValueAtTime(0.11, s + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.32);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(s); osc.stop(s + 0.35);
    });
  }

  /* ── Custom 3D Embossed Vector Crest (No PNG used!) ── */
  function logoSVG(opts) {
    opts = opts || {};
    var compact = !!opts.compact;
    var animated = !!opts.animated;
    var onDark = !!opts.onDark;
    var cls = opts.className || '';
    var id = 'hkL' + (++logoCounter);
    var navyG = 'ng_' + id, goldG = 'gg_' + id, emb = 'em_' + id, glw = 'gl_' + id;
    var vb = compact ? '70 28 260 205' : '10 20 380 336';

    var navyStops = onDark
      ? '<stop offset="0%" stop-color="#FFFFFF"/><stop offset="52%" stop-color="#DBEAFE"/><stop offset="100%" stop-color="#93C5FD"/>'
      : '<stop offset="0%" stop-color="#123F82"/><stop offset="48%" stop-color="#072754"/><stop offset="100%" stop-color="#03132B"/>';

    var sunPath = animated
      ? '<path d="M 103 145 A 98 98 0 1 1 297 145" stroke="url(#' + goldG + ')" stroke-width="7.5" stroke-linecap="round" fill="none" class="hk-draw-sun"/>'
      : '<path d="M 101 146 A 100 100 0 1 1 299 146 A 93 93 0 1 0 101 146 Z" fill="url(#' + goldG + ')"/>';

    var textBlock = compact ? '' :
      '<g>' +
        '<text x="200" y="276" text-anchor="middle" fill="url(#' + navyG + ')" filter="url(#' + emb + ')" font-family="Fraunces, Georgia, serif" font-size="60" font-weight="800" class="' + (animated ? 'hk-anim-title' : '') + '">H.K Hind</text>' +
        '<g class="' + (animated ? 'hk-anim-sub' : '') + '" filter="url(#' + emb + ')">' +
          '<polygon points="24,302 82,299 82,305" fill="url(#' + goldG + ')"/>' +
          '<text x="200" y="311" text-anchor="middle" fill="url(#' + navyG + ')" font-family="Fraunces, Georgia, serif" font-size="31" font-weight="700">Public School</text>' +
          '<polygon points="376,302 318,299 318,305" fill="url(#' + goldG + ')"/>' +
        '</g>' +
        '<text x="200" y="336" text-anchor="middle" fill="' + (onDark ? '#E2E8F0' : '#0B2D63') + '" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="600" font-style="italic" letter-spacing="2.4" class="' + (animated ? 'hk-anim-motto' : '') + '">Learn <tspan fill="#F59E0B" font-style="normal">•</tspan> Grow <tspan fill="#F59E0B" font-style="normal">•</tspan> Excel</text>' +
        '<path d="M 118 349 Q 200 338 282 349" stroke="url(#' + goldG + ')" stroke-width="3.2" stroke-linecap="round" fill="none" class="' + (animated ? 'hk-anim-arc' : '') + '"/>' +
      '</g>';

    return (
      '<svg viewBox="' + vb + '" class="' + cls + '" role="img" aria-label="H.K. Hind Public School Crest" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
        '<linearGradient id="' + navyG + '" x1="0%" y1="0%" x2="100%" y2="100%">' + navyStops + '</linearGradient>' +
        '<linearGradient id="' + goldG + '" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="45%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></linearGradient>' +
        '<filter id="' + emb + '" x="-15%" y="-15%" width="130%" height="135%">' +
          '<feDropShadow dx="0" dy="' + (compact ? '1.5' : '3') + '" stdDeviation="' + (compact ? '1.2' : '2.2') + '" flood-color="' + (onDark ? '#020617' : '#072754') + '" flood-opacity="' + (onDark ? '0.55' : '0.28') + '"/>' +
          '<feDropShadow dx="0" dy="-0.7" stdDeviation="0.6" flood-color="#FFFFFF" flood-opacity="' + (onDark ? '0.25' : '0.7') + '"/>' +
        '</filter>' +
        '<radialGradient id="' + glw + '" cx="50%" cy="46%" r="50%"><stop offset="0%" stop-color="#FBBF24" stop-opacity="0.26"/><stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      (compact ? '' : '<circle cx="200" cy="135" r="102" fill="url(#' + glw + ')"/>') +
      '<g filter="url(#' + emb + ')">' + sunPath + '</g>' +
      '<g filter="url(#' + emb + ')" class="' + (animated ? 'hk-anim-teacher' : '') + '">' +
        '<circle cx="188" cy="94" r="26" stroke="url(#' + navyG + ')" stroke-width="12.5" fill="none"/>' +
        '<path d="M 183 121 C 142 123, 108 148, 114 176 L 122 175 C 118 153, 148 131, 188 129 Z" fill="url(#' + navyG + ')"/>' +
        '<path d="M 239 128 C 266 135, 286 154, 280 176 L 272 175 C 276 158, 260 142, 237 136 Z" fill="url(#' + navyG + ')"/>' +
      '</g>' +
      '<g filter="url(#' + emb + ')" class="' + (animated ? 'hk-anim-child' : '') + '">' +
        '<circle cx="218" cy="133" r="24" fill="' + (onDark ? '#0B1D3B' : '#FFFFFF') + '" opacity="0.88"/>' +
        '<circle cx="218" cy="133" r="19" stroke="url(#' + navyG + ')" stroke-width="10" fill="none"/>' +
        '<path d="M 172 182 C 179 159, 198 151, 218 151 C 239 151, 257 160, 267 177 L 258 179 C 249 165, 235 159, 218 159 C 201 159, 187 165, 179 183 Z" fill="url(#' + navyG + ')"/>' +
      '</g>' +
      '<g filter="url(#' + emb + ')" class="' + (animated ? 'hk-anim-book' : '') + '">' +
        '<path d="M 196 212 C 172 180, 124 176, 86 193 C 122 184, 168 189, 196 212 Z" fill="url(#' + navyG + ')"/>' +
        '<path d="M 196 218 C 166 191, 118 187, 75 203 C 118 196, 164 200, 196 218 Z" fill="url(#' + goldG + ')"/>' +
        '<path d="M 196 225 C 164 202, 120 199, 86 216 C 122 208, 163 212, 196 225 Z" fill="url(#' + navyG + ')"/>' +
        '<path d="M 204 212 C 228 180, 276 176, 314 193 C 278 184, 232 189, 204 212 Z" fill="url(#' + navyG + ')"/>' +
        '<path d="M 204 218 C 234 191, 282 187, 325 203 C 282 196, 236 200, 204 218 Z" fill="url(#' + goldG + ')"/>' +
        '<path d="M 204 225 C 236 202, 280 199, 314 216 C 278 208, 237 212, 204 225 Z" fill="url(#' + navyG + ')"/>' +
      '</g>' +
      textBlock +
      '</svg>'
    );
  }

  /* ── Ambient Sky Renderer ── */
  function initSky(settings) {
    if (!document.getElementById('hk-sky')) {
      var sky = document.createElement('div');
      sky.id = 'hk-sky';
      sky.className = 'sky-layer';
      var starsHtml = '';
      for (var i = 0; i < 36; i++) {
        var sz = (i % 3) + 1.5;
        starsHtml += '<span class="sky-star" style="width:' + sz + 'px;height:' + sz + 'px;top:' + ((i * 19) % 62) + '%;left:' + ((i * 31) % 97) + '%;animation-delay:' + ((i * 0.27) % 3) + 's"></span>';
      }
      sky.innerHTML =
        '<div class="sky-sun"></div>' +
        '<div class="sky-moon"></div>' +
        '<div class="sky-stars">' + starsHtml + '</div>' +
        '<div class="sky-cloud" style="top:12%;width:130px;height:36px;animation:hkCloudDrift 48s linear infinite;"></div>' +
        '<div class="sky-cloud" style="top:24%;width:95px;height:28px;animation:hkCloudDrift 36s linear -14s infinite;"></div>' +
        '<div class="sky-cloud" style="top:34%;width:150px;height:40px;animation:hkCloudDrift 60s linear -30s infinite;"></div>';
      document.body.insertBefore(sky, document.body.firstChild);

      var hills = document.createElement('svg');
      hills.setAttribute('viewBox', '0 0 1440 120');
      hills.setAttribute('preserveAspectRatio', 'none');
      hills.className = 'sky-hills';
      hills.innerHTML =
        '<path d="M0,78 C240,28 460,108 740,68 C1020,28 1220,96 1440,56 L1440,120 L0,120 Z" fill="#1d4ed8" fill-opacity="0.18"/>' +
        '<path d="M0,96 C320,58 580,118 900,82 C1140,55 1300,98 1440,80 L1440,120 L0,120 Z" fill="#072754" fill-opacity="0.16"/>';
      document.body.insertBefore(hills, document.body.firstChild.nextSibling);
    }
    var st = getClockState(settings);
    document.body.setAttribute('data-phase', st.phase);
    document.body.setAttribute('data-sunday', st.isSunday ? 'true' : 'false');
    return st;
  }

  /* ── Shared Glass Header ── */
  function renderHeader(targetId, opts) {
    opts = opts || {};
    var el = document.getElementById(targetId);
    if (!el) return;
    var mapsUrl = (opts.settings && opts.settings.mapsUrl) || (global.HK_DB && global.HK_DB.SCHOOL_MAPS_URL) || '#';
    var name = (opts.settings && opts.settings.schoolName) || 'H.K. Hind Public School';
    var extra = opts.extraHtml || '';

    el.innerHTML =
      '<div class="header-bar glass-strong">' +
        '<a class="brand-link" href="' + esc(mapsUrl) + '" target="_blank" rel="noopener noreferrer" title="Open school location in Google Maps">' +
          '<span class="brand-badge">' + logoSVG({ compact: true }) + '</span>' +
          '<span class="brand-text">' +
            '<span class="brand-title">' + esc(name) + '</span>' +
            '<span class="brand-sub">📍 Vidhipur · Bisawar · Hathras</span>' +
          '</span>' +
        '</a>' +
        '<div class="header-right">' +
          '<span id="hk-sync-pill" class="sync-dot connecting" title="Firebase Realtime Database">' +
            '<span class="sync-led"></span><span class="sync-label">Syncing</span>' +
          '</span>' +
          extra +
          '<button type="button" id="hk-clock-btn" class="clock-btn" title="Click to ring the school bell!">' +
            '<span id="hk-bell-icon" class="clock-bell">🔔</span>' +
            '<span>' +
              '<div id="hk-clock-time" class="clock-time">--:--:--</div>' +
              '<div id="hk-clock-date" class="clock-date">Loading...</div>' +
            '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    var clockBtn = document.getElementById('hk-clock-btn');
    if (clockBtn) {
      clockBtn.addEventListener('click', function () {
        playBell();
        var bell = document.getElementById('hk-bell-icon');
        if (bell) {
          bell.classList.remove('animate-bell-swing');
          void bell.offsetWidth;
          bell.classList.add('animate-bell-swing');
        }
        toast('🔔 School bell rung!');
      });
    }
    updateClockUI(opts.settings);
  }

  function updateClockUI(settings) {
    var st = initSky(settings);
    var tEl = document.getElementById('hk-clock-time');
    var dEl = document.getElementById('hk-clock-date');
    if (tEl && tEl.textContent !== st.timeStr) {
      tEl.textContent = st.timeStr;
      tEl.classList.remove('animate-digit-flip');
      void tEl.offsetWidth;
      tEl.classList.add('animate-digit-flip');
    }
    if (dEl) dEl.textContent = st.isSunday ? 'Sunday · Holiday' : st.dateStr;
    return st;
  }

  function setSyncBadge(status) {
    var el = document.getElementById('hk-sync-pill');
    if (!el) return;
    el.className = 'sync-dot';
    var lbl = el.querySelector('.sync-label');
    if (status === 'live') {
      if (lbl) lbl.textContent = 'Live';
    } else if (status === 'connecting') {
      el.classList.add('connecting');
      if (lbl) lbl.textContent = 'Syncing';
    } else {
      el.classList.add('offline');
      if (lbl) lbl.textContent = status === 'permission_denied' ? 'Locked' : 'Offline';
    }
  }

  /* ── Preview Switcher Bar ── */
  function renderPreviewBar(targetId, onChange) {
    var el = document.getElementById(targetId);
    if (!el) return;
    var modes = [
      { id: 'live', label: 'Live Time' },
      { id: 'morning', label: 'Morning' },
      { id: 'day', label: 'Day' },
      { id: 'closed', label: 'After 3 PM' },
      { id: 'night', label: 'Night' },
      { id: 'sunday', label: 'Sunday' },
    ];
    var cur = getPreviewMode();
    el.innerHTML = modes.map(function (m) {
      return '<button type="button" class="preview-btn' + (cur === m.id ? ' active' : '') + '" data-mode="' + m.id + '">' + m.label + '</button>';
    }).join('');
    el.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-mode');
        setPreviewMode(mode);
        el.querySelectorAll('button').forEach(function (b) { b.classList.toggle('active', b === btn); });
        if (typeof onChange === 'function') onChange(mode);
      });
    });
  }

  /* ── Walkthrough Transition Between HTML Pages ── */
  function navigateWithWalkthrough(url) {
    playDoorChime();
    var ov = document.createElement('div');
    ov.className = 'walkthrough-overlay';
    ov.innerHTML = '<div style="width:120px;height:120px;">' + logoSVG({ compact: true }) + '</div>';
    document.body.appendChild(ov);
    setTimeout(function () { window.location.href = url; }, 560);
  }

  /* ── Toast Notifications ── */
  function toast(msg, kind) {
    var wrap = document.getElementById('hk-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'hk-toast-wrap';
      wrap.className = 'toast-wrap';
      document.body.appendChild(wrap);
    }
    var t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = msg;
    wrap.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }

  /* ── Compress Image to Base64 JPEG for Firebase RTDB ── */
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Could not read file')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('Invalid image')); };
        img.onload = function () {
          var maxW = 860;
          var scale = img.width > maxW ? maxW / img.width : 1;
          var w = Math.round(img.width * scale);
          var h = Math.round(img.height * scale);
          var canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.62));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  global.HK = {
    pad: pad,
    uid: uid,
    esc: esc,
    todayISO: todayISO,
    fmtDate: fmtDate,
    timeToMin: timeToMin,
    fmtClock12: fmtClock12,
    inr: inr,
    clsLabel: clsLabel,
    whatsappUrl: whatsappUrl,
    parseChaptersText: parseChaptersText,
    getSession: getSession,
    saveSession: saveSession,
    clearSession: clearSession,
    getPreviewMode: getPreviewMode,
    setPreviewMode: setPreviewMode,
    getClockState: getClockState,
    isSoundEnabled: isSoundEnabled,
    setSoundEnabled: setSoundEnabled,
    playBell: playBell,
    playChalk: playChalk,
    playDoorChime: playDoorChime,
    playSuccess: playSuccess,
    logoSVG: logoSVG,
    initSky: initSky,
    renderHeader: renderHeader,
    updateClockUI: updateClockUI,
    setSyncBadge: setSyncBadge,
    renderPreviewBar: renderPreviewBar,
    navigateWithWalkthrough: navigateWithWalkthrough,
    toast: toast,
    compressImage: compressImage,
  };
})(window);
