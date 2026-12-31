/* User / Staff Portal Page Script (user.html) — Animated School Bus + Leave Lock + WhatsApp Diary */
(function () {
  'use strict';

  var cached = HK_DB.getCachedDB();
  var db = cached || HK_DB.createEmptyDB();
  var session = HK.getSession();
  if (session && session.role === 'admin') session = null;

  var selectedRole = null;
  var entryMode = 'existing';
  var userTab = 'self';
  var attCls = '1';
  var diaryCls = '1';
  var sylCls = '1';
  var sylSubj = 'Hindi';
  var popupCheckedFor = '';

  function cacheNow() {
    try { localStorage.setItem('hk_school_cache_v2', JSON.stringify(db)); } catch (e) {}
  }

  function getRoles() {
    var list = [
      { kind: 'teacher', name: 'Teachers', color: '#1d4ed8', icon: '👩‍🏫', canMarkStudents: true, canUploadDiary: true, desc: 'Self & class attendance, diary photos & syllabus' },
      { kind: 'driver', name: 'Drivers', color: '#d97706', icon: '🚌', canMarkStudents: false, canUploadDiary: false, desc: 'Bus route card, self attendance & leave' },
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
    var lv = HK.getApprovedLeave(db, session.id, date);
    if (lv) return 'L';
    var day = ensureDay(date);
    if (session.role === 'teacher') return day.teachers[session.id] || '';
    if (session.role === 'driver') return day.drivers[session.id] || '';
    if (session.role === 'custom') return (day.custom[session.roleId] && day.custom[session.roleId][session.id]) || '';
    return '';
  }

  function setSelfAtt(date, status) {
    var lv = HK.getApprovedLeave(db, session.id, date);
    if (lv) {
      HK.toast('You are on approved leave today.', 'err');
      return Promise.resolve();
    }
    var day = ensureDay(date), st = HK.getClockState(db.settings);
    if (session.role === 'teacher') day.teachers[session.id] = status;
    else if (session.role === 'driver') day.drivers[session.id] = status;
    else if (session.role === 'custom') {
      if (!day.custom[session.roleId]) day.custom[session.roleId] = {};
      day.custom[session.roleId][session.id] = status;
    }
    if (!db.stamps[date]) db.stamps[date] = {};
    db.stamps[date][session.id] = { at: st.timeStr, late: status === 'H', by: 'self' };
    cacheNow();
    return HK_DB.patchSlices({ att: db.att, stamps: db.stamps }).then(function (s) {
      if (s === 'live') { HK.playSuccess(); HK.toast('Marked: ' + (status === 'P' ? 'Present' : status === 'H' ? 'Half Day' : 'Absent'), 'ok'); }
      else HK.toast('Could not save. Check internet.', 'err');
      render();
    });
  }

  function maybeShowFirstLoginPopup() {
    if (!session) return;
    var today = HK.todayISO(), key = session.id + '__' + today;
    if (popupCheckedFor === key) return;
    if (HK.getApprovedLeave(db, session.id, today)) { popupCheckedFor = key; return; }
    if (getSelfAtt(today)) { popupCheckedFor = key; return; }
    var st = HK.getClockState(db.settings);
    if (st.isSunday) return;
    popupCheckedFor = key;

    var sug = st.curMin > st.cutoffMin ? 'H' : 'P';
    var mr = document.getElementById('user-modal-root');
    mr.innerHTML =
      '<div class="modal-backdrop"><div class="modal-box" style="text-align:center;">' +
        '<div style="font-size:38px;margin-bottom:6px;">' + (sug === 'P' ? '☀️' : '⏰') + '</div>' +
        '<h2 class="font-display" style="margin:0;font-size:24px;">' + st.greeting + ', ' + HK.esc(session.name) + '</h2>' +
        '<p style="margin:8px 0 16px;font-size:13px;color:#475569;line-height:1.45;">' +
          (sug === 'H' ? 'Check-in after cutoff (' + HK.esc(db.settings.cutoff || '09:15') + '). Suggested: <strong>Half Day (H)</strong>.' : 'Welcome! Mark your attendance for today (' + HK.fmtDate(today) + ').') +
        '</p>' +
        '<div class="flex-row" style="justify-content:center;gap:10px;margin-bottom:14px;">' +
          '<button type="button" id="pop-p" class="btn ' + (sug === 'P' ? 'btn-success' : 'btn-ghost') + '">✓ Present (P)</button>' +
          '<button type="button" id="pop-h" class="btn ' + (sug === 'H' ? 'btn-gold' : 'btn-ghost') + '">Half Day (H)</button>' +
        '</div>' +
        '<button type="button" id="pop-skip" class="btn btn-ghost btn-sm">Skip for now</button>' +
      '</div></div>';
    document.getElementById('pop-p').onclick = function () { mr.innerHTML = ''; setSelfAtt(today, 'P'); };
    document.getElementById('pop-h').onclick = function () { mr.innerHTML = ''; setSelfAtt(today, 'H'); };
    document.getElementById('pop-skip').onclick = function () { mr.innerHTML = ''; };
  }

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
              (r.kind === 'teacher' ? '<div class="form-grid"><div class="field"><label>Subject</label><input id="ua-ex1" class="input" placeholder="Hindi, Math"/></div><div class="field"><label>Classes</label><input id="ua-ex2" class="input" placeholder="1, 2, 3"/></div></div>' :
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
      HK.saveSession(session, true); HK.playSuccess(); render(); maybeShowFirstLoginPopup();
    };
  }

  function renderDashboard(root) {
    var perms = currentPerms(), st = HK.getClockState(db.settings);
    var today = HK.todayISO();
    var todayLeave = HK.getApprovedLeave(db, session.id, today);

    var tabs = [{ id: 'self', label: '✅ My Attendance' }];
    if (perms.canMarkStudents) tabs.push({ id: 'class_att', label: '🎒 Class Attendance' });
    if (perms.canUploadDiary) tabs.push({ id: 'diary', label: '📔 Diary & Photo' });
    if (session.role === 'teacher') tabs.push({ id: 'syllabus', label: '📚 Syllabus' });
    tabs.push({ id: 'notices', label: '📢 Notices' });
    tabs.push({ id: 'leave', label: '🗓️ Leave' });
    if (!tabs.some(function (t) { return t.id === userTab; })) userTab = 'self';

    var leaveBanner = todayLeave
      ? '<section class="leave-banner">' +
          '<div><div style="font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#4338ca;">Approved Leave Active</div>' +
          '<h2 class="font-display" style="margin:2px 0 3px;font-size:21px;">You are on leave today</h2>' +
          '<p style="margin:0;font-size:13px;">' + HK.fmtDate(todayLeave.from) + ' → ' + HK.fmtDate(todayLeave.to) + (todayLeave.reason ? ' · ' + HK.esc(todayLeave.reason) : '') + '</p></div>' +
          '<span class="chip chip-blue" style="font-size:12.5px;padding:6px 12px;">Leave (L)</span>' +
        '</section>'
      : '';

    var driverRec = session.role === 'driver' ? db.drivers.find(function (d) { return d.id === session.id; }) : null;
    var driverCard = driverRec ? '<section class="bus-showcase">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">' +
        '<div style="flex:1 1 200px;"><div style="font-size:11px;font-weight:800;letter-spacing:0.15em;text-transform:uppercase;color:#92400e;">Assigned School Bus</div>' +
        '<h2 class="font-display" style="margin:3px 0 4px;font-size:22px;">' + HK.esc(driverRec.vehicle || 'School Bus') + '</h2>' +
        '<p style="margin:0;font-size:13px;color:#78350f;">Route: <strong>' + HK.esc(driverRec.route || 'Not assigned') + '</strong></p></div>' +
        '<div style="flex:1 1 260px;">' + HK.schoolBusSVG(driverRec.vehicle || driverRec.route || 'SCHOOL BUS') + '</div>' +
      '</div></section>' : '';

    root.innerHTML =
      '<div class="space-y-4">' +
        '<section class="hero-banner glass-navy">' +
          '<div style="min-width:0;flex:1 1 220px;">' +
            '<div class="hb-kicker">' + HK.esc(session.roleName || session.role) + ' Portal</div>' +
            '<h1 class="hb-title">' + st.greeting + ', ' + HK.esc(session.name) + '</h1>' +
            '<p class="hb-sub">ID: ' + HK.esc(session.staffId) + '</p>' +
          '</div>' +
          '<div class="flex-row"><a href="./home.html" class="btn btn-ghost btn-sm">🏫 Home</a><button type="button" id="u-out" class="btn btn-danger btn-sm">Logout</button></div>' +
        '</section>' +
        leaveBanner +
        driverCard +
        '<nav class="tabs-bar">' + tabs.map(function (t) {
          return '<button type="button" class="tab-btn' + (userTab === t.id ? ' active' : '') + '" data-ut="' + t.id + '">' + t.label + '</button>';
        }).join('') + '</nav>' +
        '<div id="u-panel"></div>' +
      '</div>';

    document.getElementById('u-out').onclick = function () { HK.clearSession(); session = null; selectedRole = null; popupCheckedFor = ''; render(); };
    root.querySelectorAll('[data-ut]').forEach(function (b) { b.onclick = function () { userTab = b.getAttribute('data-ut'); render(); }; });

    var p = document.getElementById('u-panel');
    if (userTab === 'self') renderSelf(p);
    else if (userTab === 'class_att') renderClassAtt(p);
    else if (userTab === 'diary') renderDiary(p);
    else if (userTab === 'syllabus') renderSyl(p);
    else if (userTab === 'notices') renderNotices(p);
    else if (userTab === 'leave') renderLeave(p);
  }

  function renderSelf(p) {
    var today = HK.todayISO(), cur = getSelfAtt(today), sp = (db.stamps[today] && db.stamps[today][session.id]) || null;
    var lv = HK.getApprovedLeave(db, session.id, today);
    var hist = [];
    Object.keys(db.att || {}).sort().reverse().slice(0, 14).forEach(function (dt) {
      var lvD = HK.getApprovedLeave(db, session.id, dt);
      var d = db.att[dt] || {}, v = lvD ? 'L' : (session.role === 'teacher' ? (d.teachers || {})[session.id] : session.role === 'driver' ? (d.drivers || {})[session.id] : ((d.custom || {})[session.roleId] || {})[session.id]);
      if (v) {
        var stp = (db.stamps[dt] && db.stamps[dt][session.id]) || null;
        hist.push('<tr><td>' + HK.fmtDate(dt) + '</td><td><span class="chip ' + (v === 'P' ? 'chip-green' : v === 'H' ? 'chip-amber' : v === 'L' ? 'chip-blue' : 'chip-red') + '">' + (v === 'P' ? 'Present' : v === 'H' ? 'Half Day' : v === 'L' ? 'On Leave' : 'Absent') + '</span></td><td>' + (stp ? HK.esc(stp.at) : '—') + '</td></tr>');
      }
    });
    p.innerHTML = '<section class="panel glass-strong space-y-4">' +
      '<div class="panel-head"><h2 class="panel-title">Today — ' + HK.fmtDate(today) + '</h2>' + (sp && !lv ? '<span class="chip chip-blue">In at ' + HK.esc(sp.at) + '</span>' : '') + '</div>' +
      (lv ? '<div style="padding:14px;border-radius:14px;background:#eef2ff;border:1px solid #818cf8;color:#312e81;font-weight:700;font-size:13.5px;">You are on leave (' + HK.fmtDate(lv.from) + ' → ' + HK.fmtDate(lv.to) + '). Attendance marking is locked for these days.</div>'
        : '<div class="flex-row">' +
            '<button type="button" class="btn ' + (cur === 'P' ? 'btn-success' : 'btn-ghost') + '" data-sf="P">✓ Present (P)</button>' +
            '<button type="button" class="btn ' + (cur === 'H' ? 'btn-gold' : 'btn-ghost') + '" data-sf="H">Half Day (H)</button>' +
            '<button type="button" class="btn ' + (cur === 'A' ? 'btn-danger' : 'btn-ghost') + '" data-sf="A">Absent (A)</button>' +
          '</div>') +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Status</th><th>Time</th></tr></thead><tbody>' +
        (hist.length ? hist.join('') : '<tr><td colspan="3" style="text-align:center;padding:18px;">No history yet.</td></tr>') +
      '</tbody></table></div></section>';
    p.querySelectorAll('[data-sf]').forEach(function (b) { b.onclick = function () { setSelfAtt(today, b.getAttribute('data-sf')); }; });
  }

  function renderClassAtt(p) {
    var today = HK.todayISO(), day = ensureDay(today), sts = db.students.filter(function (s) { return s.cls === attCls; });
    p.innerHTML = '<section class="panel glass-strong space-y-4">' +
      '<div class="panel-head"><h2 class="panel-title">Class Attendance</h2><div class="flex-row"><select id="uc" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === attCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select><button type="button" id="uall" class="btn btn-success btn-sm">All P</button></div></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Status</th></tr></thead><tbody>' +
        (sts.length ? sts.map(function (s) {
          var cur = day.students[s.id] || '';
          return '<tr><td><strong>' + HK.esc(s.name) + '</strong></td><td><div class="att-group">' + ['P', 'H', 'A'].map(function (cd) { return '<button type="button" class="att-btn' + (cur === cd ? ' active-' + cd : '') + '" data-si="' + HK.esc(s.id) + '" data-sv="' + cd + '">' + cd + '</button>'; }).join('') + '</div></td></tr>';
        }).join('') : '<tr><td colspan="2" style="text-align:center;padding:18px;">No students in ' + HK.clsLabel(attCls) + ' yet.</td></tr>') +
      '</tbody></table></div></section>';
    document.getElementById('uc').onchange = function () { attCls = this.value; render(); };
    document.getElementById('uall').onclick = function () { sts.forEach(function (s) { day.students[s.id] = 'P'; }); cacheNow(); HK_DB.patchSlices({ att: db.att }).then(function () { HK.toast('Saved!', 'ok'); render(); }); };
    p.querySelectorAll('[data-si]').forEach(function (b) { b.onclick = function () { day.students[b.getAttribute('data-si')] = b.getAttribute('data-sv'); cacheNow(); HK_DB.patchSlices({ att: db.att }).then(function () { HK.toast('Saved!', 'ok'); render(); }); }; });
  }

  function renderDiary(p) {
    var today = HK.todayISO(), map = (db.diaryPhotos[today] && db.diaryPhotos[today][diaryCls]) || {};
    var list = Object.keys(map).map(function (k) { return map[k]; }).filter(Boolean);
    var savedNote = (db.diaryMeta && typeof db.diaryMeta[today + '__' + diaryCls] === 'string') ? db.diaryMeta[today + '__' + diaryCls] : '';
    p.innerHTML = '<section class="panel glass-strong space-y-4">' +
      '<div class="panel-head"><h2 class="panel-title">Class Diary</h2><select id="udc" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === diaryCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Homework Note</label><textarea id="udn" class="textarea" placeholder="Write today\'s homework...">' + HK.esc(savedNote) + '</textarea></div>' +
      '<div class="diary-actions">' +
        '<button type="button" id="ud-save" class="btn btn-primary">💾 Save Note</button>' +
        '<label class="btn btn-gold file-btn">🖼️ Select Photo<input id="udi" type="file" accept="image/*"/></label>' +
        '<label class="btn btn-ghost file-btn">📷 Click Photo<input id="udcam" type="file" accept="image/*" capture="environment"/></label>' +
        '<button type="button" id="ud-wa" class="btn btn-success">📲 WhatsApp Share</button>' +
      '</div>' +
      (list.length ? '<div class="photo-grid">' + list.map(function (ph) { return '<div class="photo-card"><img src="' + HK.esc(ph.dataUrl) + '" alt="' + HK.esc(ph.name) + '"/><div class="photo-card-body"><strong>' + HK.esc(ph.name) + '</strong></div></div>'; }).join('') + '</div>' : '<div class="empty-state">No diary photo uploaded for ' + HK.clsLabel(diaryCls) + ' today.</div>') +
      '</section>';
    document.getElementById('udc').onchange = function () { diaryCls = this.value; render(); };
    document.getElementById('ud-save').onclick = function () {
      var note = document.getElementById('udn').value.trim(); if (!note) return;
      db.diaryMeta[today + '__' + diaryCls] = note;
      db.diarySent[today + '__' + diaryCls] = new Date().toISOString();
      cacheNow(); HK_DB.patchSlices({ diaryMeta: db.diaryMeta, diarySent: db.diarySent }).then(function () { HK.toast('Diary saved!', 'ok'); render(); });
    };
    function uploadFile(f) {
      var note = document.getElementById('udn').value.trim() || (HK.clsLabel(diaryCls) + ' Diary');
      HK.compressImage(f).then(function (dataUrl) {
        var ph = { id: HK.uid('dp'), date: today, cls: diaryCls, name: note, dataUrl: dataUrl, createdAt: Date.now(), uploadedBy: session.name };
        return HK_DB.uploadDiaryPhoto(ph).then(function (st) {
          if (st !== 'live') return HK.toast('Upload failed', 'err');
          if (!db.diaryPhotos[today]) db.diaryPhotos[today] = {};
          if (!db.diaryPhotos[today][diaryCls]) db.diaryPhotos[today][diaryCls] = {};
          db.diaryPhotos[today][diaryCls][ph.id] = ph;
          db.diarySent[today + '__' + diaryCls] = new Date().toISOString();
          if (note) db.diaryMeta[today + '__' + diaryCls] = note;
          cacheNow(); HK_DB.patchSlices({ diarySent: db.diarySent, diaryMeta: db.diaryMeta }).then(function () { HK.toast('Diary photo saved!', 'ok'); render(); });
        });
      });
    }
    document.getElementById('udi').onchange = function () { if (this.files && this.files[0]) uploadFile(this.files[0]); };
    document.getElementById('udcam').onchange = function () { if (this.files && this.files[0]) uploadFile(this.files[0]); };
    document.getElementById('ud-wa').onclick = function () {
      var noteVal = document.getElementById('udn').value.trim();
      var msg = '*H.K. Hind Public School*\n📚 *' + HK.clsLabel(diaryCls) + ' Diary* (' + HK.fmtDate(today) + ')\n\n' + (noteVal || 'Today\'s class diary update.');
      window.open(HK.whatsappUrl('', msg), '_blank', 'noopener');
    };
  }

  function renderSyl(p) {
    var subjects = HK_DB.STANDARD_SUBJECTS[sylCls] || ['Hindi', 'English', 'Math'];
    if (subjects.indexOf(sylSubj) === -1) sylSubj = subjects[0];
    if (!db.syl[sylCls]) db.syl[sylCls] = [];
    var subj = db.syl[sylCls].find(function (s) { return s.name === sylSubj; });
    if (!subj) { subj = { id: HK.uid('sy'), name: sylSubj, chapters: [] }; db.syl[sylCls].push(subj); }
    var chs = subj.chapters || [];
    p.innerHTML = '<section class="panel glass-strong space-y-4">' +
      '<div class="panel-head"><h2 class="panel-title">Syllabus</h2><div class="flex-row"><select id="usc" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === sylCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select><select id="uss" class="select" style="width:auto;">' + subjects.map(function (s) { return '<option value="' + s + '"' + (s === sylSubj ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<form id="usf" class="space-y-3"><div class="field"><label>Bulk Add Chapters (one per line)</label><textarea id="ust" class="textarea" placeholder="Chapter 1: ..."></textarea></div><button type="submit" class="btn btn-primary btn-sm">+ Add</button></form>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Chapter</th><th>Status</th></tr></thead><tbody>' +
        (chs.length ? chs.map(function (c) { var st = c.status || (c.done ? 'done' : 'pending'); return '<tr><td><strong>' + HK.esc(c.name) + '</strong></td><td><select class="select" style="width:auto;" data-uc="' + HK.esc(c.id) + '"><option value="pending"' + (st === 'pending' ? ' selected' : '') + '>Pending</option><option value="ongoing"' + (st === 'ongoing' ? ' selected' : '') + '>Ongoing</option><option value="done"' + (st === 'done' ? ' selected' : '') + '>Done</option></select></td></tr>'; }).join('') : '<tr><td colspan="2" style="text-align:center;padding:18px;">No chapters yet.</td></tr>') +
      '</tbody></table></div></section>';
    document.getElementById('usc').onchange = function () { sylCls = this.value; render(); };
    document.getElementById('uss').onchange = function () { sylSubj = this.value; render(); };
    document.getElementById('usf').onsubmit = function (e) {
      e.preventDefault();
      HK.parseChaptersText(document.getElementById('ust').value).forEach(function (nm) { subj.chapters.push({ id: HK.uid('ch'), name: nm, done: false, status: 'pending' }); });
      cacheNow(); HK_DB.patchSlices({ syl: db.syl }).then(function () { HK.toast('Chapters saved!', 'ok'); render(); });
    };
    p.querySelectorAll('[data-uc]').forEach(function (s) {
      s.onchange = function () { var ch = subj.chapters.find(function (x) { return x.id === s.getAttribute('data-uc'); }); if (ch) { ch.status = s.value; ch.done = s.value === 'done'; } cacheNow(); HK_DB.patchSlices({ syl: db.syl }); };
    });
  }

  function renderNotices(p) {
    var cal = db.cal.slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).slice(0, 20);
    p.innerHTML = '<div class="space-y-4">' +
      '<section class="panel glass-strong space-y-3"><h2 class="panel-title">Notices</h2>' +
        (db.notices.length ? db.notices.map(function (n) { return '<div class="kpi-card"><span class="chip chip-blue">' + HK.esc(n.kind || 'general') + '</span> <strong>' + HK.esc(n.title) + '</strong><p style="margin:6px 0 3px;font-size:13px;" class="break-words">' + HK.esc(n.body) + '</p><small style="opacity:0.7;">' + HK.fmtDate(n.date) + '</small></div>'; }).join('') : '<div class="empty-state">No notices yet.</div>') +
      '</section>' +
      '<section class="panel glass-strong space-y-3"><h2 class="panel-title">Upcoming Calendar</h2>' +
        (cal.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Event</th><th>Type</th></tr></thead><tbody>' + cal.map(function (c) { return '<tr><td>' + HK.fmtDate(c.date) + '</td><td><strong>' + HK.esc(c.name) + '</strong></td><td><span class="chip chip-amber">' + HK.esc(c.type) + '</span></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty-state">No calendar entries yet.</div>') +
      '</section></div>';
  }

  function renderLeave(p) {
    var mine = db.leaves.filter(function (l) { return l.teacherId === session.id; });
    p.innerHTML = '<section class="panel glass-strong space-y-4"><h2 class="panel-title">Apply for Leave</h2>' +
      '<form id="lvf" class="form-grid"><div class="field"><label>From</label><input id="lf" type="date" class="input" required value="' + HK.todayISO() + '"/></div><div class="field"><label>To</label><input id="lt" type="date" class="input" required value="' + HK.todayISO() + '"/></div><div class="field"><label>Reason</label><input id="lr" class="input" required placeholder="Short reason"/></div><div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Submit</button></div></form>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Dates</th><th>Reason</th><th>Status</th></tr></thead><tbody>' +
        (mine.length ? mine.map(function (l) { return '<tr><td>' + HK.fmtDate(l.from) + ' → ' + HK.fmtDate(l.to) + '</td><td>' + HK.esc(l.reason) + '</td><td><span class="chip ' + (l.approved ? 'chip-green' : 'chip-amber') + '">' + (l.approved ? 'Approved' : 'Pending') + '</span></td></tr>'; }).join('') : '<tr><td colspan="3" style="text-align:center;padding:18px;">No leave requests yet.</td></tr>') +
      '</tbody></table></div></section>';
    document.getElementById('lvf').onsubmit = function (e) {
      e.preventDefault();
      db.leaves.unshift({ id: HK.uid('lv'), teacherId: session.id, roleKey: session.role, from: document.getElementById('lf').value, to: document.getElementById('lt').value, reason: document.getElementById('lr').value.trim(), approved: false, appliedAt: new Date().toISOString() });
      cacheNow(); HK_DB.patchSlices({ leaves: db.leaves }).then(function () { HK.toast('Leave sent to Principal!', 'ok'); render(); });
    };
  }

  function render() {
    var root = document.getElementById('user-root');
    if (session) renderDashboard(root);
    else renderLobby(root);
  }

  HK.renderHeader('hk-header', { settings: db.settings });
  render();
  setInterval(function () { HK.updateClockUI(db.settings); }, 1000);

  HK_DB.subscribeDB(
    function (liveDb) {
      db = liveDb;
      HK.updateHeaderBrand(db.settings);
      HK.updateClockUI(db.settings);
      var activeTag = document.activeElement ? document.activeElement.tagName : '';
      if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
        render();
      }
      maybeShowFirstLoginPopup();
    },
    function () {}
  );
})();
