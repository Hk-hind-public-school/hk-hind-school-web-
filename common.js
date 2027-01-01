/* H.K. Hind Public School — Shared Pure JS Helpers, Smooth Clock, Auto Sky, Sidebar & Graphics */
(function (global) {
  'use strict';

  var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var SESSION_KEY = 'hk_school_session_v1';
  var SOUND_KEY = 'hk_sound_enabled_v1';
  var logoCounter = 0;
  var audioCtx = null;
  var lastSkyPhase = '';
  var lastSkySunday = '';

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
    { id: 'settings', href: './settings.html', label: 'Settings', icon: '⚙️' },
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
  function addDaysISO(iso, delta) {
    var p = String(iso || todayISO()).split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    d.setDate(d.getDate() + delta);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function datesInRange(from, to) {
    var out = [], cur = from, guard = 0;
    if (!from || !to || from > to) return out;
    while (cur <= to && guard < 180) {
      out.push(cur);
      cur = addDaysISO(cur, 1);
      guard++;
    }
    return out;
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    var p = String(iso).split('-').map(Number);
    if (p.length !== 3 || isNaN(p[0])) return iso;
    return pad(p[2]) + ' ' + MONS[p[1] - 1] + ' ' + p[0];
  }
  function fmtDayLabel(iso) {
    if (!iso) return '—';
    var p = String(iso).split('-').map(Number);
    if (p.length !== 3 || isNaN(p[0])) return iso;
    var d = new Date(p[0], p[1] - 1, p[2]);
    return DOW[d.getDay()].slice(0, 3) + ', ' + pad(p[2]) + ' ' + MONS[p[1] - 1] + ' ' + p[0];
  }
  function isSundayISO(iso) {
    var p = String(iso || '').split('-').map(Number);
    if (p.length !== 3 || isNaN(p[0])) return false;
    return new Date(p[0], p[1] - 1, p[2]).getDay() === 0;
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
    return (full ? 'https://wa.me/' + full : 'https://wa.me/') + '?text=' + encodeURIComponent(text || '');
  }
  function parseChaptersText(text) {
    return String(text || '').split(/\r?\n/).map(function (line) {
      return line.trim()
        .replace(/^(chapter|ch\.?|lesson|unit|पाठ|अध्याय)\s*[\d०-९]+[.:)\-\s]*/i, '')
        .replace(/^[\d०-९]+[.)\-:\s]+/, '')
        .replace(/\s+/g, ' ').trim();
    }).filter(function (l) { return l.length >= 2; });
  }
  function isDateInRange(date, from, to) { return !!date && !!from && !!to && date >= from && date <= to; }
  function getApprovedLeave(db, personId, date) {
    if (!db || !db.leaves || !personId || !date) return null;
    return db.leaves.find(function (lv) {
      return lv && lv.approved && lv.teacherId === personId && isDateInRange(date, lv.from, lv.to);
    }) || null;
  }

  /* ── Session (NO Auto-Login across visits or tabs) ── */
  function getSession() {
    try {
      // Remove any legacy persistent auto-login record so users must sign in cleanly
      localStorage.removeItem(SESSION_KEY);
      var raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function saveSession(session) {
    try {
      // Always use sessionStorage only — never persist auto-login to localStorage
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (e) {}
  }
  function clearSession() {
    try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }
  function clearAdminSession() {
    try {
      var sRaw = sessionStorage.getItem(SESSION_KEY);
      if (sRaw && JSON.parse(sRaw).role === 'admin') sessionStorage.removeItem(SESSION_KEY);
    } catch (e) {}
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }
  function requireAdmin() {
    var s = null;
    try {
      localStorage.removeItem(SESSION_KEY);
      var raw = sessionStorage.getItem(SESSION_KEY);
      s = raw ? JSON.parse(raw) : null;
    } catch (e) {}
    if (!s || s.role !== 'admin') {
      clearAdminSession();
      window.location.replace('./admin-login.html');
      return null;
    }
    return s;
  }

  /* ── Automatic Real-Time Clock & Sky Phase ── */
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
  function playPageFlip() {
    var ctx = getAudioCtx(); if (!ctx) return;
    var t = ctx.currentTime;
    var dur = 0.28;
    var count = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, count, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < count; i++) {
      var p = i / count;
      var env = Math.sin(p * Math.PI) * (p < 0.35 ? (p / 0.35) : Math.pow(1 - (p - 0.35) / 0.65, 1.3));
      d[i] = (Math.random() * 2 - 1) * env * 0.42;
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.Q.setValueAtTime(1.1, t);
    hp.frequency.setValueAtTime(900, t);
    hp.frequency.exponentialRampToValueAtTime(3400, t + 0.14);
    hp.frequency.exponentialRampToValueAtTime(1350, t + dur);
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(hp); hp.connect(gain); gain.connect(ctx.destination);
    src.start(t); src.stop(t + dur + 0.02);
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

  /* ── Custom Animated Yellow School Bus SVG ── */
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

  /* ── Custom Festival / Holiday Illustrated Graphics (Yearly Calendar 2027-28) ── */
  function festivalGraphic(name, type, sizeCls) {
    var n = String(name || '').toLowerCase();
    var cls = sizeCls || 'fest-svg';
    if (n.indexOf('diwali') !== -1 || n.indexOf('deepawali') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '">' +
        '<defs><radialGradient id="dwbg" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#451a03"/><stop offset="100%" stop-color="#1e1b4b"/></radialGradient></defs>' +
        '<circle cx="22" cy="22" r="21" fill="url(#dwbg)" stroke="#fbbf24" stroke-width="1.5"/>' +
        '<g stroke-linecap="round" stroke-width="1.4">' +
          '<line x1="11" y1="10" x2="11" y2="5" stroke="#fde047"/><line x1="11" y1="10" x2="15" y2="7" stroke="#fb7185"/><line x1="11" y1="10" x2="7" y2="7" stroke="#38bdf8"/><line x1="11" y1="10" x2="16" y2="11" stroke="#4ade80"/>' +
          '<line x1="33" y1="11" x2="33" y2="6" stroke="#fb923c"/><line x1="33" y1="11" x2="37" y2="8" stroke="#f472b6"/><line x1="33" y1="11" x2="29" y2="8" stroke="#fde047"/><line x1="33" y1="11" x2="38" y2="13" stroke="#a78bfa"/>' +
        '</g>' +
        '<path d="M20 15 C22 18.5 23 20.5 20 22.8 C17 20.5 18 18.5 20 15 Z" fill="#f97316"/>' +
        '<path d="M20 17.5 C21 19.5 21.4 20.6 20 22 C18.6 20.6 19 19.5 20 17.5 Z" fill="#fef08a"/>' +
        '<path d="M9 26 Q20 35 31 26 L28 32 Q20 36 12 32 Z" fill="#c2410c"/>' +
        '<ellipse cx="20" cy="26" rx="11" ry="3.2" fill="#f59e0b"/>' +
        '<circle cx="31" cy="31" r="3" fill="#fde047"/><circle cx="35.5" cy="31" r="2.8" fill="#fb923c"/><circle cx="33.2" cy="27.2" r="2.8" fill="#facc15"/>' +
      '</svg>';
    }
    if (n.indexOf('holi') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '">' +
        '<circle cx="22" cy="22" r="21" fill="#fdf2f8" stroke="#ec4899" stroke-width="1.5"/>' +
        '<circle cx="14" cy="17" r="7" fill="#ec4899" opacity="0.88"/>' +
        '<circle cx="28" cy="15" r="6.5" fill="#06b6d4" opacity="0.86"/>' +
        '<circle cx="22" cy="27" r="7.5" fill="#facc15" opacity="0.9"/>' +
        '<circle cx="31" cy="27" r="4.8" fill="#8b5cf6" opacity="0.86"/>' +
        '<circle cx="12" cy="28" r="4" fill="#22c55e" opacity="0.85"/>' +
        '<circle cx="19" cy="11" r="2" fill="#f97316"/><circle cx="35" cy="20" r="1.8" fill="#ec4899"/><circle cx="9" cy="22" r="1.5" fill="#06b6d4"/>' +
        '<rect x="14" y="21" width="18" height="4.4" rx="2" fill="#072754" transform="rotate(-24 22 22)"/>' +
      '</svg>';
    }
    if (n.indexOf('independence') !== -1 || n.indexOf('republic') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#f0f9ff" stroke="#1d4ed8" stroke-width="1.5"/><rect x="11" y="10" width="2.4" height="25" rx="1" fill="#334155"/><circle cx="12.2" cy="9" r="2" fill="#f59e0b"/><rect x="13.4" y="11" width="21" height="5.5" fill="#FF9933"/><rect x="13.4" y="16.5" width="21" height="5.5" fill="#FFFFFF"/><circle cx="23.9" cy="19.25" r="2.1" fill="none" stroke="#072754" stroke-width="1"/><rect x="13.4" y="22" width="21" height="5.5" fill="#138808"/><circle cx="31" cy="31" r="1.5" fill="#f59e0b"/><circle cx="25" cy="33" r="1.4" fill="#16a34a"/></svg>';
    }
    if (n.indexOf('christmas') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/><polygon points="22,7 31,20 13,20" fill="#16a34a"/><polygon points="22,14 34,29 10,29" fill="#15803d"/><rect x="19.5" y="29" width="5" height="6" fill="#78350f"/><circle cx="22" cy="7" r="2.6" fill="#facc15"/><circle cx="17" cy="24" r="1.8" fill="#ef4444"/><circle cx="27" cy="23" r="1.8" fill="#fbbf24"/><circle cx="22" cy="18" r="1.6" fill="#38bdf8"/><rect x="27" y="30" width="7" height="6" rx="1" fill="#e11d48"/><line x1="30.5" y1="30" x2="30.5" y2="36" stroke="#fde047" stroke-width="1.3"/></svg>';
    }
    if (n.indexOf('eid') !== -1 || n.indexOf('id-ul') !== -1 || n.indexOf('muharram') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#064e3b" stroke="#fbbf24" stroke-width="1.5"/><path d="M24 10 A11 11 0 1 0 24 32 A8.5 8.5 0 1 1 24 10 Z" fill="#fde047"/><polygon points="28,15 29.2,18 32.5,18.2 30,20.2 30.8,23.2 28,21.5 25.2,23.2 26,20.2 23.5,18.2 26.8,18" fill="#fbbf24"/></svg>';
    }
    if (n.indexOf('raksha') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#fef2f2" stroke="#e11d48" stroke-width="1.5"/><line x1="6" y1="22" x2="38" y2="22" stroke="#f59e0b" stroke-width="3.6" stroke-linecap="round"/><circle cx="22" cy="22" r="7" fill="#e11d48" stroke="#fde047" stroke-width="2.4"/><circle cx="22" cy="22" r="2.6" fill="#fef08a"/><circle cx="12" cy="22" r="2.1" fill="#fbbf24"/><circle cx="32" cy="22" r="2.1" fill="#fbbf24"/></svg>';
    }
    if (n.indexOf('janmashtami') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#eef2ff" stroke="#4338ca" stroke-width="1.5"/><ellipse cx="22" cy="18" rx="8.5" ry="12" fill="#0d9488" transform="rotate(-18 22 18)"/><ellipse cx="22" cy="17" rx="4.8" ry="7.2" fill="#2563eb" transform="rotate(-18 22 17)"/><circle cx="22" cy="17" r="2.6" fill="#fde047"/><path d="M13 31 Q22 36 31 31 L29 27 Q22 25 15 27 Z" fill="#b45309"/></svg>';
    }
    if (n.indexOf('dussehra') !== -1 || n.indexOf('ram navami') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#fffbeb" stroke="#d97706" stroke-width="1.5"/><path d="M15 33 Q30 22 15 11" fill="none" stroke="#b45309" stroke-width="3" stroke-linecap="round"/><line x1="15" y1="11" x2="15" y2="33" stroke="#92400e" stroke-width="1.4"/><line x1="10" y1="22" x2="34" y2="22" stroke="#dc2626" stroke-width="2.5"/><polygon points="35,22 29,18.5 29,25.5" fill="#dc2626"/></svg>';
    }
    if (n.indexOf('gandhi') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/><circle cx="15" cy="22" r="5.5" fill="none" stroke="#0f172a" stroke-width="2.2"/><circle cx="29" cy="22" r="5.5" fill="none" stroke="#0f172a" stroke-width="2.2"/><line x1="20.5" y1="22" x2="23.5" y2="22" stroke="#0f172a" stroke-width="2.2"/></svg>';
    }
    if (n.indexOf('summer') !== -1 || n.indexOf('makar') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#fefce8" stroke="#eab308" stroke-width="1.5"/><circle cx="22" cy="22" r="7.5" fill="#f59e0b"/><g stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"><line x1="22" y1="7" x2="22" y2="11"/><line x1="22" y1="33" x2="22" y2="37"/><line x1="7" y1="22" x2="11" y2="22"/><line x1="33" y1="22" x2="37" y2="22"/><line x1="12" y1="12" x2="15" y2="15"/><line x1="29" y1="29" x2="32" y2="32"/><line x1="32" y1="12" x2="29" y2="15"/><line x1="15" y1="29" x2="12" y2="32"/></g></svg>';
    }
    if (n.indexOf('winter') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#eff6ff" stroke="#3b82f6" stroke-width="1.5"/><g stroke="#2563eb" stroke-width="2.4" stroke-linecap="round"><line x1="22" y1="8" x2="22" y2="36"/><line x1="10" y1="15" x2="34" y2="29"/><line x1="34" y1="15" x2="10" y2="29"/></g></svg>';
    }
    if (n.indexOf('saraswati') !== -1 || n.indexOf('basant') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#fefce8" stroke="#ca8a04" stroke-width="1.5"/><path d="M10 27 Q16 17 22 25 Q28 17 34 27 Q28 31 22 28 Q16 31 10 27 Z" fill="#fde047" stroke="#b45309" stroke-width="1.6"/><circle cx="22" cy="14" r="3.8" fill="#f59e0b"/></svg>';
    }
    if (n.indexOf('shivaratri') !== -1) {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#f5f3ff" stroke="#7c3aed" stroke-width="1.5"/><path d="M22 9 L22 35 M14 12 Q14 23 22 23 Q30 23 30 12" fill="none" stroke="#6d28d9" stroke-width="2.6" stroke-linecap="round"/></svg>';
    }
    if (type === 'exam') {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#fff1f2" stroke="#be123c" stroke-width="1.5"/><rect x="13" y="10" width="18" height="24" rx="2.5" fill="#fff" stroke="#be123c" stroke-width="2"/><line x1="17" y1="16" x2="27" y2="16" stroke="#be123c" stroke-width="1.8"/><line x1="17" y1="21" x2="27" y2="21" stroke="#be123c" stroke-width="1.8"/><line x1="17" y1="26" x2="24" y2="26" stroke="#be123c" stroke-width="1.8"/></svg>';
    }
    if (type === 'function' || type === 'event') {
      return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><polygon points="22,9 26,18 35,18.5 28,24.5 30,33.5 22,28.5 14,33.5 16,24.5 9,18.5 18,18" fill="#f59e0b" stroke="#072754" stroke-width="1.2"/></svg>';
    }
    return '<svg viewBox="0 0 44 44" class="' + cls + '"><circle cx="22" cy="22" r="21" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/><circle cx="22" cy="22" r="9" fill="#10b981"/><path d="M17.5 22 L20.8 25.2 L26.5 18.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  /* ── Smooth Scroll-Linked CSS Variable (--scroll-progress) ── */
  var scrollBound = false;
  function bindScrollVars() {
    if (scrollBound) return;
    scrollBound = true;
    var ticking = false;
    function update() {
      ticking = false;
      var maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var sy = window.scrollY || window.pageYOffset || 0;
      var prog = Math.max(0, Math.min(1, sy / maxS));
      document.documentElement.style.setProperty('--scroll-y', sy.toFixed(1) + 'px');
      document.documentElement.style.setProperty('--scroll-p', prog.toFixed(4));
      global.dispatchEvent(new CustomEvent('hk-scroll', { detail: { y: sy, progress: prog } }));
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  function realisticCloudSVG(variant) {
    if (variant === 1) {
      return '<svg viewBox="0 0 260 92" class="cloud-svg" aria-hidden="true"><g fill="currentColor">' +
        '<ellipse cx="70" cy="62" rx="54" ry="22" opacity="0.72"/>' +
        '<ellipse cx="128" cy="48" rx="64" ry="30" opacity="0.86"/>' +
        '<ellipse cx="186" cy="60" rx="52" ry="21" opacity="0.76"/>' +
        '<ellipse cx="102" cy="44" rx="40" ry="26" opacity="0.92"/>' +
        '<ellipse cx="152" cy="40" rx="42" ry="28" opacity="0.95"/>' +
        '<rect x="52" y="60" width="150" height="20" rx="10" opacity="0.65"/>' +
      '</g></svg>';
    }
    return '<svg viewBox="0 0 220 78" class="cloud-svg" aria-hidden="true"><g fill="currentColor">' +
      '<ellipse cx="56" cy="52" rx="42" ry="18" opacity="0.68"/>' +
      '<ellipse cx="110" cy="40" rx="56" ry="25" opacity="0.86"/>' +
      '<ellipse cx="164" cy="52" rx="42" ry="17" opacity="0.72"/>' +
      '<ellipse cx="86" cy="36" rx="34" ry="22" opacity="0.92"/>' +
      '<ellipse cx="136" cy="38" rx="32" ry="20" opacity="0.9"/>' +
    '</g></svg>';
  }

  /* ── Ambient Sky (Realistic Layered Clouds + Smooth GPU Compositing) ── */
  function initSky(settings) {
    if (!document.getElementById('hk-sky')) {
      var sky = document.createElement('div');
      sky.id = 'hk-sky'; sky.className = 'sky-layer';
      var stars = '';
      for (var i = 0; i < 48; i++) {
        var sz = (i % 3 === 0) ? 2.6 : (i % 2 === 0 ? 1.8 : 1.2);
        stars += '<span class="sky-star" style="width:' + sz + 'px;height:' + sz + 'px;top:' + ((i * 17) % 64) + '%;left:' + ((i * 29) % 97) + '%;animation-delay:' + ((i * 0.31) % 3.4).toFixed(2) + 's"></span>';
      }
      sky.innerHTML =
        '<div class="sky-sun"></div>' +
        '<div class="sky-horizon-glow"></div>' +
        '<div class="sky-moon"></div>' +
        '<div class="sky-stars">' + stars + '</div>' +
        '<div class="sky-cloud cloud-lg" style="top:8%;animation:hkCloudDrift 68s linear infinite;">' + realisticCloudSVG(1) + '</div>' +
        '<div class="sky-cloud cloud-md" style="top:19%;animation:hkCloudDrift 52s linear -18s infinite;">' + realisticCloudSVG(2) + '</div>' +
        '<div class="sky-cloud cloud-sm" style="top:31%;animation:hkCloudDrift 84s linear -36s infinite;">' + realisticCloudSVG(1) + '</div>' +
        '<div class="sky-cloud cloud-md" style="top:42%;animation:hkCloudDrift 64s linear -50s infinite;">' + realisticCloudSVG(2) + '</div>';
      document.body.insertBefore(sky, document.body.firstChild);

      var hills = document.createElement('svg');
      hills.setAttribute('viewBox', '0 0 1440 120'); hills.setAttribute('preserveAspectRatio', 'none'); hills.className = 'sky-hills';
      hills.innerHTML = '<path d="M0,78 C240,28 460,108 740,68 C1020,28 1220,96 1440,56 L1440,120 L0,120 Z" fill="#1d4ed8" fill-opacity="0.16"/>' +
        '<path d="M0,96 C320,58 580,118 900,82 C1140,55 1300,98 1440,80 L1440,120 L0,120 Z" fill="#072754" fill-opacity="0.15"/>';
      document.body.insertBefore(hills, document.body.firstChild.nextSibling);
      bindScrollVars();
    }
    var st = getClockState(settings);
    var sunStr = st.isSunday ? 'true' : 'false';
    if (st.phase !== lastSkyPhase) {
      document.body.setAttribute('data-phase', st.phase);
      lastSkyPhase = st.phase;
    }
    if (sunStr !== lastSkySunday) {
      document.body.setAttribute('data-sunday', sunStr);
      lastSkySunday = sunStr;
    }
    return st;
  }

  /* ── Shared Glass Header (No Sync Pill, Ultra-Smooth Clock) ── */
  function renderHeader(targetId, opts) {
    opts = opts || {};
    var el = document.getElementById(targetId); if (!el) return;
    var mapsUrl = (opts.settings && opts.settings.mapsUrl) || (global.HK_DB && global.HK_DB.SCHOOL_MAPS_URL) || '#';
    var name = (opts.settings && opts.settings.schoolName) || 'H.K. Hind Public School';
    var menuBtn = opts.showMenu ? '<button type="button" id="hk-menu-btn" class="menu-btn" aria-label="Open menu">☰</button>' : '';
    var backBtn = '<button type="button" id="hk-back-btn" class="back-btn" aria-label="Go back" title="Go back to previous page">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>' +
      '<span class="back-btn-lbl">Back</span>' +
    '</button>';

    el.innerHTML =
      '<div class="header-bar glass-strong">' +
        '<div class="header-left">' +
          backBtn +
          menuBtn +
          '<a class="brand-link" id="hk-brand-link" href="' + esc(mapsUrl) + '" target="_blank" rel="noopener noreferrer" title="Open location in Google Maps">' +
            '<span class="brand-badge">' + logoSVG({ compact: true }) + '</span>' +
            '<span class="brand-text">' +
              '<span class="brand-title" id="hk-brand-title">' + esc(name) + '</span>' +
              '<span class="brand-sub">📍 Vidhipur · Bisawar · Hathras</span>' +
            '</span>' +
          '</a>' +
        '</div>' +
        '<div class="header-right">' +
          '<button type="button" id="hk-clock-btn" class="clock-btn" title="Tap to ring school bell!">' +
            '<span id="hk-bell-icon" class="clock-bell">🔔</span>' +
            '<span class="clock-meta"><div id="hk-clock-time" class="clock-time tabular-nums">--:--:--</div><div id="hk-clock-date" class="clock-date">Loading</div></span>' +
          '</button>' +
        '</div>' +
      '</div>';

    var bBtn = document.getElementById('hk-back-btn');
    if (bBtn) bBtn.onclick = function () {
      var refSameOrigin = false;
      try { refSameOrigin = !!document.referrer && new URL(document.referrer).origin === window.location.origin; } catch (e) {}
      if (window.history.length > 1 && refSameOrigin) {
        window.history.back();
        return;
      }
      var pageAttr = document.body.getAttribute('data-page') || '';
      var path = window.location.pathname || '';
      var adminSubpages = ['main', 'attendance', 'diary', 'students', 'teachers', 'staff', 'fees', 'exams', 'syllabus', 'calendar', 'leaves', 'notices', 'settings'];
      if (adminSubpages.indexOf(pageAttr) !== -1) window.location.href = './admin.html';
      else if (pageAttr === 'admin' || path.indexOf('admin-login') !== -1 || path.indexOf('user.html') !== -1) window.location.href = './home.html';
      else if (path.indexOf('home.html') !== -1) window.location.href = './index.html';
      else window.location.href = './home.html';
    };

    var cBtn = document.getElementById('hk-clock-btn');
    if (cBtn) cBtn.onclick = function () {
      playBell();
      var b = document.getElementById('hk-bell-icon');
      if (b) { b.classList.remove('animate-bell-swing'); void b.offsetWidth; b.classList.add('animate-bell-swing'); }
      toast('🔔 School bell rung!');
    };
    updateClockUI(opts.settings);
  }

  function updateHeaderBrand(settings) {
    var name = (settings && settings.schoolName) || 'H.K. Hind Public School';
    var tEl = document.getElementById('hk-brand-title');
    if (tEl && tEl.textContent !== name) tEl.textContent = name;
  }

  function updateClockUI(settings) {
    var st = initSky(settings);
    var tEl = document.getElementById('hk-clock-time');
    var dEl = document.getElementById('hk-clock-date');
    if (tEl && tEl.textContent !== st.timeStr) {
      tEl.textContent = st.timeStr;
    }
    var dateTxt = st.isSunday ? 'Sunday · Holiday' : st.dateStr;
    if (dEl && dEl.textContent !== dateTxt) {
      dEl.textContent = dateTxt;
    }
    return st;
  }

  // Silent no-op so existing callers stay clean without any visible Sync UI
  function setSyncBadge() {}

  /* ── Shared Admin Console Sidebar + Mobile Drawer ── */
  function mountAdminChrome(activePageId, settings) {
    if (!document.getElementById('hk-clock-time')) {
      renderHeader('hk-header', { settings: settings, showMenu: true });
    } else {
      updateHeaderBrand(settings);
      updateClockUI(settings);
    }

    var sb = document.getElementById('admin-sidebar');
    if (sb && sb.getAttribute('data-mounted') === activePageId) return;

    var navHtml = ADMIN_NAV.map(function (item) {
      return '<a href="' + item.href + '" class="nav-item' + (item.id === activePageId ? ' active' : '') + '">' +
        '<span class="nav-ic">' + item.icon + '</span><span>' + item.label + '</span></a>';
    }).join('');

    var footHtml =
      '<div class="sidebar-foot">' +
        '<a href="./home.html" class="nav-item"><span class="nav-ic">🏫</span><span>Campus Home</span></a>' +
        '<button type="button" data-hk-logout class="nav-item" style="border:0;background:transparent;color:#be123c;width:100%;text-align:left;cursor:pointer;"><span class="nav-ic">🚪</span><span>Sign Out</span></button>' +
      '</div>';

    if (sb) {
      sb.innerHTML =
        '<div class="sidebar-head"><div><span class="sidebar-kicker">Principal Office</span><span class="sidebar-title">Admin Console</span></div></div>' +
        '<div class="sidebar-scroll">' + navHtml + '</div>' + footHtml;
      sb.setAttribute('data-mounted', activePageId);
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
    setTimeout(function () { window.location.href = url; }, 440);
  }
  function toast(msg, kind) {
    var wrap = document.getElementById('hk-toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.id = 'hk-toast-wrap'; wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
    var t = document.createElement('div'); t.className = 'toast' + (kind ? ' ' + kind : ''); t.textContent = msg;
    wrap.appendChild(t); setTimeout(function () { t.remove(); }, 3000);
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

  /* ── Pulse Loading Button Helper (prevents double-tap!) ── */
  function setBtnLoading(btn, isLoading, loadingLabel) {
    if (!btn) return;
    if (isLoading) {
      if (btn.getAttribute('data-busy') === '1') return;
      btn.setAttribute('data-busy', '1');
      btn.setAttribute('data-orig-html', btn.innerHTML);
      btn.disabled = true;
      btn.classList.add('btn-loading');
      btn.innerHTML = '<span class="pulse-ring" aria-hidden="true"></span><span>' + esc(loadingLabel || 'Saving…') + '</span>';
    } else {
      btn.removeAttribute('data-busy');
      var orig = btn.getAttribute('data-orig-html');
      if (orig !== null) btn.innerHTML = orig;
      btn.removeAttribute('data-orig-html');
      btn.disabled = false;
      btn.classList.remove('btn-loading');
    }
  }

  /* ── Gliding Tab Pill Controller ── */
  var glidePrevRects = {};
  function initGlideTabs(container, key, activeSelector) {
    if (!container) return;
    var sel = activeSelector || '.active';
    var pill = container.querySelector('.tab-glide-pill');
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'tab-glide-pill';
      pill.setAttribute('aria-hidden', 'true');
      container.insertBefore(pill, container.firstChild);
    }
    var activeBtn = container.querySelector('button' + sel + ', a' + sel);
    if (!activeBtn) { pill.style.opacity = '0'; return; }

    function place(el, instant) {
      var x = el.offsetLeft;
      var w = el.offsetWidth;
      var y = el.offsetTop;
      var h = el.offsetHeight;
      if (instant) {
        pill.style.transition = 'none';
      } else {
        pill.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1), height 240ms ease, opacity 180ms ease';
      }
      pill.style.opacity = '1';
      pill.style.width = w + 'px';
      pill.style.height = h + 'px';
      pill.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      glidePrevRects[key] = { x: x, y: y, w: w, h: h };
    }

    var prev = glidePrevRects[key];
    if (prev) {
      pill.style.transition = 'none';
      pill.style.opacity = '1';
      pill.style.width = prev.w + 'px';
      pill.style.height = prev.h + 'px';
      pill.style.transform = 'translate3d(' + prev.x + 'px,' + prev.y + 'px,0)';
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          place(activeBtn, false);
        });
      });
    } else {
      place(activeBtn, true);
    }

    if (typeof activeBtn.scrollIntoView === 'function' && container.scrollWidth > container.clientWidth) {
      try {
        var left = activeBtn.offsetLeft - container.clientWidth / 2 + activeBtn.offsetWidth / 2;
        container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
      } catch (e) {}
    }
  }

  /* ── Animated Expanding Search Button / Bar ── */
  function searchExpandHtml(id, placeholder, value) {
    var hasVal = String(value || '').length > 0;
    return (
      '<div class="search-expand' + (hasVal ? ' open' : '') + '" id="' + esc(id) + '-wrap">' +
        '<button type="button" class="search-expand-btn" id="' + esc(id) + '-toggle" aria-label="Search" title="Search">' +
          '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
        '</button>' +
        '<input type="search" class="search-expand-input" id="' + esc(id) + '" placeholder="' + esc(placeholder || 'Search...') + '" value="' + esc(value || '') + '" autocomplete="off"/>' +
        '<button type="button" class="search-expand-clear" id="' + esc(id) + '-clear" aria-label="Clear search" title="Close search">×</button>' +
      '</div>'
    );
  }

  function bindSearchExpand(id, onInput) {
    var wrap = document.getElementById(id + '-wrap');
    var tog = document.getElementById(id + '-toggle');
    var inp = document.getElementById(id);
    var clr = document.getElementById(id + '-clear');
    if (!wrap || !inp) return;

    function openBar() {
      wrap.classList.add('open');
      setTimeout(function () { inp.focus(); }, 160);
    }
    if (tog) tog.onclick = function () {
      if (wrap.classList.contains('open')) {
        if (!inp.value) wrap.classList.remove('open');
        else inp.focus();
      } else openBar();
    };
    if (clr) clr.onclick = function () {
      inp.value = '';
      wrap.classList.remove('open');
      onInput('');
    };
    inp.oninput = function () {
      onInput(this.value);
    };
    inp.onblur = function () {
      setTimeout(function () {
        if (!inp.value && document.activeElement !== inp) wrap.classList.remove('open');
      }, 150);
    };
    inp.onkeydown = function (e) {
      if (e.key === 'Escape') {
        inp.value = '';
        wrap.classList.remove('open');
        inp.blur();
        onInput('');
      }
    };
  }

  /* ── Refined Monoline SVG Icons (no generic emoji scatter) ── */
  function uiIcon(name, size) {
    var s = size || 16;
    var p = {
      calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
      check: '<circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/>',
      book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
      bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
      camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
      image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
      share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
      lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
      logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
      plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
      home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/>',
      idcard: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2.2"/><path d="M13 10h6M13 14h4"/>',
      bus: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M3 10h18M7 17v2M17 17v2"/><circle cx="7.5" cy="13.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/>',
      clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 11h6M9 15h4"/>',
      download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
      shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
      wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
      trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    };
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;">' + (p[name] || '') + '</svg>';
  }

  /* ── Smart Gender Detection & Role-Aware ID Card System ── */
  function guessGender(name, explicit) {
    if (explicit === 'male' || explicit === 'female') return explicit;
    var first = String(name || '').trim().toLowerCase().split(/\s+/)[0] || '';
    var femaleNames = ['sunita','anita','kavita','pooja','puja','priya','neha','rekha','seema','meena','geeta','gita','rita','reeta','sita','radha','rani','kiran','komal','nikita','anjali','divya','swati','shweta','shruti','aarti','arti','jyoti','kajal','manisha','mamta','nisha','pallavi','rachna','renu','ritu','savita','shalu','shikha','shivani','sneha','sonam','sonia','sonali','tanu','vandana','varsha','vibha','maya','ushma','usha','babita','archana','bhavna','deepa','deepika','hema','indu','laxmi','lakshmi','madhu','mala','monika','nancy','nidhi','payal','poonam','preeti','pushpa','rakhi','rashmi','roma','roshni','sakshi','sangeeta','sarita','shobha','simran','suman','tanvi','tina','uma','versha','vidya','vinita','sapna','kumari','devi','ben','mrs','ms','miss','smt','km'];
    for (var i = 0; i < femaleNames.length; i++) {
      if (first === femaleNames[i]) return 'female';
    }
    var parts = String(name || '').toLowerCase().split(/\s+/);
    if (parts.indexOf('devi') !== -1 || parts.indexOf('kumari') !== -1 || parts.indexOf('kaur') !== -1 || parts.indexOf('mrs.') !== -1 || parts.indexOf('smt.') !== -1 || parts.indexOf('ms.') !== -1) return 'female';
    if (first.length > 3 && /(?:a|i|ee)$/.test(first) && !/^(aditya|arya|krishna|shiva|ravi|hari|kavi|mani|muni|yogi|surya|ranjana?|raja|deva|baba|lal|mohan|sharma|verma|gupta|mishra)$/.test(first)) {
      if (/^(aanya|diya|isha|jaya|kavy|lata|mira|niya|riya|sara|tara|zoya|alka|asha|chaya|ekta|ganga|hina|jaya|kanta|lila|meera|neelam|prabha|shanti|sudha|tulasi|veena|yamuna)/.test(first)) return 'female';
    }
    return 'male';
  }

  function detectStaffTheme(roleName, kind) {
    var rn = String(roleName || kind || '').toLowerCase();
    if (kind === 'driver' || rn.indexOf('driver') !== -1 || rn.indexOf('bus') !== -1 || rn.indexOf('transport') !== -1) {
      return { key: 'driver', label: 'School Transport', primary: '#78350f', accent: '#f59e0b', grad1: '#92400e', grad2: '#072754', bg: '#fffbeb', emblem: 'bus' };
    }
    if (rn.indexOf('guard') !== -1 || rn.indexOf('security') !== -1 || rn.indexOf('watch') !== -1 || rn.indexOf('chowkidar') !== -1) {
      return { key: 'guard', label: 'Campus Security', primary: '#0f172a', accent: '#38bdf8', grad1: '#0f172a', grad2: '#1e3a8a', bg: '#f0f9ff', emblem: 'shield' };
    }
    if (rn.indexOf('peon') !== -1 || rn.indexOf('helper') !== -1 || rn.indexOf('attendant') !== -1 || rn.indexOf('aaya') !== -1 || rn.indexOf('sweeper') !== -1) {
      return { key: 'support', label: 'Campus Support', primary: '#134e4a', accent: '#2dd4bf', grad1: '#0f766e', grad2: '#072754', bg: '#f0fdfa', emblem: 'bell' };
    }
    if (rn.indexOf('clerk') !== -1 || rn.indexOf('account') !== -1 || rn.indexOf('office') !== -1 || rn.indexOf('admin') !== -1) {
      return { key: 'office', label: 'Administration', primary: '#312e81', accent: '#a5b4fc', grad1: '#3730a3', grad2: '#072754', bg: '#eef2ff', emblem: 'clipboard' };
    }
    if (rn.indexOf('librar') !== -1) {
      return { key: 'library', label: 'School Library', primary: '#4c1d95', accent: '#c084fc', grad1: '#6d28d9', grad2: '#072754', bg: '#f5f3ff', emblem: 'book' };
    }
    if (rn.indexOf('cook') !== -1 || rn.indexOf('canteen') !== -1 || rn.indexOf('kitchen') !== -1) {
      return { key: 'kitchen', label: 'School Canteen', primary: '#7c2d12', accent: '#fb923c', grad1: '#c2410c', grad2: '#072754', bg: '#fff7ed', emblem: 'check' };
    }
    if (rn.indexOf('garden') !== -1 || rn.indexOf('mali') !== -1) {
      return { key: 'garden', label: 'Campus Grounds', primary: '#14532d', accent: '#4ade80', grad1: '#15803d', grad2: '#072754', bg: '#f0fdf4', emblem: 'check' };
    }
    if (rn.indexOf('nurse') !== -1 || rn.indexOf('doctor') !== -1 || rn.indexOf('medical') !== -1) {
      return { key: 'medical', label: 'Health Room', primary: '#881337', accent: '#fb7185', grad1: '#be123c', grad2: '#072754', bg: '#fff1f2', emblem: 'shield' };
    }
    if (kind === 'teacher' || rn.indexOf('teacher') !== -1 || rn.indexOf('faculty') !== -1) {
      return { key: 'teacher', label: 'Teaching Faculty', primary: '#072754', accent: '#f59e0b', grad1: '#072754', grad2: '#1d4ed8', bg: '#f8fafc', emblem: 'book' };
    }
    return { key: 'staff', label: roleName || 'School Staff', primary: '#0f766e', accent: '#fbbf24', grad1: '#0f766e', grad2: '#072754', bg: '#f0fdfa', emblem: 'idcard' };
  }

  function staffAvatarSVG(gender, themeKey) {
    var shirt = themeKey === 'driver' ? '#d97706' : themeKey === 'guard' ? '#1e3a8a' : themeKey === 'support' ? '#0f766e' : themeKey === 'office' ? '#4338ca' : themeKey === 'library' ? '#6d28d9' : themeKey === 'medical' ? '#e11d48' : '#072754';
    var trim = themeKey === 'driver' ? '#fef08a' : themeKey === 'guard' ? '#38bdf8' : '#fbbf24';
    var cap = '';
    if (themeKey === 'driver') {
      cap = '<path d="M25 31 Q48 16 71 31 L69 36 Q48 28 27 36 Z" fill="#072754"/><rect x="26" y="34" width="44" height="5" rx="2" fill="#f59e0b"/><circle cx="48" cy="26" r="3" fill="#fbbf24"/>';
    } else if (themeKey === 'guard') {
      cap = '<path d="M24 31 Q48 14 72 31 L71 37 Q48 30 25 37 Z" fill="#0f172a"/><rect x="25" y="34" width="46" height="5" rx="2" fill="#38bdf8"/><polygon points="48,22 50,27 46,27" fill="#fbbf24"/>';
    }
    if (gender === 'female') {
      return '<svg viewBox="0 0 96 96" class="idc-avatar-svg" aria-hidden="true">' +
        '<rect width="96" height="96" rx="16" fill="#eff6ff"/>' +
        '<circle cx="48" cy="40" r="24" fill="#1e293b"/>' +
        '<path d="M24 42 Q22 68 32 76 L64 76 Q74 68 72 42 Z" fill="#1e293b"/>' +
        '<path d="M18 96 Q20 71 48 70 Q76 71 78 96 Z" fill="' + shirt + '"/>' +
        '<path d="M36 70 Q48 84 60 70" fill="none" stroke="' + trim + '" stroke-width="3.5" stroke-linecap="round"/>' +
        '<rect x="42" y="59" width="12" height="14" rx="5" fill="#e8b891"/>' +
        '<ellipse cx="48" cy="44" rx="17" ry="19" fill="#f0c59e"/>' +
        '<path d="M31 41 Q35 23 48 25 Q61 23 65 41 Q58 31 48 33 Q38 31 31 41 Z" fill="#1e293b"/>' +
        '<circle cx="48" cy="36" r="1.7" fill="#be123c"/>' +
        '<circle cx="41.5" cy="43.5" r="2.1" fill="#0f172a"/><circle cx="54.5" cy="43.5" r="2.1" fill="#0f172a"/>' +
        '<path d="M42 52 Q48 56.5 54 52" fill="none" stroke="#9f1239" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="30" cy="49" r="2" fill="#fbbf24"/><circle cx="66" cy="49" r="2" fill="#fbbf24"/>' +
        cap +
      '</svg>';
    }
    return '<svg viewBox="0 0 96 96" class="idc-avatar-svg" aria-hidden="true">' +
      '<rect width="96" height="96" rx="16" fill="#eff6ff"/>' +
      '<path d="M16 96 Q18 70 48 69 Q78 70 80 96 Z" fill="' + shirt + '"/>' +
      '<polygon points="48,70 41,78 48,93 55,78" fill="#ffffff"/>' +
      '<polygon points="48,72 45,76 48,89 51,76" fill="' + trim + '"/>' +
      '<rect x="42" y="59" width="12" height="14" rx="5" fill="#dfa97e"/>' +
      '<ellipse cx="48" cy="43" rx="17" ry="19" fill="#eab890"/>' +
      '<path d="M30 40 Q31 20 48 21 Q65 20 66 40 Q61 29 48 30 Q35 29 30 40 Z" fill="#1e293b"/>' +
      '<circle cx="41.5" cy="43" r="2.1" fill="#0f172a"/><circle cx="54.5" cy="43" r="2.1" fill="#0f172a"/>' +
      '<path d="M41.5 52 Q48 56.5 54.5 52" fill="none" stroke="#451a03" stroke-width="2" stroke-linecap="round"/>' +
      cap +
    '</svg>';
  }

  function themeGraphicStrip(theme) {
    if (theme.key === 'driver') {
      return '<div class="idc-theme-art">' + schoolBusSVG('SAFE CAMPUS TRANSPORT') + '</div>';
    }
    if (theme.key === 'guard') {
      return '<div class="idc-theme-art" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:8px;background:#e0f2fe;border-radius:10px;color:#0f172a;font-size:11.5px;font-weight:700;">' + uiIcon('shield', 18) + '<span>24×7 Campus Gate &amp; Safety Duty</span></div>';
    }
    if (theme.key === 'support') {
      return '<div class="idc-theme-art" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:8px;background:#ccfbf1;border-radius:10px;color:#115e59;font-size:11.5px;font-weight:700;">' + uiIcon('bell', 16) + '<span>Campus Operations &amp; Support</span></div>';
    }
    return '';
  }

  function staffIdCardHtml(person, opts) {
    opts = opts || {};
    var roleName = opts.roleName || (opts.kind === 'teacher' ? 'Teacher' : opts.kind === 'driver' ? 'School Driver' : 'Staff Member');
    var theme = detectStaffTheme(roleName, opts.kind);
    var gender = guessGender(person.name, person.gender);
    var staffCode = opts.staffId || 'HK-ID';
    var schoolName = opts.schoolName || 'H.K. Hind Public School';
    var rows = [];
    if (opts.kind === 'teacher') {
      if (person.subject) rows.push(['Subject', person.subject]);
      if (person.classes) rows.push(['Classes', person.classes]);
      if (person.qualification) rows.push(['Qualification', person.qualification]);
    } else if (opts.kind === 'driver') {
      rows.push(['Bus No.', person.vehicle || 'Assigned Bus']);
      rows.push(['Route', person.route || 'School Route']);
    } else {
      if (person.duty) rows.push(['Duty / Shift', person.duty]);
    }
    rows.push(['Phone', person.phone || '—']);
    if (person.bloodGroup) rows.push(['Blood Group', person.bloodGroup]);

    var bars = '';
    for (var b = 0; b < 24; b++) {
      var w = ((b * 7 + staffCode.length) % 3) + 1;
      bars += '<span style="display:inline-block;width:' + w + 'px;height:18px;background:#072754;opacity:' + (b % 4 === 0 ? 0.95 : 0.72) + ';margin-right:1.5px;"></span>';
    }

    return (
      '<article class="real-idc" style="--idc-c1:' + theme.grad1 + ';--idc-c2:' + theme.grad2 + ';--idc-accent:' + theme.accent + ';--idc-bg:' + theme.bg + ';">' +
        '<div class="real-idc-slot"></div>' +
        '<div class="real-idc-top">' +
          '<div class="real-idc-logo">' + logoSVG({ compact: true }) + '</div>' +
          '<div style="min-width:0;flex:1;text-align:left;">' +
            '<div class="real-idc-school">' + esc(schoolName) + '</div>' +
            '<div class="real-idc-sub">Vidhipur · Bisawar · Hathras</div>' +
          '</div>' +
        '</div>' +
        '<div class="real-idc-band">' + esc(theme.label) + '</div>' +
        '<div class="real-idc-body">' +
          '<div class="real-idc-avatar-wrap">' + staffAvatarSVG(gender, theme.key) + '</div>' +
          '<h3 class="real-idc-name">' + esc(person.name || 'Staff Member') + '</h3>' +
          '<div class="real-idc-role">' + esc(roleName) + ' · ID ' + esc(staffCode) + '</div>' +
          '<div class="real-idc-details">' +
            rows.map(function (r) {
              return '<div class="real-idc-row"><span>' + esc(r[0]) + '</span><strong>' + esc(r[1]) + '</strong></div>';
            }).join('') +
          '</div>' +
          themeGraphicStrip(theme) +
          '<div class="real-idc-foot">' +
            '<div style="display:flex;align-items:center;">' + bars + '</div>' +
            '<div style="text-align:right;font-size:9px;line-height:1.25;color:#475569;"><strong style="display:block;color:#072754;">Principal Office</strong>Session 2027-28</div>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function downloadIdCardPng(person, opts) {
    opts = opts || {};
    var roleName = opts.roleName || (opts.kind === 'teacher' ? 'Teacher' : opts.kind === 'driver' ? 'School Driver' : 'Staff Member');
    var theme = detectStaffTheme(roleName, opts.kind);
    var gender = guessGender(person.name, person.gender);
    var staffCode = opts.staffId || 'HK-ID';
    var schoolName = opts.schoolName || 'H.K. Hind Public School';

    var W = 680, H = 1060;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d');

    function roundRect(x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    // White rounded card base
    roundRect(14, 14, W - 28, H - 28, 36);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = theme.accent; ctx.stroke();

    // Header band
    ctx.save();
    roundRect(14, 14, W - 28, 224, 36); ctx.clip();
    var grad = ctx.createLinearGradient(0, 0, W, 238);
    grad.addColorStop(0, theme.grad1); grad.addColorStop(1, theme.grad2);
    ctx.fillStyle = grad; ctx.fillRect(14, 14, W - 28, 224);
    ctx.restore();

    // Lanyard slot
    roundRect(W / 2 - 48, 34, 96, 18, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();

    // Gold accent stripe
    ctx.fillStyle = theme.accent; ctx.fillRect(14, 232, W - 28, 12);

    // Role band
    ctx.fillStyle = theme.bg; ctx.fillRect(14, 244, W - 28, 54);
    ctx.fillStyle = theme.primary; ctx.font = '700 22px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(theme.label.toUpperCase(), W / 2, 279);

    // Draw school header text
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
    ctx.font = '700 34px Georgia, serif'; ctx.fillText(schoolName, 178, 134);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('Vidhipur · Bisawar · Hathras (U.P.)', 178, 168);

    // Helper to convert inline SVG -> Image on Canvas
    function loadSvgImg(svgStr) {
      return new Promise(function (resolve) {
        var img = new Image();
        var blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
        img.src = url;
      });
    }

    var logoRaw = logoSVG({ compact: true }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="100" ');
    var avRaw = staffAvatarSVG(gender, theme.key).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="210" height="210" ');

    return Promise.all([loadSvgImg(logoRaw), loadSvgImg(avRaw)]).then(function (imgs) {
      // Logo badge
      roundRect(44, 84, 114, 114, 24);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      if (imgs[0]) ctx.drawImage(imgs[0], 50, 92, 102, 96);

      // Avatar frame
      roundRect(W / 2 - 110, 322, 220, 220, 36);
      ctx.fillStyle = '#eff6ff'; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = theme.accent; ctx.stroke();
      if (imgs[1]) {
        ctx.save(); roundRect(W / 2 - 106, 326, 212, 212, 32); ctx.clip();
        ctx.drawImage(imgs[1], W / 2 - 106, 326, 212, 212);
        ctx.restore();
      }

      // Name & Role
      ctx.textAlign = 'center'; ctx.fillStyle = '#072754';
      ctx.font = '700 40px Georgia, serif'; ctx.fillText(person.name || 'Staff Member', W / 2, 598);
      ctx.fillStyle = '#1d4ed8'; ctx.font = '700 22px system-ui, sans-serif';
      ctx.fillText(roleName + '  ·  ID ' + staffCode, W / 2, 636);

      // Details table
      var rows = [];
      if (opts.kind === 'teacher') {
        if (person.subject) rows.push(['Subject', person.subject]);
        if (person.classes) rows.push(['Classes', person.classes]);
        if (person.qualification) rows.push(['Qualification', person.qualification]);
      } else if (opts.kind === 'driver') {
        rows.push(['Bus No.', person.vehicle || 'Assigned Bus']);
        rows.push(['Route', person.route || 'School Route']);
      } else if (person.duty) {
        rows.push(['Duty / Shift', person.duty]);
      }
      rows.push(['Phone', person.phone || '—']);
      if (person.bloodGroup) rows.push(['Blood Group', person.bloodGroup]);

      var ry = 682;
      rows.slice(0, 5).forEach(function (r) {
        roundRect(56, ry, W - 112, 48, 12);
        ctx.fillStyle = '#f8fafc'; ctx.fill();
        ctx.textAlign = 'left'; ctx.fillStyle = '#64748b'; ctx.font = '600 18px system-ui, sans-serif';
        ctx.fillText(r[0], 78, ry + 31);
        ctx.textAlign = 'right'; ctx.fillStyle = '#072754'; ctx.font = '700 20px system-ui, sans-serif';
        ctx.fillText(String(r[1]).slice(0, 26), W - 78, ry + 31);
        ry += 58;
      });

      // Barcode & Footer
      var bx = 56;
      for (var i = 0; i < 38; i++) {
        var bw = ((i * 7 + staffCode.length) % 3) + 2;
        ctx.fillStyle = '#072754'; ctx.fillRect(bx, H - 96, bw, 42);
        bx += bw + 3;
      }
      ctx.textAlign = 'right'; ctx.fillStyle = '#072754'; ctx.font = '700 19px system-ui, sans-serif';
      ctx.fillText('Principal Office', W - 56, H - 74);
      ctx.fillStyle = '#64748b'; ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText('Session 2027-28 · Official ID Card', W - 56, H - 52);

      var a = document.createElement('a');
      a.download = 'HK-Hind-ID-' + String(staffCode).replace(/[^a-zA-Z0-9_-]/g, '') + '.png';
      a.href = c.toDataURL('image/png');
      document.body.appendChild(a); a.click(); a.remove();
      toast('ID Card downloaded!', 'ok');
    });
  }

  /* ── Interactive Single-Month 3D Flip Calendar with Sound & Festival Art ── */
  function renderFlipCalendar(container, opts) {
    if (!container) return;
    opts = opts || {};
    var entries = opts.entries || [];
    var allowDelete = !!opts.allowDelete;
    var onDelete = opts.onDelete || function () {};

    var months = [];
    for (var i = 0; i < 12; i++) {
      months.push({ m: (3 + i) % 12, y: i < 9 ? 2027 : 2028 });
    }
    var now = new Date();
    var defaultIdx = 0;
    for (var j = 0; j < months.length; j++) {
      if (months[j].y === now.getFullYear() && months[j].m === now.getMonth()) defaultIdx = j;
    }
    var idx = typeof opts.initialIndex === 'number' ? opts.initialIndex : defaultIdx;
    var byDate = {};
    entries.forEach(function (ev) {
      if (!byDate[ev.date]) byDate[ev.date] = [];
      byDate[ev.date].push(ev);
    });

    function buildMonthHtml(mIdx) {
      var mo = months[mIdx];
      var firstDow = new Date(mo.y, mo.m, 1).getDay();
      var daysCount = new Date(mo.y, mo.m + 1, 0).getDate();
      var prefix = mo.y + '-' + pad(mo.m + 1) + '-';
      var todayStr = todayISO();
      var cells = [];
      var monthEvents = [];
      var seen = {};

      for (var b = 0; b < firstDow; b++) cells.push('<div class="fcal-box empty"></div>');
      for (var d = 1; d <= daysCount; d++) {
        var iso = prefix + pad(d);
        var evs = byDate[iso] || [];
        var isSun = new Date(mo.y, mo.m, d).getDay() === 0;
        var isToday = iso === todayStr;
        var evType = evs.length ? evs[0].type : '';
        var cls = 'fcal-box' + (evType ? ' ' + evType : isSun ? ' sun' : '') + (isToday ? ' is-today' : '');
        var shortLabel = evs.length ? evs[0].name : (isSun ? 'Sunday' : '');
        var art = evs.length ? festivalGraphic(evs[0].name, evs[0].type, 'fcal-art') : '';
        cells.push(
          '<div class="' + cls + '" title="' + esc(shortLabel || fmtDate(iso)) + '">' +
            '<div class="fcal-num-row"><span class="fcal-num tabular-nums">' + d + '</span>' + (isToday ? '<span class="fcal-today-tag">Today</span>' : '') + '</div>' +
            (art ? '<div class="fcal-art-wrap">' + art + '</div>' : '') +
            (evs.length ? '<div class="fcal-ev-name">' + esc(evs[0].name) + '</div>' : (isSun ? '<div class="fcal-sun-lbl">Off</div>' : '')) +
          '</div>'
        );
        evs.forEach(function (ev) {
          var key = ev.name + '|' + ev.type;
          if (ev.type === 'exam' && seen[key]) return;
          seen[key] = true; monthEvents.push(ev);
        });
      }

      var festStrip = monthEvents.length
        ? '<div class="fcal-fest-grid">' + monthEvents.map(function (ev) {
            return '<div class="fcal-fest-card ' + esc(ev.type) + '">' +
              festivalGraphic(ev.name, ev.type, 'fcal-fest-svg') +
              '<div style="min-width:0;flex:1;">' +
                '<div style="font-weight:700;font-size:13.5px;line-height:1.2;">' + esc(ev.name) + '</div>' +
                '<div style="font-size:11.5px;opacity:0.74;margin-top:2px;">' + fmtDate(ev.date) + ' · ' + esc(ev.type) + '</div>' +
              '</div>' +
              (allowDelete && ev.id ? '<button type="button" class="fcal-del" data-dca="' + esc(ev.id) + '" title="Remove">×</button>' : '') +
            '</div>';
          }).join('') + '</div>'
        : '<div class="empty-state" style="padding:18px;">No holidays or exams scheduled in ' + MONS_FULL[mo.m] + ' ' + mo.y + '.</div>';

      return (
        '<div class="fcal-sheet-head">' +
          '<div class="fcal-ring-row" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></div>' +
          '<div class="fcal-month-row">' +
            '<div>' +
              '<div class="fcal-year-tag">' + mo.y + ' · Academic Session</div>' +
              '<h3 class="fcal-month-name">' + MONS_FULL[mo.m] + '</h3>' +
            '</div>' +
            '<div class="fcal-event-count">' + monthEvents.length + ' Highlight' + (monthEvents.length === 1 ? '' : 's') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="fcal-dow"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>' +
        '<div class="fcal-grid">' + cells.join('') + '</div>' +
        '<div class="fcal-fest-wrap">' +
          '<div class="fcal-fest-title">Festivals, Holidays &amp; Events</div>' +
          festStrip +
        '</div>'
      );
    }

    function drawShell(dir) {
      var prevSheet = container.querySelector('.fcal-page');
      if (!prevSheet) {
        container.innerHTML =
          '<div class="fcal-shell">' +
            '<div class="fcal-nav">' +
              '<button type="button" class="fcal-nav-btn" id="fcal-prev">‹ Prev Month</button>' +
              '<div class="fcal-pills" id="fcal-pills">' + months.map(function (mo, i) {
                return '<button type="button" class="fcal-pill' + (i === idx ? ' active' : '') + '" data-fm="' + i + '">' + MONS[mo.m] + '</button>';
              }).join('') + '</div>' +
              '<button type="button" class="fcal-nav-btn" id="fcal-next">Next Month ›</button>' +
            '</div>' +
            '<div class="fcal-stage"><div class="fcal-page">' + buildMonthHtml(idx) + '</div></div>' +
          '</div>';
      } else {
        var stage = container.querySelector('.fcal-stage');
        var nextSheet = document.createElement('div');
        nextSheet.className = 'fcal-page ' + (dir < 0 ? 'flip-in-prev' : 'flip-in-next');
        nextSheet.innerHTML = buildMonthHtml(idx);
        prevSheet.classList.add(dir < 0 ? 'flip-out-prev' : 'flip-out-next');
        stage.appendChild(nextSheet);
        setTimeout(function () { if (prevSheet.parentNode) prevSheet.remove(); nextSheet.classList.remove('flip-in-next', 'flip-in-prev'); }, 520);
        container.querySelectorAll('.fcal-pill').forEach(function (pl, i) {
          pl.classList.toggle('active', i === idx);
        });
      }

      var curP = container.querySelector('#fcal-pills .active');
      if (curP && curP.scrollIntoView) { try { curP.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch (e) {} }

      container.querySelector('#fcal-prev').onclick = function () {
        playPageFlip();
        idx = (idx - 1 + 12) % 12;
        if (opts.onMonthChange) opts.onMonthChange(idx);
        drawShell(-1);
      };
      container.querySelector('#fcal-next').onclick = function () {
        playPageFlip();
        idx = (idx + 1) % 12;
        if (opts.onMonthChange) opts.onMonthChange(idx);
        drawShell(1);
      };
      container.querySelectorAll('[data-fm]').forEach(function (btn) {
        btn.onclick = function () {
          var nextIdx = Number(btn.getAttribute('data-fm'));
          if (nextIdx === idx) return;
          var d = nextIdx > idx ? 1 : -1;
          playPageFlip();
          idx = nextIdx;
          if (opts.onMonthChange) opts.onMonthChange(idx);
          drawShell(d);
        };
      });
      container.querySelectorAll('[data-dca]').forEach(function (btn) {
        btn.onclick = function () { onDelete(btn.getAttribute('data-dca')); };
      });
    }

    drawShell(0);
  }

  global.HK = {
    MONS: MONS, MONS_FULL: MONS_FULL, DOW: DOW, ADMIN_NAV: ADMIN_NAV,
    pad: pad, uid: uid, esc: esc, todayISO: todayISO, addDaysISO: addDaysISO,
    datesInRange: datesInRange, fmtDate: fmtDate, fmtDayLabel: fmtDayLabel, isSundayISO: isSundayISO,
    timeToMin: timeToMin, inr: inr, clsLabel: clsLabel, initials: initials,
    whatsappUrl: whatsappUrl, parseChaptersText: parseChaptersText,
    isDateInRange: isDateInRange, getApprovedLeave: getApprovedLeave,
    getSession: getSession, saveSession: saveSession, clearSession: clearSession, clearAdminSession: clearAdminSession, requireAdmin: requireAdmin,
    getClockState: getClockState, isSoundEnabled: isSoundEnabled, setSoundEnabled: setSoundEnabled,
    playBell: playBell, playChalk: playChalk, playDoorChime: playDoorChime, playSuccess: playSuccess, playPageFlip: playPageFlip,
    logoSVG: logoSVG, schoolBusSVG: schoolBusSVG, festivalGraphic: festivalGraphic, initSky: initSky,
    renderHeader: renderHeader, updateHeaderBrand: updateHeaderBrand,
    updateClockUI: updateClockUI, setSyncBadge: setSyncBadge,
    mountAdminChrome: mountAdminChrome, navigateWithWalkthrough: navigateWithWalkthrough,
    toast: toast, compressImage: compressImage,
    setBtnLoading: setBtnLoading, initGlideTabs: initGlideTabs,
    searchExpandHtml: searchExpandHtml, bindSearchExpand: bindSearchExpand, uiIcon: uiIcon,
    guessGender: guessGender, detectStaffTheme: detectStaffTheme, staffAvatarSVG: staffAvatarSVG,
    staffIdCardHtml: staffIdCardHtml, downloadIdCardPng: downloadIdCardPng,
    renderFlipCalendar: renderFlipCalendar,
  };
})(window);
