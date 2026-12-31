/* User / Staff & Teacher Portal Script (user.html) — Complete 8-Section Teacher Workspace */
(function () {
  'use strict';

  var cached = HK_DB.getCachedDB();
  var db = cached || HK_DB.createEmptyDB();
  var session = HK.getSession();
  if (session && session.role === 'admin') session = null;

  var selectedRole = null;
  var entryMode = 'existing';
  var userTab = 'self';
  var attDate = HK.todayISO();
  var attCls = '';
  var diaryDate = HK.todayISO();
  var diaryCls = '';
  var stuSearch = '';
  var stuFilterCls = '';
  var sylCls = '1';
  var sylSubj = 'Hindi';
  var myCalYear = new Date().getFullYear();
  var myCalMonth = new Date().getMonth();
  var popupDismissedThisSession = false;

  function cacheNow() {
    try { localStorage.setItem('hk_school_cache_v2', JSON.stringify(db)); } catch (e) {}
  }

  function saveSlices(slices, msg) {
    cacheNow();
    return HK_DB.patchSlices(slices).then(function (status) {
      if (status === 'live') { if (msg) HK.toast(msg, 'ok'); }
      else HK.toast('Could not save right now. Check connection.', 'err');
      return status;
    });
  }

  function getRoles() {
    var list = [
      { kind: 'teacher', name: 'Teachers', color: '#1d4ed8', icon: '👩‍🏫', canMarkStudents: true, canUploadDiary: true, desc: 'Daily attendance, class register, diary, students & calendar' },
      { kind: 'driver', name: 'Drivers', color: '#d97706', icon: '🚌', canMarkStudents: false, canUploadDiary: false, desc: 'Bus route card, self attendance, notices & leave' },
    ];
    (db.staffRoles || []).forEach(function (r) {
      list.push({
        kind: 'custom', roleId: r.id, name: r.name, color: r.color || '#0f766e', icon: '🪪',
        canMarkStudents: !!r.canMarkStudents, canUploadDiary: !!r.canUploadDiary,
        desc: 'Staff attendance, duties, notices & leave',
      });
    });
    return list;
  }

  function getMyRecord() {
    if (!session) return null;
    if (session.role === 'teacher') return db.teachers.find(function (t) { return t.id === session.id; }) || null;
    if (session.role === 'driver') return db.drivers.find(function (d) { return d.id === session.id; }) || null;
    return db.customStaff.find(function (c) { return c.id === session.id; }) || null;
  }

  function parseAssignedClasses(raw) {
    if (!raw) return [];
    var parts = String(raw).split(/[,\s/&]+/).map(function (s) {
      return s.trim().replace(/^class\s*/i, '');
    }).filter(Boolean);
    var out = [];
    parts.forEach(function (p) {
      var found = HK_DB.CLASSES.find(function (c) { return c.toLowerCase() === p.toLowerCase(); });
      if (found && out.indexOf(found) === -1) out.push(found);
    });
    return out;
  }

  function getMyClasses() {
    var rec = getMyRecord();
    var assigned = rec && rec.classes ? parseAssignedClasses(rec.classes) : [];
    return assigned.length ? assigned : HK_DB.CLASSES.slice();
  }

  function hasSpecificClass() {
    var rec = getMyRecord();
    return !!(rec && rec.classes && parseAssignedClasses(rec.classes).length);
  }

  function myClassBadgeText() {
    var rec = getMyRecord();
    if (session && session.role === 'teacher') {
      var assigned = rec && rec.classes ? parseAssignedClasses(rec.classes) : [];
      if (assigned.length === 1) return HK.clsLabel(assigned[0]) + ' Teacher';
      if (assigned.length > 1) return 'Classes ' + assigned.join(', ') + ' Teacher';
      return 'Faculty Member';
    }
    return session ? (session.roleName || session.role) : 'Staff';
  }

  function currentPerms() {
    if (!session) return { canMarkStudents: false, canUploadDiary: false };
    if (session.role === 'teacher') return { canMarkStudents: true, canUploadDiary: true };
    if (session.role === 'custom') {
      var r = (db.staffRoles || []).find(function (x) { return x.id === session.roleId; });
      return { canMarkStudents: !!(r && r.canMarkStudents), canUploadDiary: !!(r && r.canUploadDiary) };
    }
    return { canMarkStudents: false, canUploadDiary: false };
  }

  function ensureDay(date) {
    if (!db.att[date]) db.att[date] = { students: {}, teachers: {}, drivers: {}, custom: {} };
    if (!db.att[date].students) db.att[date].students = {};
    if (!db.att[date].teachers) db.att[date].teachers = {};
    if (!db.att[date].drivers) db.att[date].drivers = {};
    if (!db.att[date].custom) db.att[date].custom = {};
    return db.att[date];
  }

  function getSelfAtt(date) {
    if (!session) return '';
    var lv = HK.getApprovedLeave(db, session.id, date);
    if (lv) return 'L';
    var day = ensureDay(date);
    if (session.role === 'teacher') return day.teachers[session.id] || '';
    if (session.role === 'driver') return day.drivers[session.id] || '';
    if (session.role === 'custom') return (day.custom[session.roleId] && day.custom[session.roleId][session.id]) || '';
    return '';
  }

  function markSelfAttOnce(status) {
    var today = HK.todayISO();
    var lv = HK.getApprovedLeave(db, session.id, today);
    if (lv) { HK.toast('You are on approved leave today.', 'err'); return Promise.resolve(); }
    if (getSelfAtt(today)) { HK.toast('Attendance already marked for today.', 'err'); return Promise.resolve(); }

    var st = HK.getClockState(db.settings);
    // Strict cutoff rule: cannot mark full Present after Half-Day cutoff!
    if (st.curMin > st.cutoffMin && status === 'P') {
      status = 'H';
      HK.toast('Half-Day cutoff passed — marked Half Day (H).', 'ok');
    }

    var day = ensureDay(today);
    if (session.role === 'teacher') day.teachers[session.id] = status;
    else if (session.role === 'driver') day.drivers[session.id] = status;
    else if (session.role === 'custom') {
      if (!day.custom[session.roleId]) day.custom[session.roleId] = {};
      day.custom[session.roleId][session.id] = status;
    }
    if (!db.stamps[today]) db.stamps[today] = {};
    db.stamps[today][session.id] = { at: st.timeStr, late: status === 'H', by: 'self' };

    return saveSlices({ att: db.att, stamps: db.stamps },
      'Marked: ' + (status === 'P' ? 'Present' : status === 'H' ? 'Half Day' : 'Absent') + ' (Locked for today)'
    ).then(function () {
      HK.playSuccess();
      render();
    });
  }

  /* ── Gorgeous First-Login Daily Attendance Notification Popup ── */
  function maybeShowFirstLoginPopup() {
    if (!session || popupDismissedThisSession) return;
    var mr = document.getElementById('user-modal-root');
    if (!mr || mr.children.length > 0) return;

    var today = HK.todayISO();
    var st = HK.getClockState(db.settings);
    if (st.isSunday) return;
    if (HK.getApprovedLeave(db, session.id, today)) return;
    if (getSelfAtt(today)) return;

    var isHalfWindow = st.curMin > st.cutoffMin;
    var markCode = isHalfWindow ? 'H' : 'P';

    mr.innerHTML =
      '<div class="modal-backdrop">' +
        '<div class="att-popup-card">' +
          '<div class="att-popup-ribbon">✨ Daily Check-In</div>' +
          '<div class="att-popup-crest">' + HK.logoSVG({ compact: true }) + '</div>' +
          '<h2 class="font-display" style="margin:0;font-size:25px;line-height:1.15;">' + st.greeting + ',<br/>' + HK.esc(session.name) + '</h2>' +
          '<div style="margin-top:4px;font-size:12.5px;font-weight:700;color:#1d4ed8;">' + HK.esc(myClassBadgeText()) + '</div>' +
          '<div class="att-popup-time">' + HK.fmtDayLabel(today) + ' · ' + st.timeStr + '</div>' +
          '<p style="margin:0 0 18px;font-size:13.5px;color:#475569;line-height:1.5;">' +
            (isHalfWindow
              ? 'It is past cutoff time (<strong>' + HK.esc(db.settings.cutoff || '09:15') + '</strong>). Only <strong>Half Day (H)</strong> can be marked now.'
              : 'Tap below to mark your attendance for today. Once marked, it locks for the day.') +
          '</p>' +
          '<button type="button" id="pop-mark" class="btn ' + (isHalfWindow ? 'btn-gold' : 'btn-success') + '" style="width:100%;padding:13px;font-size:15px;">' +
            (isHalfWindow ? '⏰ Mark Half Day (H)' : '✅ Mark Present (P)') +
          '</button>' +
          '<button type="button" id="pop-ignore" class="att-popup-ignore">Ignore it</button>' +
        '</div>' +
      '</div>';

    document.getElementById('pop-mark').onclick = function () {
      mr.innerHTML = '';
      popupDismissedThisSession = true;
      markSelfAttOnce(markCode);
    };
    document.getElementById('pop-ignore').onclick = function () {
      mr.innerHTML = '';
      popupDismissedThisSession = true;
      HK.toast('Skipped — reminder will appear again on next login.');
    };
  }

  /* ── Helpers for Active Notices Square (5 days / expiresDate) & 1-day Personal Leave Approval ── */
  function getActiveHomeNotices() {
    var today = HK.todayISO();
    var nowMs = Date.now();
    var FIVE_DAYS = 5 * 24 * 60 * 60 * 1000;
    return (db.notices || []).filter(function (n) {
      if (n.targetUserId) return false;
      if (n.expiresDate && today > n.expiresDate) return false;
      var age = n.createdAt ? (nowMs - n.createdAt) : (new Date(today).getTime() - new Date(n.date || today).getTime());
      if (!n.expiresDate && age > FIVE_DAYS) return false;
      return true;
    }).slice(0, 2);
  }

  function getOneDayApprovedLeaveAlert() {
    var ONE_DAY = 24 * 60 * 60 * 1000;
    var nowMs = Date.now();
    return (db.leaves || []).find(function (lv) {
      return lv && lv.approved && lv.teacherId === session.id && lv.approvedAt && (nowMs - lv.approvedAt <= ONE_DAY);
    }) || null;
  }

  function getMyVisibleNotices() {
    return (db.notices || []).filter(function (n) {
      return !n.targetUserId || n.targetUserId === session.id;
    });
  }

  /* ── Lobby & Auth (existing design kept intact!) ── */
  function renderLobby(root) {
    var roles = getRoles();
    if (selectedRole) return renderRoleAuth(root);

    root.innerHTML =
      '<div class="space-y-4">' +
        '<section class="hero-banner glass-navy">' +
          '<div style="min-width:0;flex:1 1 220px;">' +
            '<div class="hb-kicker">Staff Classroom Doors</div>' +
            '<h1 class="hb-title">Choose Your Portal Door</h1>' +
            '<p class="hb-sub">Teachers, Drivers &amp; any new role added by Principal automatically appears here.</p>' +
          '</div>' +
          '<a href="./home.html" class="btn btn-gold btn-sm">← Campus Home</a>' +
        '</section>' +
        '<section class="role-doors-grid">' + roles.map(function (r, idx) {
          return '<div class="role-door-card glass-strong" data-ri="' + idx + '">' +
            '<div class="door-perspective" style="width:138px;height:180px;">' +
              '<div class="door-frame"><div class="door-interior">' +
                '<span class="door-interior-label">Enter →</span>' +
                '<div class="door-leaf" style="background:linear-gradient(155deg,' + r.color + ',#041938);">' +
                  '<div class="door-plaque">' + HK.esc(r.name) + '</div>' +
                  '<div class="door-window">' + r.icon + '</div>' +
                  '<div class="door-panel-line"></div><span class="door-knob"></span>' +
                '</div>' +
              '</div></div>' +
            '</div>' +
            '<h3 class="font-display" style="margin:12px 0 4px;font-size:21px;">' + HK.esc(r.name) + '</h3>' +
            '<p style="margin:0;font-size:12.5px;opacity:0.78;line-height:1.4;">' + HK.esc(r.desc) + '</p>' +
          '</div>';
        }).join('') + '</section>' +
        '<section class="bus-showcase">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">' +
            '<div style="flex:1 1 200px;"><div style="font-size:11px;font-weight:800;letter-spacing:0.15em;text-transform:uppercase;color:#92400e;">School Transport</div><div class="font-display" style="font-size:20px;font-weight:700;margin-top:2px;">Safe Bus Fleet · ' + db.drivers.length + ' Driver' + (db.drivers.length === 1 ? '' : 's') + '</div></div>' +
            '<div style="flex:1 1 260px;">' + HK.schoolBusSVG('H.K. HIND SCHOOL BUS') + '</div>' +
          '</div>' +
        '</section>' +
        '<div class="subtle-toggle-wrap">' +
          '<div class="subtle-toggle">' +
            '<button type="button" id="m-ex" class="' + (entryMode === 'existing' ? 'active' : '') + '">Existing Staff</button>' +
            '<button type="button" id="m-nw" class="' + (entryMode === 'new' ? 'active' : '') + '">New Registration</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    root.querySelectorAll('[data-ri]').forEach(function (c) {
      c.onclick = function () { HK.playDoorChime(); selectedRole = roles[Number(c.getAttribute('data-ri'))]; render(); };
    });
    document.getElementById('m-ex').onclick = function () { entryMode = 'existing'; render(); };
    document.getElementById('m-nw').onclick = function () { entryMode = 'new'; render(); };
  }

  function renderRoleAuth(root) {
    var r = selectedRole, isNew = entryMode === 'new';
    root.innerHTML =
      '<div class="container-narrow" style="padding:0;">' +
        '<div class="flex-row" style="justify-content:space-between;margin-bottom:14px;">' +
          '<button type="button" id="bk-dr" class="btn btn-ghost btn-sm">← Back to Role Doors</button>' +
          '<div class="subtle-toggle">' +
            '<button type="button" id="am-ex" class="' + (!isNew ? 'active' : '') + '">Existing</button>' +
            '<button type="button" id="am-nw" class="' + (isNew ? 'active' : '') + '">New</button>' +
          '</div>' +
        '</div>' +
        '<div class="panel glass-strong space-y-4">' +
          '<div style="text-align:center;">' +
            (r.kind === 'driver' ? HK.schoolBusSVG('DRIVER LOGIN') : '<div style="font-size:40px;">' + r.icon + '</div>') +
            '<h2 class="font-display" style="margin:6px 0 3px;font-size:24px;">' + HK.esc(r.name) + ' — ' + (isNew ? 'New Registration' : 'Sign In') + '</h2>' +
            '<p style="margin:0;font-size:13px;opacity:0.78;">' + (isNew ? 'Register once — Principal Admin sees your profile immediately!' : 'Enter your Login ID & PIN.') + '</p>' +
          '</div>' +
          '<form id="ra-form" class="space-y-3">' +
            (isNew ? '<div class="form-grid"><div class="field"><label>Full Name</label><input id="ua-nm" class="input" required placeholder="Your full name"/></div><div class="field"><label>Phone</label><input id="ua-ph" class="input" placeholder="10-digit mobile"/></div></div>' +
              (r.kind === 'teacher' ? '<div class="form-grid"><div class="field"><label>Subject</label><input id="ua-ex1" class="input" placeholder="Hindi, Math"/></div><div class="field"><label>Classes</label><input id="ua-ex2" class="input" placeholder="e.g. 1 or 1, 2"/></div></div>' :
               r.kind === 'driver' ? '<div class="form-grid"><div class="field"><label>Bus No.</label><input id="ua-ex1" class="input" placeholder="UP 86 AB 1234"/></div><div class="field"><label>Route</label><input id="ua-ex2" class="input" placeholder="Bisawar – Vidhipur"/></div></div>' :
               '<div class="field"><label>Duty / Shift</label><input id="ua-ex1" class="input" placeholder="Morning shift"/></div>') : '') +
            '<div class="form-grid">' +
              '<div class="field"><label>Login ID</label><input id="ua-id" class="input" required placeholder="' + (r.kind === 'teacher' ? 'TCH01' : r.kind === 'driver' ? 'DRV01' : 'STF01') + '"/></div>' +
              '<div class="field"><label>PIN</label><input id="ua-pin" type="password" class="input" required placeholder="4+ digits"/></div>' +
            '</div>' +
            '<div id="ua-err" class="hidden" style="padding:9px 12px;border-radius:10px;background:#ffe4e6;color:#9f1239;font-size:12px;font-weight:700;"></div>' +
            '<button type="submit" class="btn btn-primary" style="width:100%;padding:12px;">' + (isNew ? 'Register & Enter →' : 'Sign In →') + '</button>' +
          '</form>' +
        '</div>' +
      '</div>';

    document.getElementById('bk-dr').onclick = function () { selectedRole = null; render(); };
    document.getElementById('am-ex').onclick = function () { entryMode = 'existing'; render(); };
    document.getElementById('am-nw').onclick = function () { entryMode = 'new'; render(); };
    document.getElementById('ra-form').onsubmit = function (e) {
      e.preventDefault();
      var err = document.getElementById('ua-err'); err.classList.add('hidden');
      var uidC = document.getElementById('ua-id').value.trim().toUpperCase(), pinC = document.getElementById('ua-pin').value.trim();

      if (isNew) {
        var nm = document.getElementById('ua-nm').value.trim(), ph = document.getElementById('ua-ph').value.trim();
        var ex1 = (document.getElementById('ua-ex1') && document.getElementById('ua-ex1').value.trim()) || '';
        var ex2 = (document.getElementById('ua-ex2') && document.getElementById('ua-ex2').value.trim()) || '';
        var id = HK.uid(r.kind === 'teacher' ? 'tc' : r.kind === 'driver' ? 'dr' : 'cs'), slices = {};
        if (r.kind === 'teacher') { db.teachers.push({ id: id, name: nm, subject: ex1, classes: ex2, phone: ph, qualification: '', active: true }); slices.teachers = db.teachers; }
        else if (r.kind === 'driver') { db.drivers.push({ id: id, name: nm, phone: ph, vehicle: ex1, route: ex2, active: true }); slices.drivers = db.drivers; }
        else { db.customStaff.push({ id: id, roleId: r.roleId, name: nm, phone: ph, duty: ex1, active: true }); slices.customStaff = db.customStaff; }
        db.auth.staff[id] = { id: uidC, pin: pinC, roleKey: r.kind === 'custom' ? r.roleId : r.kind };
        slices.auth = db.auth;
        cacheNow();
        HK_DB.patchSlices(slices).then(function (st) {
          if (st !== 'live') { err.textContent = 'Could not register right now. Check connection.'; err.classList.remove('hidden'); return; }
          session = r.kind === 'custom' ? { role: 'custom', roleId: r.roleId, roleName: r.name, id: id, staffId: uidC, name: nm } : { role: r.kind, id: id, staffId: uidC, name: nm };
          popupDismissedThisSession = false;
          HK.saveSession(session, true); HK.playSuccess(); HK.toast('Registered successfully!', 'ok');
          render(); maybeShowFirstLoginPopup();
        });
        return;
      }

      var mId = null;
      Object.keys(db.auth.staff || {}).forEach(function (k) {
        var c = db.auth.staff[k];
        if (c && String(c.id || '').toUpperCase() === uidC && String(c.pin || '') === pinC) mId = k;
      });
      if (!mId) { err.textContent = 'Invalid Login ID or PIN.'; err.classList.remove('hidden'); return; }
      var rec = r.kind === 'teacher' ? db.teachers.find(function (t) { return t.id === mId; })
        : r.kind === 'driver' ? db.drivers.find(function (d) { return d.id === mId; })
        : db.customStaff.find(function (c) { return c.id === mId && c.roleId === r.roleId; });
      if (!rec) { err.textContent = 'This ID does not belong to ' + r.name + '.'; err.classList.remove('hidden'); return; }
      session = r.kind === 'custom' ? { role: 'custom', roleId: r.roleId, roleName: r.name, id: rec.id, staffId: uidC, name: rec.name } : { role: r.kind, id: rec.id, staffId: uidC, name: rec.name };
      popupDismissedThisSession = false;
      HK.saveSession(session, true); HK.playSuccess(); render(); maybeShowFirstLoginPopup();
    };
  }

  /* ── Shared Date Stepper helper ── */
  function dateStepperHtml(idPrefix, val) {
    return '<div class="date-stepper">' +
      '<button type="button" class="date-step-btn" id="' + idPrefix + '-prev" aria-label="Previous day">‹</button>' +
      '<input id="' + idPrefix + '-input" type="date" class="input" value="' + HK.esc(val) + '"/>' +
      '<button type="button" class="date-step-btn" id="' + idPrefix + '-next" aria-label="Next day">›</button>' +
    '</div>';
  }
  function bindDateStepper(idPrefix, currentVal, onChange) {
    var p = document.getElementById(idPrefix + '-prev');
    var n = document.getElementById(idPrefix + '-next');
    var i = document.getElementById(idPrefix + '-input');
    if (p) p.onclick = function () { onChange(HK.addDaysISO(currentVal, -1)); };
    if (n) n.onclick = function () { onChange(HK.addDaysISO(currentVal, 1)); };
    if (i) i.onchange = function () { onChange(this.value || HK.todayISO()); };
  }

  /* ── Main Dashboard Shell + Square Status Cards ── */
  function renderDashboard(root) {
    var perms = currentPerms(), st = HK.getClockState(db.settings);
    var today = HK.todayISO();
    var myClasses = getMyClasses();
    if (!attCls || myClasses.indexOf(attCls) === -1) attCls = myClasses[0];
    if (!diaryCls || myClasses.indexOf(diaryCls) === -1) diaryCls = myClasses[0];
    if (!stuFilterCls || myClasses.indexOf(stuFilterCls) === -1) stuFilterCls = myClasses[0];

    var todayLeave = HK.getApprovedLeave(db, session.id, today);
    var todayStatus = getSelfAtt(today);
    var stamp = (db.stamps[today] && db.stamps[today][session.id]) || null;
    var isHalfWindow = st.curMin > st.cutoffMin;

    // 1. Attendance Status Square Card
    var attSquareHtml = '';
    if (todayLeave) {
      attSquareHtml =
        '<div class="teacher-square is-leave">' +
          '<div><div class="sq-kicker">Today · ' + HK.fmtDate(today) + '</div><div class="sq-title">You are on leave</div><p class="sq-sub">' + HK.fmtDate(todayLeave.from) + ' → ' + HK.fmtDate(todayLeave.to) + (todayLeave.reason ? ' · ' + HK.esc(todayLeave.reason) : '') + '</p></div>' +
          '<span class="chip chip-blue" style="align-self:flex-start;">Leave (L) · Attendance Locked</span>' +
        '</div>';
    } else if (todayStatus && todayStatus !== 'L') {
      var stWord = todayStatus === 'P' ? 'Present' : todayStatus === 'H' ? 'Half Day' : 'Absent';
      attSquareHtml =
        '<div class="teacher-square is-marked-' + todayStatus + '">' +
          '<div><div class="sq-kicker">Today · ' + HK.fmtDate(today) + '</div><div class="sq-title">✓ ' + stWord + '</div><p class="sq-sub">' + (stamp ? 'Marked at ' + HK.esc(stamp.at) : 'Attendance recorded') + ' · Locked for today.</p></div>' +
          '<span class="chip ' + (todayStatus === 'P' ? 'chip-green' : todayStatus === 'H' ? 'chip-amber' : 'chip-red') + '" style="align-self:flex-start;">🔒 Cannot be changed</span>' +
        '</div>';
    } else {
      attSquareHtml =
        '<div class="teacher-square glass-strong" style="--sq-accent:' + (isHalfWindow ? '#d97706' : '#059669') + ';">' +
          '<div><div class="sq-kicker">Today · ' + HK.fmtDate(today) + '</div><div class="sq-title">Mark Your Attendance</div><p class="sq-sub">' + (isHalfWindow ? 'Past cutoff (' + HK.esc(db.settings.cutoff || '09:15') + ') — Half Day or Absent only.' : 'Choose your attendance status. Locks once marked.') + '</p></div>' +
          '<div class="flex-row">' +
            (isHalfWindow
              ? '<button type="button" class="btn btn-gold btn-sm" data-sq-att="H">Half Day (H)</button>'
              : '<button type="button" class="btn btn-success btn-sm" data-sq-att="P">✓ Present (P)</button>') +
            '<button type="button" class="btn btn-danger btn-sm" data-sq-att="A">Absent (A)</button>' +
          '</div>' +
        '</div>';
    }

    // 2. Personal Leave-Approved Alert Square (shows 1 day ONLY to this teacher!)
    var lvAlert = getOneDayApprovedLeaveAlert();
    var lvAlertSquare = lvAlert
      ? '<div class="teacher-square is-leave-alert">' +
          '<div><div class="sq-kicker">🎉 Personal Update · Today</div><div class="sq-title">Leave Approved!</div><p class="sq-sub">' + HK.fmtDate(lvAlert.from) + ' → ' + HK.fmtDate(lvAlert.to) + ' approved by Principal. Attendance marked Leave.</p></div>' +
          '<button type="button" class="btn btn-success btn-sm" style="align-self:flex-start;" id="go-lv-tab">View Leave History →</button>' +
        '</div>'
      : '';

    // 3. Active Recent Notice Square (5 days / expiresDate — hidden if none active!)
    var activeNotices = getActiveHomeNotices();
    var noticeSquare = activeNotices.length
      ? '<div class="teacher-square is-notice">' +
          '<div><div class="sq-kicker">📢 School Notice</div><div class="sq-title" style="font-size:18px;">' + HK.esc(activeNotices[0].title) + '</div><p class="sq-sub break-words">' + HK.esc(activeNotices[0].body) + '</p></div>' +
          '<button type="button" class="btn btn-primary btn-sm" style="align-self:flex-start;" id="go-nt-tab">Open Notices →</button>' +
        '</div>'
      : '';

    // Build all 8 clean tabs for Teachers (and matching subset for Drivers/Custom)
    var tabs = [{ id: 'self', label: '✅ My Attendance' }];
    if (perms.canMarkStudents) tabs.push({ id: 'class_att', label: '🎒 Class Attendance' });
    if (perms.canUploadDiary) tabs.push({ id: 'diary', label: '📔 Class Diary' });
    tabs.push({ id: 'notices', label: '📢 Notices' });
    tabs.push({ id: 'leave', label: '🗓️ Leave' });
    tabs.push({ id: 'calendar', label: '📅 Calendar' });
    if (session.role === 'teacher' || perms.canMarkStudents) tabs.push({ id: 'students', label: '👧 Students' });
    tabs.push({ id: 'settings', label: '⚙️ Settings' });
    if (!tabs.some(function (t) { return t.id === userTab; })) userTab = 'self';

    var driverRec = session.role === 'driver' ? db.drivers.find(function (d) { return d.id === session.id; }) : null;
    var driverCard = driverRec ? '<section class="bus-showcase">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">' +
        '<div style="flex:1 1 200px;"><div style="font-size:11px;font-weight:800;letter-spacing:0.15em;text-transform:uppercase;color:#92400e;">Assigned School Bus</div>' +
        '<h2 class="font-display" style="margin:3px 0 4px;font-size:22px;">' + HK.esc(driverRec.vehicle || 'School Bus') + '</h2>' +
        '<p style="margin:0;font-size:13px;color:#78350f;">Route: <strong>' + HK.esc(driverRec.route || 'Not assigned') + '</strong></p></div>' +
        '<div style="flex:1 1 260px;">' + HK.schoolBusSVG(driverRec.vehicle || driverRec.route || 'SCHOOL BUS') + '</div>' +
      '</div></section>' : '';

    var rec = getMyRecord();
    var displayName = (rec && rec.name) || session.name;

    root.innerHTML =
      '<div class="space-y-4">' +
        '<section class="hero-banner glass-navy">' +
          '<div style="min-width:0;flex:1 1 220px;">' +
            '<div class="hb-kicker">' + HK.fmtDayLabel(today) + ' · ' + HK.esc(myClassBadgeText()) + '</div>' +
            '<h1 class="hb-title">' + st.greeting + ', ' + HK.esc(displayName) + '</h1>' +
            '<p class="hb-sub">ID: ' + HK.esc(session.staffId) + (rec && rec.subject ? ' · ' + HK.esc(rec.subject) : '') + '</p>' +
          '</div>' +
          '<div class="flex-row"><a href="./home.html" class="btn btn-ghost btn-sm">🏫 Home</a><button type="button" id="u-out" class="btn btn-danger btn-sm">Logout</button></div>' +
        '</section>' +
        '<section class="teacher-squares-grid">' + attSquareHtml + lvAlertSquare + noticeSquare + '</section>' +
        driverCard +
        '<nav class="tabs-bar">' + tabs.map(function (t) {
          return '<button type="button" class="tab-btn' + (userTab === t.id ? ' active' : '') + '" data-ut="' + t.id + '">' + t.label + '</button>';
        }).join('') + '</nav>' +
        '<div id="u-panel"></div>' +
      '</div>';

    document.getElementById('u-out').onclick = function () {
      HK.clearSession(); session = null; selectedRole = null; popupDismissedThisSession = false; render();
    };
    root.querySelectorAll('[data-sq-att]').forEach(function (b) {
      b.onclick = function () { markSelfAttOnce(b.getAttribute('data-sq-att')); };
    });
    var glv = document.getElementById('go-lv-tab'); if (glv) glv.onclick = function () { userTab = 'leave'; render(); };
    var gnt = document.getElementById('go-nt-tab'); if (gnt) gnt.onclick = function () { userTab = 'notices'; render(); };
    root.querySelectorAll('[data-ut]').forEach(function (b) {
      b.onclick = function () { userTab = b.getAttribute('data-ut'); render(); };
    });

    var p = document.getElementById('u-panel');
    if (userTab === 'self') renderMyAttendanceCalendar(p);
    else if (userTab === 'class_att') renderClassAtt(p);
    else if (userTab === 'diary') renderDiary(p);
    else if (userTab === 'notices') renderNotices(p);
    else if (userTab === 'leave') renderLeave(p);
    else if (userTab === 'calendar') renderYearlyCalendar(p);
    else if (userTab === 'students') renderStudents(p);
    else if (userTab === 'settings') renderSettings(p);
  }

  /* ── 1. My Attendance (Full Month-wise Calendar) ── */
  function renderMyAttendanceCalendar(p) {
    var firstDay = new Date(myCalYear, myCalMonth, 1).getDay();
    var totalDays = new Date(myCalYear, myCalMonth + 1, 0).getDate();
    var counts = { P: 0, A: 0, H: 0, L: 0 };
    var cells = [];

    for (var b = 0; b < firstDay; b++) cells.push('<div class="att-cal-cell empty"></div>');
    for (var d = 1; d <= totalDays; d++) {
      var iso = myCalYear + '-' + HK.pad(myCalMonth + 1) + '-' + HK.pad(d);
      var isSun = new Date(myCalYear, myCalMonth, d).getDay() === 0;
      var lv = HK.getApprovedLeave(db, session.id, iso);
      var day = db.att[iso] || {};
      var val = session.role === 'teacher' ? (day.teachers || {})[session.id]
        : session.role === 'driver' ? (day.drivers || {})[session.id]
        : ((day.custom || {})[session.roleId] || {})[session.id];
      var cls = '', tag = '';
      if (lv || val === 'L') { cls = 'L'; tag = 'L'; counts.L++; }
      else if (val === 'P') { cls = 'P'; tag = 'P'; counts.P++; }
      else if (val === 'H') { cls = 'H'; tag = 'H'; counts.H++; }
      else if (val === 'A') { cls = 'A'; tag = 'A'; counts.A++; }
      else if (isSun) { cls = 'sun'; tag = 'S'; }
      cells.push('<div class="att-cal-cell ' + cls + '" title="' + HK.fmtDate(iso) + '"><span>' + d + '</span>' + (tag ? '<span style="font-size:8.5px;opacity:0.9;">' + tag + '</span>' : '') + '</div>');
    }

    p.innerHTML =
      '<section class="panel glass-strong space-y-4">' +
        '<div class="panel-head">' +
          '<h2 class="panel-title">My Attendance Calendar</h2>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<button type="button" id="mc-prev" class="date-step-btn">‹</button>' +
            '<strong class="font-display" style="font-size:17px;min-width:130px;text-align:center;">' + HK.MONS_FULL[myCalMonth] + ' ' + myCalYear + '</strong>' +
            '<button type="button" id="mc-next" class="date-step-btn">›</button>' +
          '</div>' +
        '</div>' +
        '<div class="kpi-grid">' +
          '<div class="kpi-card"><div class="kpi-label">Present</div><div class="kpi-val" style="color:#059669;">' + counts.P + '</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Half Day</div><div class="kpi-val" style="color:#d97706;">' + counts.H + '</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Absent</div><div class="kpi-val" style="color:#e11d48;">' + counts.A + '</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Leave</div><div class="kpi-val" style="color:#6366f1;">' + counts.L + '</div></div>' +
        '</div>' +
        '<div>' +
          '<div class="att-cal-dow"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>' +
          '<div class="att-cal-grid">' + cells.join('') + '</div>' +
        '</div>' +
        '<div class="att-cal-legend">' +
          '<span><i class="leg-dot" style="background:#10b981;"></i>Present</span>' +
          '<span><i class="leg-dot" style="background:#f59e0b;"></i>Half Day</span>' +
          '<span><i class="leg-dot" style="background:#e11d48;"></i>Absent</span>' +
          '<span><i class="leg-dot" style="background:#6366f1;"></i>Leave</span>' +
          '<span><i class="leg-dot" style="background:#e2e8f0;border:1px solid #cbd5e1;"></i>Sunday</span>' +
        '</div>' +
      '</section>';

    document.getElementById('mc-prev').onclick = function () { myCalMonth--; if (myCalMonth < 0) { myCalMonth = 11; myCalYear--; } render(); };
    document.getElementById('mc-next').onclick = function () { myCalMonth++; if (myCalMonth > 11) { myCalMonth = 0; myCalYear++; } render(); };
  }

  /* ── 2. Class Attendance (P / H / A / L per student + Date Stepper) ── */
  function renderClassAtt(p) {
    var myClasses = getMyClasses();
    var day = ensureDay(attDate);
    var sts = db.students.filter(function (s) { return s.cls === attCls; });
    var pCnt = sts.filter(function (s) { return day.students[s.id] === 'P'; }).length;
    var hCnt = sts.filter(function (s) { return day.students[s.id] === 'H'; }).length;
    var aCnt = sts.filter(function (s) { return day.students[s.id] === 'A'; }).length;
    var lCnt = sts.filter(function (s) { return day.students[s.id] === 'L'; }).length;

    p.innerHTML =
      '<div class="space-y-4">' +
        '<section class="chalkboard-frame">' +
          '<div class="chalkboard-surface">' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">' +
              '<div><div style="font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#fde68a;">● Class Register</div>' +
              '<h2 class="font-display" style="margin:2px 0 0;font-size:26px;color:#fff;">' + HK.clsLabel(attCls) + '</h2></div>' +
              '<div class="flex-row">' +
                dateStepperHtml('tc-att-dt', attDate) +
                (myClasses.length > 1 ? '<select id="uc" class="select" style="width:auto;">' + myClasses.map(function (c) { return '<option value="' + c + '"' + (c === attCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' : '') +
                (sts.length ? '<button type="button" id="uall" class="btn btn-success btn-sm">All P</button>' : '') +
              '</div>' +
            '</div>' +
            '<div class="chalk-class-stats">' +
              '<div class="chalk-stat-box"><div class="chalk-stat-num" style="color:#6ee7b7;">' + pCnt + '</div><div class="chalk-stat-lbl">Present</div></div>' +
              '<div class="chalk-stat-box"><div class="chalk-stat-num" style="color:#fcd34d;">' + hCnt + '</div><div class="chalk-stat-lbl">Half Day</div></div>' +
              '<div class="chalk-stat-box"><div class="chalk-stat-num" style="color:#fda4af;">' + aCnt + '</div><div class="chalk-stat-lbl">Absent</div></div>' +
              '<div class="chalk-stat-box"><div class="chalk-stat-num" style="color:#c7d2fe;">' + lCnt + '</div><div class="chalk-stat-lbl">Leave</div></div>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<section class="panel glass-strong">' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Status (P / H / A / L)</th></tr></thead><tbody>' +
            (sts.length ? sts.map(function (s) {
              var cur = day.students[s.id] || '';
              return '<tr><td><strong>' + HK.esc(s.name) + '</strong>' + (s.roll ? '<div style="font-size:11px;opacity:0.7;">Roll #' + HK.esc(s.roll) + '</div>' : '') + '</td>' +
                '<td><div class="att-group">' + ['P', 'H', 'A', 'L'].map(function (cd) {
                  return '<button type="button" class="att-btn' + (cur === cd ? ' active-' + cd : '') + '" data-si="' + HK.esc(s.id) + '" data-sv="' + cd + '">' + cd + '</button>';
                }).join('') + '</div></td></tr>';
            }).join('') : '<tr><td colspan="2" style="text-align:center;padding:22px;">No students in ' + HK.clsLabel(attCls) + ' yet. Add them from the <strong>Students</strong> tab!</td></tr>') +
          '</tbody></table></div>' +
        '</section>' +
      '</div>';

    bindDateStepper('tc-att-dt', attDate, function (next) { attDate = next; render(); });
    var cs = document.getElementById('uc'); if (cs) cs.onchange = function () { attCls = this.value; render(); };
    var allBtn = document.getElementById('uall');
    if (allBtn) allBtn.onclick = function () {
      sts.forEach(function (s) { day.students[s.id] = 'P'; });
      saveSlices({ att: db.att }, 'All students marked Present!').then(render);
    };
    p.querySelectorAll('[data-si]').forEach(function (b) {
      b.onclick = function () {
        day.students[b.getAttribute('data-si')] = b.getAttribute('data-sv');
        saveSlices({ att: db.att }, 'Saved!').then(render);
      };
    });
  }

  /* ── 3. Class Diary (Assigned Class Only, Date Stepper, Click/Choose Photo, Share opens WhatsApp FIRST & auto-marks Done) ── */
  function renderDiary(p) {
    var myClasses = getMyClasses();
    var map = (db.diaryPhotos[diaryDate] && db.diaryPhotos[diaryDate][diaryCls]) || {};
    var list = Object.keys(map).map(function (k) { return map[k]; }).filter(Boolean).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    var noteKey = diaryDate + '__' + diaryCls;
    var savedNote = (db.diaryMeta && typeof db.diaryMeta[noteKey] === 'string') ? db.diaryMeta[noteKey] : '';
    var alreadyShared = !!(db.diarySent && db.diarySent[noteKey]);

    p.innerHTML =
      '<section class="panel glass-strong space-y-4">' +
        '<div class="panel-head">' +
          '<div><h2 class="panel-title">' + HK.clsLabel(diaryCls) + ' Diary</h2><div style="font-size:12px;opacity:0.75;">' + (alreadyShared || list.length || savedNote ? '✓ Uploaded for ' + HK.fmtDate(diaryDate) : 'No diary uploaded yet for ' + HK.fmtDate(diaryDate)) + '</div></div>' +
          '<div class="flex-row">' +
            dateStepperHtml('tc-di-dt', diaryDate) +
            (myClasses.length > 1 ? '<select id="udc" class="select" style="width:auto;">' + myClasses.map(function (c) { return '<option value="' + c + '"' + (c === diaryCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' : '') +
          '</div>' +
        '</div>' +
        '<div class="field"><label>Homework / Class Diary Note</label><textarea id="udn" class="textarea" rows="4" placeholder="Write today\'s homework for ' + HK.clsLabel(diaryCls) + '...">' + HK.esc(savedNote) + '</textarea></div>' +
        '<div class="diary-actions">' +
          '<label class="btn btn-ghost file-btn">📷 Click Photo<input id="udcam" type="file" accept="image/*" capture="environment"/></label>' +
          '<label class="btn btn-gold file-btn">🖼️ Choose Photo<input id="udi" type="file" accept="image/*"/></label>' +
          '<button type="button" id="ud-wa" class="btn btn-success">📲 Share to ' + HK.clsLabel(diaryCls) + ' Group</button>' +
        '</div>' +
        (list.length ? '<div class="photo-grid">' + list.map(function (ph) {
          return '<div class="photo-card"><img src="' + HK.esc(ph.dataUrl) + '" alt="' + HK.esc(ph.name) + '"/>' +
            '<div class="photo-card-body"><strong>' + HK.esc(ph.name) + '</strong>' +
            '<div style="margin-top:6px;"><button type="button" class="btn btn-danger btn-sm" data-del-dp="' + HK.esc(ph.id) + '">Delete</button></div></div></div>';
        }).join('') + '</div>' : '<div class="empty-state">No diary photos uploaded for ' + HK.clsLabel(diaryCls) + ' on ' + HK.fmtDate(diaryDate) + '.</div>') +
      '</section>';

    bindDateStepper('tc-di-dt', diaryDate, function (next) { diaryDate = next; render(); });
    var udc = document.getElementById('udc'); if (udc) udc.onchange = function () { diaryCls = this.value; render(); };

    function uploadFile(f) {
      var note = document.getElementById('udn').value.trim() || (HK.clsLabel(diaryCls) + ' Diary');
      HK.compressImage(f).then(function (dataUrl) {
        var ph = { id: HK.uid('dp'), date: diaryDate, cls: diaryCls, name: note, dataUrl: dataUrl, createdAt: Date.now(), uploadedBy: session.name };
        return HK_DB.uploadDiaryPhoto(ph).then(function (st) {
          if (st !== 'live') return HK.toast('Upload failed. Try again.', 'err');
          if (!db.diaryPhotos[diaryDate]) db.diaryPhotos[diaryDate] = {};
          if (!db.diaryPhotos[diaryDate][diaryCls]) db.diaryPhotos[diaryDate][diaryCls] = {};
          db.diaryPhotos[diaryDate][diaryCls][ph.id] = ph;
          db.diarySent[noteKey] = new Date().toISOString();
          db.diaryMeta[noteKey] = note;
          saveSlices({ diarySent: db.diarySent, diaryMeta: db.diaryMeta }, 'Photo saved!').then(render);
        });
      });
    }
    document.getElementById('udi').onchange = function () { if (this.files && this.files[0]) uploadFile(this.files[0]); };
    document.getElementById('udcam').onchange = function () { if (this.files && this.files[0]) uploadFile(this.files[0]); };

    // Share opens WhatsApp FIRST immediately, then silently marks diary Done!
    document.getElementById('ud-wa').onclick = function () {
      var noteVal = document.getElementById('udn').value.trim();
      var msg = '*H.K. Hind Public School*\n📚 *' + HK.clsLabel(diaryCls) + ' Diary* (' + HK.fmtDate(diaryDate) + ')\n\n' +
        (noteVal || (list.length ? 'Please check the attached class diary photo.' : 'Today\'s class diary update.'));

      // Open WhatsApp FIRST
      window.open(HK.whatsappUrl('', msg), '_blank', 'noopener');

      // Then mark Done automatically
      db.diarySent[noteKey] = new Date().toISOString();
      if (noteVal) db.diaryMeta[noteKey] = noteVal;
      saveSlices({ diarySent: db.diarySent, diaryMeta: db.diaryMeta }).then(render);
    };

    p.querySelectorAll('[data-del-dp]').forEach(function (b) {
      b.onclick = function () {
        var pid = b.getAttribute('data-del-dp');
        HK_DB.deleteDiaryPhoto(diaryDate, diaryCls, pid).then(function (st) {
          if (st === 'live') {
            if (db.diaryPhotos[diaryDate] && db.diaryPhotos[diaryDate][diaryCls]) delete db.diaryPhotos[diaryDate][diaryCls][pid];
            cacheNow(); HK.toast('Deleted', 'ok'); render();
          }
        });
      };
    });
  }

  /* ── 4. Notices (All School Notices + Personal Leave Approvals) ── */
  function renderNotices(p) {
    var visible = getMyVisibleNotices();
    p.innerHTML =
      '<section class="panel glass-strong space-y-3">' +
        '<h2 class="panel-title">Notices &amp; Updates (' + visible.length + ')</h2>' +
        (visible.length ? visible.map(function (n) {
          var isMine = !!n.targetUserId;
          return '<div class="person-card" style="' + (isMine ? 'border:1.5px solid #86efac;background:linear-gradient(155deg,#f0fdf4,#ffffff);color:#14532d;' : '') + '">' +
            '<div class="flex-row" style="justify-content:space-between;">' +
              '<span class="chip ' + (isMine ? 'chip-green' : 'chip-blue') + '">' + (isMine ? 'Personal · Leave' : HK.esc(n.kind || 'general')) + '</span>' +
              '<small style="opacity:0.7;">' + HK.fmtDate(n.date) + '</small>' +
            '</div>' +
            '<strong style="font-size:15px;">' + HK.esc(n.title) + '</strong>' +
            '<p style="margin:0;font-size:13.5px;line-height:1.45;" class="break-words">' + HK.esc(n.body) + '</p>' +
          '</div>';
        }).join('') : '<div class="empty-state">No notices right now.</div>') +
      '</section>';
  }

  /* ── 5. Leave Application + Complete History ── */
  function renderLeave(p) {
    var mine = (db.leaves || []).filter(function (l) { return l.teacherId === session.id; });
    p.innerHTML =
      '<section class="panel glass-strong space-y-4">' +
        '<h2 class="panel-title">Apply for Leave</h2>' +
        '<form id="lvf" class="space-y-3">' +
          '<div class="form-grid">' +
            '<div class="field"><label>From Date</label><input id="lf" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
            '<div class="field"><label>To Date</label><input id="lt" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
          '</div>' +
          '<div class="field"><label>Reason for Leave</label><textarea id="lr" class="textarea" required placeholder="Write why you need leave..."></textarea></div>' +
          '<button type="submit" class="btn btn-primary">Send Leave Request →</button>' +
        '</form>' +
        '<h3 class="font-display" style="margin:12px 0 0;font-size:18px;">Leave History (' + mine.length + ')</h3>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th></tr></thead><tbody>' +
          (mine.length ? mine.map(function (l) {
            var cnt = HK.datesInRange(l.from, l.to).length;
            return '<tr><td>' + HK.fmtDate(l.from) + ' → ' + HK.fmtDate(l.to) + '</td><td><strong>' + cnt + '</strong></td><td>' + HK.esc(l.reason) + '</td><td><span class="chip ' + (l.approved ? 'chip-green' : 'chip-amber') + '">' + (l.approved ? 'Approved' : 'Pending') + '</span></td></tr>';
          }).join('') : '<tr><td colspan="4" style="text-align:center;padding:18px;">No leave history yet.</td></tr>') +
        '</tbody></table></div>' +
      '</section>';

    document.getElementById('lvf').onsubmit = function (e) {
      e.preventDefault();
      var from = document.getElementById('lf').value, to = document.getElementById('lt').value;
      if (to < from) return HK.toast('"To Date" cannot be before "From Date".', 'err');
      db.leaves.unshift({
        id: HK.uid('lv'), teacherId: session.id, roleKey: session.role,
        from: from, to: to, reason: document.getElementById('lr').value.trim(),
        approved: false, appliedAt: new Date().toISOString(),
      });
      saveSlices({ leaves: db.leaves }, 'Leave request sent to Principal!').then(render);
    };
  }

  /* ── 6. Yearly Calendar (Exact Same Apr 2027 – Mar 2028 Festival Calendar) ── */
  function renderYearlyCalendar(p) {
    var entries = db.cal && db.cal.length ? db.cal : HK_DB.buildOptional2027Calendar();
    var byDate = {};
    entries.forEach(function (ev) { if (!byDate[ev.date]) byDate[ev.date] = []; byDate[ev.date].push(ev); });

    var monthsHtml = '';
    for (var i = 0; i < 12; i++) {
      var m = (3 + i) % 12, y = i < 9 ? 2027 : 2028;
      var firstDow = new Date(y, m, 1).getDay();
      var daysCount = new Date(y, m + 1, 0).getDate();
      var prefix = y + '-' + HK.pad(m + 1) + '-';
      var cells = [], monthEvents = [], seen = {};
      for (var b = 0; b < firstDow; b++) cells.push('<div class="cal-day-cell empty"></div>');
      for (var d = 1; d <= daysCount; d++) {
        var iso = prefix + HK.pad(d);
        var evs = byDate[iso] || [];
        var isSun = new Date(y, m, d).getDay() === 0;
        cells.push('<div class="cal-day-cell ' + (evs.length ? evs[0].type : isSun ? 'sun' : '') + '">' + d + '</div>');
        evs.forEach(function (ev) {
          var key = ev.name + '|' + ev.type;
          if (ev.type === 'exam' && seen[key]) return;
          seen[key] = true; monthEvents.push(ev);
        });
      }
      monthsHtml += '<article class="cal-month-card">' +
        '<div class="cal-month-head"><span class="cal-month-title">' + HK.MONS_FULL[m] + ' ' + y + '</span><span class="chip chip-amber">' + monthEvents.length + '</span></div>' +
        '<div><div class="att-cal-dow"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div><div class="att-cal-grid">' + cells.join('') + '</div></div>' +
        (monthEvents.length ? '<div class="cal-fest-list">' + monthEvents.map(function (ev) {
          return '<div class="cal-fest-row">' + HK.festivalGraphic(ev.name, ev.type) +
            '<div style="min-width:0;flex:1;"><div style="font-weight:800;line-height:1.2;">' + HK.esc(ev.name) + '</div><div style="font-size:10.5px;opacity:0.72;">' + HK.fmtDate(ev.date) + ' · ' + HK.esc(ev.type) + '</div></div></div>';
        }).join('') + '</div>' : '<div style="font-size:11.5px;opacity:0.6;text-align:center;padding:4px 0;">Regular school days</div>') +
      '</article>';
    }

    p.innerHTML =
      '<div class="space-y-4">' +
        '<section class="panel glass-strong"><div class="panel-head"><h2 class="panel-title">Yearly Calendar (Apr 2027 – Mar 2028)</h2></div>' +
        '<div class="flex-row" style="font-size:12px;font-weight:700;">' +
          '<span><i class="leg-dot" style="background:#d1fae5;border:1px solid #6ee7b7;"></i>Holiday / Festival</span>' +
          '<span><i class="leg-dot" style="background:#ffe4e6;border:1px solid #fda4af;"></i>Exam</span>' +
          '<span><i class="leg-dot" style="background:#dbeafe;border:1px solid #93c5fd;"></i>Event / Function</span>' +
          '<span><i class="leg-dot" style="background:#fee2e2;border:1px solid #fca5a5;"></i>Sunday</span>' +
        '</div></section>' +
        '<section class="cal-months-grid">' + monthsHtml + '</section>' +
      '</div>';
  }

  /* ── 7. Students Section (Class Students + Add Student synced with Admin + Student Calendar Modal with Total Present!) ── */
  function openStudentCalendarModal(stu) {
    var now = new Date(), vY = now.getFullYear(), vM = now.getMonth();
    var mr = document.getElementById('user-modal-root');

    function draw() {
      var firstDay = new Date(vY, vM, 1).getDay();
      var totalDays = new Date(vY, vM + 1, 0).getDate();
      var counts = { P: 0, H: 0, A: 0, L: 0 };
      var cells = [];
      for (var b = 0; b < firstDay; b++) cells.push('<div class="att-cal-cell empty"></div>');
      for (var d = 1; d <= totalDays; d++) {
        var iso = vY + '-' + HK.pad(vM + 1) + '-' + HK.pad(d);
        var isSun = new Date(vY, vM, d).getDay() === 0;
        var val = (db.att[iso] && db.att[iso].students && db.att[iso].students[stu.id]) || '';
        var cls = '', tag = '';
        if (val === 'P') { cls = 'P'; tag = 'P'; counts.P++; }
        else if (val === 'H') { cls = 'H'; tag = 'H'; counts.H++; }
        else if (val === 'A') { cls = 'A'; tag = 'A'; counts.A++; }
        else if (val === 'L') { cls = 'L'; tag = 'L'; counts.L++; }
        else if (isSun) { cls = 'sun'; tag = 'S'; }
        cells.push('<div class="att-cal-cell ' + cls + '"><span>' + d + '</span>' + (tag ? '<span style="font-size:8.5px;opacity:0.9;">' + tag + '</span>' : '') + '</div>');
      }

      // Compute ALL-TIME total present days for this student
      var allTimePresent = 0;
      Object.keys(db.att || {}).forEach(function (dt) {
        var v = db.att[dt] && db.att[dt].students && db.att[dt].students[stu.id];
        if (v === 'P') allTimePresent++;
      });

      mr.innerHTML =
        '<div class="modal-backdrop" id="st-cal-m"><div class="modal-box space-y-4">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
            '<div><h3 class="font-display" style="margin:0;font-size:20px;">' + HK.esc(stu.name) + '</h3><div style="font-size:12px;color:#475569;">' + HK.clsLabel(stu.cls) + ' Attendance</div></div>' +
            '<button type="button" id="st-cal-x" class="btn btn-ghost btn-sm">Close</button>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<button type="button" id="st-cal-p" class="date-step-btn">‹</button>' +
            '<strong class="font-display" style="font-size:17px;">' + HK.MONS_FULL[vM] + ' ' + vY + '</strong>' +
            '<button type="button" id="st-cal-n" class="date-step-btn">›</button>' +
          '</div>' +
          '<div><div class="att-cal-dow"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div><div class="att-cal-grid">' + cells.join('') + '</div></div>' +
          '<div class="att-cal-legend">' +
            '<span><i class="leg-dot" style="background:#10b981;"></i>Present (' + counts.P + ')</span>' +
            '<span><i class="leg-dot" style="background:#f59e0b;"></i>Half (' + counts.H + ')</span>' +
            '<span><i class="leg-dot" style="background:#e11d48;"></i>Absent (' + counts.A + ')</span>' +
            '<span><i class="leg-dot" style="background:#6366f1;"></i>Leave (' + counts.L + ')</span>' +
          '</div>' +
          '<div style="padding:12px 14px;border-radius:14px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;text-align:center;font-weight:800;font-size:14px;">' +
            'Total Present Days (All Time): ' + allTimePresent +
          '</div>' +
        '</div></div>';

      document.getElementById('st-cal-x').onclick = function () { mr.innerHTML = ''; };
      document.getElementById('st-cal-m').onclick = function (e) { if (e.target.id === 'st-cal-m') mr.innerHTML = ''; };
      document.getElementById('st-cal-p').onclick = function () { vM--; if (vM < 0) { vM = 11; vY--; } draw(); };
      document.getElementById('st-cal-n').onclick = function () { vM++; if (vM > 11) { vM = 0; vY++; } draw(); };
    }
    draw();
  }

  function openAddStudentModal(defaultCls) {
    var myClasses = getMyClasses();
    var mr = document.getElementById('user-modal-root');
    mr.innerHTML =
      '<div class="modal-backdrop" id="t-st-m"><div class="modal-box space-y-4">' +
        '<h3 class="font-display" style="margin:0;font-size:21px;">Add New Student</h3>' +
        '<form id="t-st-f" class="space-y-3">' +
          '<div class="form-grid">' +
            '<div class="field"><label>Full Name</label><input id="ts-nm" class="input" required placeholder="Student name"/></div>' +
            '<div class="field"><label>Class</label><select id="ts-cl" class="select">' + myClasses.map(function (c) { return '<option value="' + c + '"' + (c === defaultCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '</div>' +
          '<div class="form-grid">' +
            '<div class="field"><label>Guardian Name</label><input id="ts-gd" class="input" placeholder="Father / Mother"/></div>' +
            '<div class="field"><label>Phone</label><input id="ts-ph" class="input" placeholder="10-digit mobile"/></div>' +
          '</div>' +
          '<div class="form-grid">' +
            '<div class="field"><label>Roll No.</label><input id="ts-rl" class="input" placeholder="Optional"/></div>' +
            '<div class="field"><label>Address</label><input id="ts-ad" class="input" placeholder="Village / Locality"/></div>' +
          '</div>' +
          '<div class="flex-row" style="justify-content:flex-end;">' +
            '<button type="button" id="ts-x" class="btn btn-ghost">Cancel</button>' +
            '<button type="submit" class="btn btn-primary">+ Add Student</button>' +
          '</div>' +
        '</form>' +
      '</div></div>';

    document.getElementById('ts-x').onclick = function () { mr.innerHTML = ''; };
    document.getElementById('t-st-m').onclick = function (e) { if (e.target.id === 't-st-m') mr.innerHTML = ''; };
    document.getElementById('t-st-f').onsubmit = function (e) {
      e.preventDefault();
      var cls = document.getElementById('ts-cl').value;
      db.students.push({
        id: HK.uid('st'),
        name: document.getElementById('ts-nm').value.trim(),
        cls: cls,
        guardian: document.getElementById('ts-gd').value.trim(),
        phone: document.getElementById('ts-ph').value.trim(),
        roll: document.getElementById('ts-rl').value.trim(),
        address: document.getElementById('ts-ad').value.trim(),
      });
      stuFilterCls = cls;
      mr.innerHTML = '';
      saveSlices({ students: db.students }, 'Student added!').then(render);
    };
  }

  function renderStudents(p) {
    var myClasses = getMyClasses();
    var list = db.students.filter(function (s) {
      if (s.cls !== stuFilterCls) return false;
      if (stuSearch && (s.name + ' ' + (s.guardian || '') + ' ' + (s.phone || '')).toLowerCase().indexOf(stuSearch.toLowerCase()) === -1) return false;
      return true;
    });

    p.innerHTML =
      '<section class="panel glass-strong space-y-4">' +
        '<div class="panel-head">' +
          '<h2 class="panel-title">' + HK.clsLabel(stuFilterCls) + ' Students (' + list.length + ')</h2>' +
          '<div class="flex-row">' +
            (myClasses.length > 1 ? '<select id="st-fc" class="select" style="width:auto;">' + myClasses.map(function (c) { return '<option value="' + c + '"' + (c === stuFilterCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' : '') +
            '<button type="button" id="t-add-st" class="btn btn-gold btn-sm">+ Add Student</button>' +
          '</div>' +
        '</div>' +
        '<input id="t-st-srch" class="input" style="max-width:300px;" placeholder="🔍 Search student..." value="' + HK.esc(stuSearch) + '"/>' +
        (list.length ? '<div class="cards-grid">' + list.map(function (s) {
          return '<article class="person-card">' +
            '<div class="person-head">' +
              '<div class="avatar-circle" style="background:linear-gradient(135deg,#0369a1,#1d4ed8);">' + HK.esc(HK.initials(s.name)) + '</div>' +
              '<div style="min-width:0;flex:1;"><div style="font-weight:800;font-size:15px;" class="break-words">' + HK.esc(s.name) + '</div><div style="font-size:12px;opacity:0.75;">' + HK.clsLabel(s.cls) + (s.roll ? ' · Roll #' + HK.esc(s.roll) : '') + '</div></div>' +
            '</div>' +
            '<div>' +
              '<div class="id-detail-row"><span class="id-detail-k">Guardian</span><span class="id-detail-v">' + HK.esc(s.guardian || '—') + '</span></div>' +
              '<div class="id-detail-row"><span class="id-detail-k">Phone</span><span class="id-detail-v">' + HK.esc(s.phone || '—') + '</span></div>' +
              (s.address ? '<div class="id-detail-row"><span class="id-detail-k">Address</span><span class="id-detail-v">' + HK.esc(s.address) + '</span></div>' : '') +
            '</div>' +
            '<div class="flex-row" style="justify-content:space-between;margin-top:4px;">' +
              '<button type="button" class="btn btn-primary btn-sm" data-scal="' + HK.esc(s.id) + '">📅 Calendar</button>' +
              (s.phone ? '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(s.phone, 'Namaste from H.K. Hind Public School regarding ' + s.name) + '">WA</a>' : '') +
            '</div>' +
          '</article>';
        }).join('') + '</div>' : '<div class="empty-state">No students in ' + HK.clsLabel(stuFilterCls) + ' yet. Tap "+ Add Student" to add one!</div>') +
      '</section>';

    var fc = document.getElementById('st-fc'); if (fc) fc.onchange = function () { stuFilterCls = this.value; render(); };
    document.getElementById('t-add-st').onclick = function () { openAddStudentModal(stuFilterCls); };
    document.getElementById('t-st-srch').oninput = function () {
      stuSearch = this.value; render();
      var inp = document.getElementById('t-st-srch'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    };
    p.querySelectorAll('[data-scal]').forEach(function (b) {
      b.onclick = function () {
        var stu = db.students.find(function (x) { return x.id === b.getAttribute('data-scal'); });
        if (stu) openStudentCalendarModal(stu);
      };
    });
  }

  /* ── 8. Settings (Edit Full Profile + Change Password/PIN reflected everywhere!) ── */
  function renderSettings(p) {
    var rec = getMyRecord() || {};
    var cred = (db.auth.staff && db.auth.staff[session.id]) || {};
    var soundOn = HK.isSoundEnabled();

    p.innerHTML =
      '<div class="space-y-4">' +
        '<section class="panel glass-strong space-y-3">' +
          '<h2 class="panel-title">My Profile Details</h2>' +
          '<form id="pf-form" class="space-y-3">' +
            '<div class="form-grid">' +
              '<div class="field"><label>Full Name</label><input id="pf-nm" class="input" required value="' + HK.esc(rec.name || session.name) + '"/></div>' +
              '<div class="field"><label>Phone</label><input id="pf-ph" class="input" value="' + HK.esc(rec.phone || '') + '"/></div>' +
            '</div>' +
            (session.role === 'teacher' ?
              '<div class="form-grid">' +
                '<div class="field"><label>Subject</label><input id="pf-sb" class="input" value="' + HK.esc(rec.subject || '') + '"/></div>' +
                '<div class="field"><label>Assigned Classes</label><input id="pf-cl" class="input" value="' + HK.esc(rec.classes || '') + '" placeholder="e.g. 1 or 1, 2"/></div>' +
                '<div class="field"><label>Qualification</label><input id="pf-ql" class="input" value="' + HK.esc(rec.qualification || '') + '"/></div>' +
              '</div>' :
             session.role === 'driver' ?
              '<div class="form-grid">' +
                '<div class="field"><label>Bus No.</label><input id="pf-vh" class="input" value="' + HK.esc(rec.vehicle || '') + '"/></div>' +
                '<div class="field"><label>Route</label><input id="pf-rt" class="input" value="' + HK.esc(rec.route || '') + '"/></div>' +
              '</div>' : '') +
            '<button type="submit" class="btn btn-primary">Save Profile Details</button>' +
          '</form>' +
        '</section>' +
        '<section class="panel glass-strong space-y-3">' +
          '<h2 class="panel-title">Change Password / PIN</h2>' +
          '<p style="margin:0;font-size:12.5px;opacity:0.78;">Login ID: <strong>' + HK.esc(cred.id || session.staffId) + '</strong></p>' +
          '<form id="tpw-form" class="form-grid">' +
            '<div class="field"><label>New PIN / Password</label><input id="tpw-1" type="password" minlength="4" class="input" required placeholder="4+ digits"/></div>' +
            '<div class="field"><label>Confirm PIN</label><input id="tpw-2" type="password" minlength="4" class="input" required placeholder="Re-enter PIN"/></div>' +
            '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">Update Password</button></div>' +
          '</form>' +
        '</section>' +
        '<section class="panel glass-strong flex-row" style="justify-content:space-between;">' +
          '<div><strong>School Bell &amp; Sound Effects</strong><div style="font-size:12px;opacity:0.72;">Toggle bell and confirmation chimes</div></div>' +
          '<button type="button" id="snd-tog" class="btn ' + (soundOn ? 'btn-success' : 'btn-ghost') + ' btn-sm">' + (soundOn ? '🔊 Sound On' : '🔇 Sound Off') + '</button>' +
        '</section>' +
      '</div>';

    document.getElementById('pf-form').onsubmit = function (e) {
      e.preventDefault();
      var newName = document.getElementById('pf-nm').value.trim();
      var newPh = document.getElementById('pf-ph').value.trim();
      var slices = {};
      if (session.role === 'teacher') {
        var t = db.teachers.find(function (x) { return x.id === session.id; });
        if (t) {
          t.name = newName; t.phone = newPh;
          t.subject = document.getElementById('pf-sb').value.trim();
          t.classes = document.getElementById('pf-cl').value.trim();
          t.qualification = document.getElementById('pf-ql').value.trim();
          slices.teachers = db.teachers;
        }
      } else if (session.role === 'driver') {
        var d = db.drivers.find(function (x) { return x.id === session.id; });
        if (d) { d.name = newName; d.phone = newPh; d.vehicle = document.getElementById('pf-vh').value.trim(); d.route = document.getElementById('pf-rt').value.trim(); slices.drivers = db.drivers; }
      } else {
        var c = db.customStaff.find(function (x) { return x.id === session.id; });
        if (c) { c.name = newName; c.phone = newPh; slices.customStaff = db.customStaff; }
      }
      session.name = newName; HK.saveSession(session, true);
      saveSlices(slices, 'Profile updated everywhere!').then(render);
    };

    document.getElementById('tpw-form').onsubmit = function (e) {
      e.preventDefault();
      var p1 = document.getElementById('tpw-1').value.trim(), p2 = document.getElementById('tpw-2').value.trim();
      if (p1 !== p2) return HK.toast('PINs do not match.', 'err');
      if (!db.auth.staff[session.id]) db.auth.staff[session.id] = { id: session.staffId };
      db.auth.staff[session.id].pin = p1;
      saveSlices({ auth: db.auth }, 'Password updated!').then(render);
    };

    document.getElementById('snd-tog').onclick = function () {
      HK.setSoundEnabled(!HK.isSoundEnabled());
      render();
    };
  }

  function render() {
    var root = document.getElementById('user-root');
    if (session) renderDashboard(root);
    else renderLobby(root);
  }

  HK.renderHeader('hk-header', { settings: db.settings });
  render();
  maybeShowFirstLoginPopup();
  setInterval(function () { HK.updateClockUI(db.settings); }, 1000);

  HK_DB.subscribeDB(
    function (liveDb) {
      db = liveDb;
      HK.updateHeaderBrand(db.settings);
      HK.updateClockUI(db.settings);
      var modalOpen = document.getElementById('user-modal-root') && document.getElementById('user-modal-root').children.length > 0;
      var activeTag = document.activeElement ? document.activeElement.tagName : '';
      if (!modalOpen && activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
        render();
      }
      maybeShowFirstLoginPopup();
    },
    function () {}
  );
})();
