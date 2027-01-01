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
      // Admin ALWAYS uses sessionStorage only (never auto-login across visits)
      if (session && session.role === 'admin') {
        localStorage.removeItem(SESSION_KEY);
      } else if (remember) {
        localStorage.setItem(SESSION_KEY, val);
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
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
    try {
      var lRaw = localStorage.getItem(SESSION_KEY);
      if (lRaw && JSON.parse(lRaw).role === 'admin') localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }
  function requireAdmin() {
    var s = null;
    try {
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
  function festivalGraphic(name, type) {
    var n = String(name || '').toLowerCase();
    if (n.indexOf('diwali') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#fff7ed" stroke="#f59e0b" stroke-width="1.5"/><path d="M18 6 C21 11 22 14 18 17 C14 14 15 11 18 6 Z" fill="#f97316"/><path d="M18 9 C19.5 12 20 13.5 18 15.5 C16 13.5 16.5 12 18 9 Z" fill="#fde047"/><path d="M8 20 Q18 29 28 20 L25 26 Q18 30 11 26 Z" fill="#b45309"/><ellipse cx="18" cy="20" rx="10" ry="3.2" fill="#d97706"/></svg>';
    }
    if (n.indexOf('holi') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#fdf2f8" stroke="#ec4899" stroke-width="1.5"/><circle cx="13" cy="15" r="5" fill="#ec4899" opacity="0.88"/><circle cx="22" cy="14" r="5" fill="#06b6d4" opacity="0.85"/><circle cx="18" cy="22" r="5.5" fill="#eab308" opacity="0.88"/><circle cx="23" cy="22" r="3" fill="#8b5cf6" opacity="0.85"/></svg>';
    }
    if (n.indexOf('independence') !== -1 || n.indexOf('republic') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#f0f9ff" stroke="#1d4ed8" stroke-width="1.5"/><rect x="10" y="9" width="2" height="19" rx="1" fill="#475569"/><rect x="12" y="10" width="16" height="4" fill="#ff9933"/><rect x="12" y="14" width="16" height="4" fill="#ffffff"/><circle cx="20" cy="16" r="1.4" fill="none" stroke="#072754" stroke-width="0.9"/><rect x="12" y="18" width="16" height="4" fill="#138808"/></svg>';
    }
    if (n.indexOf('christmas') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/><polygon points="18,6 26,18 10,18" fill="#16a34a"/><polygon points="18,12 28,25 8,25" fill="#15803d"/><rect x="16" y="25" width="4" height="5" fill="#78350f"/><circle cx="18" cy="6" r="2.2" fill="#facc15"/><circle cx="14" cy="21" r="1.4" fill="#ef4444"/><circle cx="22" cy="20" r="1.4" fill="#fbbf24"/></svg>';
    }
    if (n.indexOf('eid') !== -1 || n.indexOf('id-ul') !== -1 || n.indexOf('muharram') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#f0fdf4" stroke="#0f766e" stroke-width="1.5"/><path d="M21 9 A9 9 0 1 0 21 27 A7 7 0 1 1 21 9 Z" fill="#0f766e"/><polygon points="24,13 25,15.5 27.5,15.5 25.5,17 26.3,19.5 24,18 21.7,19.5 22.5,17 20.5,15.5 23,15.5" fill="#f59e0b"/></svg>';
    }
    if (n.indexOf('raksha') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#fef2f2" stroke="#e11d48" stroke-width="1.5"/><line x1="6" y1="18" x2="30" y2="18" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="18" r="5.5" fill="#e11d48" stroke="#fde047" stroke-width="2"/><circle cx="18" cy="18" r="2" fill="#fef08a"/></svg>';
    }
    if (n.indexOf('janmashtami') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#eef2ff" stroke="#4338ca" stroke-width="1.5"/><ellipse cx="18" cy="15" rx="7" ry="10" fill="#0d9488" transform="rotate(-18 18 15)"/><ellipse cx="18" cy="14" rx="4" ry="6" fill="#2563eb" transform="rotate(-18 18 14)"/><circle cx="18" cy="14" r="2" fill="#fde047"/></svg>';
    }
    if (n.indexOf('dussehra') !== -1 || n.indexOf('ram navami') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#fffbeb" stroke="#d97706" stroke-width="1.5"/><path d="M12 27 Q25 18 12 9" fill="none" stroke="#b45309" stroke-width="2.6" stroke-linecap="round"/><line x1="12" y1="9" x2="12" y2="27" stroke="#92400e" stroke-width="1.2"/><line x1="9" y1="18" x2="27" y2="18" stroke="#dc2626" stroke-width="2.2"/><polygon points="28,18 24,15.5 24,20.5" fill="#dc2626"/></svg>';
    }
    if (n.indexOf('gandhi') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/><circle cx="12.5" cy="18" r="4.5" fill="none" stroke="#0f172a" stroke-width="1.8"/><circle cx="23.5" cy="18" r="4.5" fill="none" stroke="#0f172a" stroke-width="1.8"/><line x1="17" y1="18" x2="19" y2="18" stroke="#0f172a" stroke-width="1.8"/></svg>';
    }
    if (n.indexOf('summer') !== -1 || n.indexOf('makar') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#fefce8" stroke="#eab308" stroke-width="1.5"/><circle cx="18" cy="18" r="6" fill="#f59e0b"/><g stroke="#f59e0b" stroke-width="2" stroke-linecap="round"><line x1="18" y1="7" x2="18" y2="10"/><line x1="18" y1="26" x2="18" y2="29"/><line x1="7" y1="18" x2="10" y2="18"/><line x1="26" y1="18" x2="29" y2="18"/><line x1="10.2" y1="10.2" x2="12.4" y2="12.4"/><line x1="23.6" y1="23.6" x2="25.8" y2="25.8"/><line x1="25.8" y1="10.2" x2="23.6" y2="12.4"/><line x1="12.4" y1="23.6" x2="10.2" y2="25.8"/></g></svg>';
    }
    if (n.indexOf('winter') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#eff6ff" stroke="#3b82f6" stroke-width="1.5"/><g stroke="#2563eb" stroke-width="2" stroke-linecap="round"><line x1="18" y1="8" x2="18" y2="28"/><line x1="9" y1="13" x2="27" y2="23"/><line x1="27" y1="13" x2="9" y2="23"/></g></svg>';
    }
    if (n.indexOf('saraswati') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#fefce8" stroke="#ca8a04" stroke-width="1.5"/><path d="M9 22 Q14 14 18 20 Q22 14 27 22 Q22 25 18 23 Q14 25 9 22 Z" fill="#fef08a" stroke="#b45309" stroke-width="1.5"/><circle cx="18" cy="12" r="3" fill="#f59e0b"/></svg>';
    }
    if (n.indexOf('shivaratri') !== -1) {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#f5f3ff" stroke="#7c3aed" stroke-width="1.5"/><path d="M18 8 L18 28 M12 11 Q12 19 18 19 Q24 19 24 11" fill="none" stroke="#6d28d9" stroke-width="2.2" stroke-linecap="round"/></svg>';
    }
    if (type === 'exam') {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#fff1f2" stroke="#be123c" stroke-width="1.5"/><rect x="11" y="9" width="14" height="18" rx="2" fill="#fff" stroke="#be123c" stroke-width="1.8"/><line x1="14" y1="14" x2="22" y2="14" stroke="#be123c" stroke-width="1.6"/><line x1="14" y1="18" x2="22" y2="18" stroke="#be123c" stroke-width="1.6"/><line x1="14" y1="22" x2="19" y2="22" stroke="#be123c" stroke-width="1.6"/></svg>';
    }
    if (type === 'function' || type === 'event') {
      return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><polygon points="18,8 21,15 28,15.5 22.5,20 24.3,27 18,23 11.7,27 13.5,20 8,15.5 15,15" fill="#f59e0b" stroke="#072754" stroke-width="1"/></svg>';
    }
    return '<svg viewBox="0 0 36 36" class="fest-svg"><circle cx="18" cy="18" r="17" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/><circle cx="18" cy="18" r="7" fill="#10b981"/><path d="M14.5 18 L17 20.5 L21.5 15.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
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
      trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    };
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;">' + (p[name] || '') + '</svg>';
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
    playBell: playBell, playChalk: playChalk, playDoorChime: playDoorChime, playSuccess: playSuccess,
    logoSVG: logoSVG, schoolBusSVG: schoolBusSVG, festivalGraphic: festivalGraphic, initSky: initSky,
    renderHeader: renderHeader, updateHeaderBrand: updateHeaderBrand,
    updateClockUI: updateClockUI, setSyncBadge: setSyncBadge,
    mountAdminChrome: mountAdminChrome, navigateWithWalkthrough: navigateWithWalkthrough,
    toast: toast, compressImage: compressImage,
    setBtnLoading: setBtnLoading, initGlideTabs: initGlideTabs,
    searchExpandHtml: searchExpandHtml, bindSearchExpand: bindSearchExpand, uiIcon: uiIcon,
  };
})(window);
