/* User / Staff Portal Page Script (user.html) — Live Firebase RTDB */
(function () {
  'use strict';

  var db = HK_DB.createEmptyDB();
  var session = HK.getSession();
  if (session && session.role === 'admin') session = null;

  var selectedRole = null; // { kind: 'teacher'|'driver'|'custom', roleId?, name, color, icon, canMarkStudents, canUploadDiary }
  var entryMode = 'existing'; // 'existing' | 'new'
  var userTab = 'self';
  var attCls = '1';
  var diaryCls = '1';
  var sylCls = '1';
  var sylSubj = 'Hindi';
  var popupCheckedFor = '';

  function getRoles() {
    var list = [
      { kind: 'teacher', name: 'Teachers', color: '#1d4ed8', icon: '👩‍🏫', canMarkStudents: true, canUploadDiary: true },
      { kind: 'driver', name: 'Drivers', color: '#d97706', icon: '🚌', canMarkStudents: false, canUploadDiary: false },
    ];
    (db.staffRoles || []).forEach(function (r) {
      list.push({
        kind: 'custom',
        roleId: r.id,
        name: r.name,
        color: r.color || '#0f766e',
        icon: '🪪',
        canMarkStudents: !!r.canMarkStudents,
        canUploadDiary: !!r.canUploadDiary,
      });
    });
    return list;
  }

  function currentRolePermissions() {
    if (!session) return { canMarkStudents: false, canUploadDiary: false };
    if (session.role === 'teacher') return { canMarkStudents: true, canUploadDiary: true };
    if (session.role === 'custom') {
      var r = (db.staffRoles || []).find(function (x) { return x.id === session.roleId; });
      return { canMarkStudents: !!(r && r.canMarkStudents), canUploadDiary: !!(r && r.canUploadDiary) };
    }
    return { canMarkStudents: false, canUploadDiary: false };
  }

  function ensureDayAtt(date) {
    if (!db.att[date]) db.att[date] = { students: {}, teachers: {}, drivers: {}, custom: {} };
    if (!db.att[date].students) db.att[date].students = {};
    if (!db.att[date].teachers) db.att[date].teachers = {};
    if (!db.att[date].drivers) db.att[date].drivers = {};
    if (!db.att[date].custom) db.att[date].custom = {};
    return db.att[date];
  }

  function getSelfAtt(date) {
    var day = ensureDayAtt(date);
    if (session.role === 'teacher') return day.teachers[session.id] || '';
    if (session.role === 'driver') return day.drivers[session.id] || '';
    if (session.role === 'custom') {
      return (day.custom[session.roleId] && day.custom[session.roleId][session.id]) || '';
    }
    return '';
  }

  function setSelfAtt(date, status) {
    var day = ensureDayAtt(date);
    var st = HK.getClockState(db.settings);
    if (session.role === 'teacher') day.teachers[session.id] = status;
    else if (session.role === 'driver') day.drivers[session.id] = status;
    else if (session.role === 'custom') {
      if (!day.custom[session.roleId]) day.custom[session.roleId] = {};
      day.custom[session.roleId][session.id] = status;
    }
    if (!db.stamps[date]) db.stamps[date] = {};
    db.stamps[date][session.id] = {
      at: st.timeStr,
      late: status === 'H',
      by: 'self',
    };
    return HK_DB.patchSlices({ att: db.att, stamps: db.stamps }).then(function (s) {
      HK.setSyncBadge(s);
      if (s === 'live') {
        HK.playSuccess();
        HK.toast('Attendance marked: ' + (status === 'P' ? 'Present' : status === 'H' ? 'Half Day' : 'Absent'), 'ok');
      } else {
        HK.toast('Sync failed: ' + s, 'err');
      }
      render();
    });
  }

  function maybeShowFirstLoginPopup() {
    if (!session) return;
    var today = HK.todayISO();
    var key = session.id + '__' + today;
    if (popupCheckedFor === key) return;
    if (getSelfAtt(today)) { popupCheckedFor = key; return; }

    var st = HK.getClockState(db.settings);
    if (st.isSunday) return;
    popupCheckedFor = key;

    var suggested = st.curMin > st.cutoffMin ? 'H' : 'P';
    var mRoot = document.getElementById('user-modal-root');
    mRoot.innerHTML =
      '<div class="modal-backdrop">' +
        '<div class="modal-box" style="text-align:center;">' +
          '<div style="font-size:36px;margin-bottom:6px;">' + (suggested === 'P' ? '☀️' : '⏰') + '</div>' +
          '<h2 class="font-display" style="margin:0;font-size:24px;">Good ' + st.greeting.replace('Good ', '') + ', ' + HK.esc(session.name) + '</h2>' +
          '<p style="margin:8px 0 16px;font-size:13px;color:#475569;">' +
            (suggested === 'H'
              ? 'Check-in after cutoff (' + HK.esc(db.settings.cutoff || '09:15') + '). Auto-selected <strong>Half Day (H)</strong>.'
              : 'Welcome! Mark your attendance for today (' + HK.fmtDate(today) + ').') +
          '</p>' +
          '<div class="flex-row" style="justify-content:center;gap:10px;margin-bottom:14px;">' +
            '<button type="button" id="pop-p" class="btn ' + (suggested === 'P' ? 'btn-success' : 'btn-ghost') + '">✓ Present (P)</button>' +
            '<button type="button" id="pop-h" class="btn ' + (suggested === 'H' ? 'btn-gold' : 'btn-ghost') + '">Half Day (H)</button>' +
          '</div>' +
          '<button type="button" id="pop-skip" class="btn btn-ghost btn-sm">Skip for now</button>' +
        '</div>' +
      '</div>';
    document.getElementById('pop-p').onclick = function () { mRoot.innerHTML = ''; setSelfAtt(today, 'P'); };
    document.getElementById('pop-h').onclick = function () { mRoot.innerHTML = ''; setSelfAtt(today, 'H'); };
    document.getElementById('pop-skip').onclick = function () { mRoot.innerHTML = ''; };
  }

  function renderLobby(root) {
    var roles = getRoles();
    if (selectedRole) {
      renderRoleAuth(root);
      return;
    }

    var doorsHtml = roles.map(function (r, idx) {
      return '<div class="role-door-card glass-strong" data-role-idx="' + idx + '">' +
        '<div class="door-perspective" style="width:136px;height:178px;">' +
          '<div class="door-frame">' +
            '<div class="door-interior">' +
              '<span class="door-interior-label">Enter →</span>' +
              '<div class="door-leaf" style="background:linear-gradient(155deg,' + r.color + ',#041938);">' +
                '<div class="door-plaque">' + HK.esc(r.name) + '</div>' +
                '<div class="door-window">' + r.icon + '</div>' +
                '<div class="door-panel-line"></div>' +
                '<span class="door-knob"></span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<h3 class="font-display" style="margin:12px 0 4px;font-size:20px;">' + HK.esc(r.name) + '</h3>' +
        '<div style="font-size:12px;opacity:0.75;">' + (r.kind === 'teacher' ? 'Self & student attendance, diary & syllabus' : r.kind === 'driver' ? 'Self attendance, route & leave' : 'Staff attendance, duties & leave') + '</div>' +
      '</div>';
    }).join('');

    root.innerHTML =
      '<div class="space-y-4">' +
        '<div class="flex-row" style="justify-content:space-between;">' +
          '<div>' +
            '<div style="font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#d97706;">Staff &amp; User Classroom Doors</div>' +
            '<h1 class="font-display" style="margin:2px 0 0;font-size:clamp(22px,3.6vw,30px);">Choose Your Door</h1>' +
          '</div>' +
          '<a href="./home.html" class="btn btn-ghost btn-sm">← Home</a>' +
        '</div>' +

        '<div class="role-doors-grid">' + doorsHtml + '</div>' +

        '<div class="subtle-toggle-wrap">' +
          '<div class="subtle-toggle" role="group" aria-label="Account mode">' +
            '<button type="button" id="mode-existing" class="' + (entryMode === 'existing' ? 'active' : '') + '">Existing Staff</button>' +
            '<button type="button" id="mode-new" class="' + (entryMode === 'new' ? 'active' : '') + '">New Registration</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    root.querySelectorAll('[data-role-idx]').forEach(function (card) {
      card.onclick = function () {
        HK.playDoorChime();
        selectedRole = roles[Number(card.getAttribute('data-role-idx'))];
        render();
      };
    });
    document.getElementById('mode-existing').onclick = function () { entryMode = 'existing'; render(); };
    document.getElementById('mode-new').onclick = function () { entryMode = 'new'; render(); };
  }

  function renderRoleAuth(root) {
    var r = selectedRole;
    var isNew = entryMode === 'new';

    root.innerHTML =
      '<div class="container-narrow" style="padding:0;">' +
        '<div class="flex-row" style="justify-content:space-between;margin-bottom:14px;">' +
          '<button type="button" id="back-doors-btn" class="btn btn-ghost btn-sm">← Back to Role Doors</button>' +
          '<div class="subtle-toggle">' +
            '<button type="button" id="auth-m-exist" class="' + (!isNew ? 'active' : '') + '">Existing</button>' +
            '<button type="button" id="auth-m-new" class="' + (isNew ? 'active' : '') + '">New</button>' +
          '</div>' +
        '</div>' +

        '<div class="panel glass-strong space-y-4">' +
          '<div style="text-align:center;">' +
            '<div style="font-size:38px;">' + r.icon + '</div>' +
            '<h2 class="font-display" style="margin:6px 0 2px;font-size:24px;">' + HK.esc(r.name) + ' — ' + (isNew ? 'New Registration' : 'Sign In') + '</h2>' +
            '<p style="margin:0;font-size:13px;opacity:0.78;">' + (isNew ? 'Create your account — synced live with Principal Admin.' : 'Enter your Staff ID and PIN.') + '</p>' +
          '</div>' +

          '<form id="role-auth-form" class="space-y-3">' +
            (isNew
              ? '<div class="form-grid">' +
                  '<div class="field"><label>Full Name</label><input id="ua-name" class="input" required placeholder="Your full name"/></div>' +
                  '<div class="field"><label>Phone</label><input id="ua-phone" class="input" placeholder="10-digit mobile"/></div>' +
                '</div>' +
                (r.kind === 'teacher'
                  ? '<div class="form-grid"><div class="field"><label>Subject</label><input id="ua-extra" class="input" placeholder="e.g. Hindi, Math"/></div><div class="field"><label>Classes</label><input id="ua-extra2" class="input" placeholder="e.g. 1, 2, 3"/></div></div>'
                  : r.kind === 'driver'
                  ? '<div class="field"><label>Route / Bus</label><input id="ua-extra" class="input" placeholder="e.g. Bus 1 · Vidhipur"/></div>'
                  : '<div class="field"><label>Duty / Shift</label><input id="ua-extra" class="input" placeholder="Morning duty"/></div>')
              : '') +
            '<div class="form-grid">' +
              '<div class="field"><label>Login ID</label><input id="ua-id" class="input" required placeholder="' + (r.kind === 'teacher' ? 'e.g. TCH01' : r.kind === 'driver' ? 'e.g. DRV01' : 'e.g. STF01') + '"/></div>' +
              '<div class="field"><label>PIN</label><input id="ua-pin" type="password" class="input" required placeholder="4+ digits"/></div>' +
            '</div>' +
            '<div id="ua-err" class="hidden" style="padding:9px 12px;border-radius:10px;background:#ffe4e6;color:#9f1239;font-size:12px;font-weight:700;"></div>' +
            '<button type="submit" class="btn btn-primary" style="width:100%;padding:12px;">' + (isNew ? 'Register & Enter →' : 'Sign In →') + '</button>' +
          '</form>' +
        '</div>' +
      '</div>';

    document.getElementById('back-doors-btn').onclick = function () { selectedRole = null; render(); };
    document.getElementById('auth-m-exist').onclick = function () { entryMode = 'existing'; render(); };
    document.getElementById('auth-m-new').onclick = function () { entryMode = 'new'; render(); };

    document.getElementById('role-auth-form').onsubmit = function (e) {
      e.preventDefault();
      var errEl = document.getElementById('ua-err');
      errEl.classList.add('hidden');
      var uidClean = document.getElementById('ua-id').value.trim().toUpperCase();
      var pinClean = document.getElementById('ua-pin').value.trim();

      if (isNew) {
        var name = document.getElementById('ua-name').value.trim();
        var phone = document.getElementById('ua-phone').value.trim();
        var extra = (document.getElementById('ua-extra') && document.getElementById('ua-extra').value.trim()) || '';
        var extra2 = (document.getElementById('ua-extra2') && document.getElementById('ua-extra2').value.trim()) || '';
        var id = HK.uid(r.kind === 'teacher' ? 'tc' : r.kind === 'driver' ? 'dr' : 'cs');

        var slices = {};
        if (r.kind === 'teacher') {
          db.teachers.push({ id: id, name: name, subject: extra, classes: extra2, phone: phone, qualification: '', active: true, isNew: true });
          slices.teachers = db.teachers;
        } else if (r.kind === 'driver') {
          db.drivers.push({ id: id, name: name, phone: phone, route: extra, vehicle: '', active: true, isNew: true });
          slices.drivers = db.drivers;
        } else {
          db.customStaff.push({ id: id, roleId: r.roleId, name: name, phone: phone, duty: extra, active: true, isNew: true });
          slices.customStaff = db.customStaff;
        }
        db.auth.staff[id] = { id: uidClean, pin: pinClean, roleKey: r.kind === 'custom' ? r.roleId : r.kind };
        slices.auth = db.auth;

        HK_DB.patchSlices(slices).then(function (st) {
          if (st !== 'live') {
            errEl.textContent = 'Could not save to Firebase (' + st + ').';
            errEl.classList.remove('hidden');
            return;
          }
          session = r.kind === 'custom'
            ? { role: 'custom', roleId: r.roleId, roleName: r.name, id: id, staffId: uidClean, name: name }
            : { role: r.kind, id: id, staffId: uidClean, name: name };
          HK.saveSession(session, true);
          HK.playSuccess();
          HK.toast('Registered & synced with Admin!', 'ok');
          render();
          maybeShowFirstLoginPopup();
        });
        return;
      }

      // Existing login check
      var matchedId = null;
      Object.keys(db.auth.staff || {}).forEach(function (k) {
        var c = db.auth.staff[k];
        if (c && String(c.id || '').toUpperCase() === uidClean && String(c.pin || '') === pinClean) {
          matchedId = k;
        }
      });

      if (!matchedId) {
        errEl.textContent = 'Invalid ID or PIN. Try New Registration if you are joining for the first time.';
        errEl.classList.remove('hidden');
        return;
      }

      var rec = null;
      if (r.kind === 'teacher') rec = db.teachers.find(function (t) { return t.id === matchedId; });
      else if (r.kind === 'driver') rec = db.drivers.find(function (d) { return d.id === matchedId; });
      else rec = db.customStaff.find(function (c) { return c.id === matchedId && c.roleId === r.roleId; });

      if (!rec) {
        errEl.textContent = 'This ID does not belong to the ' + r.name + ' door.';
        errEl.classList.remove('hidden');
        return;
      }

      session = r.kind === 'custom'
        ? { role: 'custom', roleId: r.roleId, roleName: r.name, id: rec.id, staffId: uidClean, name: rec.name }
        : { role: r.kind, id: rec.id, staffId: uidClean, name: rec.name };
      HK.saveSession(session, true);
      HK.playSuccess();
      render();
      maybeShowFirstLoginPopup();
    };
  }

  function renderDashboard(root) {
    var perms = currentRolePermissions();
    var tabs = [{ id: 'self', label: '✅ My Attendance' }];
    if (perms.canMarkStudents) tabs.push({ id: 'class_att', label: '🎒 Class Attendance' });
    if (perms.canUploadDiary) tabs.push({ id: 'diary', label: '📔 Diary & Photo' });
    if (session.role === 'teacher') tabs.push({ id: 'syllabus', label: '📚 Syllabus' });
    tabs.push({ id: 'notices', label: '📢 Notices & Holidays' });
    tabs.push({ id: 'leave', label: '🗓️ Apply Leave' });

    if (!tabs.some(function (t) { return t.id === userTab; })) userTab = 'self';

    var st = HK.getClockState(db.settings);
    root.innerHTML =
      '<div class="space-y-4">' +
        '<section class="panel glass-strong">' +
          '<div class="flex-row" style="justify-content:space-between;">' +
            '<div>' +
              '<div style="font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#0f766e;">' + HK.esc(session.roleName || session.role) + ' Portal</div>' +
              '<h1 class="font-display" style="margin:2px 0 0;font-size:26px;">' + st.greeting + ', ' + HK.esc(session.name) + '</h1>' +
              '<div style="font-size:12px;opacity:0.78;">ID: ' + HK.esc(session.staffId) + ' · Synced live to Principal Admin</div>' +
            '</div>' +
            '<div class="flex-row">' +
              '<a href="./home.html" class="btn btn-ghost btn-sm">🏫 Home</a>' +
              '<button type="button" id="u-logout" class="btn btn-danger btn-sm">Logout</button>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<nav class="tabs-bar">' + tabs.map(function (t) {
          return '<button type="button" class="tab-btn' + (userTab === t.id ? ' active' : '') + '" data-ut="' + t.id + '">' + t.label + '</button>';
        }).join('') + '</nav>' +
        '<div id="user-panel"></div>' +
      '</div>';

    document.getElementById('u-logout').onclick = function () {
      HK.clearSession();
      session = null;
      selectedRole = null;
      popupCheckedFor = '';
      render();
    };
    root.querySelectorAll('[data-ut]').forEach(function (b) {
      b.onclick = function () { userTab = b.getAttribute('data-ut'); render(); };
    });

    var p = document.getElementById('user-panel');
    if (userTab === 'self') renderSelfAttendance(p);
    else if (userTab === 'class_att') renderClassAttendance(p);
    else if (userTab === 'diary') renderDiaryPanel(p);
    else if (userTab === 'syllabus') renderSyllabusPanel(p);
    else if (userTab === 'notices') renderNoticesPanel(p);
    else if (userTab === 'leave') renderLeavePanel(p);
  }

  function renderSelfAttendance(p) {
    var today = HK.todayISO();
    var cur = getSelfAtt(today);
    var stamp = (db.stamps[today] && db.stamps[today][session.id]) || null;

    var histRows = [];
    Object.keys(db.att || {}).sort().reverse().slice(0, 14).forEach(function (dt) {
      var val = '';
      var day = db.att[dt] || {};
      if (session.role === 'teacher') val = (day.teachers || {})[session.id] || '';
      else if (session.role === 'driver') val = (day.drivers || {})[session.id] || '';
      else if (session.role === 'custom') val = ((day.custom || {})[session.roleId] || {})[session.id] || '';
      if (val) {
        var sp = (db.stamps[dt] && db.stamps[dt][session.id]) || null;
        histRows.push('<tr><td>' + HK.fmtDate(dt) + '</td><td><span class="chip ' + (val === 'P' ? 'chip-green' : val === 'H' ? 'chip-amber' : 'chip-red') + '">' + (val === 'P' ? 'Present' : val === 'H' ? 'Half Day' : 'Absent') + '</span></td><td>' + (sp ? HK.esc(sp.at) : '—') + '</td></tr>');
      }
    });

    p.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Today\'s Attendance — ' + HK.fmtDate(today) + '</h2>' + (stamp ? '<span class="chip chip-blue">Checked in at ' + HK.esc(stamp.at) + '</span>' : '') + '</div>' +
        '<div class="flex-row">' +
          '<button type="button" class="btn ' + (cur === 'P' ? 'btn-success' : 'btn-ghost') + '" data-self="P">✓ Present (P)</button>' +
          '<button type="button" class="btn ' + (cur === 'H' ? 'btn-gold' : 'btn-ghost') + '" data-self="H">Half Day (H)</button>' +
          '<button type="button" class="btn ' + (cur === 'A' ? 'btn-danger' : 'btn-ghost') + '" data-self="A">Absent (A)</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Status</th><th>Time</th></tr></thead><tbody>' +
          (histRows.length ? histRows.join('') : '<tr><td colspan="3" style="text-align:center;padding:18px;">No attendance history yet.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    p.querySelectorAll('[data-self]').forEach(function (b) {
      b.onclick = function () { setSelfAtt(today, b.getAttribute('data-self')); };
    });
  }

  function renderClassAttendance(p) {
    var today = HK.todayISO();
    var day = ensureDayAtt(today);
    var students = db.students.filter(function (s) { return s.cls === attCls; });

    p.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Class Student Attendance (' + HK.fmtDate(today) + ')</h2>' +
          '<div class="flex-row">' +
            '<select id="ua-cls" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === attCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' +
            '<button type="button" id="ua-all-p" class="btn btn-success btn-sm">Mark All P</button>' +
          '</div>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Status (P / H / A)</th></tr></thead><tbody>' +
          (students.length ? students.map(function (s) {
            var cur = day.students[s.id] || '';
            return '<tr><td><strong>' + HK.esc(s.name) + '</strong></td><td><div class="att-group">' +
              ['P', 'H', 'A'].map(function (code) {
                return '<button type="button" class="att-btn' + (cur === code ? ' active-' + code : '') + '" data-sa-id="' + HK.esc(s.id) + '" data-sa-val="' + code + '">' + code + '</button>';
              }).join('') +
            '</div></td></tr>';
          }).join('') : '<tr><td colspan="2" style="text-align:center;padding:18px;">No students in ' + HK.clsLabel(attCls) + ' yet.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    document.getElementById('ua-cls').onchange = function () { attCls = this.value; render(); };
    document.getElementById('ua-all-p').onclick = function () {
      students.forEach(function (s) { day.students[s.id] = 'P'; });
      HK_DB.patchSlices({ att: db.att }).then(function () { HK.toast('All students marked Present!', 'ok'); render(); });
    };
    p.querySelectorAll('[data-sa-id]').forEach(function (b) {
      b.onclick = function () {
        day.students[b.getAttribute('data-sa-id')] = b.getAttribute('data-sa-val');
        HK_DB.patchSlices({ att: db.att }).then(function () { HK.toast('Saved to Admin!', 'ok'); render(); });
      };
    });
  }

  function renderDiaryPanel(p) {
    var today = HK.todayISO();
    var map = (db.diaryPhotos[today] && db.diaryPhotos[today][diaryCls]) || {};
    var list = Object.keys(map).map(function (k) { return map[k]; }).filter(Boolean);

    p.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Upload Diary Photo (Visible in Admin Live)</h2>' +
          '<select id="ud-cls" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === diaryCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' +
        '</div>' +
        '<form id="ud-form" class="form-grid">' +
          '<div class="field"><label>Homework Note</label><input id="ud-note" class="input" required placeholder="e.g. Hindi Ch 2"/></div>' +
          '<div class="field"><label>Diary Photo</label><input id="ud-file" type="file" accept="image/*" class="input" required/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">Upload Diary →</button></div>' +
        '</form>' +
        (list.length ? '<div class="photo-grid">' + list.map(function (ph) {
          return '<div class="photo-card"><img src="' + HK.esc(ph.dataUrl) + '" alt="' + HK.esc(ph.name) + '"/><div class="photo-card-body"><strong>' + HK.esc(ph.name) + '</strong></div></div>';
        }).join('') + '</div>' : '<div class="empty-state">No diary photo uploaded for ' + HK.clsLabel(diaryCls) + ' today.</div>') +
      '</div>';

    document.getElementById('ud-cls').onchange = function () { diaryCls = this.value; render(); };
    document.getElementById('ud-form').onsubmit = function (e) {
      e.preventDefault();
      var file = document.getElementById('ud-file').files[0]; if (!file) return;
      var note = document.getElementById('ud-note').value.trim();
      HK.compressImage(file).then(function (dataUrl) {
        var ph = { id: HK.uid('dp'), date: today, cls: diaryCls, name: note, dataUrl: dataUrl, createdAt: Date.now(), uploadedBy: session.name };
        return HK_DB.uploadDiaryPhoto(ph).then(function (st) {
          if (st === 'live') {
            if (!db.diaryPhotos[today]) db.diaryPhotos[today] = {};
            if (!db.diaryPhotos[today][diaryCls]) db.diaryPhotos[today][diaryCls] = {};
            db.diaryPhotos[today][diaryCls][ph.id] = ph;
            db.diarySent[today + '__' + diaryCls] = new Date().toISOString();
            return HK_DB.patchSlices({ diarySent: db.diarySent }).then(function () {
              HK.toast('Diary uploaded! Visible to Admin.', 'ok');
              render();
            });
          }
          HK.toast('Upload failed: ' + st, 'err');
        });
      });
    };
  }

  function renderSyllabusPanel(p) {
    var subjects = HK_DB.STANDARD_SUBJECTS[sylCls] || ['Hindi', 'English', 'Math'];
    if (subjects.indexOf(sylSubj) === -1) sylSubj = subjects[0];
    if (!db.syl[sylCls]) db.syl[sylCls] = [];
    var subjObj = db.syl[sylCls].find(function (s) { return s.name === sylSubj; });
    if (!subjObj) { subjObj = { id: HK.uid('sy'), name: sylSubj, chapters: [] }; db.syl[sylCls].push(subjObj); }
    var chs = subjObj.chapters || [];

    p.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Syllabus Tracker</h2>' +
          '<div class="flex-row">' +
            '<select id="usy-cls" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === sylCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' +
            '<select id="usy-sub" class="select" style="width:auto;">' + subjects.map(function (s) { return '<option value="' + s + '"' + (s === sylSubj ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
          '</div>' +
        '</div>' +
        '<form id="usy-form" class="space-y-3">' +
          '<div class="field"><label>Bulk Add Chapters (one per line)</label><textarea id="usy-bulk" class="textarea" placeholder="Chapter 1: ..."></textarea></div>' +
          '<button type="submit" class="btn btn-primary btn-sm">+ Add Chapters</button>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Chapter</th><th>Status</th></tr></thead><tbody>' +
          (chs.length ? chs.map(function (c) {
            var st = c.status || (c.done ? 'done' : 'pending');
            return '<tr><td><strong>' + HK.esc(c.name) + '</strong></td><td><select class="select" style="width:auto;padding:5px 8px;" data-uch="' + HK.esc(c.id) + '">' +
              '<option value="pending"' + (st === 'pending' ? ' selected' : '') + '>Pending</option>' +
              '<option value="ongoing"' + (st === 'ongoing' ? ' selected' : '') + '>Ongoing</option>' +
              '<option value="done"' + (st === 'done' ? ' selected' : '') + '>Done</option>' +
            '</select></td></tr>';
          }).join('') : '<tr><td colspan="2" style="text-align:center;padding:18px;">No chapters yet.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    document.getElementById('usy-cls').onchange = function () { sylCls = this.value; render(); };
    document.getElementById('usy-sub').onchange = function () { sylSubj = this.value; render(); };
    document.getElementById('usy-form').onsubmit = function (e) {
      e.preventDefault();
      var lines = HK.parseChaptersText(document.getElementById('usy-bulk').value);
      lines.forEach(function (nm) { subjObj.chapters.push({ id: HK.uid('ch'), name: nm, done: false, status: 'pending' }); });
      HK_DB.patchSlices({ syl: db.syl }).then(function () { HK.toast('Chapters saved!', 'ok'); render(); });
    };
    p.querySelectorAll('[data-uch]').forEach(function (sel) {
      sel.onchange = function () {
        var ch = subjObj.chapters.find(function (x) { return x.id === sel.getAttribute('data-uch'); });
        if (ch) { ch.status = sel.value; ch.done = sel.value === 'done'; }
        HK_DB.patchSlices({ syl: db.syl }).then(function () { HK.toast('Updated!', 'ok'); });
      };
    });
  }

  function renderNoticesPanel(p) {
    var calSorted = db.cal.slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).slice(0, 20);
    p.innerHTML =
      '<div class="space-y-4">' +
        '<div class="panel glass-strong space-y-3"><h2 class="panel-title">School Notices</h2>' +
          (db.notices.length ? db.notices.map(function (n) {
            return '<div class="kpi-card"><span class="chip chip-blue">' + HK.esc(n.kind || 'general') + '</span> <strong style="margin-left:6px;">' + HK.esc(n.title) + '</strong><p style="margin:6px 0 3px;font-size:13px;">' + HK.esc(n.body) + '</p><small style="opacity:0.7;">' + HK.fmtDate(n.date) + '</small></div>';
          }).join('') : '<div class="empty-state">No notices yet.</div>') +
        '</div>' +
        '<div class="panel glass-strong space-y-3"><h2 class="panel-title">Upcoming Calendar</h2>' +
          (calSorted.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Event</th><th>Type</th></tr></thead><tbody>' + calSorted.map(function (c) {
            return '<tr><td>' + HK.fmtDate(c.date) + '</td><td><strong>' + HK.esc(c.name) + '</strong></td><td><span class="chip chip-amber">' + HK.esc(c.type) + '</span></td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="empty-state">No calendar items yet.</div>') +
        '</div>' +
      '</div>';
  }

  function renderLeavePanel(p) {
    var mine = db.leaves.filter(function (l) { return l.teacherId === session.id; });
    p.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<h2 class="panel-title">Apply for Leave</h2>' +
        '<form id="lv-form" class="form-grid">' +
          '<div class="field"><label>From</label><input id="lv-from" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
          '<div class="field"><label>To</label><input id="lv-to" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
          '<div class="field"><label>Reason</label><input id="lv-reason" class="input" required placeholder="Short reason"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Submit Request</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Dates</th><th>Reason</th><th>Status</th></tr></thead><tbody>' +
          (mine.length ? mine.map(function (l) {
            return '<tr><td>' + HK.fmtDate(l.from) + ' → ' + HK.fmtDate(l.to) + '</td><td>' + HK.esc(l.reason) + '</td><td><span class="chip ' + (l.approved ? 'chip-green' : 'chip-amber') + '">' + (l.approved ? 'Approved' : 'Pending') + '</span></td></tr>';
          }).join('') : '<tr><td colspan="3" style="text-align:center;padding:18px;">No leave requests yet.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    document.getElementById('lv-form').onsubmit = function (e) {
      e.preventDefault();
      db.leaves.unshift({ id: HK.uid('lv'), teacherId: session.id, roleKey: session.role, from: document.getElementById('lv-from').value, to: document.getElementById('lv-to').value, reason: document.getElementById('lv-reason').value.trim(), approved: false, appliedAt: new Date().toISOString() });
      HK_DB.patchSlices({ leaves: db.leaves }).then(function () { HK.toast('Leave request sent to Principal!', 'ok'); render(); });
    };
  }

  function render() {
    var root = document.getElementById('user-root');
    if (session) renderDashboard(root);
    else renderLobby(root);
  }

  HK.renderHeader('hk-header', { settings: db.settings });
  HK.renderPreviewBar('preview-bar', function () { HK.updateClockUI(db.settings); render(); });
  render();
  setInterval(function () { HK.updateClockUI(db.settings); }, 1000);

  HK_DB.subscribeDB(
    function (liveDb) {
      db = liveDb;
      HK.renderHeader('hk-header', { settings: db.settings });
      HK.updateClockUI(db.settings);
      render();
      maybeShowFirstLoginPopup();
    },
    function (status) { HK.setSyncBadge(status); }
  );
})();
