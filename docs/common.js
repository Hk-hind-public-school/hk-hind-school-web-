/* H.K. Hind Public School — Shared Pure JS Helpers, Live Clock, Auto Sky, Sidebar & Bus SVG */
(function (global) {
  'use strict';

  var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var SESSION_KEY = 'hk_school_session_v1';
  var SOUND_KEY = 'hk_sound_enabled_v1';
  var logoCounter = 0;
  var audioCtx = null;

  var ADMIN_NAV = [
    { id: 'admin', href: './admin.html', label: 'Principal Doors', icon: '🚪' },
    { id: 'main', href: './main.html', label: 'Main Overview', icon: '📊' },
    { id: 'attendance', href: './attendance.html', label: 'Attendance', icon: '✅' },
    { id: 'diary', href: './diary.html', label: 'Class Diary', icon: '📔' },
    { id: 'students', href: './students.html', label: 'Students', icon: '🎒' },
    { id: 'teachers', href: './teachers.html', label: 'Teachers', icon: '👩‍🏫' },
    { id: 'staff', href: './staff.html', label: 'Drivers & Staff', icon: '🚌' },
    { id: 'fees', href: './fees.html', label: 'Fees', icon: '💳' },
    { id: 'exams', href: './exams.html', label: 'Exams', icon: '📝' },
    { id: 'syllabus', href: './syllabus.html', label: 'Syllabus', icon: '📚' },
    { id: 'calendar', href: './calendar.html', label: 'Yearly Calendar', icon: '📅' },
    { id: 'leaves', href: './leaves.html', label: 'Staff Leaves', icon: '🗓️' },
    { id: 'notices', href: './notices.html', label: 'Notices', icon: '📢' },
    { id: 'settings', href: './settings.html', label: 'Settings & Backup', icon: '⚙️' },
  ];

  function pad(n) { return String(n).padStart(2, '0'); }
  function uid(p) { return (p || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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
  function inr(n) { return '₹' + (Number(n) || 0).toLocaleString('en-IN'); }
  function clsLabel(c) { return c === 'Nursery' || c === 'LKG' || c === 'UKG' ? c : 'Class ' + c; }
  function initials(name) {
    return String(name || 'S').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
  }
  function whatsappUrl(phone, text) {
    var digits = String(phone || '').replace(/\D/g, '');
    var full = digits.length === 10 ? '91' + digits : digits;
    return 'https://wa.me/' + full + '?text=' + encodeURIComponent(text || '');
  }
  function parseChaptersText(text) {
    return String(text || '').split(/\r?\n/).map(function (line) {
      return line.trim()
        .replace(/^(chapter|ch\.?|lesson|unit|पाठ|अध्याय)\s*[\d०-९]+[.:)\-\s]*/i, '')
        .replace(/^[\d०-९]+[.)\-:\s]+/, '')
        .replace(/\s+/g, ' ').trim();
    }).filter(function (l) { return l.length >= 2; });
  }
  function isDateInRange(date, from, to) { return date >= from && date <= to; }

  /* ── Session ── */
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
    try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }
  function requireAdmin() {
    var s = getSession();
    if (!s || s.role !== 'admin') {
      window.location.replace('./admin-login.html');
      return null;
    }
    return s;
  }

  /* ── Automatic Real-Time Clock & Sky Phase (No manual switcher!) ── */
  function getClockState(settings) {
    var now = new Date();
    var startMin = timeToMin((settings && settings.startTime) || '08:00');
    var cutoffMin = timeToMin((settings && settings.cutoff) || '09:15');
    var lockMin = timeToMin((settings && settings.lock) || '15:00');

    var hour = now.getHours();
    var min = now.getMinutes();
    var isSunday = now.getDay() === 0;
    var phase = hour >= 5 && hour < 10 ? 'morning' : hour >= 10 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'evening' : 'night';

    var curMin = hour * 60 + min;
    var status = isSunday ? 'holiday' : (curMin < startMin || curMin >= lockMin) ? 'closed' : curMin > cutoffMin ? 'half' : 'open';
    var ap = hour >= 12 ? 'PM' : 'AM';
    var h12 = hour % 12 === 0 ? 12 : hour % 12;

    return {
      now: now, phase: phase, status: status, isSunday: isSunday,
      timeStr: pad(h12) + ':' + pad(min) + ':' + pad(now.getSeconds()) + ' ' + ap,
      dateStr: DOW[now.getDay()].slice(0, 3) + ', ' + now.getDate() + ' ' + MONS[now.getMonth()] + ' ' + now.getFullYear(),
      greeting: hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening',
      curMin: curMin, cutoffMin: cutoffMin, lockMin: lockMin,
    };
  }

  /* ── Sounds ── */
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
    var ctx = getAudioCtx(); if (!ctx) return;
    function strike(offset, vol) {
      var t = ctx.currentTime + offset;
      [{ f: 880, g: 0.45, d: 1.7 }, { f: 1760, g: 0.24, d: 1.2 }, { f: 2430, g: 0.16, d: 0.8 }].forEach(function (h) {
        var osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(h.f, t);
        gain.gain.setValueAtTime(0.0001, t); gain.gain.linearRampToValueAtTime(h.g * vol, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + h.d);
        osc.connect(gain); gain.connect(ctx.destination); osc.start(t); osc.stop(t + h.d + 0.05);
      });
    }
    strike(0, 0.26); strike(0.28, 0.2);
  }
  function playChalk() {
    var ctx = getAudioCtx(); if (!ctx) return;
    var t = ctx.currentTime, dur = 0.045, count = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, count, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < count; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / count) * Math.PI) * 0.35;
    var src = ctx.createBufferSource(); src.buffer = buf;
    var flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.setValueAtTime(2200 + Math.random() * 1400, t);
    var gain = ctx.createGain(); gain.gain.setValueAtTime(0.11, t); gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(gain); gain.connect(ctx.destination); src.start(t); src.stop(t + dur + 0.01);
  }
  function playDoorChime() {
    var ctx = getAudioCtx(); if (!ctx) return;
    var t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach(function (freq, i) {
      var osc = ctx.createOscillator(), gain = ctx.createGain(), s = t + i * 0.065;
      osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, s);
      gain.gain.setValueAtTime(0.001, s); gain.gain.linearRampToValueAtTime(0.09, s + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.42);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(s); osc.stop(s + 0.45);
    });
  }
  function playSuccess() {
    var ctx = getAudioCtx(); if (!ctx) return;
    var t = ctx.currentTime;
    [587.33, 880].forEach(function (freq, i) {
      var osc = ctx.createOscillator(), gain = ctx.createGain(), s = t + i * 0.09;
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, s);
      gain.gain.setValueAtTime(0.001, s); gain.gain.linearRampToValueAtTime(0.11, s + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.32);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(s); osc.stop(s + 0.35);
    });
  }

  /* ── Custom 3D Embossed Vector Crest ── */
  function logoSVG(opts) {
    opts = opts || {};
    var compact = !!opts.compact, animated = !!opts.animated, onDark = !!opts.onDark, cls = opts.className || '';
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
      '<g><text x="200" y="276" text-anchor="middle" fill="url(#' + navyG + ')" filter="url(#' + emb + ')" font-family="Fraunces, Georgia, serif" font-size="60" font-weight="800" class="' + (animated ? 'hk-anim-title' : '') + '">H.K Hind</text>' +
      '<g class="' + (animated ? 'hk-anim-sub' : '') + '" filter="url(#' + emb + ')"><polygon points="24,302 82,299 82,305" fill="url(#' + goldG + ')"/><text x="200" y="311" text-anchor="middle" fill="url(#' + navyG + ')" font-family="Fraunces, Georgia, serif" font-size="31" font-weight="700">Public School</text><polygon points="376,302 318,299 318,305" fill="url(#' + goldG + ')"/></g>' +
      '<text x="200" y="336" text-anchor="middle" fill="' + (onDark ? '#E2E8F0' : '#0B2D63') + '" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="600" font-style="italic" letter-spacing="2.4" class="' + (animated ? 'hk-anim-motto' : '') + '">Learn <tspan fill="#F59E0B" font-style="normal">•</tspan> Grow <tspan fill="#F59E0B" font-style="normal">•</tspan> Excel</text>' +
      '<path d="M 118 349 Q 200 338 282 349" stroke="url(#' + goldG + ')" stroke-width="3.2" stroke-linecap="round" fill="none" class="' + (animated ? 'hk-anim-arc' : '') + '"/></g>';

    return '<svg viewBox="' + vb + '" class="' + cls + '" role="img" aria-label="H.K. Hind Public School Crest" fill="none" xmlns="http://www.w3.org/2000/svg"><defs>' +
      '<linearGradient id="' + navyG + '" x1="0%" y1="0%" x2="100%" y2="100%">' + navyStops + '</linearGradient>' +
      '<linearGradient id="' + goldG + '" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="45%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></linearGradient>' +
      '<filter id="' + emb + '" x="-15%" y="-15%" width="130%" height="135%"><feDropShadow dx="0" dy="' + (compact ? '1.5' : '3') + '" stdDeviation="' + (compact ? '1.2' : '2.2') + '" flood-color="' + (onDark ? '#020617' : '#072754') + '" flood-opacity="0.35"/><feDropShadow dx="0" dy="-0.7" stdDeviation="0.6" flood-color="#FFFFFF" flood-opacity="0.5"/></filter>' +
      '<radialGradient id="' + glw + '" cx="50%" cy="46%" r="50%"><stop offset="0%" stop-color="#FBBF24" stop-opacity="0.26"/><stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/></radialGradient></defs>' +
      (compact ? '' : '<circle cx="200" cy="135" r="102" fill="url(#' + glw + ')"/>') +
      '<g filter="url(#' + emb + ')">' + sunPath + '</g>' +
      '<g filter="url(#' + emb + ')" class="' + (animated ? 'hk-anim-teacher' : '') + '"><circle cx="188" cy="94" r="26" stroke="url(#' + navyG + ')" stroke-width="12.5" fill="none"/><path d="M 183 121 C 142 123, 108 148, 114 176 L 122 175 C 118 153, 148 131, 188 129 Z" fill="url(#' + navyG + ')"/><path d="M 239 128 C 266 135, 286 154, 280 176 L 272 175 C 276 158, 260 142, 237 136 Z" fill="url(#' + navyG + ')"/></g>' +
      '<g filter="url(#' + emb + ')" class="' + (animated ? 'hk-anim-child' : '') + '"><circle cx="218" cy="133" r="24" fill="' + (onDark ? '#0B1D3B' : '#FFFFFF') + '" opacity="0.88"/><circle cx="218" cy="133" r="19" stroke="url(#' + navyG + ')" stroke-width="10" fill="none"/><path d="M 172 182 C 179 159, 198 151, 218 151 C 239 151, 257 160, 267 177 L 258 179 C 249 165, 235 159, 218 159 C 201 159, 187 165, 179 183 Z" fill="url(#' + navyG + ')"/></g>' +
      '<g filter="url(#' + emb + ')" class="' + (animated ? 'hk-anim-book' : '') + '"><path d="M 196 212 C 172 180, 124 176, 86 193 C 122 184, 168 189, 196 212 Z" fill="url(#' + navyG + ')"/><path d="M 196 218 C 166 191, 118 187, 75 203 C 118 196, 164 200, 196 218 Z" fill="url(#' + goldG + ')"/><path d="M 196 225 C 164 202, 120 199, 86 216 C 122 208, 163 212, 196 225 Z" fill="url(#' + navyG + ')"/><path d="M 204 212 C 228 180, 276 176, 314 193 C 278 184, 232 189, 204 212 Z" fill="url(#' + navyG + ')"/><path d="M 204 218 C 234 191, 282 187, 325 203 C 282 196, 236 200, 204 218 Z" fill="url(#' + goldG + ')"/><path d="M 204 225 C 236 202, 280 199, 314 216 C 278 208, 237 212, 204 225 Z" fill="url(#' + navyG + ')"/></g>' +
      textBlock + '</svg>';
  }

  /* ── Custom Animated Yellow School Bus SVG (For Drivers!) ── */
  function schoolBusSVG(routeLabel) {
    var txt = esc(routeLabel || 'H.K. HIND SCHOOL BUS');
    return (
      '<svg viewBox="0 0 360 118" style="width:100%;max-width:340px;height:auto;display:block;margin:0 auto;" role="img" aria-label="School Bus">' +
        '<g class="bus-bob">' +
          '<rect x="28" y="24" width="290" height="68" rx="14" fill="#fbbf24" stroke="#072754" stroke-width="3"/>' +
          '<path d="M268 24 H304 Q326 24 332 48 L338 72 Q340 92 320 92 H268 Z" fill="#f59e0b" stroke="#072754" stroke-width="3"/>' +
          '<rect x="28" y="64" width="308" height="10" fill="#072754"/>' +
          '<rect x="44" y="34" width="36" height="24" rx="4" fill="#bae6fd" stroke="#072754" stroke-width="2"/>' +
          '<rect x="88" y="34" width="36" height="24" rx="4" fill="#bae6fd" stroke="#072754" stroke-width="2"/>' +
          '<rect x="132" y="34" width="36" height="24" rx="4" fill="#bae6fd" stroke="#072754" stroke-width="2"/>' +
          '<rect x="176" y="34" width="36" height="24" rx="4" fill="#bae6fd" stroke="#072754" stroke-width="2"/>' +
          '<rect x="220" y="34" width="36" height="24" rx="4" fill="#bae6fd" stroke="#072754" stroke-width="2"/>' +
          '<path d="M276 34 H304 Q316 34 321 54 L323 58 H276 Z" fill="#e0f2fe" stroke="#072754" stroke-width="2"/>' +
          '<text x="160" y="72.5" text-anchor="middle" font-size="8.2" font-weight="800" fill="#fef3c7" letter-spacing="1">' + txt.slice(0, 26) + '</text>' +
          '<circle cx="332" cy="79" r="5" fill="#fef08a" stroke="#072754" stroke-width="1.5"/>' +
          '<rect x="22" y="76" width="12" height="10" rx="3" fill="#ef4444" stroke="#072754" stroke-width="1.5"/>' +
          '<g class="bus-wheel"><circle cx="88" cy="92" r="16" fill="#0f172a" stroke="#fff" stroke-width="2.5"/><circle cx="88" cy="92" r="6" fill="#cbd5e1"/><line x1="88" y1="80" x2="88" y2="104" stroke="#64748b" stroke-width="2"/></g>' +
          '<g class="bus-wheel"><circle cx="268" cy="92" r="16" fill="#0f172a" stroke="#fff" stroke-width="2.5"/><circle cx="268" cy="92" r="6" fill="#cbd5e1"/><line x1="268" y1="80" x2="268" y2="104" stroke="#64748b" stroke-width="2"/></g>' +
          '<rect x="118" y="18" width="90" height="8" rx="4" fill="#072754"/>' +
          '<circle cx="132" cy="22" r="2.5" fill="#f87171"/>' +
          '<circle cx="194" cy="22" r="2.5" fill="#f87171"/>' +
        '</g>' +
        '<rect x="8" y="106" width="344" height="6" rx="3" fill="#334155"/>' +
      '</svg>'
    );
  }

  /* ── Ambient Sky ── */
  function initSky(settings) {
    if (!document.getElementById('hk-sky')) {
      var sky = document.createElement('div');
      sky.id = 'hk-sky'; sky.className = 'sky-layer';
      var stars = '';
      for (var i = 0; i < 36; i++) {
        var sz = (i % 3) + 1.5;
        stars += '<span class="sky-star" style="width:' + sz + 'px;height:' + sz + 'px;top:' + ((i * 19) % 62) + '%;left:' + ((i * 31) % 97) + '%;animation-delay:' + ((i * 0.27) % 3) + 's"></span>';
      }
      sky.innerHTML =
        '<div class="sky-sun"></div><div class="sky-moon"></div><div class="sky-stars">' + stars + '</div>' +
        '<div class="sky-cloud" style="top:12%;width:130px;height:36px;animation:hkCloudDrift 48s linear infinite;"></div>' +
        '<div class="sky-cloud" style="top:24%;width:95px;height:28px;animation:hkCloudDrift 36s linear -14s infinite;"></div>' +
        '<div class="sky-cloud" style="top:34%;width:150px;height:40px;animation:hkCloudDrift 60s linear -30s infinite;"></div>';
      document.body.insertBefore(sky, document.body.firstChild);

      var hills = document.createElement('svg');
      hills.setAttribute('viewBox', '0 0 1440 120'); hills.setAttribute('preserveAspectRatio', 'none'); hills.className = 'sky-hills';
      hills.innerHTML = '<path d="M0,78 C240,28 460,108 740,68 C1020,28 1220,96 1440,56 L1440,120 L0,120 Z" fill="#1d4ed8" fill-opacity="0.18"/>' +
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
    var el = document.getElementById(targetId); if (!el) return;
    var mapsUrl = (opts.settings && opts.settings.mapsUrl) || (global.HK_DB && global.HK_DB.SCHOOL_MAPS_URL) || '#';
    var name = (opts.settings && opts.settings.schoolName) || 'H.K. Hind Public School';
    var menuBtn = opts.showMenu ? '<button type="button" id="hk-menu-btn" class="menu-btn" aria-label="Open menu">☰</button>' : '';

    el.innerHTML =
      '<div class="header-bar glass-strong">' +
        '<div class="header-left">' +
          menuBtn +
          '<a class="brand-link" href="' + esc(mapsUrl) + '" target="_blank" rel="noopener noreferrer" title="Open location in Google Maps">' +
            '<span class="brand-badge">' + logoSVG({ compact: true }) + '</span>' +
            '<span class="brand-text">' +
              '<span class="brand-title">' + esc(name) + '</span>' +
              '<span class="brand-sub">📍 Vidhipur · Bisawar · Hathras</span>' +
            '</span>' +
          '</a>' +
        '</div>' +
        '<div class="header-right">' +
          '<span id="hk-sync-pill" class="sync-dot connecting"><span class="sync-led"></span><span class="sync-label">Sync</span></span>' +
          '<button type="button" id="hk-clock-btn" class="clock-btn" title="Tap to ring school bell!">' +
            '<span id="hk-bell-icon" class="clock-bell">🔔</span>' +
            '<span><div id="hk-clock-time" class="clock-time">--:--:--</div><div id="hk-clock-date" class="clock-date">Loading</div></span>' +
          '</button>' +
        '</div>' +
      '</div>';

    var cBtn = document.getElementById('hk-clock-btn');
    if (cBtn) cBtn.onclick = function () {
      playBell();
      var b = document.getElementById('hk-bell-icon');
      if (b) { b.classList.remove('animate-bell-swing'); void b.offsetWidth; b.classList.add('animate-bell-swing'); }
      toast('🔔 School bell rung!');
    };
    updateClockUI(opts.settings);
  }

  function updateClockUI(settings) {
    var st = initSky(settings);
    var tEl = document.getElementById('hk-clock-time'), dEl = document.getElementById('hk-clock-date');
    if (tEl && tEl.textContent !== st.timeStr) {
      tEl.textContent = st.timeStr; tEl.classList.remove('animate-digit-flip'); void tEl.offsetWidth; tEl.classList.add('animate-digit-flip');
    }
    if (dEl) dEl.textContent = st.isSunday ? 'Sunday · Holiday' : st.dateStr;
    return st;
  }

  function setSyncBadge(status) {
    var el = document.getElementById('hk-sync-pill'); if (!el) return;
    el.className = 'sync-dot';
    var lbl = el.querySelector('.sync-label');
    if (status === 'live') { if (lbl) lbl.textContent = 'Live'; }
    else if (status === 'connecting') { el.classList.add('connecting'); if (lbl) lbl.textContent = 'Sync'; }
    else { el.classList.add('offline'); if (lbl) lbl.textContent = 'Offline'; }
  }

  /* ── Shared Admin Console Sidebar + Mobile Drawer ── */
  function mountAdminChrome(activePageId, settings) {
    renderHeader('hk-header', { settings: settings, showMenu: true });

    var navHtml = ADMIN_NAV.map(function (item) {
      return '<a href="' + item.href + '" class="nav-item' + (item.id === activePageId ? ' active' : '') + '">' +
        '<span class="nav-ic">' + item.icon + '</span><span>' + item.label + '</span></a>';
    }).join('');

    var footHtml =
      '<div class="sidebar-foot">' +
        '<a href="./home.html" class="nav-item"><span class="nav-ic">🏫</span><span>Campus Home</span></a>' +
        '<button type="button" data-hk-logout class="nav-item" style="border:0;background:transparent;color:#be123c;width:100%;text-align:left;cursor:pointer;"><span class="nav-ic">🚪</span><span>Sign Out</span></button>' +
      '</div>';

    var sb = document.getElementById('admin-sidebar');
    if (sb) {
      sb.innerHTML =
        '<div class="sidebar-head"><div><span class="sidebar-kicker">Principal Office</span><span class="sidebar-title">Admin Console</span></div></div>' +
        '<div class="sidebar-scroll">' + navHtml + '</div>' + footHtml;
    }

    function bindLogout(container) {
      container.querySelectorAll('[data-hk-logout]').forEach(function (b) {
        b.onclick = function () { clearSession(); window.location.href = './home.html'; };
      });
    }
    if (sb) bindLogout(sb);

    var menuBtn = document.getElementById('hk-menu-btn');
    if (menuBtn) {
      menuBtn.onclick = function () {
        var existing = document.getElementById('hk-drawer'); if (existing) existing.remove();
        var dr = document.createElement('div'); dr.id = 'hk-drawer'; dr.className = 'drawer-backdrop';
        dr.innerHTML =
          '<div class="drawer-panel">' +
            '<div class="sidebar-head"><div><span class="sidebar-kicker">Principal Office</span><span class="sidebar-title">Admin Menu</span></div><button type="button" class="drawer-close" id="hk-drawer-x">×</button></div>' +
            '<div class="sidebar-scroll">' + navHtml + '</div>' + footHtml +
          '</div>';
        document.body.appendChild(dr);
        bindLogout(dr);
        document.getElementById('hk-drawer-x').onclick = function () { dr.remove(); };
        dr.onclick = function (e) { if (e.target === dr) dr.remove(); };
      };
    }
  }

  /* ── Helpers ── */
  function navigateWithWalkthrough(url) {
    playDoorChime();
    var ov = document.createElement('div');
    ov.className = 'walkthrough-overlay';
    ov.innerHTML = '<div style="width:110px;height:110px;">' + logoSVG({ compact: true }) + '</div>';
    document.body.appendChild(ov);
    setTimeout(function () { window.location.href = url; }, 520);
  }
  function toast(msg, kind) {
    var wrap = document.getElementById('hk-toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.id = 'hk-toast-wrap'; wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
    var t = document.createElement('div'); t.className = 'toast' + (kind ? ' ' + kind : ''); t.textContent = msg;
    wrap.appendChild(t); setTimeout(function () { t.remove(); }, 3200);
  }
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('read')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('img')); };
        img.onload = function () {
          var maxW = 860, sc = img.width > maxW ? maxW / img.width : 1;
          var c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.62));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  global.HK = {
    ADMIN_NAV: ADMIN_NAV,
    pad: pad, uid: uid, esc: esc, todayISO: todayISO, fmtDate: fmtDate,
    timeToMin: timeToMin, inr: inr, clsLabel: clsLabel, initials: initials,
    whatsappUrl: whatsappUrl, parseChaptersText: parseChaptersText, isDateInRange: isDateInRange,
    getSession: getSession, saveSession: saveSession, clearSession: clearSession, requireAdmin: requireAdmin,
    getClockState: getClockState, isSoundEnabled: isSoundEnabled, setSoundEnabled: setSoundEnabled,
    playBell: playBell, playChalk: playChalk, playDoorChime: playDoorChime, playSuccess: playSuccess,
    logoSVG: logoSVG, schoolBusSVG: schoolBusSVG, initSky: initSky,
    renderHeader: renderHeader, updateClockUI: updateClockUI, setSyncBadge: setSyncBadge,
    mountAdminChrome: mountAdminChrome, navigateWithWalkthrough: navigateWithWalkthrough,
    toast: toast, compressImage: compressImage,
  };
})(window);
