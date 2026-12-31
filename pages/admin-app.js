/* H.K. Hind Public School — Multi-Page Admin Console Controller (Pure JS + Live Firebase RTDB) */
(function () {
  'use strict';

  var session = HK.requireAdmin();
  if (!session) return;

  var page = document.body.getAttribute('data-page') || 'admin';
  var db = HK_DB.createEmptyDB();
  var state = {
    attDate: HK.todayISO(),
    attCat: 'teachers',
    attCls: '1',
    diaryDate: HK.todayISO(),
    diaryCls: '1',
    stFilter: 'ALL',
    stSearch: '',
    tcFilter: 'all',
    examTab: 'fa1',
    sylCls: '1',
    sylSubj: 'Hindi',
  };

  function save(slices, msg) {
    return HK_DB.patchSlices(slices).then(function (status) {
      HK.setSyncBadge(status);
      if (status === 'live') { if (msg) HK.toast(msg, 'ok'); }
      else HK.toast('Sync issue: ' + status, 'err');
      return status;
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

  function getDiaryCount(date, cls) {
    var m = db.diaryPhotos && db.diaryPhotos[date] && db.diaryPhotos[date][cls];
    if (m) return Object.keys(m).length;
    return (db.diaryMeta && db.diaryMeta[date + '|' + cls]) || 0;
  }

  function getDiaryPhotos(date, cls) {
    var byDate = (db.diaryPhotos && db.diaryPhotos[date]) || {};
    var out = [];
    if (cls === 'ALL') {
      Object.keys(byDate).forEach(function (c) {
        var m = byDate[c] || {};
        Object.keys(m).forEach(function (id) { if (m[id]) out.push(m[id]); });
      });
    } else {
      var m2 = byDate[cls] || {};
      Object.keys(m2).forEach(function (id) { if (m2[id]) out.push(m2[id]); });
    }
    return out.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }

  function buckets(list, map, checkLeave, today) {
    var P = [], H = [], A = [], L = [], U = [];
    (list || []).forEach(function (p) {
      var m = (map || {})[p.id];
      var onLeave = checkLeave && (db.leaves || []).some(function (lv) {
        return lv.teacherId === p.id && HK.isDateInRange(today, lv.from, lv.to);
      });
      if (m === 'P') P.push(p.name);
      else if (m === 'H') H.push(p.name);
      else if (m === 'A') A.push(p.name);
      else if (onLeave) L.push(p.name);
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

  function openAddRoleModal() {
    var root = document.getElementById('admin-modal-root');
    var chosen = HK_DB.ROLE_COLORS[db.staffRoles.length % HK_DB.ROLE_COLORS.length];
    root.innerHTML =
      '<div class="modal-backdrop" id="role-modal">' +
        '<div class="modal-box space-y-4">' +
          '<div>' +
            '<h3 class="font-display" style="margin:0;font-size:22px;">Add New Staff Role</h3>' +
            '<p style="margin:4px 0 0;font-size:12.5px;color:#475569;">Automatically creates a new card on Dashboard, Attendance category &amp; Classroom Door on User Portal!</p>' +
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
      save({ staffRoles: db.staffRoles }, 'Added "' + nm + '" — live on User Doors & Attendance!').then(renderPage);
    };
  }

  function heroBanner(kicker, title, sub, btnHtml) {
    return '<section class="hero-banner glass-navy animate-fade-up">' +
      '<div style="min-width:0;flex:1 1 240px;">' +
        '<div class="hb-kicker">' + HK.esc(kicker) + '</div>' +
        '<h1 class="hb-title">' + HK.esc(title) + '</h1>' +
        '<p class="hb-sub">' + HK.esc(sub) + '</p>' +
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

  /* =========================================================
     1. ADMIN HUB (admin.html) — Principal Doors Gallery!
     ========================================================= */
  function renderAdminHub(el) {
    var st = HK.getClockState(db.settings);
    var today = HK.todayISO();
    var day = ensureDay(today);
    var activeT = db.teachers.filter(function (t) { return t.active !== false; });
    var activeD = db.drivers.filter(function (d) { return d.active !== false; });
    var diaryDone = HK_DB.CLASSES.filter(function (c) { return getDiaryCount(today, c) > 0; }).length;
    var pendingLv = db.leaves.filter(function (l) { return !l.approved; }).length;

    var tiles = [
      { href: './main.html', icon: '📊', title: 'Main Overview', sub: 'Daily summary, diary board & live counts', accent: '#1d4ed8', soft: '#dbeafe' },
      { href: './attendance.html', icon: '✅', title: 'Attendance', sub: 'Teachers, drivers, staff & student register', accent: '#059669', soft: '#d1fae5' },
      { href: './diary.html', icon: '📔', title: 'Class Diary', sub: diaryDone + '/' + HK_DB.CLASSES.length + ' classes uploaded today', accent: '#d97706', soft: '#fef3c7' },
      { href: './students.html', icon: '🎒', title: 'Students', sub: db.students.length + ' enrolled students', accent: '#0369a1', soft: '#e0f2fe' },
      { href: './teachers.html', icon: '👩‍🏫', title: 'Teachers', sub: activeT.length + ' teachers · ID & PIN logins', accent: '#7c3aed', soft: '#ede9fe' },
      { href: './staff.html', icon: '🚌', title: 'Drivers & Staff', sub: activeD.length + ' drivers · ' + db.staffRoles.length + ' custom roles', accent: '#b45309', soft: '#fde68a' },
      { href: './fees.html', icon: '💳', title: 'Fees', sub: db.fees.length + ' fee accounts', accent: '#0f766e', soft: '#ccfbf1' },
      { href: './exams.html', icon: '📝', title: 'Exams', sub: 'FA1–FA4, Half Yearly & Yearly', accent: '#be123c', soft: '#ffe4e6' },
      { href: './syllabus.html', icon: '📚', title: 'Syllabus', sub: 'Chapters progress & bulk paste', accent: '#4338ca', soft: '#e0e7ff' },
      { href: './calendar.html', icon: '📅', title: 'Yearly Calendar', sub: db.cal.length + ' holidays & events', accent: '#047857', soft: '#d1fae5' },
      { href: './leaves.html', icon: '🗓️', title: 'Staff Leaves', sub: pendingLv + ' pending requests', accent: '#c2410c', soft: '#ffedd5' },
      { href: './notices.html', icon: '📢', title: 'Notices', sub: db.notices.length + ' campus announcements', accent: '#1e40af', soft: '#dbeafe' },
      { href: './settings.html', icon: '⚙️', title: 'Settings & Backup', sub: 'Timings, password, Firebase & JSON', accent: '#334155', soft: '#e2e8f0' },
    ];

    var tP = activeT.filter(function (t) { return day.teachers[t.id] === 'P' || day.teachers[t.id] === 'H'; }).length;
    var sP = db.students.filter(function (s) { return day.students[s.id] === 'P' || day.students[s.id] === 'H'; }).length;

    el.innerHTML =
      heroBanner(
        st.isSunday ? 'Sunday Holiday Mode' : HK.fmtDate(today),
        st.greeting + ', Principal',
        'Choose any school room door below — every page is synced live to Firebase.',
        '<button type="button" id="add-role-btn" class="btn btn-gold">+ Add Staff Role</button>'
      ) +
      '<div class="kpi-grid">' +
        '<a href="./students.html" class="kpi-card"><div class="kpi-label">Students Today</div><div class="kpi-val" style="color:#047857;">' + sP + '<span style="font-size:15px;opacity:0.5;">/' + db.students.length + '</span></div><div class="kpi-sub">Tap to manage</div></a>' +
        '<a href="./teachers.html" class="kpi-card"><div class="kpi-label">Teachers</div><div class="kpi-val" style="color:#072754;">' + activeT.length + '</div><div class="kpi-sub">' + tP + ' present today</div></a>' +
        '<a href="./staff.html" class="kpi-card"><div class="kpi-label">Drivers</div><div class="kpi-val" style="color:#d97706;">' + activeD.length + '</div><div class="kpi-sub">' + db.staffRoles.length + ' custom roles</div></a>' +
        '<a href="./diary.html" class="kpi-card"><div class="kpi-label">Diary Today</div><div class="kpi-val" style="color:#1d4ed8;">' + diaryDone + '<span style="font-size:15px;opacity:0.5;">/' + HK_DB.CLASSES.length + '</span></div><div class="kpi-sub">Synced live</div></a>' +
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
     2. MAIN OVERVIEW (main.html) — Restored Beloved Dashboard!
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

    var feeTotal = db.fees.reduce(function (s, f) { return s + (Number(f.total) || 0); }, 0);
    var feePaid = db.fees.reduce(function (s, f) {
      return s + (f.pay || []).reduce(function (a, p) { return a + (Number(p.amount) || 0); }, 0);
    }, 0);
    var feeDue = Math.max(0, feeTotal - feePaid);
    var pendingLv = db.leaves.filter(function (l) { return !l.approved; }).length;
    var diaryDone = HK_DB.CLASSES.filter(function (c) { return getDiaryCount(today, c) > 0; }).length;

    var customCards = db.staffRoles.length
      ? '<section><div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;margin:0 0 8px 4px;opacity:0.8;">Custom Staff Categories (' + db.staffRoles.length + ')</div>' +
        '<div class="kpi-grid">' + db.staffRoles.map(function (r) {
          var mem = db.customStaff.filter(function (m) { return m.roleId === r.id && m.active !== false; });
          var rAtt = (day.custom && day.custom[r.id]) || {};
          var pres = mem.filter(function (m) { return rAtt[m.id] === 'P' || rAtt[m.id] === 'H'; }).length;
          return '<a href="./staff.html" class="kpi-card"><div style="display:flex;justify-content:space-between;align-items:center;"><span class="kpi-label">' + HK.esc(r.name) + '</span><span style="width:11px;height:11px;border-radius:99px;background:' + HK.esc(r.color) + ';"></span></div><div class="kpi-val">' + mem.length + '</div><div class="kpi-sub">' + pres + ' present today</div></a>';
        }).join('') + '</div></section>'
      : '';

    var diaryBoard = HK_DB.CLASSES.map(function (c) {
      var cnt = getDiaryCount(today, c);
      var sent = !!(db.diarySent[today + '__' + c] || db.diarySent[today + '|' + c]);
      var cls = sent ? 'sent' : cnt > 0 ? 'uploaded' : '';
      return '<a href="./diary.html" class="diary-pill ' + cls + '">' +
        '<div style="font-size:12px;font-weight:800;">' + HK.clsLabel(c) + '</div>' +
        '<div style="font-size:10.5px;font-weight:700;margin-top:2px;">' + (sent ? 'Sent' : cnt > 0 ? cnt + ' photo' : 'Pending') + '</div>' +
      '</a>';
    }).join('');

    el.innerHTML =
      heroBanner(
        st.isSunday ? 'Sunday Holiday Mode' : HK.fmtDate(today),
        st.greeting + ', Principal',
        st.isSunday ? 'Campus is closed today for Sunday holiday. Records stay synced live.' : 'Live school overview synced across all devices via Firebase.',
        '<button type="button" id="add-role-btn" class="btn btn-gold">+ Add Staff Role</button>'
      ) +
      '<div class="kpi-grid">' +
        '<a href="./students.html" class="kpi-card"><div class="kpi-label">Students Today</div><div class="kpi-val" style="color:#047857;">' + (sB.P.length + sB.H.length) + '<span style="font-size:15px;opacity:0.5;">/' + db.students.length + '</span></div><div class="kpi-sub">' + sB.A.length + ' absent · ' + sB.U.length + ' unmarked</div></a>' +
        '<a href="./teachers.html" class="kpi-card"><div class="kpi-label">Total Teachers</div><div class="kpi-val" style="color:#072754;">' + activeT.length + '</div><div class="kpi-sub">' + tB.P.length + ' present · ' + tB.H.length + ' half · ' + tB.A.length + ' absent</div></a>' +
        '<a href="./staff.html" class="kpi-card"><div class="kpi-label">Total Drivers</div><div class="kpi-val" style="color:#1d4ed8;">' + activeD.length + '</div><div class="kpi-sub">' + dB.P.length + ' present · ' + dB.A.length + ' absent</div></a>' +
        '<a href="./diary.html" class="kpi-card"><div class="kpi-label">Diary Uploaded</div><div class="kpi-val" style="color:#d97706;">' + diaryDone + '<span style="font-size:15px;opacity:0.5;">/' + HK_DB.CLASSES.length + '</span></div><div class="kpi-sub">Live cloud sync</div></a>' +
      '</div>' +
      customCards +
      '<section class="panel glass-strong">' +
        '<div class="panel-head"><div><h2 class="panel-title">Diary Today · ' + HK.fmtDate(today) + '</h2><div style="font-size:12px;opacity:0.76;margin-top:3px;">Amber = photo uploaded · Green = shared. Synced across devices.</div></div>' +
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
          '<div><div class="panel-head"><h2 class="panel-title">Drivers &amp; Fees</h2><a href="./leaves.html" style="font-size:12px;font-weight:800;color:#1d4ed8;">Leaves (' + pendingLv + ')</a></div>' +
          statusLineHtml('Drivers In', dB.P, '#047857') +
          statusLineHtml('Drivers Out', dB.A, '#be123c') + '</div>' +
          '<a href="./fees.html" style="border-radius:16px;padding:13px 15px;background:rgba(7,39,84,0.06);border:1px solid rgba(7,39,84,0.12);display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
            '<div><div class="kpi-label">Total Fees Due</div><div style="font-size:20px;font-weight:800;color:#be123c;">' + HK.inr(feeDue) + '</div></div>' +
            '<div style="text-align:right;font-size:12px;"><div>' + HK.inr(feePaid) + ' paid</div><div style="opacity:0.65;">of ' + HK.inr(feeTotal) + '</div></div>' +
          '</a>' +
        '</section>' +
      '</div>' +
      '<section><div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;margin:0 0 8px 4px;opacity:0.8;">Quick Actions</div>' +
        '<div class="door-tiles-grid">' +
          '<a href="./attendance.html" class="door-tile glass-strong" style="--accent:#059669;--accent-soft:#d1fae5;"><div class="door-tile-icon">✅</div><div class="door-tile-title">Attendance</div></a>' +
          '<a href="./diary.html" class="door-tile glass-strong" style="--accent:#d97706;--accent-soft:#fef3c7;"><div class="door-tile-icon">📷</div><div class="door-tile-title">Upload Diary</div></a>' +
          '<a href="./students.html" class="door-tile glass-strong" style="--accent:#0369a1;--accent-soft:#e0f2fe;"><div class="door-tile-icon">🎒</div><div class="door-tile-title">Add Student</div></a>' +
          '<a href="./teachers.html" class="door-tile glass-strong" style="--accent:#7c3aed;--accent-soft:#ede9fe;"><div class="door-tile-icon">👩‍🏫</div><div class="door-tile-title">Teachers</div></a>' +
          '<a href="./staff.html" class="door-tile glass-strong" style="--accent:#b45309;--accent-soft:#fde68a;"><div class="door-tile-icon">🚌</div><div class="door-tile-title">Drivers &amp; Roles</div></a>' +
          '<a href="./notices.html" class="door-tile glass-strong" style="--accent:#1d4ed8;--accent-soft:#dbeafe;"><div class="door-tile-icon">📢</div><div class="door-tile-title">Post Notice</div></a>' +
        '</div></section>' +
      '<a href="./calendar.html" class="glass-gold" style="border-radius:18px;padding:13px 16px;display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:800;">' +
        '<span>📅 Yearly Academic Calendar (' + db.cal.length + ' events)</span><span>Open →</span></a>';

    document.getElementById('add-role-btn').onclick = openAddRoleModal;
  }

  /* =========================================================
     3. ATTENDANCE (attendance.html)
     ========================================================= */
  function renderAttendance(el) {
    var day = ensureDay(state.attDate);
    var cats = '<option value="teachers"' + (state.attCat === 'teachers' ? ' selected' : '') + '>Teachers</option>' +
      '<option value="drivers"' + (state.attCat === 'drivers' ? ' selected' : '') + '>Drivers</option>' +
      '<option value="students"' + (state.attCat === 'students' ? ' selected' : '') + '>Students</option>' +
      db.staffRoles.map(function (r) {
        return '<option value="role:' + HK.esc(r.id) + '"' + (state.attCat === 'role:' + r.id ? ' selected' : '') + '>' + HK.esc(r.name) + '</option>';
      }).join('');

    var list = [], getS = function () { return ''; }, setS = function () {};
    if (state.attCat === 'teachers') { list = db.teachers; getS = function (id) { return day.teachers[id] || ''; }; setS = function (id, v) { day.teachers[id] = v; }; }
    else if (state.attCat === 'drivers') { list = db.drivers; getS = function (id) { return day.drivers[id] || ''; }; setS = function (id, v) { day.drivers[id] = v; }; }
    else if (state.attCat === 'students') { list = db.students.filter(function (s) { return s.cls === state.attCls; }); getS = function (id) { return day.students[id] || ''; }; setS = function (id, v) { day.students[id] = v; }; }
    else if (state.attCat.indexOf('role:') === 0) {
      var rid = state.attCat.slice(5); if (!day.custom[rid]) day.custom[rid] = {};
      list = db.customStaff.filter(function (c) { return c.roleId === rid; });
      getS = function (id) { return day.custom[rid][id] || ''; }; setS = function (id, v) { day.custom[rid][id] = v; };
    }

    el.innerHTML =
      heroBanner('Daily Register', 'Attendance', 'Mark Present (P), Half Day (H) or Absent (A) — synced live across all devices.') +
      '<section class="panel glass-strong space-y-4">' +
        '<div class="panel-head">' +
          '<div class="flex-row">' +
            '<input id="att-date" type="date" class="input" style="width:auto;" value="' + state.attDate + '"/>' +
            '<select id="att-cat" class="select" style="width:auto;">' + cats + '</select>' +
            (state.attCat === 'students' ? '<select id="att-cls" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === state.attCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' : '') +
          '</div>' +
          '<button type="button" id="att-all-p" class="btn btn-success btn-sm">Mark All Present</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Check-in</th><th>Status</th></tr></thead><tbody>' +
          (list.length ? list.map(function (item) {
            var cur = getS(item.id), sp = (db.stamps[state.attDate] && db.stamps[state.attDate][item.id]) || null;
            return '<tr><td><strong>' + HK.esc(item.name) + '</strong><div style="font-size:11px;opacity:0.7;">' + HK.esc(item.subject || item.route || item.duty || item.guardian || '') + '</div></td>' +
              '<td>' + (sp ? '<span class="chip chip-blue">' + HK.esc(sp.at) + '</span>' : '—') + '</td>' +
              '<td><div class="att-group">' + ['P', 'H', 'A'].map(function (code) {
                return '<button type="button" class="att-btn' + (cur === code ? ' active-' + code : '') + '" data-ai="' + HK.esc(item.id) + '" data-av="' + code + '">' + code + '</button>';
              }).join('') + '</div></td></tr>';
          }).join('') : '<tr><td colspan="3" style="text-align:center;padding:24px;">No members added in this category yet.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    document.getElementById('att-date').onchange = function () { state.attDate = this.value || HK.todayISO(); renderPage(); };
    document.getElementById('att-cat').onchange = function () { state.attCat = this.value; renderPage(); };
    var cs = document.getElementById('att-cls'); if (cs) cs.onchange = function () { state.attCls = this.value; renderPage(); };
    document.getElementById('att-all-p').onclick = function () {
      list.forEach(function (i) { setS(i.id, 'P'); });
      save({ att: db.att }, 'All marked Present!').then(renderPage);
    };
    el.querySelectorAll('[data-ai]').forEach(function (b) {
      b.onclick = function () { setS(b.getAttribute('data-ai'), b.getAttribute('data-av')); save({ att: db.att }, 'Attendance saved').then(renderPage); };
    });
  }

  /* =========================================================
     4. DIARY (diary.html)
     ========================================================= */
  function renderDiary(el) {
    var photos = getDiaryPhotos(state.diaryDate, state.diaryCls);
    el.innerHTML =
      heroBanner('Homework & Photos', 'Class Diary', 'Upload diary photos synced straight to Firebase so all devices see them instantly.') +
      '<section class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Upload Diary Photo</h2>' +
          '<div class="flex-row">' +
            '<input id="di-date" type="date" class="input" style="width:auto;" value="' + state.diaryDate + '"/>' +
            '<select id="di-cls" class="select" style="width:auto;"><option value="ALL"' + (state.diaryCls === 'ALL' ? ' selected' : '') + '>All Classes</option>' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === state.diaryCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' +
          '</div>' +
        '</div>' +
        '<form id="di-form" class="form-grid" style="padding:14px;border-radius:16px;background:rgba(7,39,84,0.04);border:1px solid rgba(7,39,84,0.1);">' +
          '<div class="field"><label>Class</label><select id="up-cls" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === (state.diaryCls === 'ALL' ? '1' : state.diaryCls) ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Subject / Homework</label><input id="up-name" class="input" required placeholder="e.g. Math Exercise 2"/></div>' +
          '<div class="field"><label>Photo</label><input id="up-file" type="file" accept="image/*" class="input" required/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">Upload to Firebase</button></div>' +
        '</form>' +
        (photos.length ? '<div class="photo-grid">' + photos.map(function (p) {
          return '<div class="photo-card"><img src="' + HK.esc(p.dataUrl) + '" alt="' + HK.esc(p.name) + '" data-vi="' + HK.esc(p.dataUrl) + '" data-vt="' + HK.esc(HK.clsLabel(p.cls) + ' — ' + p.name) + '"/>' +
            '<div class="photo-card-body"><strong>' + HK.clsLabel(p.cls) + '</strong> · ' + HK.esc(p.name || 'Diary') + '<div style="opacity:0.7;margin:4px 0;">By ' + HK.esc(p.uploadedBy || 'Staff') + '</div>' +
            '<button type="button" class="btn btn-danger btn-sm" data-dp-id="' + HK.esc(p.id) + '" data-dp-c="' + HK.esc(p.cls) + '" data-dp-d="' + HK.esc(p.date) + '">Delete</button></div></div>';
        }).join('') + '</div>' : '<div class="empty-state">No diary photos uploaded for this date &amp; class yet.</div>') +
      '</section>';

    document.getElementById('di-date').onchange = function () { state.diaryDate = this.value || HK.todayISO(); renderPage(); };
    document.getElementById('di-cls').onchange = function () { state.diaryCls = this.value; renderPage(); };
    document.getElementById('di-form').onsubmit = function (e) {
      e.preventDefault();
      var file = document.getElementById('up-file').files[0]; if (!file) return;
      var cls = document.getElementById('up-cls').value, name = document.getElementById('up-name').value.trim();
      HK.compressImage(file).then(function (dataUrl) {
        var ph = { id: HK.uid('dp'), date: state.diaryDate, cls: cls, name: name, dataUrl: dataUrl, createdAt: Date.now(), uploadedBy: 'Principal' };
        return HK_DB.uploadDiaryPhoto(ph).then(function (st) {
          if (st !== 'live') return HK.toast('Upload failed: ' + st, 'err');
          if (!db.diaryPhotos[state.diaryDate]) db.diaryPhotos[state.diaryDate] = {};
          if (!db.diaryPhotos[state.diaryDate][cls]) db.diaryPhotos[state.diaryDate][cls] = {};
          db.diaryPhotos[state.diaryDate][cls][ph.id] = ph;
          db.diarySent[state.diaryDate + '__' + cls] = new Date().toISOString();
          save({ diarySent: db.diarySent }, 'Diary photo synced to all devices!').then(renderPage);
        });
      });
    };
    el.querySelectorAll('[data-vi]').forEach(function (i) { i.onclick = function () { openPhotoModal(i.getAttribute('data-vi'), i.getAttribute('data-vt')); }; });
    el.querySelectorAll('[data-dp-id]').forEach(function (b) {
      b.onclick = function () {
        var d = b.getAttribute('data-dp-d'), c = b.getAttribute('data-dp-c'), id = b.getAttribute('data-dp-id');
        HK_DB.deleteDiaryPhoto(d, c, id).then(function (st) {
          if (st === 'live') { if (db.diaryPhotos[d] && db.diaryPhotos[d][c]) delete db.diaryPhotos[d][c][id]; HK.toast('Deleted', 'ok'); renderPage(); }
        });
      };
    });
  }

  /* =========================================================
     5. STUDENTS (students.html)
     ========================================================= */
  function renderStudents(el) {
    var list = db.students.filter(function (s) {
      if (state.stFilter !== 'ALL' && s.cls !== state.stFilter) return false;
      if (state.stSearch && (s.name + ' ' + s.guardian + ' ' + s.phone).toLowerCase().indexOf(state.stSearch.toLowerCase()) === -1) return false;
      return true;
    });

    el.innerHTML =
      heroBanner('Directory', 'Students (' + db.students.length + ')', 'Add students, filter by class, and contact parents directly on WhatsApp.') +
      '<section class="panel glass-strong space-y-4">' +
        '<form id="st-form" class="form-grid" style="padding:14px;border-radius:16px;background:rgba(7,39,84,0.04);border:1px solid rgba(7,39,84,0.1);">' +
          '<div class="field"><label>Student Name</label><input id="st-name" class="input" required placeholder="Full name"/></div>' +
          '<div class="field"><label>Class</label><select id="st-cls" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '">' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Guardian</label><input id="st-guard" class="input" placeholder="Father / Mother"/></div>' +
          '<div class="field"><label>Phone</label><input id="st-phone" class="input" placeholder="10-digit mobile"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Student</button></div>' +
        '</form>' +
        '<div class="flex-row" style="justify-content:space-between;">' +
          '<input id="st-search" class="input" style="max-width:240px;" placeholder="Search student..." value="' + HK.esc(state.stSearch) + '"/>' +
          '<select id="st-flt" class="select" style="width:auto;"><option value="ALL">All Classes</option>' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === state.stFilter ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Class</th><th>Guardian</th><th>Phone</th><th>Action</th></tr></thead><tbody>' +
          (list.length ? list.map(function (s) {
            return '<tr><td><strong>' + HK.esc(s.name) + '</strong></td><td><span class="chip chip-blue">' + HK.clsLabel(s.cls) + '</span></td><td>' + HK.esc(s.guardian || '—') + '</td><td>' + HK.esc(s.phone || '—') + '</td>' +
              '<td class="flex-row">' + (s.phone ? '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(s.phone, 'Namaste from H.K. Hind Public School regarding ' + s.name) + '">WA</a>' : '') +
              '<button type="button" class="btn btn-danger btn-sm" data-dst="' + HK.esc(s.id) + '">Delete</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:24px;">No students added yet.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    document.getElementById('st-search').oninput = function () { state.stSearch = this.value; renderPage(); };
    document.getElementById('st-flt').onchange = function () { state.stFilter = this.value; renderPage(); };
    document.getElementById('st-form').onsubmit = function (e) {
      e.preventDefault();
      db.students.push({ id: HK.uid('st'), name: document.getElementById('st-name').value.trim(), cls: document.getElementById('st-cls').value, guardian: document.getElementById('st-guard').value.trim(), phone: document.getElementById('st-phone').value.trim(), address: '' });
      save({ students: db.students }, 'Student added!').then(renderPage);
    };
    el.querySelectorAll('[data-dst]').forEach(function (b) {
      b.onclick = function () { db.students = db.students.filter(function (x) { return x.id !== b.getAttribute('data-dst'); }); save({ students: db.students }, 'Removed').then(renderPage); };
    });
  }

  /* =========================================================
     6. TEACHERS (teachers.html) — Gorgeous Rich Cards!
     ========================================================= */
  function renderTeachers(el) {
    var today = HK.todayISO(), day = ensureDay(today);
    var list = db.teachers.filter(function (t) {
      return state.tcFilter === 'all' ? true : state.tcFilter === 'new' ? t.isNew !== false : t.isNew === false;
    });

    el.innerHTML =
      heroBanner('Faculty Room', 'Teachers (' + db.teachers.length + ')', 'Manage teachers, subjects, classes, login IDs/PINs & live attendance status.',
        '<div class="subtle-toggle" style="background:rgba(255,255,255,0.2);border-color:rgba(255,255,255,0.35);">' +
          '<button type="button" style="color:' + (state.tcFilter === 'all' ? '#072754' : '#fff') + ';" class="' + (state.tcFilter === 'all' ? 'active' : '') + '" data-tf="all">All</button>' +
          '<button type="button" style="color:' + (state.tcFilter === 'new' ? '#072754' : '#fff') + ';" class="' + (state.tcFilter === 'new' ? 'active' : '') + '" data-tf="new">New</button>' +
          '<button type="button" style="color:' + (state.tcFilter === 'old' ? '#072754' : '#fff') + ';" class="' + (state.tcFilter === 'old' ? 'active' : '') + '" data-tf="old">Old</button>' +
        '</div>') +
      '<section class="panel glass-strong space-y-4">' +
        '<h2 class="panel-title">Add New Teacher</h2>' +
        '<form id="tc-form" class="form-grid">' +
          '<div class="field"><label>Full Name</label><input id="tc-name" class="input" required placeholder="e.g. Sunita Sharma"/></div>' +
          '<div class="field"><label>Subject</label><input id="tc-sub" class="input" placeholder="e.g. Math, Science"/></div>' +
          '<div class="field"><label>Classes</label><input id="tc-cls" class="input" placeholder="e.g. 6, 7, 8"/></div>' +
          '<div class="field"><label>Phone</label><input id="tc-ph" class="input" placeholder="10-digit mobile"/></div>' +
          '<div class="field"><label>Login ID</label><input id="tc-uid" class="input" required placeholder="e.g. TCH01"/></div>' +
          '<div class="field"><label>Login PIN</label><input id="tc-pin" class="input" required placeholder="e.g. 1234"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Teacher</button></div>' +
        '</form>' +
      '</section>' +
      (list.length ? '<section class="cards-grid">' + list.map(function (t) {
        var cred = db.auth.staff[t.id] || {};
        var att = day.teachers[t.id] || '';
        return '<article class="person-card magnetic-card">' +
          '<div class="person-head">' +
            '<div class="avatar-circle" style="background:linear-gradient(135deg,#7c3aed,#1d4ed8);">' + HK.esc(HK.initials(t.name)) + '</div>' +
            '<div style="min-width:0;flex:1;">' +
              '<div style="font-weight:800;font-size:15px;" class="break-words">' + HK.esc(t.name) + '</div>' +
              '<div style="font-size:12px;opacity:0.75;" class="break-words">' + HK.esc(t.subject || 'General Teacher') + (t.classes ? ' · Class ' + HK.esc(t.classes) : '') + '</div>' +
            '</div>' +
            '<span class="chip ' + (att === 'P' ? 'chip-green' : att === 'H' ? 'chip-amber' : att === 'A' ? 'chip-red' : 'chip-slate') + '">' + (att === 'P' ? 'Present' : att === 'H' ? 'Half' : att === 'A' ? 'Absent' : 'Unmarked') + '</span>' +
          '</div>' +
          '<div class="flex-row" style="font-size:12px;">' +
            '<span class="chip chip-blue">ID: ' + HK.esc(cred.id || '—') + '</span>' +
            '<span class="chip chip-amber">PIN: ' + HK.esc(cred.pin || '—') + '</span>' +
            '<span class="chip chip-slate">' + (t.isNew === false ? 'Old' : 'New') + '</span>' +
          '</div>' +
          '<div class="flex-row" style="justify-content:space-between;margin-top:4px;">' +
            '<div class="flex-row">' +
              (t.phone ? '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(t.phone, 'Namaste ' + t.name + ' ji') + '">WhatsApp</a>' : '') +
              '<button type="button" class="btn btn-ghost btn-sm" data-tn="' + HK.esc(t.id) + '">Set ' + (t.isNew === false ? 'New' : 'Old') + '</button>' +
            '</div>' +
            '<button type="button" class="btn btn-danger btn-sm" data-dt="' + HK.esc(t.id) + '">Delete</button>' +
          '</div>' +
        '</article>';
      }).join('') + '</section>' : '<div class="panel glass-strong empty-state">No teachers in this view yet. Add your first teacher above!</div>');

    el.querySelectorAll('[data-tf]').forEach(function (b) { b.onclick = function () { state.tcFilter = b.getAttribute('data-tf'); renderPage(); }; });
    document.getElementById('tc-form').onsubmit = function (e) {
      e.preventDefault();
      var id = HK.uid('tc');
      db.teachers.push({ id: id, name: document.getElementById('tc-name').value.trim(), subject: document.getElementById('tc-sub').value.trim(), classes: document.getElementById('tc-cls').value.trim(), phone: document.getElementById('tc-ph').value.trim(), qualification: '', active: true, isNew: true });
      db.auth.staff[id] = { id: document.getElementById('tc-uid').value.trim().toUpperCase(), pin: document.getElementById('tc-pin').value.trim(), roleKey: 'teacher' };
      save({ teachers: db.teachers, auth: db.auth }, 'Teacher added & login synced!').then(renderPage);
    };
    el.querySelectorAll('[data-tn]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-tn');
        db.teachers.forEach(function (t) { if (t.id === id) t.isNew = t.isNew === false ? true : false; });
        save({ teachers: db.teachers }, 'Updated').then(renderPage);
      };
    });
    el.querySelectorAll('[data-dt]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-dt');
        db.teachers = db.teachers.filter(function (x) { return x.id !== id; }); delete db.auth.staff[id];
        save({ teachers: db.teachers, auth: db.auth }, 'Teacher deleted').then(renderPage);
      };
    });
  }

  /* =========================================================
     7. DRIVERS & DYNAMIC STAFF ROLES (staff.html) — Animated Bus!
     ========================================================= */
  function renderStaff(el) {
    var today = HK.todayISO(), day = ensureDay(today);

    el.innerHTML =
      heroBanner('Transport & Staff', 'Drivers & Staff Roles', 'Manage school buses, drivers & dynamic roles — every new role automatically adds a Classroom Door on User Portal!',
        '<button type="button" id="add-role-btn" class="btn btn-gold">+ Add Staff Role</button>') +

      '<section class="bus-showcase">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">' +
          '<div style="flex:1 1 220px;">' +
            '<div style="font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#92400e;">School Fleet Live</div>' +
            '<h2 class="font-display" style="margin:2px 0 4px;font-size:22px;">' + db.drivers.length + ' Active Driver' + (db.drivers.length === 1 ? '' : 's') + ' &amp; Bus Routes</h2>' +
            '<p style="margin:0;font-size:12.5px;color:#78350f;">Safe campus pick-up &amp; drop tracked across Vidhipur, Bisawar &amp; Sadabad routes.</p>' +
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
          '<div class="field"><label>Login PIN</label><input id="dr-pin" class="input" required placeholder="1234"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">+ Add Driver</button></div>' +
        '</form>' +
        (db.drivers.length ? '<div class="cards-grid">' + db.drivers.map(function (d) {
          var cred = db.auth.staff[d.id] || {}, att = day.drivers[d.id] || '';
          return '<article class="person-card" style="background:linear-gradient(160deg,#fffbeb,#ffffff);color:#072754;border-color:#fcd34d;">' +
            '<div style="margin-bottom:4px;">' + HK.schoolBusSVG(d.vehicle || d.route || 'SCHOOL BUS') + '</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
              '<div><strong style="font-size:15px;">' + HK.esc(d.name) + '</strong><div style="font-size:12px;color:#78350f;">' + HK.esc(d.route || 'Route not set') + '</div></div>' +
              '<span class="chip ' + (att === 'P' ? 'chip-green' : att === 'A' ? 'chip-red' : 'chip-slate') + '">' + (att === 'P' ? 'In' : att === 'A' ? 'Out' : 'Unmarked') + '</span>' +
            '</div>' +
            '<div class="flex-row">' +
              '<span class="chip chip-blue">ID: ' + HK.esc(cred.id || '—') + '</span>' +
              '<span class="chip chip-amber">PIN: ' + HK.esc(cred.pin || '—') + '</span>' +
            '</div>' +
            '<div class="flex-row" style="justify-content:space-between;">' +
              (d.phone ? '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(d.phone, 'Namaste ' + d.name) + '">Call/WA</a>' : '<span></span>') +
              '<button type="button" class="btn btn-danger btn-sm" data-dd="' + HK.esc(d.id) + '">Delete</button>' +
            '</div>' +
          '</article>';
        }).join('') + '</div>' : '<div class="empty-state">No drivers added yet. Add a driver above to see their Bus Card!</div>') +
      '</section>' +

      '<section class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Dynamic Staff Roles (' + db.staffRoles.length + ')</h2><button type="button" id="add-role-btn2" class="btn btn-primary btn-sm">+ New Role</button></div>' +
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
          '<div class="field"><label>PIN</label><input id="cs-pin" class="input" required placeholder="1234"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Staff</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Role</th><th>Login</th><th>Action</th></tr></thead><tbody>' +
          (db.customStaff.length ? db.customStaff.map(function (m) {
            var rl = db.staffRoles.find(function (x) { return x.id === m.roleId; });
            var c = db.auth.staff[m.id] || {};
            return '<tr><td><strong>' + HK.esc(m.name) + '</strong></td><td>' + HK.esc(rl ? rl.name : 'Staff') + '</td><td><span class="chip chip-blue">' + HK.esc(c.id || '—') + '</span> <span class="chip chip-amber">' + HK.esc(c.pin || '—') + '</span></td><td><button type="button" class="btn btn-danger btn-sm" data-dcs="' + HK.esc(m.id) + '">Delete</button></td></tr>';
          }).join('') : '<tr><td colspan="4" style="text-align:center;padding:18px;">No custom staff members yet.</td></tr>') +
        '</tbody></table></div>' : '') +
      '</section>';

    document.getElementById('add-role-btn').onclick = openAddRoleModal;
    document.getElementById('add-role-btn2').onclick = openAddRoleModal;
    document.getElementById('dr-form').onsubmit = function (e) {
      e.preventDefault();
      var id = HK.uid('dr');
      db.drivers.push({ id: id, name: document.getElementById('dr-name').value.trim(), phone: document.getElementById('dr-ph').value.trim(), vehicle: document.getElementById('dr-veh').value.trim(), route: document.getElementById('dr-rt').value.trim(), active: true, isNew: true });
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
      db.customStaff.push({ id: id, roleId: rid, name: document.getElementById('cs-nm').value.trim(), phone: document.getElementById('cs-ph').value.trim(), active: true, isNew: true });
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
     8–14. FEES, EXAMS, SYLLABUS, CALENDAR, LEAVES, NOTICES, SETTINGS
     ========================================================= */
  function renderFees(el) {
    el.innerHTML =
      heroBanner('Accounts', 'Student Fees', 'Track total fees, installments & pending dues synced live to Firebase.') +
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
        '<div class="tabs-bar">' + HK_DB.EXAM_TABS.map(function (t) {
          return '<button type="button" class="tab-btn' + (state.examTab === t.key ? ' active' : '') + '" data-ex="' + t.key + '">' + t.label + '</button>';
        }).join('') + '</div>' +
        '<form id="ex-form" class="form-grid">' +
          '<div class="field"><label>Class</label><select id="ex-cl" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '">' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Subject</label><input id="ex-sb" class="input" required placeholder="Hindi / Math"/></div>' +
          '<div class="field"><label>Date</label><input id="ex-dt" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
          '<div class="field"><label>Time</label><input id="ex-tm" class="input" placeholder="09:00 AM"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Paper</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Subject</th><th>Date</th><th>Time</th><th>Action</th></tr></thead><tbody>' +
          (papers.length ? papers.map(function (p) {
            return '<tr><td>' + HK.clsLabel(p.cls) + '</td><td><strong>' + HK.esc(p.subject) + '</strong></td><td>' + HK.fmtDate(p.date) + '</td><td>' + HK.esc(p.time || '—') + '</td><td><button type="button" class="btn btn-danger btn-sm" data-de="' + HK.esc(p.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:20px;">No papers scheduled.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    el.querySelectorAll('[data-ex]').forEach(function (b) { b.onclick = function () { state.examTab = b.getAttribute('data-ex'); renderPage(); }; });
    document.getElementById('ex-form').onsubmit = function (e) {
      e.preventDefault();
      db.exams[state.examTab].push({ id: HK.uid('ex'), cls: document.getElementById('ex-cl').value, subject: document.getElementById('ex-sb').value.trim(), date: document.getElementById('ex-dt').value, time: document.getElementById('ex-tm').value.trim() });
      save({ exams: db.exams }, 'Paper added').then(renderPage);
    };
    el.querySelectorAll('[data-de]').forEach(function (b) {
      b.onclick = function () { db.exams[state.examTab] = db.exams[state.examTab].filter(function (x) { return x.id !== b.getAttribute('data-de'); }); save({ exams: db.exams }, 'Removed').then(renderPage); };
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
      heroBanner('Academics', 'Syllabus Tracker (' + pct + '%)', 'Bulk paste chapters and track pending, ongoing or completed status live.') +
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

  function renderCalendar(el) {
    var sorted = db.cal.slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    el.innerHTML =
      heroBanner('Academic Year', 'Yearly Calendar (' + db.cal.length + ')', 'Manage holidays, exams & school functions.',
        '<button type="button" id="load-hol" class="btn btn-gold">Load Indian Holidays 2027-28</button>') +
      '<section class="panel glass-strong space-y-4">' +
        '<form id="ca-form" class="form-grid">' +
          '<div class="field"><label>Date</label><input id="ca-dt" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
          '<div class="field"><label>Event Name</label><input id="ca-nm" class="input" required placeholder="e.g. Diwali"/></div>' +
          '<div class="field"><label>Type</label><select id="ca-tp" class="select"><option value="holiday">Holiday</option><option value="exam">Exam</option><option value="event">Event</option><option value="function">Function</option></select></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Entry</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Name</th><th>Type</th><th>Action</th></tr></thead><tbody>' +
          (sorted.length ? sorted.map(function (c) {
            return '<tr><td>' + HK.fmtDate(c.date) + '</td><td><strong>' + HK.esc(c.name) + '</strong></td><td><span class="chip chip-blue">' + HK.esc(c.type) + '</span></td><td><button type="button" class="btn btn-danger btn-sm" data-dca="' + HK.esc(c.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="4" style="text-align:center;padding:20px;">Calendar is empty.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    document.getElementById('load-hol').onclick = function () { db.cal = HK_DB.buildOptional2027Calendar(); save({ cal: db.cal }, 'Indian Holidays 2027-28 loaded!').then(renderPage); };
    document.getElementById('ca-form').onsubmit = function (e) {
      e.preventDefault();
      db.cal.push({ id: HK.uid('cd'), date: document.getElementById('ca-dt').value, name: document.getElementById('ca-nm').value.trim(), type: document.getElementById('ca-tp').value });
      save({ cal: db.cal }, 'Event added').then(renderPage);
    };
    el.querySelectorAll('[data-dca]').forEach(function (b) {
      b.onclick = function () { db.cal = db.cal.filter(function (x) { return x.id !== b.getAttribute('data-dca'); }); save({ cal: db.cal }, 'Removed').then(renderPage); };
    });
  }

  function staffName(id) {
    var t = db.teachers.find(function (x) { return x.id === id; }); if (t) return t.name + ' (Teacher)';
    var d = db.drivers.find(function (x) { return x.id === id; }); if (d) return d.name + ' (Driver)';
    var c = db.customStaff.find(function (x) { return x.id === id; }); if (c) return c.name + ' (Staff)';
    return id;
  }

  function renderLeaves(el) {
    el.innerHTML =
      heroBanner('Approvals', 'Staff Leaves (' + db.leaves.length + ')', 'Review and approve leave applications from teachers, drivers and staff.') +
      '<section class="panel glass-strong">' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Staff</th><th>Dates</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
          (db.leaves.length ? db.leaves.map(function (l) {
            return '<tr><td><strong>' + HK.esc(staffName(l.teacherId)) + '</strong></td><td>' + HK.fmtDate(l.from) + ' → ' + HK.fmtDate(l.to) + '</td><td>' + HK.esc(l.reason) + '</td>' +
              '<td><span class="chip ' + (l.approved ? 'chip-green' : 'chip-amber') + '">' + (l.approved ? 'Approved' : 'Pending') + '</span></td>' +
              '<td class="flex-row"><button type="button" class="btn btn-success btn-sm" data-la="' + HK.esc(l.id) + '">' + (l.approved ? 'Undo' : 'Approve') + '</button><button type="button" class="btn btn-danger btn-sm" data-ld="' + HK.esc(l.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:24px;">No leave applications yet.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    el.querySelectorAll('[data-la]').forEach(function (b) {
      b.onclick = function () {
        var lv = db.leaves.find(function (x) { return x.id === b.getAttribute('data-la'); }); if (lv) lv.approved = !lv.approved;
        save({ leaves: db.leaves }, 'Updated!').then(renderPage);
      };
    });
    el.querySelectorAll('[data-ld]').forEach(function (b) {
      b.onclick = function () { db.leaves = db.leaves.filter(function (x) { return x.id !== b.getAttribute('data-ld'); }); save({ leaves: db.leaves }, 'Deleted').then(renderPage); };
    });
  }

  function renderNotices(el) {
    el.innerHTML =
      heroBanner('Announcements', 'School Notices (' + db.notices.length + ')', 'Broadcast updates to teachers, drivers and all staff live via Firebase.') +
      '<section class="panel glass-strong space-y-4">' +
        '<form id="nt-form" class="space-y-3">' +
          '<div class="form-grid">' +
            '<div class="field"><label>Title</label><input id="nt-t" class="input" required placeholder="Notice heading"/></div>' +
            '<div class="field"><label>Category</label><select id="nt-k" class="select"><option value="general">General</option><option value="holiday">Holiday</option><option value="exam">Exam</option><option value="event">Event</option></select></div>' +
          '</div>' +
          '<div class="field"><label>Message</label><textarea id="nt-b" class="textarea" required placeholder="Write announcement..."></textarea></div>' +
          '<button type="submit" class="btn btn-primary">+ Publish Notice</button>' +
        '</form>' +
        '<div class="space-y-3">' + (db.notices.length ? db.notices.map(function (n) {
          return '<div class="person-card" style="flex-direction:row;justify-content:space-between;align-items:flex-start;gap:12px;">' +
            '<div style="min-width:0;flex:1;"><span class="chip chip-blue">' + HK.esc(n.kind || 'general') + '</span> <strong style="margin-left:6px;">' + HK.esc(n.title) + '</strong><p style="margin:6px 0 4px;font-size:13.5px;line-height:1.45;" class="break-words">' + HK.esc(n.body) + '</p><small style="opacity:0.65;">' + HK.fmtDate(n.date) + '</small></div>' +
            '<button type="button" class="btn btn-danger btn-sm" data-dn="' + HK.esc(n.id) + '">Delete</button>' +
          '</div>';
        }).join('') : '<div class="empty-state">No notices posted yet.</div>') + '</div>' +
      '</section>';

    document.getElementById('nt-form').onsubmit = function (e) {
      e.preventDefault();
      db.notices.unshift({ id: HK.uid('nt'), title: document.getElementById('nt-t').value.trim(), body: document.getElementById('nt-b').value.trim(), date: HK.todayISO(), pinned: false, kind: document.getElementById('nt-k').value });
      save({ notices: db.notices }, 'Notice published!').then(renderPage);
    };
    el.querySelectorAll('[data-dn]').forEach(function (b) {
      b.onclick = function () { db.notices = db.notices.filter(function (x) { return x.id !== b.getAttribute('data-dn'); }); save({ notices: db.notices }, 'Deleted').then(renderPage); };
    });
  }

  function renderSettings(el) {
    el.innerHTML =
      heroBanner('Configuration', 'Settings & Firebase Backup', 'Manage school timings, Principal password, live sync check & JSON backups.') +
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
        '<h2 class="panel-title">Change Principal Password</h2>' +
        '<form id="pw-form" class="form-grid">' +
          '<div class="field"><label>New Password</label><input id="npw" type="password" minlength="4" class="input" required placeholder="4+ characters"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">Update Password</button></div>' +
        '</form>' +
      '</section>' +
      '<section class="panel glass-strong space-y-3">' +
        '<h2 class="panel-title">Firebase Live Sync &amp; Backup</h2>' +
        '<p style="margin:0;font-size:13px;" class="break-words">Database: <strong>' + HK_DB.FIREBASE_RTDB_URL + '</strong></p>' +
        '<div class="flex-row">' +
          '<button type="button" id="b-test" class="btn btn-success btn-sm">Test Firebase</button>' +
          '<button type="button" id="b-dl" class="btn btn-primary btn-sm">Download Backup JSON</button>' +
          '<label class="btn btn-ghost btn-sm" style="cursor:pointer;">Restore JSON<input id="b-up" type="file" accept="application/json" style="display:none;"/></label>' +
        '</div>' +
      '</section>';

    document.getElementById('se-form').onsubmit = function (e) {
      e.preventDefault();
      db.settings.schoolName = document.getElementById('se-nm').value.trim() || 'H.K. Hind Public School';
      db.settings.startTime = document.getElementById('se-st').value || '08:00';
      db.settings.cutoff = document.getElementById('se-ct').value || '09:15';
      db.settings.lock = document.getElementById('se-lk').value || '15:00';
      save({ settings: db.settings }, 'Settings saved!').then(function () { HK.mountAdminChrome(page, db.settings); renderPage(); });
    };
    document.getElementById('pw-form').onsubmit = function (e) {
      e.preventDefault();
      db.auth.admin.password = document.getElementById('npw').value.trim();
      db.auth.admin.setupDone = true;
      save({ auth: db.auth }, 'Password updated in Firebase!').then(renderPage);
    };
    document.getElementById('b-test').onclick = function () {
      HK_DB.fetchDB().then(function (r) { HK.setSyncBadge(r.status); HK.toast(r.status === 'live' ? 'Firebase Live Sync OK!' : 'Issue: ' + r.status, r.status === 'live' ? 'ok' : 'err'); });
    };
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
            if (st === 'live') { db = next; HK.toast('Restored!', 'ok'); renderPage(); }
          });
        } catch (err) { HK.toast('Invalid JSON file', 'err'); }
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

  HK.mountAdminChrome(page, db.settings);
  renderPage();
  setInterval(function () { HK.updateClockUI(db.settings); }, 1000);

  HK_DB.subscribeDB(
    function (liveDb) {
      db = liveDb;
      HK.mountAdminChrome(page, db.settings);
      HK.updateClockUI(db.settings);
      renderPage();
    },
    function (status) { HK.setSyncBadge(status); }
  );
})();
