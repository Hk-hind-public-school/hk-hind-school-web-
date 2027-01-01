/* H.K. Hind Public School — Multi-Page Admin Console Controller (Pure JS) */
(function () {
  'use strict';

  var session = HK.requireAdmin();
  if (!session) return;

  var page = document.body.getAttribute('data-page') || 'admin';
  var cached = HK_DB.getCachedDB();
  var db = cached || HK_DB.createEmptyDB();
  var state = {
    attDate: HK.todayISO(),
    attCat: 'students',
    attCls: '', // '' = class cards grid, 'Nursery'/'1'.. = blackboard class register
    diaryDate: HK.todayISO(),
    diaryCls: '', // '' = class cards grid, '1'.. = class diary editor
    stCls: '', // '' = class cards grid, '1'.. = class students list
    stSearch: '',
    examTab: 'fa1',
    sylCls: '1',
    sylSubj: 'Hindi',
    revealedCreds: {},
    editStudentId: null,
  };

  var viewKey = '';
  var busyActions = {};

  function cacheNow() {
    if (HK_DB.setCachedDB) HK_DB.setCachedDB(db, true);
    else { try { localStorage.setItem('hk_school_cache_v2', JSON.stringify(db)); } catch (e) {} }
  }

  function save(slices, msg, btn, loadingTxt) {
    cacheNow();
    if (btn) HK.setBtnLoading(btn, true, loadingTxt || 'Saving…');
    return HK_DB.patchSlices(slices, db).then(function (status) {
      if (btn) HK.setBtnLoading(btn, false);
      if (status === 'live') { if (msg) HK.toast(msg, 'ok'); }
      else HK.toast('Could not save right now. Check connection.', 'err');
      return status;
    });
  }

  function saveAttCell(pathParts, val) {
    cacheNow();
    HK_DB.putPath(pathParts, val, db).then(function (status) {
      if (status !== 'live') HK.toast('Could not save attendance. Check connection.', 'err');
    });
  }

  function ensureDay(date) {
    if (!db.att[date]) db.att[date] = { students: {}, teachers: {}, drivers: {}, custom: {} };
    if (!db.att[date].students) db.att[date].students = {};
    if (!db.att[date].teachers) db.att[date].teachers = {};
    if (!db.att[date].drivers) db.att[date].drivers = {};
    if (!db.att[date].custom) db.att[date].custom = {};
    return db.att[date];
  }

  function getDiaryPhotosForClass(date, cls) {
    var m = (db.diaryPhotos && db.diaryPhotos[date] && db.diaryPhotos[date][cls]) || {};
    return Object.keys(m).map(function (id) { return m[id]; }).filter(Boolean)
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }

  function getDiaryNote(date, cls) {
    var key = date + '__' + cls;
    var v = db.diaryMeta && db.diaryMeta[key];
    return typeof v === 'string' ? v : '';
  }

  function isDiaryDone(date, cls) {
    var key1 = date + '__' + cls;
    var key2 = date + '|' + cls;
    var photos = getDiaryPhotosForClass(date, cls).length;
    var note = getDiaryNote(date, cls).trim();
    return photos > 0 || note.length > 0 || !!(db.diarySent && (db.diarySent[key1] || db.diarySent[key2]));
  }

  function getDiaryCount(date, cls) {
    return getDiaryPhotosForClass(date, cls).length;
  }

  function buckets(list, map, checkLeave, today) {
    var P = [], H = [], A = [], L = [], U = [];
    (list || []).forEach(function (p) {
      var m = (map || {})[p.id];
      var onLeave = checkLeave && HK.getApprovedLeave(db, p.id, today);
      if (onLeave || m === 'L') L.push(p.name);
      else if (m === 'P') P.push(p.name);
      else if (m === 'H') H.push(p.name);
      else if (m === 'A') A.push(p.name);
      else U.push(p.name);
    });
    return { P: P, H: H, A: A, L: L, U: U };
  }

  function statusLineHtml(label, names, color) {
    return '<div class="status-line">' +
      '<span class="status-lbl" style="color:' + color + ';">' + label + ' (' + names.length + ')</span>' +
      '<span class="status-val">' + (names.length ? HK.esc(names.join(', ')) : '—') + '</span>' +
    '</div>';
  }

  function dateStepperHtml(idPrefix, val) {
    return '<div class="date-stepper">' +
      '<button type="button" class="date-step-btn" id="' + idPrefix + '-prev" title="Previous day" aria-label="Previous day">‹</button>' +
      '<input id="' + idPrefix + '-input" type="date" class="input" value="' + HK.esc(val) + '"/>' +
      '<button type="button" class="date-step-btn" id="' + idPrefix + '-next" title="Next day" aria-label="Next day">›</button>' +
    '</div>';
  }

  function bindDateStepper(idPrefix, currentVal, onChange) {
    var prev = document.getElementById(idPrefix + '-prev');
    var next = document.getElementById(idPrefix + '-next');
    var inp = document.getElementById(idPrefix + '-input');
    if (prev) prev.onclick = function () { onChange(HK.addDaysISO(currentVal, -1)); };
    if (next) next.onclick = function () { onChange(HK.addDaysISO(currentVal, 1)); };
    if (inp) inp.onchange = function () { onChange(this.value || HK.todayISO()); };
  }

  function confirmModal(title, message, confirmLabel, onConfirm) {
    var root = document.getElementById('admin-modal-root');
    root.innerHTML =
      '<div class="modal-backdrop" id="cf-modal">' +
        '<div class="modal-box space-y-4">' +
          '<h3 class="font-display" style="margin:0;font-size:21px;">' + HK.esc(title) + '</h3>' +
          '<p style="margin:0;font-size:13.5px;color:#475569;line-height:1.5;">' + HK.esc(message) + '</p>' +
          '<div class="flex-row" style="justify-content:flex-end;">' +
            '<button type="button" class="btn btn-ghost" id="cf-cancel">Cancel</button>' +
            '<button type="button" class="btn btn-danger" id="cf-ok">' + HK.esc(confirmLabel || 'Delete') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.getElementById('cf-cancel').onclick = function () { root.innerHTML = ''; };
    document.getElementById('cf-modal').onclick = function (e) { if (e.target.id === 'cf-modal') root.innerHTML = ''; };
    document.getElementById('cf-ok').onclick = function () { root.innerHTML = ''; onConfirm(); };
  }

  function openAddRoleModal() {
    var root = document.getElementById('admin-modal-root');
    var chosen = HK_DB.ROLE_COLORS[db.staffRoles.length % HK_DB.ROLE_COLORS.length];
    root.innerHTML =
      '<div class="modal-backdrop" id="role-modal">' +
        '<div class="modal-box space-y-4">' +
          '<div>' +
            '<h3 class="font-display" style="margin:0;font-size:22px;">Add New Staff Role</h3>' +
            '<p style="margin:4px 0 0;font-size:12.5px;color:#475569;">Automatically creates a card on Principal Dashboard, Attendance tab &amp; Door on User Portal.</p>' +
          '</div>' +
          '<form id="modal-role-form" class="space-y-3">' +
            '<div class="field"><label>Role Name</label><input id="mr-name" class="input" required placeholder="e.g. Peon, Guard, Maid, Clerk"/></div>' +
            '<div><div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#475569;margin-bottom:6px;">Door Color</div>' +
              '<div class="flex-row">' + HK_DB.ROLE_COLORS.map(function (c) {
                return '<button type="button" data-mc="' + c + '" style="width:30px;height:30px;border-radius:9999px;background:' + c + ';border:' + (c === chosen ? '3px solid #072754' : '2px solid #fff') + ';cursor:pointer;"></button>';
              }).join('') + '</div></div>' +
            '<div style="padding:11px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;" class="space-y-2">' +
              '<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;"><input id="mr-att" type="checkbox" style="width:16px;height:16px;accent-color:#072754;"/> Allow marking student attendance</label>' +
              '<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;"><input id="mr-diary" type="checkbox" style="width:16px;height:16px;accent-color:#072754;"/> Allow uploading class diary photos</label>' +
            '</div>' +
            '<div class="flex-row" style="justify-content:flex-end;">' +
              '<button type="button" class="btn btn-ghost" id="mr-cancel">Cancel</button>' +
              '<button type="submit" class="btn btn-primary">Create Role &amp; Door →</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</div>';

    root.querySelectorAll('[data-mc]').forEach(function (b) {
      b.onclick = function () {
        chosen = b.getAttribute('data-mc');
        root.querySelectorAll('[data-mc]').forEach(function (x) {
          x.style.border = x === b ? '3px solid #072754' : '2px solid #fff';
        });
      };
    });
    document.getElementById('mr-cancel').onclick = function () { root.innerHTML = ''; };
    document.getElementById('role-modal').onclick = function (e) { if (e.target.id === 'role-modal') root.innerHTML = ''; };
    document.getElementById('modal-role-form').onsubmit = function (e) {
      e.preventDefault();
      var nm = document.getElementById('mr-name').value.trim();
      if (!nm) return;
      var rid = nm.toLowerCase().replace(/[^a-z0-9]+/g, '_') || HK.uid('role');
      if (db.staffRoles.some(function (r) { return r.name.toLowerCase() === nm.toLowerCase(); })) {
        return HK.toast('Role "' + nm + '" already exists', 'err');
      }
      db.staffRoles.push({
        id: rid, name: nm, color: chosen,
        canMarkStudents: document.getElementById('mr-att').checked,
        canUploadDiary: document.getElementById('mr-diary').checked,
        createdAt: new Date().toISOString(),
      });
      root.innerHTML = '';
      save({ staffRoles: db.staffRoles }, 'Added "' + nm + '" role!').then(renderPage);
    };
  }

  function heroBanner(kicker, title, sub, btnHtml) {
    var curKey = page + '|' + (state.attCls || '') + '|' + (state.diaryCls || '') + '|' + (state.stCls || '');
    var anim = curKey !== viewKey ? ' animate-fade-up' : '';
    viewKey = curKey;
    return '<section class="hero-banner glass-navy' + anim + '">' +
      '<div style="min-width:0;flex:1 1 240px;">' +
        '<div class="hb-kicker">' + HK.esc(kicker) + '</div>' +
        '<h1 class="hb-title">' + HK.esc(title) + '</h1>' +
        (sub ? '<p class="hb-sub">' + HK.esc(sub) + '</p>' : '') +
      '</div>' +
      (btnHtml ? '<div class="flex-row no-print">' + btnHtml + '</div>' : '') +
    '</section>';
  }

  function openPhotoModal(src, title) {
    var root = document.getElementById('admin-modal-root');
    root.innerHTML =
      '<div class="modal-backdrop" id="ph-modal"><div class="modal-box" style="max-width:680px;">' +
        '<div class="flex-row" style="justify-content:space-between;margin-bottom:10px;"><strong>' + HK.esc(title) + '</strong><button type="button" id="ph-close" class="btn btn-ghost btn-sm">Close</button></div>' +
        '<img src="' + HK.esc(src) + '" alt="' + HK.esc(title) + '" style="width:100%;max-height:72vh;object-fit:contain;border-radius:12px;"/>' +
      '</div></div>';
    document.getElementById('ph-close').onclick = function () { root.innerHTML = ''; };
    document.getElementById('ph-modal').onclick = function (e) { if (e.target.id === 'ph-modal') root.innerHTML = ''; };
  }

  function dynamicRoleKpisHtml(day) {
    return (db.staffRoles || []).map(function (r) {
      var mem = db.customStaff.filter(function (m) { return m.roleId === r.id && m.active !== false; });
      var rAtt = (day.custom && day.custom[r.id]) || {};
      var pres = mem.filter(function (m) {
        return !HK.getApprovedLeave(db, m.id, HK.todayISO()) && (rAtt[m.id] === 'P' || rAtt[m.id] === 'H');
      }).length;
      return '<a href="./staff.html" class="kpi-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">' +
          '<span class="kpi-label">' + HK.esc(r.name) + '</span>' +
          '<span style="width:10px;height:10px;border-radius:99px;background:' + HK.esc(r.color || '#0f766e') + ';flex-shrink:0;"></span>' +
        '</div>' +
        '<div class="kpi-val">' + mem.length + '</div>' +
        '<div class="kpi-sub">' + pres + ' present today</div>' +
      '</a>';
    }).join('');
  }

  /* =========================================================
     1. ADMIN HUB (admin.html) — Principal Doors Gallery
     ========================================================= */
  function renderAdminHub(el) {
    var st = HK.getClockState(db.settings);
    var today = HK.todayISO();
    var day = ensureDay(today);
    var activeT = db.teachers.filter(function (t) { return t.active !== false; });
    var activeD = db.drivers.filter(function (d) { return d.active !== false; });
    var diaryDone = HK_DB.CLASSES.filter(function (c) { return isDiaryDone(today, c); }).length;
    var pendingLv = db.leaves.filter(function (l) { return !l.approved; }).length;

    var tiles = [
      { href: './main.html', icon: '📊', title: 'Main Overview', sub: 'Daily summary, diary board & staff counts', accent: '#1d4ed8', soft: '#dbeafe' },
      { href: './attendance.html', icon: '✅', title: 'Attendance', sub: 'Classes, teachers, drivers & all staff', accent: '#059669', soft: '#d1fae5' },
      { href: './diary.html', icon: '📔', title: 'Class Diary', sub: diaryDone + '/' + HK_DB.CLASSES.length + ' classes done today', accent: '#d97706', soft: '#fef3c7' },
      { href: './students.html', icon: '🎒', title: 'Students', sub: db.students.length + ' enrolled students', accent: '#0369a1', soft: '#e0f2fe' },
      { href: './teachers.html', icon: '👩‍🏫', title: 'Teachers', sub: activeT.length + ' teacher ID cards & calendars', accent: '#7c3aed', soft: '#ede9fe' },
      { href: './staff.html', icon: '🚌', title: 'Drivers & Staff', sub: activeD.length + ' drivers · ' + db.staffRoles.length + ' added roles', accent: '#b45309', soft: '#fde68a' },
      { href: './exams.html', icon: '📝', title: 'Exams', sub: 'FA1–FA4, Half Yearly & Yearly', accent: '#be123c', soft: '#ffe4e6' },
      { href: './syllabus.html', icon: '📚', title: 'Syllabus', sub: 'Chapters progress & bulk paste', accent: '#4338ca', soft: '#e0e7ff' },
      { href: './calendar.html', icon: '📅', title: 'Yearly Calendar', sub: 'Apr 2027 – Mar 2028 festivals', accent: '#047857', soft: '#d1fae5' },
      { href: './leaves.html', icon: '🗓️', title: 'Staff Leaves', sub: pendingLv + ' pending requests', accent: '#c2410c', soft: '#ffedd5' },
      { href: './notices.html', icon: '📢', title: 'Notices', sub: db.notices.length + ' campus announcements', accent: '#1e40af', soft: '#dbeafe' },
      { href: './settings.html', icon: '⚙️', title: 'Settings', sub: 'Timings, staff IDs & passwords', accent: '#334155', soft: '#e2e8f0' },
    ];

    var tP = activeT.filter(function (t) { return !HK.getApprovedLeave(db, t.id, today) && (day.teachers[t.id] === 'P' || day.teachers[t.id] === 'H'); }).length;
    var sP = db.students.filter(function (s) { return day.students[s.id] === 'P' || day.students[s.id] === 'H'; }).length;

    el.innerHTML =
      heroBanner(
        st.isSunday ? 'Sunday Holiday Mode' : HK.fmtDate(today),
        st.greeting + ', Principal',
        'Choose any school room door below to manage classes, staff & daily updates.',
        '<button type="button" id="add-role-btn" class="btn btn-gold">+ Add Staff Role</button>'
      ) +
      '<div class="kpi-grid">' +
        '<a href="./students.html" class="kpi-card"><div class="kpi-label">Students Today</div><div class="kpi-val" style="color:#047857;">' + sP + '<span style="font-size:15px;opacity:0.5;">/' + db.students.length + '</span></div><div class="kpi-sub">Tap to manage</div></a>' +
        '<a href="./teachers.html" class="kpi-card"><div class="kpi-label">Teachers</div><div class="kpi-val" style="color:#072754;">' + activeT.length + '</div><div class="kpi-sub">' + tP + ' present today</div></a>' +
        '<a href="./staff.html" class="kpi-card"><div class="kpi-label">Drivers</div><div class="kpi-val" style="color:#d97706;">' + activeD.length + '</div><div class="kpi-sub">School bus fleet</div></a>' +
        dynamicRoleKpisHtml(day) +
        '<a href="./diary.html" class="kpi-card"><div class="kpi-label">Diary Today</div><div class="kpi-val" style="color:#1d4ed8;">' + diaryDone + '<span style="font-size:15px;opacity:0.5;">/' + HK_DB.CLASSES.length + '</span></div><div class="kpi-sub">Classes completed</div></a>' +
      '</div>' +
      '<section class="door-tiles-grid">' +
        tiles.map(function (t) {
          return '<a href="' + t.href + '" class="door-tile glass-strong" style="--accent:' + t.accent + ';--accent-soft:' + t.soft + ';">' +
            '<div class="door-tile-icon">' + t.icon + '</div>' +
            '<div class="door-tile-title">' + t.title + '</div>' +
            '<div class="door-tile-sub">' + t.sub + '</div>' +
            '<div class="door-tile-arrow">Open Page →</div>' +
          '</a>';
        }).join('') +
      '</section>';

    document.getElementById('add-role-btn').onclick = openAddRoleModal;
  }

  /* =========================================================
     2. MAIN OVERVIEW (main.html) — No Fees Card, All Dynamic Staff
     ========================================================= */
  function renderMain(el) {
    var st = HK.getClockState(db.settings);
    var today = HK.todayISO();
    var day = ensureDay(today);
    var activeT = db.teachers.filter(function (t) { return t.active !== false; });
    var activeD = db.drivers.filter(function (d) { return d.active !== false; });
    var tB = buckets(activeT, day.teachers, true, today);
    var dB = buckets(activeD, day.drivers, true, today);
    var sB = buckets(db.students, day.students, false, today);

    var pendingLv = db.leaves.filter(function (l) { return !l.approved; }).length;
    var diaryDone = HK_DB.CLASSES.filter(function (c) { return isDiaryDone(today, c); }).length;

    var customCards = db.staffRoles.length
      ? '<section><div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;margin:0 0 8px 4px;opacity:0.8;">Staff Categories (' + db.staffRoles.length + ')</div>' +
        '<div class="kpi-grid">' + dynamicRoleKpisHtml(day) + '</div></section>'
      : '';

    var diaryBoard = HK_DB.CLASSES.map(function (c) {
      var cnt = getDiaryCount(today, c);
      var done = isDiaryDone(today, c);
      var cls = done ? 'sent' : cnt > 0 ? 'uploaded' : '';
      return '<a href="./diary.html" class="diary-pill ' + cls + '">' +
        '<div style="font-size:12px;font-weight:800;">' + HK.clsLabel(c) + '</div>' +
        '<div style="font-size:10.5px;font-weight:700;margin-top:2px;">' + (done ? '✓ Done' : 'Pending') + '</div>' +
      '</a>';
    }).join('');

    el.innerHTML =
      heroBanner(
        st.isSunday ? 'Sunday Holiday Mode' : HK.fmtDate(today),
        st.greeting + ', Principal',
        st.isSunday ? 'Campus is closed today for Sunday holiday.' : 'Daily school overview — students, teachers, drivers, staff & class diary.',
        '<button type="button" id="add-role-btn" class="btn btn-gold">+ Add Staff Role</button>'
      ) +
      '<div class="kpi-grid">' +
        '<a href="./students.html" class="kpi-card"><div class="kpi-label">Students Today</div><div class="kpi-val" style="color:#047857;">' + (sB.P.length + sB.H.length) + '<span style="font-size:15px;opacity:0.5;">/' + db.students.length + '</span></div><div class="kpi-sub">' + sB.A.length + ' absent · ' + sB.U.length + ' unmarked</div></a>' +
        '<a href="./teachers.html" class="kpi-card"><div class="kpi-label">Total Teachers</div><div class="kpi-val" style="color:#072754;">' + activeT.length + '</div><div class="kpi-sub">' + tB.P.length + ' present · ' + tB.H.length + ' half · ' + tB.A.length + ' absent</div></a>' +
        '<a href="./staff.html" class="kpi-card"><div class="kpi-label">Total Drivers</div><div class="kpi-val" style="color:#1d4ed8;">' + activeD.length + '</div><div class="kpi-sub">' + dB.P.length + ' present · ' + dB.A.length + ' absent</div></a>' +
        '<a href="./diary.html" class="kpi-card"><div class="kpi-label">Diary Uploaded</div><div class="kpi-val" style="color:#d97706;">' + diaryDone + '<span style="font-size:15px;opacity:0.5;">/' + HK_DB.CLASSES.length + '</span></div><div class="kpi-sub">Tap to view all classes</div></a>' +
      '</div>' +
      customCards +
      '<section class="panel glass-strong">' +
        '<div class="panel-head"><div><h2 class="panel-title">Diary Today · ' + HK.fmtDate(today) + '</h2><div style="font-size:12px;opacity:0.76;margin-top:3px;">Green = Done · Grey = Pending.</div></div>' +
        '<a href="./diary.html" class="btn btn-primary btn-sm">Open Diary →</a></div>' +
        '<div class="diary-grid">' + diaryBoard + '</div>' +
      '</section>' +
      '<div class="two-col">' +
        '<section class="panel glass-strong">' +
          '<div class="panel-head"><h2 class="panel-title">Teachers Today</h2><a href="./attendance.html" style="font-size:12px;font-weight:800;color:#1d4ed8;">Open register →</a></div>' +
          statusLineHtml('Present', tB.P, '#047857') +
          statusLineHtml('Half Day', tB.H, '#b45309') +
          statusLineHtml('Absent', tB.A, '#be123c') +
          statusLineHtml('On Leave', tB.L, '#4338ca') +
          (tB.U.length ? statusLineHtml('Unmarked', tB.U, '#64748b') : '') +
        '</section>' +
        '<section class="panel glass-strong" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">' +
          '<div><div class="panel-head"><h2 class="panel-title">Drivers Today</h2><a href="./leaves.html" style="font-size:12px;font-weight:800;color:#1d4ed8;">Leaves (' + pendingLv + ')</a></div>' +
          statusLineHtml('Drivers In', dB.P, '#047857') +
          statusLineHtml('Half Day', dB.H, '#b45309') +
          statusLineHtml('Drivers Out', dB.A, '#be123c') +
          statusLineHtml('On Leave', dB.L, '#4338ca') +
          (dB.U.length ? statusLineHtml('Unmarked', dB.U, '#64748b') : '') + '</div>' +
        '</section>' +
      '</div>' +
      '<section><div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;margin:0 0 8px 4px;opacity:0.8;">Quick Actions</div>' +
        '<div class="door-tiles-grid">' +
          '<a href="./attendance.html" class="door-tile glass-strong" style="--accent:#059669;--accent-soft:#d1fae5;"><div class="door-tile-icon">✅</div><div class="door-tile-title">Attendance</div></a>' +
          '<a href="./diary.html" class="door-tile glass-strong" style="--accent:#d97706;--accent-soft:#fef3c7;"><div class="door-tile-icon">📷</div><div class="door-tile-title">Class Diary</div></a>' +
          '<a href="./students.html" class="door-tile glass-strong" style="--accent:#0369a1;--accent-soft:#e0f2fe;"><div class="door-tile-icon">🎒</div><div class="door-tile-title">Students</div></a>' +
          '<a href="./teachers.html" class="door-tile glass-strong" style="--accent:#7c3aed;--accent-soft:#ede9fe;"><div class="door-tile-icon">👩‍🏫</div><div class="door-tile-title">Teachers</div></a>' +
          '<a href="./staff.html" class="door-tile glass-strong" style="--accent:#b45309;--accent-soft:#fde68a;"><div class="door-tile-icon">🚌</div><div class="door-tile-title">Drivers &amp; Roles</div></a>' +
          '<a href="./notices.html" class="door-tile glass-strong" style="--accent:#1d4ed8;--accent-soft:#dbeafe;"><div class="door-tile-icon">📢</div><div class="door-tile-title">Post Notice</div></a>' +
        '</div></section>' +
      '<a href="./calendar.html" class="glass-gold" style="border-radius:18px;padding:13px 16px;display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:800;">' +
        '<span>📅 Yearly Academic Calendar (Apr 2027 – Mar 2028)</span><span>Open →</span></a>';

    document.getElementById('add-role-btn').onclick = openAddRoleModal;
  }

  /* =========================================================
     3. ATTENDANCE (attendance.html) — Date Arrows + Class Cards + Blackboard
     ========================================================= */
  function renderAttendance(el) {
    var day = ensureDay(state.attDate);
    var catTabs = [
      { id: 'students', label: '🎒 Students' },
      { id: 'teachers', label: '👩‍🏫 Teachers' },
      { id: 'drivers', label: '🚌 Drivers' },
    ].concat(db.staffRoles.map(function (r) {
      return { id: 'role:' + r.id, label: '🪪 ' + r.name };
    }));

    var topControls =
      heroBanner('Daily Register', 'Attendance', HK.fmtDayLabel(state.attDate) + (HK.isSundayISO(state.attDate) ? ' · Sunday' : ''),
        dateStepperHtml('att-dt', state.attDate)) +
      '<nav class="tab-glide-bar" id="att-cat-tabs">' + catTabs.map(function (t) {
        return '<button type="button" class="tab-glide-btn' + (state.attCat === t.id ? ' active' : '') + '" data-ac="' + HK.esc(t.id) + '">' + HK.esc(t.label) + '</button>';
      }).join('') + '</nav>';

    var bodyHtml = '';

    // STUDENTS: Class cards first, then Blackboard class view!
    if (state.attCat === 'students') {
      if (!state.attCls) {
        bodyHtml =
          '<section class="panel glass-strong space-y-4">' +
            '<div class="panel-head"><h2 class="panel-title">Select a Class</h2><span class="chip chip-blue">' + HK.fmtDate(state.attDate) + '</span></div>' +
            '<div class="class-cards-grid">' + HK_DB.CLASSES.map(function (c) {
              var sts = db.students.filter(function (s) { return s.cls === c; });
              var marked = sts.filter(function (s) { return !!day.students[s.id]; }).length;
              var pres = sts.filter(function (s) { return day.students[s.id] === 'P' || day.students[s.id] === 'H'; }).length;
              var abs = sts.filter(function (s) { return day.students[s.id] === 'A'; }).length;
              var isDone = sts.length > 0 && marked === sts.length;
              var isPart = marked > 0 && marked < sts.length;
              var badge = sts.length === 0 ? '<span class="chip chip-slate">No Students</span>'
                : isDone ? '<span class="chip chip-green">✓ Marked</span>'
                : isPart ? '<span class="chip chip-amber">Partial ' + marked + '/' + sts.length + '</span>'
                : '<span class="chip chip-red">Not Marked</span>';
              return '<button type="button" class="class-card' + (isDone ? ' done' : isPart ? ' partial' : '') + '" data-open-cls="' + HK.esc(c) + '">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;"><span class="class-card-name">' + HK.clsLabel(c) + '</span></div>' +
                badge +
                '<div class="class-card-meta">' + (sts.length ? sts.length + ' students · ' + pres + ' P · ' + abs + ' A' : 'Tap to open') + '</div>' +
              '</button>';
            }).join('') + '</div>' +
          '</section>';
      } else {
        var sts = db.students.filter(function (s) { return s.cls === state.attCls; });
        var pCnt = sts.filter(function (s) { return day.students[s.id] === 'P'; }).length;
        var hCnt = sts.filter(function (s) { return day.students[s.id] === 'H'; }).length;
        var aCnt = sts.filter(function (s) { return day.students[s.id] === 'A'; }).length;
        var lCnt = sts.filter(function (s) { return day.students[s.id] === 'L'; }).length;
        var uCnt = Math.max(0, sts.length - pCnt - hCnt - aCnt - lCnt);

        bodyHtml =
          '<section class="chalkboard-frame">' +
            '<div class="chalkboard-surface">' +
              '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">' +
                '<div>' +
                  '<div style="font-size:11px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#fde68a;">Attendance Board</div>' +
                  '<h2 class="font-display" style="margin:3px 0 0;font-size:clamp(22px,4vw,30px);color:#fff;">' + HK.clsLabel(state.attCls) + '</h2>' +
                  '<div style="font-size:12px;color:rgba(255,255,255,0.78);">' + HK.fmtDayLabel(state.attDate) + '</div>' +
                '</div>' +
                '<div class="flex-row">' +
                  '<button type="button" id="att-back-cls" class="btn btn-ghost btn-sm">← All Classes</button>' +
                  (sts.length ? '<button type="button" id="att-all-p" class="btn btn-success btn-sm">Mark All P</button>' : '') +
                '</div>' +
              '</div>' +
              '<div class="chalk-class-stats">' +
                '<div class="chalk-stat-box"><div id="atk-p" class="chalk-stat-num tabular-nums" style="color:#6ee7b7;">' + pCnt + '</div><div class="chalk-stat-lbl">Present</div></div>' +
                '<div class="chalk-stat-box"><div id="atk-h" class="chalk-stat-num tabular-nums" style="color:#fcd34d;">' + hCnt + '</div><div class="chalk-stat-lbl">Half Day</div></div>' +
                '<div class="chalk-stat-box"><div id="atk-a" class="chalk-stat-num tabular-nums" style="color:#fda4af;">' + aCnt + '</div><div class="chalk-stat-lbl">Absent</div></div>' +
                '<div class="chalk-stat-box"><div id="atk-u" class="chalk-stat-num tabular-nums" style="color:#c7d2fe;">' + (lCnt ? lCnt + ' L' : uCnt) + '</div><div id="atk-ulbl" class="chalk-stat-lbl">' + (lCnt ? 'Leave' : 'Pending') + '</div></div>' +
              '</div>' +
            '</div>' +
          '</section>' +
          '<section class="panel glass-strong">' +
            '<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Guardian</th><th>Status</th></tr></thead><tbody>' +
              (sts.length ? sts.map(function (item) {
                var cur = day.students[item.id] || '';
                return '<tr><td><strong>' + HK.esc(item.name) + '</strong></td><td>' + HK.esc(item.guardian || '—') + '</td>' +
                  '<td><div class="att-group">' + ['P', 'H', 'A', 'L'].map(function (code) {
                    return '<button type="button" class="att-btn' + (cur === code ? ' active-' + code : '') + '" data-ai="' + HK.esc(item.id) + '" data-av="' + code + '">' + code + '</button>';
                  }).join('') + '</div></td></tr>';
              }).join('') : '<tr><td colspan="3" style="text-align:center;padding:24px;">No students added in ' + HK.clsLabel(state.attCls) + ' yet. <a href="./students.html" style="color:#1d4ed8;font-weight:700;">Add Students →</a></td></tr>') +
            '</tbody></table></div>' +
          '</section>';
      }
    } else {
      // TEACHERS / DRIVERS / CUSTOM STAFF
      var list = [], getS = function () { return ''; }, setS = function () {}, catTitle = 'Staff';
      if (state.attCat === 'teachers') { catTitle = 'Teachers'; list = db.teachers; getS = function (id) { return day.teachers[id] || ''; }; setS = function (id, v) { day.teachers[id] = v; }; }
      else if (state.attCat === 'drivers') { catTitle = 'Drivers'; list = db.drivers; getS = function (id) { return day.drivers[id] || ''; }; setS = function (id, v) { day.drivers[id] = v; }; }
      else if (state.attCat.indexOf('role:') === 0) {
        var rid = state.attCat.slice(5); if (!day.custom[rid]) day.custom[rid] = {};
        var rObj = db.staffRoles.find(function (x) { return x.id === rid; });
        catTitle = rObj ? rObj.name : 'Staff';
        list = db.customStaff.filter(function (c) { return c.roleId === rid; });
        getS = function (id) { return day.custom[rid][id] || ''; }; setS = function (id, v) { day.custom[rid][id] = v; };
      }

      var b = buckets(list, list.reduce(function (m, i) { m[i.id] = getS(i.id); return m; }, {}), true, state.attDate);
      bodyHtml =
        '<section class="panel glass-strong space-y-4">' +
          '<div class="panel-head">' +
            '<div><h2 class="panel-title">' + HK.esc(catTitle) + ' — ' + HK.fmtDate(state.attDate) + '</h2>' +
            '<div id="att-staff-sum" style="font-size:12px;opacity:0.75;margin-top:2px;" class="tabular-nums">' + b.P.length + ' Present · ' + b.H.length + ' Half · ' + b.A.length + ' Absent · ' + b.L.length + ' On Leave</div></div>' +
            (list.length ? '<button type="button" id="att-all-p" class="btn btn-success btn-sm">Mark All Present</button>' : '') +
          '</div>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Check-in</th><th>Status</th></tr></thead><tbody>' +
            (list.length ? list.map(function (item) {
              var lv = HK.getApprovedLeave(db, item.id, state.attDate);
              var cur = lv ? 'L' : getS(item.id);
              var sp = (db.stamps[state.attDate] && db.stamps[state.attDate][item.id]) || null;
              return '<tr><td><strong>' + HK.esc(item.name) + '</strong><div style="font-size:11px;opacity:0.7;">' + HK.esc(item.subject || item.route || item.duty || '') + '</div></td>' +
                '<td>' + (sp ? '<span class="chip chip-blue">' + HK.esc(sp.at) + '</span>' : '—') + '</td>' +
                '<td>' + (lv
                  ? '<span class="att-btn active-L" style="display:inline-flex;align-items:center;justify-content:center;font-size:11.5px;">On Leave (' + HK.fmtDate(lv.from) + ' → ' + HK.fmtDate(lv.to) + ')</span>'
                  : '<div class="att-group">' + ['P', 'H', 'A'].map(function (code) {
                      return '<button type="button" class="att-btn' + (cur === code ? ' active-' + code : '') + '" data-ai="' + HK.esc(item.id) + '" data-av="' + code + '">' + code + '</button>';
                    }).join('') + '</div>') +
                '</td></tr>';
            }).join('') : '<tr><td colspan="3" style="text-align:center;padding:24px;">No members added in this category yet.</td></tr>') +
          '</tbody></table></div>' +
        '</section>';
    }

    el.innerHTML = topControls + bodyHtml;
    HK.initGlideTabs(document.getElementById('att-cat-tabs'), 'admin-att-cat');

    bindDateStepper('att-dt', state.attDate, function (next) { state.attDate = next; renderPage(); });
    el.querySelectorAll('[data-ac]').forEach(function (btn) {
      btn.onclick = function () { state.attCat = btn.getAttribute('data-ac'); state.attCls = ''; renderPage(); };
    });
    el.querySelectorAll('[data-open-cls]').forEach(function (btn) {
      btn.onclick = function () { state.attCls = btn.getAttribute('data-open-cls'); renderPage(); };
    });
    var backBtn = document.getElementById('att-back-cls');
    if (backBtn) backBtn.onclick = function () { state.attCls = ''; renderPage(); };

    function refreshAttSummaryInPlace() {
      if (state.attCat === 'students' && state.attCls) {
        var stsNow = db.students.filter(function (s) { return s.cls === state.attCls; });
        var pC = stsNow.filter(function (s) { return day.students[s.id] === 'P'; }).length;
        var hC = stsNow.filter(function (s) { return day.students[s.id] === 'H'; }).length;
        var aC = stsNow.filter(function (s) { return day.students[s.id] === 'A'; }).length;
        var lC = stsNow.filter(function (s) { return day.students[s.id] === 'L'; }).length;
        var uC = Math.max(0, stsNow.length - pC - hC - aC - lC);
        var elP = document.getElementById('atk-p'), elH = document.getElementById('atk-h'), elA = document.getElementById('atk-a'), elU = document.getElementById('atk-u'), elUL = document.getElementById('atk-ulbl');
        if (elP) elP.textContent = pC;
        if (elH) elH.textContent = hC;
        if (elA) elA.textContent = aC;
        if (elU) elU.textContent = lC ? (lC + ' L') : uC;
        if (elUL) elUL.textContent = lC ? 'Leave' : 'Pending';
      } else {
        var sumEl = document.getElementById('att-staff-sum');
        if (!sumEl) return;
        var lst = [], mapObj = {};
        if (state.attCat === 'teachers') { lst = db.teachers; mapObj = day.teachers; }
        else if (state.attCat === 'drivers') { lst = db.drivers; mapObj = day.drivers; }
        else if (state.attCat.indexOf('role:') === 0) {
          var rid = state.attCat.slice(5);
          lst = db.customStaff.filter(function (c) { return c.roleId === rid; });
          mapObj = day.custom[rid] || {};
        }
        var bk = buckets(lst, mapObj, true, state.attDate);
        sumEl.textContent = bk.P.length + ' Present · ' + bk.H.length + ' Half · ' + bk.A.length + ' Absent · ' + bk.L.length + ' On Leave';
      }
    }

    var allPBtn = document.getElementById('att-all-p');
    if (allPBtn) allPBtn.onclick = function () {
      if (busyActions.allP) return;
      busyActions.allP = true;
      HK.setBtnLoading(allPBtn, true, 'Marking…');
      var pathSlices = {};
      if (state.attCat === 'students') {
        db.students.filter(function (s) { return s.cls === state.attCls; }).forEach(function (s) { day.students[s.id] = 'P'; });
      } else if (state.attCat === 'teachers') {
        db.teachers.forEach(function (t) { if (!HK.getApprovedLeave(db, t.id, state.attDate)) day.teachers[t.id] = 'P'; });
      } else if (state.attCat === 'drivers') {
        db.drivers.forEach(function (d) { if (!HK.getApprovedLeave(db, d.id, state.attDate)) day.drivers[d.id] = 'P'; });
      } else if (state.attCat.indexOf('role:') === 0) {
        var rid = state.attCat.slice(5); if (!day.custom[rid]) day.custom[rid] = {};
        db.customStaff.filter(function (c) { return c.roleId === rid; }).forEach(function (c) {
          if (!HK.getApprovedLeave(db, c.id, state.attDate)) day.custom[rid][c.id] = 'P';
        });
      }
      el.querySelectorAll('[data-av]').forEach(function (btn) {
        btn.className = 'att-btn' + (btn.getAttribute('data-av') === 'P' ? ' active-P' : '');
      });
      refreshAttSummaryInPlace();
      pathSlices.att = db.att;
      save(pathSlices, 'Marked all Present!').then(function () {
        busyActions.allP = false;
        HK.setBtnLoading(allPBtn, false);
      });
    };

    // Instant 0ms optimistic attendance marking (zero blink, tiny targeted PUT!)
    el.querySelectorAll('[data-ai]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-ai'), val = b.getAttribute('data-av');
        var pathParts = null;
        if (state.attCat === 'students') {
          day.students[id] = val;
          pathParts = ['att', state.attDate, 'students', id];
        } else if (state.attCat === 'teachers') {
          day.teachers[id] = val;
          pathParts = ['att', state.attDate, 'teachers', id];
        } else if (state.attCat === 'drivers') {
          day.drivers[id] = val;
          pathParts = ['att', state.attDate, 'drivers', id];
        } else if (state.attCat.indexOf('role:') === 0) {
          var rid = state.attCat.slice(5); if (!day.custom[rid]) day.custom[rid] = {};
          day.custom[rid][id] = val;
          pathParts = ['att', state.attDate, 'custom', rid, id];
        }
        var grp = b.parentElement;
        if (grp) {
          grp.querySelectorAll('.att-btn').forEach(function (sib) {
            sib.className = 'att-btn' + (sib === b ? ' active-' + val : '');
          });
        }
        refreshAttSummaryInPlace();
        if (pathParts) saveAttCell(pathParts, val);
      };
    });
  }

  /* =========================================================
     4. CLASS DIARY (diary.html) — Class Cards + Note + Gallery + Camera + WhatsApp
     ========================================================= */
  function handleDiaryUpload(cls, file, noteText) {
    if (!file) return;
    HK.compressImage(file).then(function (dataUrl) {
      var ph = {
        id: HK.uid('dp'), date: state.diaryDate, cls: cls,
        name: noteText || (HK.clsLabel(cls) + ' Diary'),
        dataUrl: dataUrl, createdAt: Date.now(), uploadedBy: 'Principal',
      };
      return HK_DB.uploadDiaryPhoto(ph).then(function (st) {
        if (st !== 'live') return HK.toast('Upload failed. Please try again.', 'err');
        if (!db.diaryPhotos[state.diaryDate]) db.diaryPhotos[state.diaryDate] = {};
        if (!db.diaryPhotos[state.diaryDate][cls]) db.diaryPhotos[state.diaryDate][cls] = {};
        db.diaryPhotos[state.diaryDate][cls][ph.id] = ph;
        db.diarySent[state.diaryDate + '__' + cls] = new Date().toISOString();
        if (noteText) db.diaryMeta[state.diaryDate + '__' + cls] = noteText;
        save({ diarySent: db.diarySent, diaryMeta: db.diaryMeta }, 'Diary photo saved!').then(renderPage);
      });
    });
  }

  function renderDiary(el) {
    if (!state.diaryCls) {
      var doneCount = HK_DB.CLASSES.filter(function (c) { return isDiaryDone(state.diaryDate, c); }).length;
      el.innerHTML =
        heroBanner('Homework & Photos', 'Class Diary (' + doneCount + '/' + HK_DB.CLASSES.length + ' Done)', HK.fmtDayLabel(state.diaryDate),
          dateStepperHtml('di-dt', state.diaryDate)) +
        '<section class="panel glass-strong space-y-4">' +
          '<div class="panel-head"><h2 class="panel-title">Select a Class</h2><span class="chip chip-blue">Tap class to write or upload diary</span></div>' +
          '<div class="class-cards-grid">' + HK_DB.CLASSES.map(function (c) {
            var done = isDiaryDone(state.diaryDate, c);
            var cnt = getDiaryCount(state.diaryDate, c);
            var note = getDiaryNote(state.diaryDate, c).trim();
            return '<button type="button" class="class-card' + (done ? ' done' : '') + '" data-dcls="' + HK.esc(c) + '">' +
              '<span class="class-card-name">' + HK.clsLabel(c) + '</span>' +
              (done ? '<span class="chip chip-green">✓ Done</span>' : '<span class="chip chip-slate">Pending</span>') +
              '<div class="class-card-meta">' + (cnt ? cnt + ' photo' + (cnt > 1 ? 's' : '') : '') + (cnt && note ? ' · ' : '') + (note ? 'Note saved' : (!cnt ? 'No entry yet' : '')) + '</div>' +
            '</button>';
          }).join('') + '</div>' +
        '</section>';

      bindDateStepper('di-dt', state.diaryDate, function (next) { state.diaryDate = next; renderPage(); });
      el.querySelectorAll('[data-dcls]').forEach(function (b) {
        b.onclick = function () { state.diaryCls = b.getAttribute('data-dcls'); renderPage(); };
      });
      return;
    }

    var cls = state.diaryCls;
    var photos = getDiaryPhotosForClass(state.diaryDate, cls);
    var savedNote = getDiaryNote(state.diaryDate, cls);

    el.innerHTML =
      heroBanner('Class Diary · ' + HK.fmtDate(state.diaryDate), HK.clsLabel(cls), 'Write homework, pick or click photo, and share directly to your class WhatsApp group.',
        '<button type="button" id="di-back" class="btn btn-gold">← Back to Classes</button>') +
      '<section class="panel glass-strong space-y-4">' +
        '<div class="field"><label>Homework Note for ' + HK.clsLabel(cls) + '</label>' +
          '<textarea id="di-note" class="textarea" rows="4" placeholder="Write today\'s homework here... e.g. Hindi: Learn Ch 2, Math: Exercise 3.1">' + HK.esc(savedNote) + '</textarea>' +
        '</div>' +
        '<div class="diary-actions">' +
          '<button type="button" id="di-save-note" class="btn btn-primary">💾 Save Note</button>' +
          '<label class="btn btn-gold file-btn">🖼️ Select Photo<input id="di-pick" type="file" accept="image/*"/></label>' +
          '<label class="btn btn-ghost file-btn">📷 Click Photo<input id="di-cam" type="file" accept="image/*" capture="environment"/></label>' +
          '<button type="button" id="di-wa" class="btn btn-success">📲 Share on WhatsApp</button>' +
        '</div>' +
      '</section>' +
      '<section class="panel glass-strong space-y-3">' +
        '<div class="panel-head"><h2 class="panel-title">Uploaded Photos (' + photos.length + ')</h2></div>' +
        (photos.length ? '<div class="photo-grid">' + photos.map(function (p) {
          return '<div class="photo-card"><img src="' + HK.esc(p.dataUrl) + '" alt="' + HK.esc(p.name) + '" data-vi="' + HK.esc(p.dataUrl) + '" data-vt="' + HK.esc(HK.clsLabel(p.cls) + ' — ' + p.name) + '"/>' +
            '<div class="photo-card-body"><strong>' + HK.esc(p.name || 'Diary') + '</strong><div style="opacity:0.7;margin:4px 0;">By ' + HK.esc(p.uploadedBy || 'Staff') + '</div>' +
            '<button type="button" class="btn btn-danger btn-sm" data-dp-id="' + HK.esc(p.id) + '">Delete</button></div></div>';
        }).join('') + '</div>' : '<div class="empty-state">No photos yet for ' + HK.clsLabel(cls) + '. Use Select Photo or Click Photo above.</div>') +
      '</section>';

    function persistIfEdited() {
      var val = document.getElementById('di-note').value.trim();
      var key = state.diaryDate + '__' + cls;
      if (val && val !== savedNote) {
        db.diaryMeta[key] = val;
        db.diarySent[key] = new Date().toISOString();
        return save({ diaryMeta: db.diaryMeta, diarySent: db.diarySent }, 'Saved — marked Done!');
      }
      if (photos.length && !db.diarySent[key]) {
        db.diarySent[key] = new Date().toISOString();
        return save({ diarySent: db.diarySent }, 'Marked Done!');
      }
      return Promise.resolve();
    }

    document.getElementById('di-back').onclick = function () {
      persistIfEdited().then(function () { state.diaryCls = ''; renderPage(); });
    };
    document.getElementById('di-save-note').onclick = function () {
      var val = document.getElementById('di-note').value.trim();
      if (!val) return HK.toast('Write something in the homework note first.', 'err');
      db.diaryMeta[state.diaryDate + '__' + cls] = val;
      db.diarySent[state.diaryDate + '__' + cls] = new Date().toISOString();
      save({ diaryMeta: db.diaryMeta, diarySent: db.diarySent }, 'Homework saved!').then(renderPage);
    };
    document.getElementById('di-pick').onchange = function () {
      if (this.files && this.files[0]) handleDiaryUpload(cls, this.files[0], document.getElementById('di-note').value.trim());
    };
    document.getElementById('di-cam').onchange = function () {
      if (this.files && this.files[0]) handleDiaryUpload(cls, this.files[0], document.getElementById('di-note').value.trim());
    };
    document.getElementById('di-wa').onclick = function () {
      var noteVal = document.getElementById('di-note').value.trim();
      var msg = '*H.K. Hind Public School*\n📚 *' + HK.clsLabel(cls) + ' Diary* (' + HK.fmtDate(state.diaryDate) + ')\n\n' +
        (noteVal || (photos.length ? 'Please check the attached class diary photo.' : 'Today\'s class diary update.'));
      // Try native share with latest image on mobile if supported
      if (navigator.share && photos.length) {
        fetch(photos[0].dataUrl).then(function (r) { return r.blob(); }).then(function (blob) {
          var file = new File([blob], 'diary-' + cls + '.jpg', { type: 'image/jpeg' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            return navigator.share({ title: HK.clsLabel(cls) + ' Diary', text: msg, files: [file] });
          }
          window.open(HK.whatsappUrl('', msg), '_blank', 'noopener');
        }).catch(function () {
          window.open(HK.whatsappUrl('', msg), '_blank', 'noopener');
        });
      } else {
        window.open(HK.whatsappUrl('', msg), '_blank', 'noopener');
      }
      db.diarySent[state.diaryDate + '__' + cls] = new Date().toISOString();
      if (noteVal) db.diaryMeta[state.diaryDate + '__' + cls] = noteVal;
      save({ diarySent: db.diarySent, diaryMeta: db.diaryMeta }, 'Ready to share on WhatsApp!');
    };
    el.querySelectorAll('[data-vi]').forEach(function (i) { i.onclick = function () { openPhotoModal(i.getAttribute('data-vi'), i.getAttribute('data-vt')); }; });
    el.querySelectorAll('[data-dp-id]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-dp-id');
        HK_DB.deleteDiaryPhoto(state.diaryDate, cls, id).then(function (st) {
          if (st === 'live') {
            if (db.diaryPhotos[state.diaryDate] && db.diaryPhotos[state.diaryDate][cls]) delete db.diaryPhotos[state.diaryDate][cls][id];
            cacheNow(); HK.toast('Photo deleted', 'ok'); renderPage();
          }
        });
      };
    });
  }

  /* =========================================================
     5. STUDENTS (students.html) — Classes First + Search + Delete
     ========================================================= */
  function renderStudents(el) {
    function buildStudentCardsHtml(list) {
      if (!list.length) return '<div class="empty-state">No students found. Tap "+ Add Student" to add one.</div>';
      return '<div class="cards-grid">' + list.map(function (s) {
        return '<article class="person-card">' +
          '<div class="person-head">' +
            '<div class="avatar-circle" style="background:linear-gradient(135deg,#0369a1,#1d4ed8);">' + HK.esc(HK.initials(s.name)) + '</div>' +
            '<div style="min-width:0;flex:1;">' +
              '<div style="font-weight:800;font-size:15px;" class="break-words">' + HK.esc(s.name) + '</div>' +
              '<div style="font-size:12px;opacity:0.75;">' + HK.clsLabel(s.cls) + (s.roll ? ' · Roll #' + HK.esc(s.roll) : '') + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="space-y-1" style="font-size:12.5px;">' +
            '<div class="id-detail-row"><span class="id-detail-k">Guardian</span><span class="id-detail-v">' + HK.esc(s.guardian || '—') + '</span></div>' +
            '<div class="id-detail-row"><span class="id-detail-k">Phone</span><span class="id-detail-v">' + HK.esc(s.phone || '—') + '</span></div>' +
            (s.address ? '<div class="id-detail-row"><span class="id-detail-k">Address</span><span class="id-detail-v">' + HK.esc(s.address) + '</span></div>' : '') +
          '</div>' +
          '<div class="flex-row" style="justify-content:space-between;margin-top:4px;">' +
            '<div class="flex-row">' +
              (s.phone ? '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(s.phone, 'Namaste from H.K. Hind Public School regarding ' + s.name) + '">WA</a>' : '') +
              '<button type="button" class="btn btn-ghost btn-sm" data-est="' + HK.esc(s.id) + '">Edit</button>' +
            '</div>' +
            '<button type="button" class="btn btn-danger btn-sm" data-dst="' + HK.esc(s.id) + '">Delete</button>' +
          '</div>' +
        '</article>';
      }).join('') + '</div>';
    }

    function bindStudentCardActions(container) {
      container.querySelectorAll('[data-est]').forEach(function (b) {
        b.onclick = function () {
          var stu = db.students.find(function (x) { return x.id === b.getAttribute('data-est'); });
          if (stu) openAddStudentModal(stu.cls, stu);
        };
      });
      container.querySelectorAll('[data-dst]').forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-dst');
          confirmModal('Delete student?', 'Remove this student record permanently?', 'Delete', function () {
            db.students = db.students.filter(function (x) { return x.id !== id; });
            save({ students: db.students }, 'Student deleted').then(renderPage);
          });
        };
      });
    }

    function classGridHtml() {
      return '<div class="class-cards-grid">' + HK_DB.CLASSES.map(function (c) {
        var cnt = db.students.filter(function (s) { return s.cls === c; }).length;
        return '<button type="button" class="class-card' + (cnt > 0 ? ' done' : '') + '" data-scls="' + HK.esc(c) + '">' +
          '<span class="class-card-name">' + HK.clsLabel(c) + '</span>' +
          '<div class="class-card-meta" style="font-size:13px;"><strong>' + cnt + '</strong> student' + (cnt === 1 ? '' : 's') + '</div>' +
        '</button>';
      }).join('') + '</div>';
    }

    function updateResults() {
      var wrap = document.getElementById('st-results-wrap');
      if (!wrap) return;
      var q = state.stSearch.trim().toLowerCase();
      if (!state.stCls && !q) {
        wrap.innerHTML = classGridHtml();
        wrap.querySelectorAll('[data-scls]').forEach(function (b) { b.onclick = function () { state.stCls = b.getAttribute('data-scls'); renderPage(); }; });
        return;
      }
      var list = db.students.filter(function (s) {
        if (!q && state.stCls && s.cls !== state.stCls) return false;
        if (q && (s.name + ' ' + (s.guardian || '') + ' ' + (s.phone || '') + ' ' + (s.address || '')).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      wrap.innerHTML = buildStudentCardsHtml(list);
      bindStudentCardActions(wrap);
    }

    var clsList = state.stCls ? db.students.filter(function (s) { return s.cls === state.stCls; }) : [];
    el.innerHTML =
      heroBanner(state.stCls ? HK.clsLabel(state.stCls) : 'Directory',
        state.stCls ? HK.clsLabel(state.stCls) + ' Students (' + clsList.length + ')' : 'Students (' + db.students.length + ')',
        state.stCls ? 'View full student details, contact parents on WhatsApp, or delete records.' : 'Pick a class to view students or tap Search to find anyone across the school.',
        (state.stCls ? '<button type="button" id="st-back" class="btn btn-ghost">← All Classes</button>' : '') +
        '<button type="button" id="st-add-btn" class="btn btn-gold">+ Add Student</button>' +
        (state.stCls && clsList.length ? '<button type="button" id="st-del-cls" class="btn btn-danger">Delete Class</button>' : '')) +
      '<section class="panel glass-strong space-y-4">' +
        '<div class="flex-row" style="justify-content:space-between;align-items:center;">' +
          '<h2 class="panel-title" style="font-size:18px;">' + (state.stCls ? HK.clsLabel(state.stCls) + ' Roster' : 'All Classes') + '</h2>' +
          HK.searchExpandHtml('st-search', 'Search student, parent or phone…', state.stSearch) +
        '</div>' +
        '<div id="st-results-wrap"></div>' +
      '</section>';

    updateResults();
    HK.bindSearchExpand('st-search', function (val) {
      state.stSearch = val;
      updateResults();
    });
    var bk = document.getElementById('st-back');
    if (bk) bk.onclick = function () { state.stCls = ''; state.stSearch = ''; renderPage(); };
    document.getElementById('st-add-btn').onclick = function () { openAddStudentModal(state.stCls || '1'); };
    var delCls = document.getElementById('st-del-cls');
    if (delCls) delCls.onclick = function () {
      confirmModal('Delete all ' + HK.clsLabel(state.stCls) + ' students?', 'This will remove all ' + clsList.length + ' student records in ' + HK.clsLabel(state.stCls) + '.', 'Delete All', function () {
        db.students = db.students.filter(function (x) { return x.cls !== state.stCls; });
        save({ students: db.students }, 'Class cleared').then(renderPage);
      });
    };
  }

  function openAddStudentModal(defaultCls, existing) {
    var root = document.getElementById('admin-modal-root');
    root.innerHTML =
      '<div class="modal-backdrop" id="st-modal"><div class="modal-box space-y-4">' +
        '<h3 class="font-display" style="margin:0;font-size:22px;">' + (existing ? 'Edit Student' : 'Add New Student') + '</h3>' +
        '<form id="st-m-form" class="space-y-3">' +
          '<div class="form-grid">' +
            '<div class="field"><label>Full Name</label><input id="sm-name" class="input" required value="' + HK.esc(existing ? existing.name : '') + '" placeholder="Student name"/></div>' +
            '<div class="field"><label>Class</label><select id="sm-cls" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === (existing ? existing.cls : defaultCls) ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '</div>' +
          '<div class="form-grid">' +
            '<div class="field"><label>Guardian Name</label><input id="sm-guard" class="input" value="' + HK.esc(existing ? existing.guardian || '' : '') + '" placeholder="Father / Mother"/></div>' +
            '<div class="field"><label>Phone</label><input id="sm-phone" class="input" value="' + HK.esc(existing ? existing.phone || '' : '') + '" placeholder="10-digit mobile"/></div>' +
          '</div>' +
          '<div class="form-grid">' +
            '<div class="field"><label>Roll No. (optional)</label><input id="sm-roll" class="input" value="' + HK.esc(existing ? existing.roll || '' : '') + '" placeholder="e.g. 12"/></div>' +
            '<div class="field"><label>Address</label><input id="sm-addr" class="input" value="' + HK.esc(existing ? existing.address || '' : '') + '" placeholder="Village / Locality"/></div>' +
          '</div>' +
          '<div class="flex-row" style="justify-content:flex-end;">' +
            '<button type="button" class="btn btn-ghost" id="sm-cancel">Cancel</button>' +
            '<button type="submit" class="btn btn-primary">' + (existing ? 'Save Changes' : 'Add Student') + '</button>' +
          '</div>' +
        '</form>' +
      '</div></div>';
    document.getElementById('sm-cancel').onclick = function () { root.innerHTML = ''; };
    document.getElementById('st-modal').onclick = function (e) { if (e.target.id === 'st-modal') root.innerHTML = ''; };
    document.getElementById('st-m-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.stModal) return;
      busyActions.stModal = true;
      var btn = e.target.querySelector('button[type="submit"]');
      var data = {
        name: document.getElementById('sm-name').value.trim(),
        cls: document.getElementById('sm-cls').value,
        guardian: document.getElementById('sm-guard').value.trim(),
        phone: document.getElementById('sm-phone').value.trim(),
        roll: document.getElementById('sm-roll').value.trim(),
        address: document.getElementById('sm-addr').value.trim(),
      };
      if (existing) {
        Object.assign(existing, data);
      } else {
        db.students.push(Object.assign({ id: HK.uid('st') }, data));
        state.stCls = data.cls;
      }
      save({ students: db.students }, existing ? 'Student updated!' : 'Student added!', btn, 'Saving…').then(function () {
        busyActions.stModal = false;
        root.innerHTML = '';
        renderPage();
      });
    };
  }

  /* =========================================================
     6. TEACHERS (teachers.html) — Clean School ID Cards + Attendance Calendar
     ========================================================= */
  function openTeacherCalendarModal(teacher) {
    var now = new Date();
    var viewYear = now.getFullYear(), viewMonth = now.getMonth();
    var root = document.getElementById('admin-modal-root');

    function draw() {
      var firstDay = new Date(viewYear, viewMonth, 1).getDay();
      var totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
      var counts = { P: 0, A: 0, H: 0, L: 0 };
      var cells = [];
      for (var b = 0; b < firstDay; b++) cells.push('<div class="att-cal-cell empty"></div>');
      for (var d = 1; d <= totalDays; d++) {
        var iso = viewYear + '-' + HK.pad(viewMonth + 1) + '-' + HK.pad(d);
        var isSun = new Date(viewYear, viewMonth, d).getDay() === 0;
        var lv = HK.getApprovedLeave(db, teacher.id, iso);
        var att = (db.att[iso] && db.att[iso].teachers && db.att[iso].teachers[teacher.id]) || '';
        var cls = '', tag = '';
        if (lv || att === 'L') { cls = 'L'; tag = 'L'; counts.L++; }
        else if (att === 'P') { cls = 'P'; tag = 'P'; counts.P++; }
        else if (att === 'H') { cls = 'H'; tag = 'H'; counts.H++; }
        else if (att === 'A') { cls = 'A'; tag = 'A'; counts.A++; }
        else if (isSun) { cls = 'sun'; tag = 'S'; }
        cells.push('<div class="att-cal-cell ' + cls + '" title="' + HK.fmtDate(iso) + (lv ? ' — On Leave: ' + HK.esc(lv.reason || '') : '') + '"><span>' + d + '</span>' + (tag ? '<span style="font-size:8.5px;opacity:0.9;">' + tag + '</span>' : '') + '</div>');
      }

      root.innerHTML =
        '<div class="modal-backdrop" id="tc-cal-modal"><div class="modal-box space-y-4" style="max-width:460px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<div><h3 class="font-display" style="margin:0;font-size:20px;">' + HK.esc(teacher.name) + '</h3><div style="font-size:12px;color:#475569;">Attendance Calendar</div></div>' +
            '<button type="button" id="tc-cal-x" class="btn btn-ghost btn-sm">Close</button>' +
          '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;">' +
            '<button type="button" id="tc-cal-p" class="date-step-btn">‹</button>' +
            '<strong class="font-display" style="font-size:17px;">' + HK.MONS_FULL[viewMonth] + ' ' + viewYear + '</strong>' +
            '<button type="button" id="tc-cal-n" class="date-step-btn">›</button>' +
          '</div>' +
          '<div>' +
            '<div class="att-cal-dow"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>' +
            '<div class="att-cal-grid">' + cells.join('') + '</div>' +
          '</div>' +
          '<div class="att-cal-legend">' +
            '<span><i class="leg-dot" style="background:#10b981;"></i>Present (' + counts.P + ')</span>' +
            '<span><i class="leg-dot" style="background:#e11d48;"></i>Absent (' + counts.A + ')</span>' +
            '<span><i class="leg-dot" style="background:#f59e0b;"></i>Half Day (' + counts.H + ')</span>' +
            '<span><i class="leg-dot" style="background:#6366f1;"></i>Leave (' + counts.L + ')</span>' +
            '<span><i class="leg-dot" style="background:#e2e8f0;border:1px solid #cbd5e1;"></i>Sunday</span>' +
          '</div>' +
        '</div></div>';

      document.getElementById('tc-cal-x').onclick = function () { root.innerHTML = ''; };
      document.getElementById('tc-cal-modal').onclick = function (e) { if (e.target.id === 'tc-cal-modal') root.innerHTML = ''; };
      document.getElementById('tc-cal-p').onclick = function () { viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; } draw(); };
      document.getElementById('tc-cal-n').onclick = function () { viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; } draw(); };
    }
    draw();
  }

  function renderTeachers(el) {
    var list = db.teachers || [];
    var tSearch = '';

    function drawList() {
      var wrap = document.getElementById('tc-cards-wrap');
      if (!wrap) return;
      var q = tSearch.trim().toLowerCase();
      var filtered = list.filter(function (t) {
        if (!q) return true;
        return (t.name + ' ' + (t.subject || '') + ' ' + (t.classes || '') + ' ' + (t.phone || '')).toLowerCase().indexOf(q) !== -1;
      });
      if (!filtered.length) {
        wrap.innerHTML = '<div class="panel glass-strong empty-state">' + (list.length ? 'No matching teachers found.' : 'No teachers added yet. Add your first teacher above.') + '</div>';
        return;
      }
      wrap.innerHTML = '<div class="cards-grid">' + filtered.map(function (t) {
        var cred = db.auth.staff[t.id] || {};
        return '<article class="id-card magnetic-card">' +
          '<div class="id-card-stripe">' +
            '<span class="id-card-school">H.K. Hind Public School</span>' +
            '<span class="id-card-badge">ID: ' + HK.esc(cred.id || '—') + '</span>' +
          '</div>' +
          '<div class="id-card-body">' +
            '<div class="person-head">' +
              '<div class="avatar-circle" style="background:linear-gradient(135deg,#072754,#1d4ed8);border:2px solid #f59e0b;">' + HK.esc(HK.initials(t.name)) + '</div>' +
              '<div style="min-width:0;flex:1;">' +
                '<div style="font-weight:800;font-size:16px;" class="break-words">' + HK.esc(t.name) + '</div>' +
                '<div style="font-size:12px;color:#1d4ed8;font-weight:700;" class="break-words">' + HK.esc(t.subject || 'Faculty Member') + '</div>' +
              '</div>' +
            '</div>' +
            '<div>' +
              '<div class="id-detail-row"><span class="id-detail-k">Classes</span><span class="id-detail-v">' + HK.esc(t.classes || '—') + '</span></div>' +
              '<div class="id-detail-row"><span class="id-detail-k">Qualification</span><span class="id-detail-v">' + HK.esc(t.qualification || '—') + '</span></div>' +
              '<div class="id-detail-row"><span class="id-detail-k">Phone</span><span class="id-detail-v tabular-nums">' + HK.esc(t.phone || '—') + '</span></div>' +
              '<div class="id-detail-row"><span class="id-detail-k">PIN</span><span class="id-detail-v">•••• <small style="opacity:0.65;">(in Settings)</small></span></div>' +
            '</div>' +
            '<div class="flex-row" style="justify-content:space-between;margin-top:auto;padding-top:6px;">' +
              '<div class="flex-row">' +
                '<button type="button" class="btn btn-primary btn-sm" data-tcal="' + HK.esc(t.id) + '">' + HK.uiIcon('calendar', 14) + '<span>Calendar</span></button>' +
                (t.phone ? '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(t.phone, 'Namaste ' + t.name + ' ji') + '">WhatsApp</a>' : '') +
              '</div>' +
              '<button type="button" class="btn btn-danger btn-sm" data-dt="' + HK.esc(t.id) + '">Delete</button>' +
            '</div>' +
          '</div>' +
        '</article>';
      }).join('') + '</div>';

      wrap.querySelectorAll('[data-tcal]').forEach(function (b) {
        b.onclick = function () {
          var tc = db.teachers.find(function (x) { return x.id === b.getAttribute('data-tcal'); });
          if (tc) openTeacherCalendarModal(tc);
        };
      });
      wrap.querySelectorAll('[data-dt]').forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-dt');
          confirmModal('Delete teacher?', 'This will remove the teacher ID card and login credentials.', 'Delete', function () {
            db.teachers = db.teachers.filter(function (x) { return x.id !== id; }); delete db.auth.staff[id];
            save({ teachers: db.teachers, auth: db.auth }, 'Teacher deleted').then(renderPage);
          });
        };
      });
    }

    el.innerHTML =
      heroBanner('Faculty Room', 'Teachers (' + list.length + ')', 'Staff ID cards with full details & monthly attendance calendar.') +
      '<section class="panel glass-strong space-y-4">' +
        '<div class="panel-head" style="margin-bottom:0;">' +
          '<h2 class="panel-title">Add New Teacher</h2>' +
          HK.searchExpandHtml('tc-search', 'Search teacher, subject or class…', tSearch) +
        '</div>' +
        '<form id="tc-form" class="form-grid">' +
          '<div class="field"><label>Full Name</label><input id="tc-name" class="input" required placeholder="e.g. Sunita Sharma"/></div>' +
          '<div class="field"><label>Subject</label><input id="tc-sub" class="input" placeholder="e.g. Math, Science"/></div>' +
          '<div class="field"><label>Classes</label><input id="tc-cls" class="input" placeholder="e.g. 6, 7, 8"/></div>' +
          '<div class="field"><label>Qualification</label><input id="tc-qual" class="input" placeholder="e.g. B.Ed, M.A."/></div>' +
          '<div class="field"><label>Phone</label><input id="tc-ph" class="input" placeholder="10-digit mobile"/></div>' +
          '<div class="field"><label>Login ID</label><input id="tc-uid" class="input" required placeholder="e.g. TCH01"/></div>' +
          '<div class="field"><label>Login PIN</label><input id="tc-pin" type="password" class="input" required placeholder="4+ digits"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" id="tc-submit" class="btn btn-primary">+ Add Teacher</button></div>' +
        '</form>' +
      '</section>' +
      '<div id="tc-cards-wrap"></div>';

    drawList();
    HK.bindSearchExpand('tc-search', function (val) {
      tSearch = val;
      drawList();
    });

    document.getElementById('tc-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.tcAdd) return;
      busyActions.tcAdd = true;
      var btn = document.getElementById('tc-submit');
      var id = HK.uid('tc');
      db.teachers.push({
        id: id,
        name: document.getElementById('tc-name').value.trim(),
        subject: document.getElementById('tc-sub').value.trim(),
        classes: document.getElementById('tc-cls').value.trim(),
        qualification: document.getElementById('tc-qual').value.trim(),
        phone: document.getElementById('tc-ph').value.trim(),
        active: true,
      });
      db.auth.staff[id] = { id: document.getElementById('tc-uid').value.trim().toUpperCase(), pin: document.getElementById('tc-pin').value.trim(), roleKey: 'teacher' };
      save({ teachers: db.teachers, auth: db.auth }, 'Teacher added!', btn, 'Adding…').then(function () {
        busyActions.tcAdd = false;
        renderPage();
      });
    };
  }

  /* =========================================================
     7. DRIVERS & DYNAMIC STAFF ROLES (staff.html)
     ========================================================= */
  function renderStaff(el) {
    var today = HK.todayISO(), day = ensureDay(today);

    el.innerHTML =
      heroBanner('Transport & Staff', 'Drivers & Staff Roles', 'Manage school buses, drivers & custom roles — every new role automatically appears across Dashboard, Attendance & User Doors.',
        '<button type="button" id="add-role-btn" class="btn btn-gold">+ Add Staff Role</button>') +
      '<section class="bus-showcase">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">' +
          '<div style="flex:1 1 220px;">' +
            '<div style="font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#92400e;">School Fleet</div>' +
            '<h2 class="font-display" style="margin:2px 0 4px;font-size:22px;">' + db.drivers.length + ' Active Driver' + (db.drivers.length === 1 ? '' : 's') + ' &amp; Bus Routes</h2>' +
            '<p style="margin:0;font-size:12.5px;color:#78350f;">Safe campus pick-up &amp; drop across Vidhipur, Bisawar &amp; Sadabad routes.</p>' +
          '</div>' +
          '<div style="flex:1 1 260px;">' + HK.schoolBusSVG('H.K. HIND SCHOOL BUS') + '</div>' +
        '</div>' +
      '</section>' +
      '<section class="panel glass-strong space-y-4">' +
        '<h2 class="panel-title">Add Driver / School Bus</h2>' +
        '<form id="dr-form" class="form-grid">' +
          '<div class="field"><label>Driver Name</label><input id="dr-name" class="input" required placeholder="e.g. Rajesh Kumar"/></div>' +
          '<div class="field"><label>Phone</label><input id="dr-ph" class="input" placeholder="10-digit mobile"/></div>' +
          '<div class="field"><label>Bus No.</label><input id="dr-veh" class="input" placeholder="e.g. UP 86 AB 1234"/></div>' +
          '<div class="field"><label>Route</label><input id="dr-rt" class="input" placeholder="e.g. Bisawar – Vidhipur"/></div>' +
          '<div class="field"><label>Login ID</label><input id="dr-uid" class="input" required placeholder="DRV01"/></div>' +
          '<div class="field"><label>Login PIN</label><input id="dr-pin" type="password" class="input" required placeholder="1234"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">+ Add Driver</button></div>' +
        '</form>' +
        (db.drivers.length ? '<div class="cards-grid">' + db.drivers.map(function (d) {
          var cred = db.auth.staff[d.id] || {}, lv = HK.getApprovedLeave(db, d.id, today), att = lv ? 'L' : (day.drivers[d.id] || '');
          return '<article class="person-card" style="background:linear-gradient(160deg,#fffbeb,#ffffff);color:#072754;border-color:#fcd34d;">' +
            '<div style="margin-bottom:4px;">' + HK.schoolBusSVG(d.vehicle || d.route || 'SCHOOL BUS') + '</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
              '<div><strong style="font-size:15px;">' + HK.esc(d.name) + '</strong><div style="font-size:12px;color:#78350f;">' + HK.esc(d.route || 'Route not set') + '</div></div>' +
              '<span class="chip ' + (att === 'P' ? 'chip-green' : att === 'A' ? 'chip-red' : att === 'L' ? 'chip-blue' : 'chip-slate') + '">' + (att === 'P' ? 'In' : att === 'A' ? 'Out' : att === 'L' ? 'Leave' : 'Unmarked') + '</span>' +
            '</div>' +
            '<div class="flex-row"><span class="chip chip-blue">ID: ' + HK.esc(cred.id || '—') + '</span></div>' +
            '<div class="flex-row" style="justify-content:space-between;">' +
              (d.phone ? '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(d.phone, 'Namaste ' + d.name) + '">Call/WA</a>' : '<span></span>') +
              '<button type="button" class="btn btn-danger btn-sm" data-dd="' + HK.esc(d.id) + '">Delete</button>' +
            '</div>' +
          '</article>';
        }).join('') + '</div>' : '<div class="empty-state">No drivers added yet. Add a driver above to see their Bus Card!</div>') +
      '</section>' +
      '<section class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Staff Roles (' + db.staffRoles.length + ')</h2><button type="button" id="add-role-btn2" class="btn btn-primary btn-sm">+ New Role</button></div>' +
        '<div class="flex-row">' + (db.staffRoles.length ? db.staffRoles.map(function (r) {
          return '<span class="chip" style="background:' + HK.esc(r.color) + '22;color:' + HK.esc(r.color) + ';border:1px solid ' + HK.esc(r.color) + '66;padding:6px 12px;">🚪 ' + HK.esc(r.name) +
            (r.canMarkStudents ? ' · Att' : '') + (r.canUploadDiary ? ' · Diary' : '') +
            ' <button type="button" data-drl="' + HK.esc(r.id) + '" style="border:0;background:transparent;font-weight:800;cursor:pointer;color:inherit;margin-left:4px;">×</button></span>';
        }).join('') : '<span style="font-size:13px;opacity:0.75;">Currently Teachers &amp; Drivers are active. Tap "+ Add Staff Role" to add Peon, Guard, Clerk, etc.</span>') + '</div>' +
        (db.staffRoles.length ? '<form id="cs-form" class="form-grid" style="padding:14px;border-radius:16px;background:rgba(7,39,84,0.04);">' +
          '<div class="field"><label>Role</label><select id="cs-rl" class="select">' + db.staffRoles.map(function (r) { return '<option value="' + HK.esc(r.id) + '">' + HK.esc(r.name) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Name</label><input id="cs-nm" class="input" required placeholder="Staff name"/></div>' +
          '<div class="field"><label>Phone</label><input id="cs-ph" class="input" placeholder="Mobile"/></div>' +
          '<div class="field"><label>Login ID</label><input id="cs-id" class="input" required placeholder="STF01"/></div>' +
          '<div class="field"><label>PIN</label><input id="cs-pin" type="password" class="input" required placeholder="1234"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Staff</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Role</th><th>Login ID</th><th>Action</th></tr></thead><tbody>' +
          (db.customStaff.length ? db.customStaff.map(function (m) {
            var rl = db.staffRoles.find(function (x) { return x.id === m.roleId; });
            var c = db.auth.staff[m.id] || {};
            return '<tr><td><strong>' + HK.esc(m.name) + '</strong></td><td>' + HK.esc(rl ? rl.name : 'Staff') + '</td><td><span class="chip chip-blue">' + HK.esc(c.id || '—') + '</span></td><td><button type="button" class="btn btn-danger btn-sm" data-dcs="' + HK.esc(m.id) + '">Delete</button></td></tr>';
          }).join('') : '<tr><td colspan="4" style="text-align:center;padding:18px;">No staff members added yet.</td></tr>') +
        '</tbody></table></div>' : '') +
      '</section>';

    document.getElementById('add-role-btn').onclick = openAddRoleModal;
    document.getElementById('add-role-btn2').onclick = openAddRoleModal;
    document.getElementById('dr-form').onsubmit = function (e) {
      e.preventDefault();
      var id = HK.uid('dr');
      db.drivers.push({ id: id, name: document.getElementById('dr-name').value.trim(), phone: document.getElementById('dr-ph').value.trim(), vehicle: document.getElementById('dr-veh').value.trim(), route: document.getElementById('dr-rt').value.trim(), active: true });
      db.auth.staff[id] = { id: document.getElementById('dr-uid').value.trim().toUpperCase(), pin: document.getElementById('dr-pin').value.trim(), roleKey: 'driver' };
      save({ drivers: db.drivers, auth: db.auth }, 'Driver & School Bus added!').then(renderPage);
    };
    el.querySelectorAll('[data-dd]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-dd'); db.drivers = db.drivers.filter(function (x) { return x.id !== id; }); delete db.auth.staff[id];
        save({ drivers: db.drivers, auth: db.auth }, 'Driver removed').then(renderPage);
      };
    });
    el.querySelectorAll('[data-drl]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-drl'); db.staffRoles = db.staffRoles.filter(function (x) { return x.id !== id; });
        save({ staffRoles: db.staffRoles }, 'Role removed').then(renderPage);
      };
    });
    var cf = document.getElementById('cs-form');
    if (cf) cf.onsubmit = function (e) {
      e.preventDefault();
      var id = HK.uid('cs'), rid = document.getElementById('cs-rl').value;
      db.customStaff.push({ id: id, roleId: rid, name: document.getElementById('cs-nm').value.trim(), phone: document.getElementById('cs-ph').value.trim(), active: true });
      db.auth.staff[id] = { id: document.getElementById('cs-id').value.trim().toUpperCase(), pin: document.getElementById('cs-pin').value.trim(), roleKey: rid };
      save({ customStaff: db.customStaff, auth: db.auth }, 'Staff member added!').then(renderPage);
    };
    el.querySelectorAll('[data-dcs]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-dcs'); db.customStaff = db.customStaff.filter(function (x) { return x.id !== id; }); delete db.auth.staff[id];
        save({ customStaff: db.customStaff, auth: db.auth }, 'Removed').then(renderPage);
      };
    });
  }

  /* =========================================================
     8–10. FEES, EXAMS, SYLLABUS
     ========================================================= */
  function renderFees(el) {
    el.innerHTML =
      heroBanner('Accounts', 'Student Fees', 'Track total fees, installments & pending dues.') +
      '<section class="panel glass-strong space-y-4">' +
        '<form id="fe-form" class="form-grid">' +
          '<div class="field"><label>Student</label><input id="fe-nm" class="input" required/></div>' +
          '<div class="field"><label>Class</label><select id="fe-cl" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '">' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Total Fee (₹)</label><input id="fe-tt" type="number" min="1" class="input" required/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Record</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Total</th><th>Paid</th><th>Due</th><th>Action</th></tr></thead><tbody>' +
          (db.fees.length ? db.fees.map(function (f) {
            var paid = (f.pay || []).reduce(function (a, p) { return a + (Number(p.amount) || 0); }, 0);
            var due = Math.max(0, (Number(f.total) || 0) - paid);
            return '<tr><td><strong>' + HK.esc(f.student) + '</strong><div style="font-size:11px;opacity:0.7;">' + HK.clsLabel(f.cls) + '</div></td><td>' + HK.inr(f.total) + '</td><td style="color:#047857;font-weight:700;">' + HK.inr(paid) + '</td><td><span class="chip ' + (due === 0 ? 'chip-green' : 'chip-amber') + '">' + (due === 0 ? 'Paid' : HK.inr(due)) + '</span></td>' +
              '<td class="flex-row"><button type="button" class="btn btn-gold btn-sm" data-fp="' + HK.esc(f.id) + '">+ Pay</button><button type="button" class="btn btn-danger btn-sm" data-fd="' + HK.esc(f.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:20px;">No fee records yet.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    document.getElementById('fe-form').onsubmit = function (e) {
      e.preventDefault();
      db.fees.push({ id: HK.uid('fe'), student: document.getElementById('fe-nm').value.trim(), cls: document.getElementById('fe-cl').value, total: Number(document.getElementById('fe-tt').value), pay: [] });
      save({ fees: db.fees }, 'Fee record added').then(renderPage);
    };
    el.querySelectorAll('[data-fp]').forEach(function (b) {
      b.onclick = function () {
        var rec = db.fees.find(function (x) { return x.id === b.getAttribute('data-fp'); }); if (!rec) return;
        var mr = document.getElementById('admin-modal-root');
        mr.innerHTML = '<div class="modal-backdrop"><div class="modal-box space-y-3"><h3 class="font-display" style="margin:0;">Add Payment — ' + HK.esc(rec.student) + '</h3>' +
          '<div class="field"><label>Amount (₹)</label><input id="py-am" type="number" min="1" class="input"/></div>' +
          '<div class="field"><label>Note</label><input id="py-nt" class="input" placeholder="Cash / UPI"/></div>' +
          '<div class="flex-row" style="justify-content:flex-end;"><button type="button" class="btn btn-ghost" id="py-x">Cancel</button><button type="button" class="btn btn-primary" id="py-ok">Save</button></div></div></div>';
        document.getElementById('py-x').onclick = function () { mr.innerHTML = ''; };
        document.getElementById('py-ok').onclick = function () {
          var amt = Number(document.getElementById('py-am').value); if (!amt) return;
          if (!rec.pay) rec.pay = []; rec.pay.push({ id: HK.uid('py'), date: HK.todayISO(), amount: amt, note: document.getElementById('py-nt').value.trim() });
          mr.innerHTML = ''; save({ fees: db.fees }, 'Payment saved!').then(renderPage);
        };
      };
    });
    el.querySelectorAll('[data-fd]').forEach(function (b) {
      b.onclick = function () { db.fees = db.fees.filter(function (x) { return x.id !== b.getAttribute('data-fd'); }); save({ fees: db.fees }, 'Deleted').then(renderPage); };
    });
  }

  function renderExams(el) {
    var papers = db.exams[state.examTab] || [];
    el.innerHTML =
      heroBanner('Academics', 'Exams Schedule', 'Plan FA1–FA4, Half Yearly and Yearly date sheets.') +
      '<section class="panel glass-strong space-y-4">' +
        '<div class="tab-glide-bar" id="admin-exam-tabs">' + HK_DB.EXAM_TABS.map(function (t) {
          return '<button type="button" class="tab-glide-btn' + (state.examTab === t.key ? ' active' : '') + '" data-ex="' + t.key + '">' + t.label + '</button>';
        }).join('') + '</div>' +
        '<form id="ex-form" class="form-grid">' +
          '<div class="field"><label>Class</label><select id="ex-cl" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '">' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Subject</label><input id="ex-sb" class="input" required placeholder="Hindi / Math"/></div>' +
          '<div class="field"><label>Date</label><input id="ex-dt" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
          '<div class="field"><label>Time</label><input id="ex-tm" class="input" placeholder="09:00 AM"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" id="ex-submit" class="btn btn-primary">+ Add Paper</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Subject</th><th>Date</th><th>Time</th><th>Action</th></tr></thead><tbody>' +
          (papers.length ? papers.map(function (p) {
            return '<tr><td>' + HK.clsLabel(p.cls) + '</td><td><strong>' + HK.esc(p.subject) + '</strong></td><td>' + HK.fmtDate(p.date) + '</td><td>' + HK.esc(p.time || '—') + '</td><td><button type="button" class="btn btn-danger btn-sm" data-de="' + HK.esc(p.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:20px;">No papers scheduled.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    HK.initGlideTabs(document.getElementById('admin-exam-tabs'), 'admin-exams');
    el.querySelectorAll('[data-ex]').forEach(function (b) { b.onclick = function () { state.examTab = b.getAttribute('data-ex'); renderPage(); }; });
    document.getElementById('ex-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.examAdd) return;
      busyActions.examAdd = true;
      var btn = document.getElementById('ex-submit');
      db.exams[state.examTab].push({ id: HK.uid('ex'), cls: document.getElementById('ex-cl').value, subject: document.getElementById('ex-sb').value.trim(), date: document.getElementById('ex-dt').value, time: document.getElementById('ex-tm').value.trim() });
      save({ exams: db.exams }, 'Paper added', btn, 'Adding…').then(function () { busyActions.examAdd = false; renderPage(); });
    };
    el.querySelectorAll('[data-de]').forEach(function (b) {
      b.onclick = function () {
        if (busyActions.examDel) return;
        busyActions.examDel = true;
        db.exams[state.examTab] = db.exams[state.examTab].filter(function (x) { return x.id !== b.getAttribute('data-de'); });
        save({ exams: db.exams }, 'Removed', b, '…').then(function () { busyActions.examDel = false; renderPage(); });
      };
    });
  }

  function renderSyllabus(el) {
    var subjects = HK_DB.STANDARD_SUBJECTS[state.sylCls] || ['Hindi', 'English', 'Math'];
    if (subjects.indexOf(state.sylSubj) === -1) state.sylSubj = subjects[0];
    if (!db.syl[state.sylCls]) db.syl[state.sylCls] = [];
    var subj = db.syl[state.sylCls].find(function (s) { return s.name === state.sylSubj; });
    if (!subj) { subj = { id: HK.uid('sy'), name: state.sylSubj, chapters: [] }; db.syl[state.sylCls].push(subj); }
    var chs = subj.chapters || [];
    var done = chs.filter(function (c) { return c.done || c.status === 'done'; }).length;
    var pct = chs.length ? Math.round((done / chs.length) * 100) : 0;

    el.innerHTML =
      heroBanner('Academics', 'Syllabus Tracker (' + pct + '%)', 'Bulk paste chapters and track pending, ongoing or completed status.') +
      '<section class="panel glass-strong space-y-4">' +
        '<div class="flex-row">' +
          '<select id="sy-cl" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === state.sylCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' +
          '<select id="sy-sb" class="select" style="width:auto;">' + subjects.map(function (s) { return '<option value="' + s + '"' + (s === state.sylSubj ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
        '</div>' +
        '<div class="progress-bar"><div style="width:' + pct + '%;"></div></div>' +
        '<form id="sy-form" class="space-y-3">' +
          '<div class="field"><label>Paste Chapters (one per line)</label><textarea id="sy-txt" class="textarea" placeholder="Chapter 1: Numbers&#10;Chapter 2: Fractions"></textarea></div>' +
          '<button type="submit" class="btn btn-primary btn-sm">+ Add Chapters</button>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Chapter</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
          (chs.length ? chs.map(function (c) {
            var st = c.status || (c.done ? 'done' : 'pending');
            return '<tr><td><strong>' + HK.esc(c.name) + '</strong></td><td><select class="select" style="width:auto;" data-cs="' + HK.esc(c.id) + '">' +
              '<option value="pending"' + (st === 'pending' ? ' selected' : '') + '>Pending</option>' +
              '<option value="ongoing"' + (st === 'ongoing' ? ' selected' : '') + '>Ongoing</option>' +
              '<option value="done"' + (st === 'done' ? ' selected' : '') + '>Done</option></select></td>' +
              '<td><button type="button" class="btn btn-danger btn-sm" data-dc="' + HK.esc(c.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="3" style="text-align:center;padding:20px;">No chapters added yet.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    document.getElementById('sy-cl').onchange = function () { state.sylCls = this.value; renderPage(); };
    document.getElementById('sy-sb').onchange = function () { state.sylSubj = this.value; renderPage(); };
    document.getElementById('sy-form').onsubmit = function (e) {
      e.preventDefault();
      var lines = HK.parseChaptersText(document.getElementById('sy-txt').value);
      lines.forEach(function (nm) { subj.chapters.push({ id: HK.uid('ch'), name: nm, done: false, status: 'pending' }); });
      save({ syl: db.syl }, lines.length + ' chapter(s) added!').then(renderPage);
    };
    el.querySelectorAll('[data-cs]').forEach(function (s) {
      s.onchange = function () {
        var ch = subj.chapters.find(function (x) { return x.id === s.getAttribute('data-cs'); });
        if (ch) { ch.status = s.value; ch.done = s.value === 'done'; }
        save({ syl: db.syl }, 'Status updated').then(renderPage);
      };
    });
    el.querySelectorAll('[data-dc]').forEach(function (b) {
      b.onclick = function () { subj.chapters = subj.chapters.filter(function (x) { return x.id !== b.getAttribute('data-dc'); }); save({ syl: db.syl }, 'Removed').then(renderPage); };
    });
  }

  /* =========================================================
     11. YEARLY CALENDAR (calendar.html) — Full Apr 2027 – Mar 2028 + Festival Graphics
     ========================================================= */
  function renderCalendar(el) {
    // Combine saved events with default 2027-28 holidays if calendar is empty
    var entries = db.cal.length ? db.cal : HK_DB.buildOptional2027Calendar();
    var byDate = {};
    entries.forEach(function (ev) {
      if (!byDate[ev.date]) byDate[ev.date] = [];
      byDate[ev.date].push(ev);
    });

    var months = [];
    for (var i = 0; i < 12; i++) {
      var m = (3 + i) % 12; // April (3) -> March (2)
      var y = i < 9 ? 2027 : 2028;
      months.push({ y: y, m: m });
    }

    var monthsHtml = months.map(function (mo) {
      var firstDow = new Date(mo.y, mo.m, 1).getDay();
      var daysCount = new Date(mo.y, mo.m + 1, 0).getDate();
      var prefix = mo.y + '-' + HK.pad(mo.m + 1) + '-';
      var cells = [];
      for (var b = 0; b < firstDow; b++) cells.push('<div class="cal-day-cell empty"></div>');
      var monthEvents = [];
      var seenNames = {};
      for (var d = 1; d <= daysCount; d++) {
        var iso = prefix + HK.pad(d);
        var evs = byDate[iso] || [];
        var isSun = new Date(mo.y, mo.m, d).getDay() === 0;
        var cls = evs.length ? evs[0].type : isSun ? 'sun' : '';
        var tip = evs.map(function (e) { return e.name; }).join(', ') || (isSun ? 'Sunday' : '');
        cells.push('<div class="cal-day-cell ' + cls + '" title="' + HK.esc(tip) + '">' + d + '</div>');
        evs.forEach(function (ev) {
          var key = ev.name + '|' + ev.type;
          if (ev.type === 'exam' && seenNames[key]) return;
          seenNames[key] = true;
          monthEvents.push(ev);
        });
      }

      var festHtml = monthEvents.length
        ? '<div class="cal-fest-list">' + monthEvents.map(function (ev) {
            return '<div class="cal-fest-row">' +
              HK.festivalGraphic(ev.name, ev.type) +
              '<div style="min-width:0;flex:1;"><div style="font-weight:800;line-height:1.2;">' + HK.esc(ev.name) + '</div><div style="font-size:10.5px;opacity:0.72;">' + HK.fmtDate(ev.date) + ' · ' + HK.esc(ev.type) + '</div></div>' +
              (db.cal.length ? '<button type="button" data-dca="' + HK.esc(ev.id) + '" style="border:0;background:transparent;color:#be123c;font-weight:800;cursor:pointer;font-size:15px;" title="Remove">×</button>' : '') +
            '</div>';
          }).join('') + '</div>'
        : '<div style="font-size:11.5px;opacity:0.6;text-align:center;padding:4px 0;">Regular school days</div>';

      return '<article class="cal-month-card">' +
        '<div class="cal-month-head"><span class="cal-month-title">' + HK.MONS_FULL[mo.m] + ' ' + mo.y + '</span><span class="chip chip-amber">' + monthEvents.length + '</span></div>' +
        '<div>' +
          '<div class="att-cal-dow"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div>' +
          '<div class="att-cal-grid">' + cells.join('') + '</div>' +
        '</div>' +
        festHtml +
      '</article>';
    }).join('');

    el.innerHTML =
      heroBanner('Session 2027 – 2028', 'Yearly Calendar (Apr 2027 – Mar 2028)', 'Full academic year with Indian holidays, festivals, exams & school functions.',
        '<button type="button" id="load-hol" class="btn btn-gold">Load / Reset 2027-28 Holidays</button>') +
      '<section class="panel glass-strong space-y-3">' +
        '<div class="flex-row" style="font-size:12px;font-weight:700;">' +
          '<span><i class="leg-dot" style="background:#d1fae5;border:1px solid #6ee7b7;"></i>Holiday / Festival</span>' +
          '<span><i class="leg-dot" style="background:#ffe4e6;border:1px solid #fda4af;"></i>Exam</span>' +
          '<span><i class="leg-dot" style="background:#dbeafe;border:1px solid #93c5fd;"></i>Event / Function</span>' +
          '<span><i class="leg-dot" style="background:#fee2e2;border:1px solid #fca5a5;"></i>Sunday</span>' +
        '</div>' +
        '<form id="ca-form" class="form-grid">' +
          '<div class="field"><label>Date</label><input id="ca-dt" type="date" class="input" required value="2027-04-15"/></div>' +
          '<div class="field"><label>Event / Festival Name</label><input id="ca-nm" class="input" required placeholder="e.g. Diwali / Annual Day"/></div>' +
          '<div class="field"><label>Type</label><select id="ca-tp" class="select"><option value="holiday">Holiday</option><option value="exam">Exam</option><option value="event">Event</option><option value="function">Function</option></select></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Event</button></div>' +
        '</form>' +
      '</section>' +
      '<section class="cal-months-grid">' + monthsHtml + '</section>';

    document.getElementById('load-hol').onclick = function () {
      db.cal = HK_DB.buildOptional2027Calendar();
      save({ cal: db.cal }, '2027-28 Holidays & Exams loaded!').then(renderPage);
    };
    document.getElementById('ca-form').onsubmit = function (e) {
      e.preventDefault();
      if (!db.cal.length) db.cal = HK_DB.buildOptional2027Calendar();
      db.cal.push({ id: HK.uid('cd'), date: document.getElementById('ca-dt').value, name: document.getElementById('ca-nm').value.trim(), type: document.getElementById('ca-tp').value });
      save({ cal: db.cal }, 'Event added!').then(renderPage);
    };
    el.querySelectorAll('[data-dca]').forEach(function (b) {
      b.onclick = function () { db.cal = db.cal.filter(function (x) { return x.id !== b.getAttribute('data-dca'); }); save({ cal: db.cal }, 'Removed').then(renderPage); };
    });
  }

  /* =========================================================
     12. STAFF LEAVES (leaves.html) — Auto-fill 'L' Across Approved Dates
     ========================================================= */
  function staffName(id) {
    var t = db.teachers.find(function (x) { return x.id === id; }); if (t) return t.name + ' (Teacher)';
    var d = db.drivers.find(function (x) { return x.id === id; }); if (d) return d.name + ' (Driver)';
    var c = db.customStaff.find(function (x) { return x.id === id; }); if (c) return c.name + ' (Staff)';
    return id;
  }

  function applyLeaveToAttendance(lv, markLeave) {
    var dates = HK.datesInRange(lv.from, lv.to);
    var isTeacher = db.teachers.some(function (t) { return t.id === lv.teacherId; });
    var isDriver = db.drivers.some(function (d) { return d.id === lv.teacherId; });
    var customRec = db.customStaff.find(function (c) { return c.id === lv.teacherId; });

    dates.forEach(function (dt) {
      var day = ensureDay(dt);
      if (isTeacher) {
        if (markLeave) day.teachers[lv.teacherId] = 'L';
        else if (day.teachers[lv.teacherId] === 'L') delete day.teachers[lv.teacherId];
      } else if (isDriver) {
        if (markLeave) day.drivers[lv.teacherId] = 'L';
        else if (day.drivers[lv.teacherId] === 'L') delete day.drivers[lv.teacherId];
      } else if (customRec) {
        if (!day.custom[customRec.roleId]) day.custom[customRec.roleId] = {};
        if (markLeave) day.custom[customRec.roleId][lv.teacherId] = 'L';
        else if (day.custom[customRec.roleId][lv.teacherId] === 'L') delete day.custom[customRec.roleId][lv.teacherId];
      }
    });
  }

  function renderLeaves(el) {
    el.innerHTML =
      heroBanner('Approvals', 'Staff Leaves (' + db.leaves.length + ')', 'When you approve a leave, those days automatically become Leave (L) in Attendance & lock check-in.') +
      '<section class="panel glass-strong">' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Staff</th><th>Dates</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
          (db.leaves.length ? db.leaves.map(function (l) {
            var daysCnt = HK.datesInRange(l.from, l.to).length;
            return '<tr><td><strong>' + HK.esc(staffName(l.teacherId)) + '</strong></td><td>' + HK.fmtDate(l.from) + ' → ' + HK.fmtDate(l.to) + '<div style="font-size:11px;opacity:0.7;">' + daysCnt + ' day' + (daysCnt === 1 ? '' : 's') + '</div></td><td>' + HK.esc(l.reason) + '</td>' +
              '<td><span class="chip ' + (l.approved ? 'chip-green' : 'chip-amber') + '">' + (l.approved ? 'Approved · L Marked' : 'Pending') + '</span></td>' +
              '<td class="flex-row"><button type="button" class="btn btn-success btn-sm" data-la="' + HK.esc(l.id) + '">' + (l.approved ? 'Undo' : 'Approve') + '</button><button type="button" class="btn btn-danger btn-sm" data-ld="' + HK.esc(l.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:24px;">No leave applications yet.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    el.querySelectorAll('[data-la]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-la');
        if (busyActions['la_' + id]) return;
        var lv = db.leaves.find(function (x) { return x.id === id; });
        if (!lv) return;
        busyActions['la_' + id] = true;
        lv.approved = !lv.approved;
        lv.approvedAt = lv.approved ? Date.now() : null;
        applyLeaveToAttendance(lv, lv.approved);
        db.notices = (db.notices || []).filter(function (n) { return n.leaveId !== lv.id; });
        if (lv.approved) {
          db.notices.unshift({
            id: HK.uid('nt_lv'),
            leaveId: lv.id,
            targetUserId: lv.teacherId,
            title: 'Your leave has been approved',
            body: 'Leave approved from ' + HK.fmtDate(lv.from) + ' to ' + HK.fmtDate(lv.to) + (lv.reason ? ' (' + lv.reason + ')' : '') + '. Attendance is marked Leave for these dates.',
            date: HK.todayISO(),
            createdAt: Date.now(),
            kind: 'leave',
          });
        }
        save({ leaves: db.leaves, att: db.att, notices: db.notices }, lv.approved ? 'Leave approved — notified staff!' : 'Leave approval undone', b, lv.approved ? 'Approving…' : 'Updating…')
          .then(function () { busyActions['la_' + id] = false; renderPage(); });
      };
    });
    el.querySelectorAll('[data-ld]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-ld');
        if (busyActions['ld_' + id]) return;
        busyActions['ld_' + id] = true;
        var lv = db.leaves.find(function (x) { return x.id === id; });
        if (lv && lv.approved) applyLeaveToAttendance(lv, false);
        db.leaves = db.leaves.filter(function (x) { return x.id !== id; });
        db.notices = (db.notices || []).filter(function (n) { return n.leaveId !== id; });
        save({ leaves: db.leaves, att: db.att, notices: db.notices }, 'Leave deleted', b, '…')
          .then(function () { busyActions['ld_' + id] = false; renderPage(); });
      };
    });
  }

  /* =========================================================
     13. NOTICES (notices.html)
     ========================================================= */
  function renderNotices(el) {
    var publicNotices = (db.notices || []).filter(function (n) { return !n.targetUserId; });
    el.innerHTML =
      heroBanner('Announcements', 'School Notices (' + publicNotices.length + ')', 'Broadcast updates to teachers, drivers and all staff.') +
      '<section class="panel glass-strong space-y-4">' +
        '<form id="nt-form" class="space-y-3">' +
          '<div class="form-grid">' +
            '<div class="field"><label>Title</label><input id="nt-t" class="input" required placeholder="Notice heading"/></div>' +
            '<div class="field"><label>Category</label><select id="nt-k" class="select"><option value="general">General</option><option value="holiday">Holiday</option><option value="exam">Exam</option><option value="event">Event</option></select></div>' +
            '<div class="field"><label>Show on Home Until (Optional)</label><input id="nt-exp" type="date" class="input"/></div>' +
          '</div>' +
          '<div class="field"><label>Message</label><textarea id="nt-b" class="textarea" required placeholder="Write announcement..."></textarea></div>' +
          '<button type="submit" class="btn btn-primary">+ Publish Notice</button>' +
        '</form>' +
        '<div class="space-y-3">' + (publicNotices.length ? publicNotices.map(function (n) {
          return '<div class="person-card" style="flex-direction:row;justify-content:space-between;align-items:flex-start;gap:12px;">' +
            '<div style="min-width:0;flex:1;"><span class="chip chip-blue">' + HK.esc(n.kind || 'general') + '</span> <strong style="margin-left:6px;">' + HK.esc(n.title) + '</strong><p style="margin:6px 0 4px;font-size:13.5px;line-height:1.45;" class="break-words">' + HK.esc(n.body) + '</p><small style="opacity:0.65;">Posted ' + HK.fmtDate(n.date) + (n.expiresDate ? ' · Until ' + HK.fmtDate(n.expiresDate) : ' · Shows 5 days on Home') + '</small></div>' +
            '<button type="button" class="btn btn-danger btn-sm" data-dn="' + HK.esc(n.id) + '">Delete</button>' +
          '</div>';
        }).join('') : '<div class="empty-state">No notices posted yet.</div>') + '</div>' +
      '</section>';

    document.getElementById('nt-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.ntAdd) return;
      busyActions.ntAdd = true;
      var btn = e.target.querySelector('button[type="submit"]');
      var exp = document.getElementById('nt-exp').value;
      db.notices.unshift({
        id: HK.uid('nt'),
        title: document.getElementById('nt-t').value.trim(),
        body: document.getElementById('nt-b').value.trim(),
        date: HK.todayISO(),
        expiresDate: exp || '',
        createdAt: Date.now(),
        pinned: false,
        kind: document.getElementById('nt-k').value,
      });
      save({ notices: db.notices }, 'Notice published!', btn, 'Publishing…').then(function () { busyActions.ntAdd = false; renderPage(); });
    };
    el.querySelectorAll('[data-dn]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-dn');
        if (busyActions['dn_' + id]) return;
        busyActions['dn_' + id] = true;
        db.notices = db.notices.filter(function (x) { return x.id !== id; });
        save({ notices: db.notices }, 'Deleted', b, '…').then(function () { busyActions['dn_' + id] = false; renderPage(); });
      };
    });
  }

  /* =========================================================
     14. SETTINGS (settings.html) — Staff IDs/Passwords Manager + No Firebase Text!
     ========================================================= */
  function renderSettings(el) {
    var allStaff = [];
    db.teachers.forEach(function (t) { allStaff.push({ id: t.id, name: t.name, role: 'Teacher' }); });
    db.drivers.forEach(function (d) { allStaff.push({ id: d.id, name: d.name, role: 'Driver' }); });
    db.customStaff.forEach(function (c) {
      var rl = db.staffRoles.find(function (r) { return r.id === c.roleId; });
      allStaff.push({ id: c.id, name: c.name, role: rl ? rl.name : 'Staff' });
    });

    el.innerHTML =
      heroBanner('Configuration', 'Settings', 'Manage school timings, Principal password, staff login IDs & backups.') +
      '<section class="panel glass-strong space-y-3">' +
        '<h2 class="panel-title">School Timings</h2>' +
        '<form id="se-form" class="form-grid">' +
          '<div class="field"><label>School Name</label><input id="se-nm" class="input" value="' + HK.esc(db.settings.schoolName || '') + '"/></div>' +
          '<div class="field"><label>Opening Time</label><input id="se-st" type="time" class="input" value="' + HK.esc(db.settings.startTime || '08:00') + '"/></div>' +
          '<div class="field"><label>Half-Day Cutoff</label><input id="se-ct" type="time" class="input" value="' + HK.esc(db.settings.cutoff || '09:15') + '"/></div>' +
          '<div class="field"><label>Closing Time</label><input id="se-lk" type="time" class="input" value="' + HK.esc(db.settings.lock || '15:00') + '"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Save Settings</button></div>' +
        '</form>' +
      '</section>' +
      '<section class="panel glass-strong space-y-3">' +
        '<h2 class="panel-title">Principal Login Password</h2>' +
        '<form id="pw-form" class="form-grid">' +
          '<div class="field"><label>Admin ID</label><input id="naid" class="input" value="' + HK.esc((db.auth.admin && db.auth.admin.id) || '') + '" required/></div>' +
          '<div class="field"><label>New Password</label><input id="npw" type="password" minlength="4" class="input" required placeholder="4+ characters"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">Update Password</button></div>' +
        '</form>' +
      '</section>' +
      '<section class="panel glass-strong space-y-3">' +
        '<div class="panel-head"><h2 class="panel-title">Teachers &amp; Staff Login IDs (' + allStaff.length + ')</h2><span class="chip chip-blue">View &amp; Edit</span></div>' +
        (allStaff.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Role</th><th>Login ID</th><th>PIN / Password</th><th>Action</th></tr></thead><tbody>' +
          allStaff.map(function (stf) {
            var cred = (db.auth.staff && db.auth.staff[stf.id]) || { id: '', pin: '' };
            var show = !!state.revealedCreds[stf.id];
            return '<tr>' +
              '<td><strong>' + HK.esc(stf.name) + '</strong></td>' +
              '<td><span class="chip chip-slate">' + HK.esc(stf.role) + '</span></td>' +
              '<td><input class="input" style="min-height:36px;padding:6px 9px;min-width:105px;" id="cid-' + HK.esc(stf.id) + '" value="' + HK.esc(cred.id || '') + '"/></td>' +
              '<td><div class="flex-row" style="flex-wrap:nowrap;">' +
                '<input class="input" style="min-height:36px;padding:6px 9px;min-width:95px;" type="' + (show ? 'text' : 'password') + '" id="cpn-' + HK.esc(stf.id) + '" value="' + HK.esc(cred.pin || '') + '"/>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-eye="' + HK.esc(stf.id) + '">' + (show ? 'Hide' : 'Show') + '</button>' +
              '</div></td>' +
              '<td><button type="button" class="btn btn-primary btn-sm" data-save-cred="' + HK.esc(stf.id) + '">Save</button></td>' +
            '</tr>';
          }).join('') +
        '</tbody></table></div>' : '<div class="empty-state">No teachers or staff added yet.</div>') +
      '</section>' +
      '<section class="panel glass-strong space-y-3">' +
        '<h2 class="panel-title">Backup &amp; Restore</h2>' +
        '<div class="flex-row">' +
          '<button type="button" id="b-dl" class="btn btn-primary btn-sm">Download Backup</button>' +
          '<label class="btn btn-ghost btn-sm" style="cursor:pointer;">Restore Backup<input id="b-up" type="file" accept="application/json" style="display:none;"/></label>' +
        '</div>' +
      '</section>';

    document.getElementById('se-form').onsubmit = function (e) {
      e.preventDefault();
      db.settings.schoolName = document.getElementById('se-nm').value.trim() || 'H.K. Hind Public School';
      db.settings.startTime = document.getElementById('se-st').value || '08:00';
      db.settings.cutoff = document.getElementById('se-ct').value || '09:15';
      db.settings.lock = document.getElementById('se-lk').value || '15:00';
      save({ settings: db.settings }, 'Settings saved!').then(function () { HK.updateHeaderBrand(db.settings); renderPage(); });
    };
    document.getElementById('pw-form').onsubmit = function (e) {
      e.preventDefault();
      db.auth.admin.id = document.getElementById('naid').value.trim().toUpperCase() || db.auth.admin.id;
      db.auth.admin.password = document.getElementById('npw').value.trim();
      db.auth.admin.setupDone = true;
      save({ auth: db.auth }, 'Principal login updated!').then(renderPage);
    };
    el.querySelectorAll('[data-eye]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-eye');
        state.revealedCreds[id] = !state.revealedCreds[id];
        renderPage();
      };
    });
    el.querySelectorAll('[data-save-cred]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-save-cred');
        var newId = document.getElementById('cid-' + id).value.trim().toUpperCase();
        var newPin = document.getElementById('cpn-' + id).value.trim();
        if (!newId || newPin.length < 4) return HK.toast('Enter valid ID and 4+ digit PIN.', 'err');
        if (!db.auth.staff[id]) db.auth.staff[id] = {};
        db.auth.staff[id].id = newId;
        db.auth.staff[id].pin = newPin;
        save({ auth: db.auth }, 'Login updated!').then(renderPage);
      };
    });
    document.getElementById('b-dl').onclick = function () {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
      a.download = 'hk-hind-backup-' + HK.todayISO() + '.json'; a.click();
    };
    document.getElementById('b-up').onchange = function () {
      var f = this.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var next = HK_DB.normalizeDB(JSON.parse(r.result));
          HK_DB.pushFullDB(next).then(function (st) {
            if (st === 'live') { db = next; cacheNow(); HK.toast('Backup restored!', 'ok'); renderPage(); }
          });
        } catch (err) { HK.toast('Invalid backup file', 'err'); }
      };
      r.readAsText(f);
    };
  }

  function renderPage() {
    var el = document.getElementById('admin-page-content');
    if (!el) return;
    if (page === 'admin') renderAdminHub(el);
    else if (page === 'main') renderMain(el);
    else if (page === 'attendance') renderAttendance(el);
    else if (page === 'diary') renderDiary(el);
    else if (page === 'students') renderStudents(el);
    else if (page === 'teachers') renderTeachers(el);
    else if (page === 'staff') renderStaff(el);
    else if (page === 'fees') renderFees(el);
    else if (page === 'exams') renderExams(el);
    else if (page === 'syllabus') renderSyllabus(el);
    else if (page === 'calendar') renderCalendar(el);
    else if (page === 'leaves') renderLeaves(el);
    else if (page === 'notices') renderNotices(el);
    else if (page === 'settings') renderSettings(el);
  }

  // Frame 1: render immediately from cached DB (no blank-then-loaded double flicker!)
  HK.mountAdminChrome(page, db.settings);
  renderPage();
  setInterval(function () { HK.updateClockUI(db.settings); }, 1000);

  // Silent background updates (only re-render when real data changes & no modal or action is active)
  HK_DB.subscribeDB(
    function (liveDb) {
      db = liveDb;
      HK.updateHeaderBrand(db.settings);
      HK.updateClockUI(db.settings);
      var modalOpen = document.getElementById('admin-modal-root') && document.getElementById('admin-modal-root').children.length > 0;
      var activeTag = document.activeElement ? document.activeElement.tagName : '';
      var anyBusy = Object.keys(busyActions).some(function (k) { return busyActions[k]; });
      if (!modalOpen && !anyBusy && activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
        renderPage();
      }
    },
    function () {}
  );
})();
