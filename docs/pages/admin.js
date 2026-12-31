/* Admin Panel Page Script (admin.html) — Live Firebase RTDB */
(function () {
  'use strict';

  var session = HK.getSession();
  if (!session || session.role !== 'admin') {
    window.location.replace('./admin-login.html');
    return;
  }

  var db = HK_DB.createEmptyDB();
  var activeTab = 'main';
  var attDate = HK.todayISO();
  var attCat = 'teachers';
  var attCls = '1';
  var diaryDate = HK.todayISO();
  var diaryCls = '1';
  var studentClsFilter = 'ALL';
  var studentSearch = '';
  var teacherFilter = 'new';
  var examTab = 'fa1';
  var sylCls = '1';
  var sylSubj = 'Hindi';

  var TABS = [
    { id: 'main', label: 'Main', icon: '📊' },
    { id: 'attendance', label: 'Attendance', icon: '✅' },
    { id: 'diary', label: 'Diary', icon: '📔' },
    { id: 'students', label: 'Students', icon: '🎒' },
    { id: 'teachers', label: 'Teachers', icon: '👩‍🏫' },
    { id: 'staff', label: 'Staff & Roles', icon: '🚌' },
    { id: 'fees', label: 'Fees', icon: '💳' },
    { id: 'exams', label: 'Exams', icon: '📝' },
    { id: 'syllabus', label: 'Syllabus', icon: '📚' },
    { id: 'calendar', label: 'Calendar', icon: '📅' },
    { id: 'leave', label: 'Leaves', icon: '🗓️' },
    { id: 'notices', label: 'Notices', icon: '📢' },
    { id: 'settings', label: 'Settings', icon: '⚙️' },
  ];

  function saveSlices(slices, okMsg) {
    return HK_DB.patchSlices(slices).then(function (status) {
      HK.setSyncBadge(status);
      if (status === 'live') {
        if (okMsg) HK.toast(okMsg, 'ok');
      } else {
        HK.toast('Sync issue: ' + status, 'err');
      }
      return status;
    });
  }

  function updateGreeting() {
    var st = HK.updateClockUI(db.settings);
    document.getElementById('admin-greeting').textContent = st.greeting + ', Principal';
    var lbl = st.status === 'holiday' ? 'Sunday Holiday' : st.status === 'closed' ? 'School Closed' : st.status === 'half' ? 'Open · Half-Day Window' : 'School Open';
    document.getElementById('admin-status-line').textContent =
      lbl + ' · ' + st.dateStr + ' · Timings ' + (db.settings.startTime || '08:00') + ' – ' + (db.settings.lock || '15:00');
  }

  function ensureDayAtt(date) {
    if (!db.att[date]) db.att[date] = { students: {}, teachers: {}, drivers: {}, custom: {} };
    if (!db.att[date].students) db.att[date].students = {};
    if (!db.att[date].teachers) db.att[date].teachers = {};
    if (!db.att[date].drivers) db.att[date].drivers = {};
    if (!db.att[date].custom) db.att[date].custom = {};
    return db.att[date];
  }

  function getDiaryPhotosList(date, cls) {
    var byDate = db.diaryPhotos && db.diaryPhotos[date];
    if (!byDate) return [];
    if (cls === 'ALL') {
      var out = [];
      Object.keys(byDate).forEach(function (c) {
        var m = byDate[c] || {};
        Object.keys(m).forEach(function (id) { if (m[id]) out.push(m[id]); });
      });
      return out.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    }
    var map = byDate[cls] || {};
    return Object.keys(map).map(function (id) { return map[id]; }).filter(Boolean).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }

  function countTodayDiaryClasses(date) {
    var seen = {};
    Object.keys(db.diarySent || {}).forEach(function (k) {
      if (k.indexOf(date + '__') === 0) seen[k.split('__')[1]] = true;
    });
    var pDate = (db.diaryPhotos && db.diaryPhotos[date]) || {};
    Object.keys(pDate).forEach(function (c) {
      if (pDate[c] && Object.keys(pDate[c]).length) seen[c] = true;
    });
    return seen;
  }

  function renderTabs() {
    var nav = document.getElementById('admin-tabs');
    nav.innerHTML = TABS.map(function (t) {
      return '<button type="button" class="tab-btn' + (activeTab === t.id ? ' active' : '') + '" data-tab="' + t.id + '">' + t.icon + ' ' + t.label + '</button>';
    }).join('');
    nav.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTab = btn.getAttribute('data-tab');
        renderTabs();
        renderView();
      });
    });
  }

  function openPhotoModal(src, title) {
    var root = document.getElementById('admin-modal-root');
    root.innerHTML =
      '<div class="modal-backdrop" id="photo-modal">' +
        '<div class="modal-box" style="max-width:680px;padding:16px;">' +
          '<div class="flex-row" style="justify-content:space-between;margin-bottom:10px;">' +
            '<strong>' + HK.esc(title) + '</strong>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="close-photo-modal">Close</button>' +
          '</div>' +
          '<img src="' + HK.esc(src) + '" alt="' + HK.esc(title) + '" style="width:100%;max-height:72vh;object-fit:contain;border-radius:12px;"/>' +
        '</div>' +
      '</div>';
    document.getElementById('close-photo-modal').onclick = function () { root.innerHTML = ''; };
    document.getElementById('photo-modal').onclick = function (e) { if (e.target.id === 'photo-modal') root.innerHTML = ''; };
  }

  function renderMain(root) {
    var today = HK.todayISO();
    var day = db.att[today] || { students: {}, teachers: {}, drivers: {}, custom: {} };
    var tPresent = Object.keys(day.teachers || {}).filter(function (k) { return day.teachers[k] === 'P' || day.teachers[k] === 'H'; }).length;
    var sPresent = Object.keys(day.students || {}).filter(function (k) { return day.students[k] === 'P' || day.students[k] === 'H'; }).length;
    var diaryClasses = countTodayDiaryClasses(today);
    var diaryCount = Object.keys(diaryClasses).length;
    var pendingLeaves = db.leaves.filter(function (l) { return !l.approved; }).length;
    var totalStaff = db.teachers.length + db.drivers.length + db.customStaff.length;

    var diaryGrid = HK_DB.CLASSES.map(function (c) {
      var done = !!diaryClasses[c];
      return '<div style="padding:10px;border-radius:12px;border:1px solid ' + (done ? 'rgba(16,185,129,0.4)' : 'rgba(7,39,84,0.12)') + ';background:' + (done ? 'rgba(209,250,229,0.75)' : 'rgba(255,255,255,0.65)') + ';color:#0f172a;display:flex;justify-content:space-between;align-items:center;">' +
        '<strong style="font-size:13px;">' + HK.clsLabel(c) + '</strong>' +
        '<span class="chip ' + (done ? 'chip-green' : 'chip-slate') + '">' + (done ? 'Uploaded' : 'Pending') + '</span>' +
      '</div>';
    }).join('');

    root.innerHTML =
      '<div class="space-y-4">' +
        '<div class="kpi-grid">' +
          '<div class="kpi-card"><div class="kpi-label">Total Teachers</div><div class="kpi-val">' + db.teachers.length + '</div><div class="kpi-sub">' + tPresent + ' present today</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Total Staff</div><div class="kpi-val">' + totalStaff + '</div><div class="kpi-sub">' + db.drivers.length + ' drivers · ' + db.customStaff.length + ' other</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Total Students</div><div class="kpi-val">' + db.students.length + '</div><div class="kpi-sub">' + sPresent + ' marked today</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Today Diary</div><div class="kpi-val">' + diaryCount + '/' + HK_DB.CLASSES.length + '</div><div class="kpi-sub">classes uploaded</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Pending Leaves</div><div class="kpi-val">' + pendingLeaves + '</div><div class="kpi-sub">awaiting review</div></div>' +
          '<div class="kpi-card"><div class="kpi-label">Notices</div><div class="kpi-val">' + db.notices.length + '</div><div class="kpi-sub">' + db.cal.length + ' calendar items</div></div>' +
        '</div>' +

        '<div class="panel glass-strong">' +
          '<div class="panel-head"><h2 class="panel-title">Today\'s Class Diary Status (' + HK.fmtDate(today) + ')</h2><button class="btn btn-primary btn-sm" id="go-diary-btn">Open Diary →</button></div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;">' + diaryGrid + '</div>' +
        '</div>' +

        '<div class="panel glass-strong">' +
          '<div class="panel-head"><h2 class="panel-title">Quick Actions</h2></div>' +
          '<div class="flex-row">' +
            '<button class="btn btn-primary btn-sm" data-jump="attendance">✅ Mark Attendance</button>' +
            '<button class="btn btn-gold btn-sm" data-jump="diary">📷 Upload Diary Photo</button>' +
            '<button class="btn btn-ghost btn-sm" data-jump="teachers">👩‍🏫 Add Teacher</button>' +
            '<button class="btn btn-ghost btn-sm" data-jump="staff">➕ Add Staff Role</button>' +
            '<button class="btn btn-ghost btn-sm" data-jump="notices">📢 Post Notice</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('go-diary-btn').onclick = function () { activeTab = 'diary'; renderTabs(); renderView(); };
    root.querySelectorAll('[data-jump]').forEach(function (b) {
      b.onclick = function () { activeTab = b.getAttribute('data-jump'); renderTabs(); renderView(); };
    });
  }

  function renderAttendance(root) {
    var day = ensureDayAtt(attDate);
    var catOptions =
      '<option value="teachers"' + (attCat === 'teachers' ? ' selected' : '') + '>Teachers</option>' +
      '<option value="drivers"' + (attCat === 'drivers' ? ' selected' : '') + '>Drivers</option>' +
      '<option value="students"' + (attCat === 'students' ? ' selected' : '') + '>Students</option>' +
      db.staffRoles.map(function (r) {
        return '<option value="role:' + HK.esc(r.id) + '"' + (attCat === 'role:' + r.id ? ' selected' : '') + '>' + HK.esc(r.name) + '</option>';
      }).join('');

    var list = [];
    var getStatus = function () { return ''; };
    var setStatus = function () {};

    if (attCat === 'teachers') {
      list = db.teachers;
      getStatus = function (id) { return day.teachers[id] || ''; };
      setStatus = function (id, val) { day.teachers[id] = val; };
    } else if (attCat === 'drivers') {
      list = db.drivers;
      getStatus = function (id) { return day.drivers[id] || ''; };
      setStatus = function (id, val) { day.drivers[id] = val; };
    } else if (attCat === 'students') {
      list = db.students.filter(function (s) { return s.cls === attCls; });
      getStatus = function (id) { return day.students[id] || ''; };
      setStatus = function (id, val) { day.students[id] = val; };
    } else if (attCat.indexOf('role:') === 0) {
      var rid = attCat.slice(5);
      if (!day.custom[rid]) day.custom[rid] = {};
      list = db.customStaff.filter(function (c) { return c.roleId === rid; });
      getStatus = function (id) { return day.custom[rid][id] || ''; };
      setStatus = function (id, val) { day.custom[rid][id] = val; };
    }

    var rows = list.length
      ? list.map(function (item) {
          var cur = getStatus(item.id);
          var stamp = (db.stamps[attDate] && db.stamps[attDate][item.id]) || null;
          return '<tr>' +
            '<td><strong>' + HK.esc(item.name) + '</strong><div style="font-size:11px;opacity:0.7;">' + HK.esc(item.subject || item.route || item.duty || item.guardian || '') + '</div></td>' +
            '<td>' + (stamp ? '<span class="chip chip-blue">' + HK.esc(stamp.at) + '</span>' : '—') + '</td>' +
            '<td><div class="att-group">' +
              ['P', 'H', 'A'].map(function (code) {
                return '<button type="button" class="att-btn' + (cur === code ? ' active-' + code : '') + '" data-att-id="' + HK.esc(item.id) + '" data-att-val="' + code + '">' + code + '</button>';
              }).join('') +
            '</div></td>' +
          '</tr>';
        }).join('')
      : '<tr><td colspan="3" style="text-align:center;padding:24px;">No records found in this category yet.</td></tr>';

    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head">' +
          '<h2 class="panel-title">Attendance Register</h2>' +
          '<div class="flex-row">' +
            '<input id="att-date" type="date" class="input" style="width:auto;" value="' + attDate + '"/>' +
            '<select id="att-cat" class="select" style="width:auto;">' + catOptions + '</select>' +
            (attCat === 'students' ? '<select id="att-cls" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (attCls === c ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' : '') +
            '<button type="button" id="att-all-p" class="btn btn-success btn-sm">Mark All P</button>' +
          '</div>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Check-in</th><th>Status (P / H / A)</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '</div>';

    document.getElementById('att-date').onchange = function () { attDate = this.value || HK.todayISO(); renderView(); };
    document.getElementById('att-cat').onchange = function () { attCat = this.value; renderView(); };
    var clsSel = document.getElementById('att-cls');
    if (clsSel) clsSel.onchange = function () { attCls = this.value; renderView(); };

    document.getElementById('att-all-p').onclick = function () {
      list.forEach(function (item) { setStatus(item.id, 'P'); });
      saveSlices({ att: db.att }, 'Marked all Present & synced to Firebase').then(renderView);
    };
    root.querySelectorAll('[data-att-id]').forEach(function (btn) {
      btn.onclick = function () {
        setStatus(btn.getAttribute('data-att-id'), btn.getAttribute('data-att-val'));
        saveSlices({ att: db.att }, 'Attendance saved').then(renderView);
      };
    });
  }

  function renderDiary(root) {
    var photos = getDiaryPhotosList(diaryDate, diaryCls);
    var gallery = photos.length
      ? '<div class="photo-grid">' + photos.map(function (p) {
          return '<div class="photo-card">' +
            '<img src="' + HK.esc(p.dataUrl) + '" alt="' + HK.esc(p.name || 'Diary') + '" data-view-img="' + HK.esc(p.dataUrl) + '" data-view-title="' + HK.esc(HK.clsLabel(p.cls) + ' — ' + (p.name || p.date)) + '"/>' +
            '<div class="photo-card-body">' +
              '<strong>' + HK.esc(HK.clsLabel(p.cls)) + '</strong> · ' + HK.esc(p.name || 'Diary Photo') +
              '<div style="opacity:0.7;margin:3px 0;">By ' + HK.esc(p.uploadedBy || 'Staff') + '</div>' +
              '<button type="button" class="btn btn-danger btn-sm" data-del-photo="' + HK.esc(p.id) + '" data-del-cls="' + HK.esc(p.cls) + '" data-del-date="' + HK.esc(p.date) + '">Delete</button>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>'
      : '<div class="empty-state">No diary photos uploaded for this date &amp; class yet.</div>';

    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head">' +
          '<h2 class="panel-title">Diary &amp; Homework Photos (Firebase Synced)</h2>' +
          '<div class="flex-row">' +
            '<input id="diary-date" type="date" class="input" style="width:auto;" value="' + diaryDate + '"/>' +
            '<select id="diary-cls" class="select" style="width:auto;">' +
              '<option value="ALL"' + (diaryCls === 'ALL' ? ' selected' : '') + '>All Classes</option>' +
              HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (diaryCls === c ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') +
            '</select>' +
          '</div>' +
        '</div>' +
        '<form id="admin-diary-form" class="form-grid" style="padding:14px;border-radius:16px;background:rgba(255,255,255,0.55);border:1px solid rgba(7,39,84,0.1);">' +
          '<div class="field"><label>Class</label><select id="up-cls" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (c === (diaryCls === 'ALL' ? '1' : diaryCls) ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Subject / Note</label><input id="up-name" class="input" placeholder="e.g. Math Homework" required/></div>' +
          '<div class="field"><label>Photo</label><input id="up-file" type="file" accept="image/*" class="input" required/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">Upload to Firebase</button></div>' +
        '</form>' +
        gallery +
      '</div>';

    document.getElementById('diary-date').onchange = function () { diaryDate = this.value || HK.todayISO(); renderView(); };
    document.getElementById('diary-cls').onchange = function () { diaryCls = this.value; renderView(); };
    document.getElementById('admin-diary-form').onsubmit = function (e) {
      e.preventDefault();
      var file = document.getElementById('up-file').files[0];
      if (!file) return;
      var cls = document.getElementById('up-cls').value;
      var name = document.getElementById('up-name').value.trim();
      HK.compressImage(file).then(function (dataUrl) {
        var photo = { id: HK.uid('dp'), date: diaryDate, cls: cls, name: name, dataUrl: dataUrl, createdAt: Date.now(), uploadedBy: 'Principal' };
        return HK_DB.uploadDiaryPhoto(photo).then(function (st) {
          if (st === 'live') {
            if (!db.diaryPhotos[diaryDate]) db.diaryPhotos[diaryDate] = {};
            if (!db.diaryPhotos[diaryDate][cls]) db.diaryPhotos[diaryDate][cls] = {};
            db.diaryPhotos[diaryDate][cls][photo.id] = photo;
            db.diarySent[diaryDate + '__' + cls] = new Date().toISOString();
            return saveSlices({ diarySent: db.diarySent }, 'Diary photo uploaded to all devices!').then(renderView);
          }
          HK.toast('Upload failed: ' + st, 'err');
        });
      }).catch(function () { HK.toast('Could not process image', 'err'); });
    };
    root.querySelectorAll('[data-view-img]').forEach(function (img) {
      img.onclick = function () { openPhotoModal(img.getAttribute('data-view-img'), img.getAttribute('data-view-title')); };
    });
    root.querySelectorAll('[data-del-photo]').forEach(function (btn) {
      btn.onclick = function () {
        var d = btn.getAttribute('data-del-date'), c = btn.getAttribute('data-del-cls'), id = btn.getAttribute('data-del-photo');
        HK_DB.deleteDiaryPhoto(d, c, id).then(function (st) {
          if (st === 'live') {
            if (db.diaryPhotos[d] && db.diaryPhotos[d][c]) delete db.diaryPhotos[d][c][id];
            HK.toast('Photo deleted', 'ok');
            renderView();
          }
        });
      };
    });
  }

  function renderStudents(root) {
    var filtered = db.students.filter(function (s) {
      if (studentClsFilter !== 'ALL' && s.cls !== studentClsFilter) return false;
      if (studentSearch && (s.name + ' ' + s.guardian + ' ' + s.phone).toLowerCase().indexOf(studentSearch.toLowerCase()) === -1) return false;
      return true;
    });

    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Students (' + db.students.length + ')</h2>' +
          '<div class="flex-row">' +
            '<input id="st-search" class="input" style="width:180px;" placeholder="Search student..." value="' + HK.esc(studentSearch) + '"/>' +
            '<select id="st-filter" class="select" style="width:auto;"><option value="ALL">All Classes</option>' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (studentClsFilter === c ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' +
          '</div>' +
        '</div>' +
        '<form id="st-add-form" class="form-grid" style="padding:14px;border-radius:16px;background:rgba(255,255,255,0.55);border:1px solid rgba(7,39,84,0.1);">' +
          '<div class="field"><label>Student Name</label><input id="st-name" class="input" required placeholder="Full name"/></div>' +
          '<div class="field"><label>Class</label><select id="st-cls" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '">' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Parent / Guardian</label><input id="st-guard" class="input" placeholder="Father / Mother"/></div>' +
          '<div class="field"><label>Phone</label><input id="st-phone" class="input" placeholder="10-digit mobile"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Student</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Class</th><th>Guardian</th><th>Phone</th><th>Action</th></tr></thead><tbody>' +
          (filtered.length ? filtered.map(function (s) {
            return '<tr><td><strong>' + HK.esc(s.name) + '</strong></td><td>' + HK.clsLabel(s.cls) + '</td><td>' + HK.esc(s.guardian || '—') + '</td><td>' + HK.esc(s.phone || '—') + '</td>' +
              '<td class="flex-row">' + (s.phone ? '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(s.phone, 'Namaste from H.K. Hind Public School regarding ' + s.name) + '">WA</a>' : '') +
              '<button type="button" class="btn btn-danger btn-sm" data-del-st="' + HK.esc(s.id) + '">Delete</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:20px;">No students added yet.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    document.getElementById('st-search').oninput = function () { studentSearch = this.value; renderView(); };
    document.getElementById('st-filter').onchange = function () { studentClsFilter = this.value; renderView(); };
    document.getElementById('st-add-form').onsubmit = function (e) {
      e.preventDefault();
      db.students.push({
        id: HK.uid('st'),
        name: document.getElementById('st-name').value.trim(),
        cls: document.getElementById('st-cls').value,
        guardian: document.getElementById('st-guard').value.trim(),
        phone: document.getElementById('st-phone').value.trim(),
        address: '',
      });
      saveSlices({ students: db.students }, 'Student added').then(renderView);
    };
    root.querySelectorAll('[data-del-st]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-st');
        db.students = db.students.filter(function (x) { return x.id !== id; });
        saveSlices({ students: db.students }, 'Student removed').then(renderView);
      };
    });
  }

  function renderTeachers(root) {
    var list = db.teachers.filter(function (t) { return teacherFilter === 'all' ? true : teacherFilter === 'new' ? t.isNew !== false : t.isNew === false; });
    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Teachers (' + db.teachers.length + ')</h2>' +
          '<div class="subtle-toggle">' +
            '<button type="button" class="' + (teacherFilter === 'new' ? 'active' : '') + '" data-tf="new">New</button>' +
            '<button type="button" class="' + (teacherFilter === 'old' ? 'active' : '') + '" data-tf="old">Old</button>' +
            '<button type="button" class="' + (teacherFilter === 'all' ? 'active' : '') + '" data-tf="all">All</button>' +
          '</div>' +
        '</div>' +
        '<form id="tc-add-form" class="form-grid" style="padding:14px;border-radius:16px;background:rgba(255,255,255,0.55);border:1px solid rgba(7,39,84,0.1);">' +
          '<div class="field"><label>Name</label><input id="tc-name" class="input" required placeholder="Teacher name"/></div>' +
          '<div class="field"><label>Subject</label><input id="tc-sub" class="input" placeholder="e.g. Math, Science"/></div>' +
          '<div class="field"><label>Classes</label><input id="tc-cls" class="input" placeholder="e.g. 6, 7, 8"/></div>' +
          '<div class="field"><label>Phone</label><input id="tc-phone" class="input" placeholder="Mobile"/></div>' +
          '<div class="field"><label>Login ID</label><input id="tc-uid" class="input" placeholder="e.g. TCH01" required/></div>' +
          '<div class="field"><label>Login PIN</label><input id="tc-pin" class="input" placeholder="e.g. 1234" required/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Teacher</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Subject / Classes</th><th>Login ID / PIN</th><th>Type</th><th>Action</th></tr></thead><tbody>' +
          (list.length ? list.map(function (t) {
            var cred = db.auth.staff[t.id] || {};
            return '<tr><td><strong>' + HK.esc(t.name) + '</strong><div style="font-size:11px;opacity:0.7;">' + HK.esc(t.phone || '') + '</div></td>' +
              '<td>' + HK.esc(t.subject || '—') + '<div style="font-size:11px;opacity:0.7;">' + HK.esc(t.classes || '') + '</div></td>' +
              '<td><span class="chip chip-blue">' + HK.esc(cred.id || '—') + '</span> <span class="chip chip-amber">' + HK.esc(cred.pin || '—') + '</span></td>' +
              '<td><button type="button" class="btn btn-ghost btn-sm" data-toggle-new="' + HK.esc(t.id) + '">' + (t.isNew === false ? 'Old' : 'New') + '</button></td>' +
              '<td><button type="button" class="btn btn-danger btn-sm" data-del-tc="' + HK.esc(t.id) + '">Delete</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:20px;">No teachers in this tab yet.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    root.querySelectorAll('[data-tf]').forEach(function (b) { b.onclick = function () { teacherFilter = b.getAttribute('data-tf'); renderView(); }; });
    document.getElementById('tc-add-form').onsubmit = function (e) {
      e.preventDefault();
      var id = HK.uid('tc');
      db.teachers.push({
        id: id,
        name: document.getElementById('tc-name').value.trim(),
        subject: document.getElementById('tc-sub').value.trim(),
        classes: document.getElementById('tc-cls').value.trim(),
        phone: document.getElementById('tc-phone').value.trim(),
        qualification: '',
        active: true,
        isNew: true,
      });
      db.auth.staff[id] = {
        id: document.getElementById('tc-uid').value.trim().toUpperCase(),
        pin: document.getElementById('tc-pin').value.trim(),
        roleKey: 'teacher',
      };
      teacherFilter = 'new';
      saveSlices({ teachers: db.teachers, auth: db.auth }, 'Teacher added & login synced!').then(renderView);
    };
    root.querySelectorAll('[data-toggle-new]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-toggle-new');
        db.teachers.forEach(function (t) { if (t.id === id) t.isNew = t.isNew === false ? true : false; });
        saveSlices({ teachers: db.teachers }, 'Updated').then(renderView);
      };
    });
    root.querySelectorAll('[data-del-tc]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-tc');
        db.teachers = db.teachers.filter(function (x) { return x.id !== id; });
        delete db.auth.staff[id];
        saveSlices({ teachers: db.teachers, auth: db.auth }, 'Teacher removed').then(renderView);
      };
    });
  }

  function renderStaff(root) {
    root.innerHTML =
      '<div class="space-y-4">' +
        '<div class="panel glass-strong space-y-3">' +
          '<div class="panel-head"><h2 class="panel-title">Dynamic Staff Roles (Auto-creates Doors in User Portal)</h2></div>' +
          '<form id="role-add-form" class="form-grid">' +
            '<div class="field"><label>Role Name</label><input id="rl-name" class="input" placeholder="e.g. Peon, Guard, Clerk" required/></div>' +
            '<div class="field"><label>Permissions</label><div class="flex-row" style="padding-top:8px;font-size:12px;"><label><input type="checkbox" id="rl-att"/> Mark Students</label><label><input type="checkbox" id="rl-diary"/> Upload Diary</label></div></div>' +
            '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">+ Add Staff Role</button></div>' +
          '</form>' +
          '<div class="flex-row">' + (db.staffRoles.length ? db.staffRoles.map(function (r) {
            return '<span class="chip" style="background:' + HK.esc(r.color) + '22;color:' + HK.esc(r.color) + ';border:1px solid ' + HK.esc(r.color) + '55;">' + HK.esc(r.name) + ' <button type="button" data-del-rl="' + HK.esc(r.id) + '" style="border:0;background:transparent;cursor:pointer;font-weight:800;color:inherit;">×</button></span>';
          }).join('') : '<span style="font-size:12px;opacity:0.7;">No custom roles added yet (Teachers &amp; Drivers exist by default).</span>') + '</div>' +
        '</div>' +

        '<div class="panel glass-strong space-y-3">' +
          '<div class="panel-head"><h2 class="panel-title">Drivers (' + db.drivers.length + ')</h2></div>' +
          '<form id="dr-add-form" class="form-grid">' +
            '<div class="field"><label>Driver Name</label><input id="dr-name" class="input" required/></div>' +
            '<div class="field"><label>Phone</label><input id="dr-phone" class="input"/></div>' +
            '<div class="field"><label>Route / Vehicle</label><input id="dr-route" class="input" placeholder="e.g. Bus 1 · Bisawar"/></div>' +
            '<div class="field"><label>Login ID</label><input id="dr-uid" class="input" placeholder="DRV01" required/></div>' +
            '<div class="field"><label>PIN</label><input id="dr-pin" class="input" placeholder="1234" required/></div>' +
            '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Driver</button></div>' +
          '</form>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Route</th><th>Login</th><th>Action</th></tr></thead><tbody>' +
            (db.drivers.length ? db.drivers.map(function (d) {
              var c = db.auth.staff[d.id] || {};
              return '<tr><td><strong>' + HK.esc(d.name) + '</strong></td><td>' + HK.esc(d.route || '—') + '</td><td><span class="chip chip-blue">' + HK.esc(c.id || '—') + '</span> <span class="chip chip-amber">' + HK.esc(c.pin || '—') + '</span></td><td><button type="button" class="btn btn-danger btn-sm" data-del-dr="' + HK.esc(d.id) + '">Delete</button></td></tr>';
            }).join('') : '<tr><td colspan="4" style="text-align:center;padding:18px;">No drivers yet.</td></tr>') +
          '</tbody></table></div>' +
        '</div>' +

        (db.staffRoles.length ? '<div class="panel glass-strong space-y-3">' +
          '<div class="panel-head"><h2 class="panel-title">Custom Staff Members (' + db.customStaff.length + ')</h2></div>' +
          '<form id="cs-add-form" class="form-grid">' +
            '<div class="field"><label>Role</label><select id="cs-role" class="select">' + db.staffRoles.map(function (r) { return '<option value="' + HK.esc(r.id) + '">' + HK.esc(r.name) + '</option>'; }).join('') + '</select></div>' +
            '<div class="field"><label>Name</label><input id="cs-name" class="input" required/></div>' +
            '<div class="field"><label>Phone</label><input id="cs-phone" class="input"/></div>' +
            '<div class="field"><label>Login ID</label><input id="cs-uid" class="input" required placeholder="STF01"/></div>' +
            '<div class="field"><label>PIN</label><input id="cs-pin" class="input" required placeholder="1234"/></div>' +
            '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Staff</button></div>' +
          '</form>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Role</th><th>Login</th><th>Action</th></tr></thead><tbody>' +
            (db.customStaff.length ? db.customStaff.map(function (m) {
              var r = db.staffRoles.find(function (x) { return x.id === m.roleId; });
              var c = db.auth.staff[m.id] || {};
              return '<tr><td><strong>' + HK.esc(m.name) + '</strong></td><td>' + HK.esc(r ? r.name : 'Staff') + '</td><td><span class="chip chip-blue">' + HK.esc(c.id || '—') + '</span> <span class="chip chip-amber">' + HK.esc(c.pin || '—') + '</span></td><td><button type="button" class="btn btn-danger btn-sm" data-del-cs="' + HK.esc(m.id) + '">Delete</button></td></tr>';
            }).join('') : '<tr><td colspan="4" style="text-align:center;padding:18px;">No custom staff added yet.</td></tr>') +
          '</tbody></table></div>' +
        '</div>' : '') +
      '</div>';

    document.getElementById('role-add-form').onsubmit = function (e) {
      e.preventDefault();
      var color = HK_DB.ROLE_COLORS[db.staffRoles.length % HK_DB.ROLE_COLORS.length];
      db.staffRoles.push({
        id: HK.uid('rl'),
        name: document.getElementById('rl-name').value.trim(),
        color: color,
        canMarkStudents: document.getElementById('rl-att').checked,
        canUploadDiary: document.getElementById('rl-diary').checked,
      });
      saveSlices({ staffRoles: db.staffRoles }, 'New staff role door added!').then(renderView);
    };
    root.querySelectorAll('[data-del-rl]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-rl');
        db.staffRoles = db.staffRoles.filter(function (x) { return x.id !== id; });
        saveSlices({ staffRoles: db.staffRoles }, 'Role removed').then(renderView);
      };
    });
    document.getElementById('dr-add-form').onsubmit = function (e) {
      e.preventDefault();
      var id = HK.uid('dr');
      db.drivers.push({ id: id, name: document.getElementById('dr-name').value.trim(), phone: document.getElementById('dr-phone').value.trim(), route: document.getElementById('dr-route').value.trim(), vehicle: '', active: true, isNew: true });
      db.auth.staff[id] = { id: document.getElementById('dr-uid').value.trim().toUpperCase(), pin: document.getElementById('dr-pin').value.trim(), roleKey: 'driver' };
      saveSlices({ drivers: db.drivers, auth: db.auth }, 'Driver added').then(renderView);
    };
    root.querySelectorAll('[data-del-dr]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-dr');
        db.drivers = db.drivers.filter(function (x) { return x.id !== id; });
        delete db.auth.staff[id];
        saveSlices({ drivers: db.drivers, auth: db.auth }, 'Driver removed').then(renderView);
      };
    });
    var csForm = document.getElementById('cs-add-form');
    if (csForm) {
      csForm.onsubmit = function (e) {
        e.preventDefault();
        var id = HK.uid('cs'), rid = document.getElementById('cs-role').value;
        db.customStaff.push({ id: id, roleId: rid, name: document.getElementById('cs-name').value.trim(), phone: document.getElementById('cs-phone').value.trim(), active: true, isNew: true });
        db.auth.staff[id] = { id: document.getElementById('cs-uid').value.trim().toUpperCase(), pin: document.getElementById('cs-pin').value.trim(), roleKey: rid };
        saveSlices({ customStaff: db.customStaff, auth: db.auth }, 'Staff member added').then(renderView);
      };
    }
    root.querySelectorAll('[data-del-cs]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-cs');
        db.customStaff = db.customStaff.filter(function (x) { return x.id !== id; });
        delete db.auth.staff[id];
        saveSlices({ customStaff: db.customStaff, auth: db.auth }, 'Staff removed').then(renderView);
      };
    });
  }

  function renderFees(root) {
    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Student Fees</h2></div>' +
        '<form id="fee-add-form" class="form-grid">' +
          '<div class="field"><label>Student Name</label><input id="fe-name" class="input" required/></div>' +
          '<div class="field"><label>Class</label><select id="fe-cls" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '">' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Total Fee (₹)</label><input id="fe-total" type="number" class="input" required min="1"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Fee Record</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Total</th><th>Paid</th><th>Due</th><th>Add Payment</th></tr></thead><tbody>' +
          (db.fees.length ? db.fees.map(function (f) {
            var paid = (f.pay || []).reduce(function (a, p) { return a + (Number(p.amount) || 0); }, 0);
            var due = Math.max(0, (Number(f.total) || 0) - paid);
            return '<tr><td><strong>' + HK.esc(f.student) + '</strong><div style="font-size:11px;opacity:0.7;">' + HK.clsLabel(f.cls) + '</div></td>' +
              '<td>' + HK.inr(f.total) + '</td><td style="color:#047857;font-weight:700;">' + HK.inr(paid) + '</td>' +
              '<td><span class="chip ' + (due === 0 ? 'chip-green' : 'chip-amber') + '">' + (due === 0 ? 'Paid' : HK.inr(due)) + '</span></td>' +
              '<td class="flex-row"><button type="button" class="btn btn-gold btn-sm" data-pay-fee="' + HK.esc(f.id) + '">+ Pay</button><button type="button" class="btn btn-danger btn-sm" data-del-fee="' + HK.esc(f.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:20px;">No fee records yet.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    document.getElementById('fee-add-form').onsubmit = function (e) {
      e.preventDefault();
      db.fees.push({ id: HK.uid('fe'), student: document.getElementById('fe-name').value.trim(), cls: document.getElementById('fe-cls').value, total: Number(document.getElementById('fe-total').value), pay: [] });
      saveSlices({ fees: db.fees }, 'Fee record created').then(renderView);
    };
    root.querySelectorAll('[data-pay-fee]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-pay-fee');
        var rec = db.fees.find(function (x) { return x.id === id; });
        if (!rec) return;
        var rootM = document.getElementById('admin-modal-root');
        rootM.innerHTML =
          '<div class="modal-backdrop"><div class="modal-box space-y-3">' +
            '<h3 class="font-display" style="margin:0;">Add Payment — ' + HK.esc(rec.student) + '</h3>' +
            '<div class="field"><label>Amount (₹)</label><input id="pay-amt" type="number" class="input" min="1" required/></div>' +
            '<div class="field"><label>Note</label><input id="pay-note" class="input" placeholder="Cash / UPI"/></div>' +
            '<div class="flex-row" style="justify-content:flex-end;"><button type="button" class="btn btn-ghost" id="pay-cancel">Cancel</button><button type="button" class="btn btn-primary" id="pay-save">Save Payment</button></div>' +
          '</div></div>';
        document.getElementById('pay-cancel').onclick = function () { rootM.innerHTML = ''; };
        document.getElementById('pay-save').onclick = function () {
          var amt = Number(document.getElementById('pay-amt').value);
          if (!amt || amt <= 0) return;
          if (!rec.pay) rec.pay = [];
          rec.pay.push({ id: HK.uid('py'), date: HK.todayISO(), amount: amt, note: document.getElementById('pay-note').value.trim() });
          rootM.innerHTML = '';
          saveSlices({ fees: db.fees }, 'Payment recorded').then(renderView);
        };
      };
    });
    root.querySelectorAll('[data-del-fee]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-fee');
        db.fees = db.fees.filter(function (x) { return x.id !== id; });
        saveSlices({ fees: db.fees }, 'Deleted').then(renderView);
      };
    });
  }

  function renderExams(root) {
    var papers = db.exams[examTab] || [];
    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Exams Schedule</h2>' +
          '<div class="flex-row">' + HK_DB.EXAM_TABS.map(function (t) {
            return '<button type="button" class="btn btn-sm ' + (examTab === t.key ? 'btn-primary' : 'btn-ghost') + '" data-ex="' + t.key + '">' + t.label + '</button>';
          }).join('') + '</div>' +
        '</div>' +
        '<form id="ex-add-form" class="form-grid">' +
          '<div class="field"><label>Class</label><select id="ex-cls" class="select">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '">' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Subject</label><input id="ex-sub" class="input" required placeholder="e.g. Hindi"/></div>' +
          '<div class="field"><label>Date</label><input id="ex-date" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
          '<div class="field"><label>Time</label><input id="ex-time" class="input" placeholder="09:00 AM"/></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Paper</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Class</th><th>Subject</th><th>Date</th><th>Time</th><th>Action</th></tr></thead><tbody>' +
          (papers.length ? papers.map(function (p) {
            return '<tr><td>' + HK.clsLabel(p.cls) + '</td><td><strong>' + HK.esc(p.subject) + '</strong></td><td>' + HK.fmtDate(p.date) + '</td><td>' + HK.esc(p.time || '—') + '</td><td><button type="button" class="btn btn-danger btn-sm" data-del-ex="' + HK.esc(p.id) + '">Delete</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:18px;">No papers scheduled for this exam.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    root.querySelectorAll('[data-ex]').forEach(function (b) { b.onclick = function () { examTab = b.getAttribute('data-ex'); renderView(); }; });
    document.getElementById('ex-add-form').onsubmit = function (e) {
      e.preventDefault();
      db.exams[examTab].push({ id: HK.uid('ex'), cls: document.getElementById('ex-cls').value, subject: document.getElementById('ex-sub').value.trim(), date: document.getElementById('ex-date').value, time: document.getElementById('ex-time').value.trim() });
      saveSlices({ exams: db.exams }, 'Exam paper added').then(renderView);
    };
    root.querySelectorAll('[data-del-ex]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-ex');
        db.exams[examTab] = db.exams[examTab].filter(function (x) { return x.id !== id; });
        saveSlices({ exams: db.exams }, 'Removed').then(renderView);
      };
    });
  }

  function renderSyllabus(root) {
    var subjects = HK_DB.STANDARD_SUBJECTS[sylCls] || ['Hindi', 'English', 'Math'];
    if (subjects.indexOf(sylSubj) === -1) sylSubj = subjects[0];
    if (!db.syl[sylCls]) db.syl[sylCls] = [];
    var subjObj = db.syl[sylCls].find(function (s) { return s.name === sylSubj; });
    if (!subjObj) { subjObj = { id: HK.uid('sy'), name: sylSubj, chapters: [] }; db.syl[sylCls].push(subjObj); }
    var chs = subjObj.chapters || [];
    var doneCount = chs.filter(function (c) { return c.done || c.status === 'done'; }).length;
    var pct = chs.length ? Math.round((doneCount / chs.length) * 100) : 0;

    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Syllabus (' + pct + '% Complete)</h2>' +
          '<div class="flex-row">' +
            '<select id="sy-cls" class="select" style="width:auto;">' + HK_DB.CLASSES.map(function (c) { return '<option value="' + c + '"' + (sylCls === c ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' +
            '<select id="sy-sub" class="select" style="width:auto;">' + subjects.map(function (s) { return '<option value="' + s + '"' + (sylSubj === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
          '</div>' +
        '</div>' +
        '<div class="progress-bar"><div style="width:' + pct + '%;"></div></div>' +
        '<form id="sy-bulk-form" class="space-y-3">' +
          '<div class="field"><label>Paste Multiple Chapters (one per line)</label><textarea id="sy-bulk" class="textarea" placeholder="Chapter 1: Numbers&#10;Chapter 2: Fractions&#10;Chapter 3: Geometry"></textarea></div>' +
          '<button type="submit" class="btn btn-primary btn-sm">+ Add Chapters</button>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Chapter</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
          (chs.length ? chs.map(function (c) {
            var st = c.status || (c.done ? 'done' : 'pending');
            return '<tr><td><strong>' + HK.esc(c.name) + '</strong></td>' +
              '<td><select class="select" style="width:auto;padding:5px 8px;" data-ch-st="' + HK.esc(c.id) + '">' +
                '<option value="pending"' + (st === 'pending' ? ' selected' : '') + '>Pending</option>' +
                '<option value="ongoing"' + (st === 'ongoing' ? ' selected' : '') + '>Ongoing</option>' +
                '<option value="done"' + (st === 'done' ? ' selected' : '') + '>Done</option>' +
              '</select></td>' +
              '<td><button type="button" class="btn btn-danger btn-sm" data-del-ch="' + HK.esc(c.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="3" style="text-align:center;padding:18px;">No chapters added yet.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    document.getElementById('sy-cls').onchange = function () { sylCls = this.value; renderView(); };
    document.getElementById('sy-sub').onchange = function () { sylSubj = this.value; renderView(); };
    document.getElementById('sy-bulk-form').onsubmit = function (e) {
      e.preventDefault();
      var lines = HK.parseChaptersText(document.getElementById('sy-bulk').value);
      if (!lines.length) return;
      lines.forEach(function (nm) { subjObj.chapters.push({ id: HK.uid('ch'), name: nm, done: false, status: 'pending' }); });
      saveSlices({ syl: db.syl }, lines.length + ' chapter(s) added!').then(renderView);
    };
    root.querySelectorAll('[data-ch-st]').forEach(function (sel) {
      sel.onchange = function () {
        var id = sel.getAttribute('data-ch-st');
        var ch = subjObj.chapters.find(function (x) { return x.id === id; });
        if (ch) { ch.status = sel.value; ch.done = sel.value === 'done'; }
        saveSlices({ syl: db.syl }, 'Status updated').then(renderView);
      };
    });
    root.querySelectorAll('[data-del-ch]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-ch');
        subjObj.chapters = subjObj.chapters.filter(function (x) { return x.id !== id; });
        saveSlices({ syl: db.syl }, 'Removed').then(renderView);
      };
    });
  }

  function renderCalendar(root) {
    var sorted = db.cal.slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Yearly Calendar (' + db.cal.length + ')</h2>' +
          '<button type="button" id="load-hol-btn" class="btn btn-gold btn-sm">Load Indian Holidays 2027-28</button>' +
        '</div>' +
        '<form id="cal-add-form" class="form-grid">' +
          '<div class="field"><label>Date</label><input id="ca-date" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
          '<div class="field"><label>Event Name</label><input id="ca-name" class="input" required placeholder="e.g. Diwali"/></div>' +
          '<div class="field"><label>Type</label><select id="ca-type" class="select"><option value="holiday">Holiday</option><option value="exam">Exam</option><option value="event">Event</option><option value="function">Function</option></select></div>' +
          '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">+ Add Entry</button></div>' +
        '</form>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Name</th><th>Type</th><th>Action</th></tr></thead><tbody>' +
          (sorted.length ? sorted.map(function (c) {
            return '<tr><td>' + HK.fmtDate(c.date) + '</td><td><strong>' + HK.esc(c.name) + '</strong></td><td><span class="chip chip-blue">' + HK.esc(c.type) + '</span></td><td><button type="button" class="btn btn-danger btn-sm" data-del-cal="' + HK.esc(c.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="4" style="text-align:center;padding:20px;">Calendar is empty.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    document.getElementById('load-hol-btn').onclick = function () {
      db.cal = HK_DB.buildOptional2027Calendar();
      saveSlices({ cal: db.cal }, 'Loaded 2027-28 Indian Holidays & Exams!').then(renderView);
    };
    document.getElementById('cal-add-form').onsubmit = function (e) {
      e.preventDefault();
      db.cal.push({ id: HK.uid('cd'), date: document.getElementById('ca-date').value, name: document.getElementById('ca-name').value.trim(), type: document.getElementById('ca-type').value });
      saveSlices({ cal: db.cal }, 'Added to calendar').then(renderView);
    };
    root.querySelectorAll('[data-del-cal]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-cal');
        db.cal = db.cal.filter(function (x) { return x.id !== id; });
        saveSlices({ cal: db.cal }, 'Removed').then(renderView);
      };
    });
  }

  function staffNameById(id) {
    var t = db.teachers.find(function (x) { return x.id === id; }); if (t) return t.name + ' (Teacher)';
    var d = db.drivers.find(function (x) { return x.id === id; }); if (d) return d.name + ' (Driver)';
    var c = db.customStaff.find(function (x) { return x.id === id; }); if (c) return c.name + ' (Staff)';
    return id;
  }

  function renderLeaves(root) {
    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">Staff Leave Applications (' + db.leaves.length + ')</h2></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Staff</th><th>Dates</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
          (db.leaves.length ? db.leaves.map(function (l) {
            return '<tr><td><strong>' + HK.esc(staffNameById(l.teacherId)) + '</strong></td><td>' + HK.fmtDate(l.from) + ' → ' + HK.fmtDate(l.to) + '</td><td>' + HK.esc(l.reason) + '</td>' +
              '<td><span class="chip ' + (l.approved ? 'chip-green' : 'chip-amber') + '">' + (l.approved ? 'Approved' : 'Pending') + '</span></td>' +
              '<td class="flex-row"><button type="button" class="btn btn-success btn-sm" data-app-lv="' + HK.esc(l.id) + '">' + (l.approved ? 'Undo' : 'Approve') + '</button><button type="button" class="btn btn-danger btn-sm" data-del-lv="' + HK.esc(l.id) + '">×</button></td></tr>';
          }).join('') : '<tr><td colspan="5" style="text-align:center;padding:20px;">No leave applications yet.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    root.querySelectorAll('[data-app-lv]').forEach(function (b) {
      b.onclick = function () {
        var lv = db.leaves.find(function (x) { return x.id === b.getAttribute('data-app-lv'); });
        if (lv) lv.approved = !lv.approved;
        saveSlices({ leaves: db.leaves }, 'Leave status updated').then(renderView);
      };
    });
    root.querySelectorAll('[data-del-lv]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-lv');
        db.leaves = db.leaves.filter(function (x) { return x.id !== id; });
        saveSlices({ leaves: db.leaves }, 'Deleted').then(renderView);
      };
    });
  }

  function renderNotices(root) {
    root.innerHTML =
      '<div class="panel glass-strong space-y-4">' +
        '<div class="panel-head"><h2 class="panel-title">School Notices (' + db.notices.length + ')</h2></div>' +
        '<form id="nt-add-form" class="space-y-3" style="padding:14px;border-radius:16px;background:rgba(255,255,255,0.55);border:1px solid rgba(7,39,84,0.1);">' +
          '<div class="form-grid">' +
            '<div class="field"><label>Title</label><input id="nt-title" class="input" required placeholder="Notice title"/></div>' +
            '<div class="field"><label>Type</label><select id="nt-kind" class="select"><option value="general">General</option><option value="holiday">Holiday</option><option value="exam">Exam</option><option value="event">Event</option></select></div>' +
          '</div>' +
          '<div class="field"><label>Message</label><textarea id="nt-body" class="textarea" required placeholder="Notice details..."></textarea></div>' +
          '<button type="submit" class="btn btn-primary">+ Publish Notice</button>' +
        '</form>' +
        '<div class="space-y-3">' + (db.notices.length ? db.notices.map(function (n) {
          return '<div class="kpi-card flex-row" style="justify-content:space-between;align-items:flex-start;">' +
            '<div><span class="chip chip-blue">' + HK.esc(n.kind || 'general') + '</span> <strong style="margin-left:6px;">' + HK.esc(n.title) + '</strong><p style="margin:6px 0 4px;font-size:13px;">' + HK.esc(n.body) + '</p><small style="opacity:0.7;">' + HK.fmtDate(n.date) + '</small></div>' +
            '<button type="button" class="btn btn-danger btn-sm" data-del-nt="' + HK.esc(n.id) + '">Delete</button>' +
          '</div>';
        }).join('') : '<div class="empty-state">No notices published yet.</div>') + '</div>' +
      '</div>';

    document.getElementById('nt-add-form').onsubmit = function (e) {
      e.preventDefault();
      db.notices.unshift({ id: HK.uid('nt'), title: document.getElementById('nt-title').value.trim(), body: document.getElementById('nt-body').value.trim(), date: HK.todayISO(), pinned: false, kind: document.getElementById('nt-kind').value });
      saveSlices({ notices: db.notices }, 'Notice published to all devices!').then(renderView);
    };
    root.querySelectorAll('[data-del-nt]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-del-nt');
        db.notices = db.notices.filter(function (x) { return x.id !== id; });
        saveSlices({ notices: db.notices }, 'Deleted').then(renderView);
      };
    });
  }

  function renderSettings(root) {
    root.innerHTML =
      '<div class="space-y-4">' +
        '<div class="panel glass-strong space-y-3">' +
          '<h2 class="panel-title">School Timings &amp; Settings</h2>' +
          '<form id="set-form" class="form-grid">' +
            '<div class="field"><label>School Name</label><input id="set-name" class="input" value="' + HK.esc(db.settings.schoolName || '') + '"/></div>' +
            '<div class="field"><label>Start Time</label><input id="set-start" type="time" class="input" value="' + HK.esc(db.settings.startTime || '08:00') + '"/></div>' +
            '<div class="field"><label>Half-Day Cutoff</label><input id="set-cut" type="time" class="input" value="' + HK.esc(db.settings.cutoff || '09:15') + '"/></div>' +
            '<div class="field"><label>Close / Lock Time</label><input id="set-lock" type="time" class="input" value="' + HK.esc(db.settings.lock || '15:00') + '"/></div>' +
            '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Save Settings</button></div>' +
          '</form>' +
        '</div>' +

        '<div class="panel glass-strong space-y-3">' +
          '<h2 class="panel-title">Change Admin Password</h2>' +
          '<form id="pw-form" class="form-grid">' +
            '<div class="field"><label>New Password</label><input id="new-pw" type="password" class="input" required minlength="4"/></div>' +
            '<div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">Update Password</button></div>' +
          '</form>' +
        '</div>' +

        '<div class="panel glass-strong space-y-3">' +
          '<h2 class="panel-title">Firebase &amp; Backup</h2>' +
          '<p style="margin:0;font-size:13px;opacity:0.85;">Connected to: <strong>' + HK_DB.FIREBASE_RTDB_URL + '</strong></p>' +
          '<div class="flex-row">' +
            '<button type="button" id="btn-test-sync" class="btn btn-success btn-sm">Test Firebase Sync</button>' +
            '<button type="button" id="btn-backup" class="btn btn-primary btn-sm">Download JSON Backup</button>' +
            '<label class="btn btn-ghost btn-sm" style="cursor:pointer;">Restore JSON<input id="btn-restore" type="file" accept="application/json" style="display:none;"/></label>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('set-form').onsubmit = function (e) {
      e.preventDefault();
      db.settings.schoolName = document.getElementById('set-name').value.trim() || 'H.K. Hind Public School';
      db.settings.startTime = document.getElementById('set-start').value || '08:00';
      db.settings.cutoff = document.getElementById('set-cut').value || '09:15';
      db.settings.lock = document.getElementById('set-lock').value || '15:00';
      saveSlices({ settings: db.settings }, 'Settings saved!').then(function () { updateGreeting(); renderView(); });
    };
    document.getElementById('pw-form').onsubmit = function (e) {
      e.preventDefault();
      db.auth.admin.password = document.getElementById('new-pw').value.trim();
      db.auth.admin.setupDone = true;
      saveSlices({ auth: db.auth }, 'Admin password updated in Firebase!').then(renderView);
    };
    document.getElementById('btn-test-sync').onclick = function () {
      HK_DB.fetchDB().then(function (r) {
        HK.setSyncBadge(r.status);
        HK.toast(r.status === 'live' ? 'Firebase Live Sync Working!' : 'Sync failed: ' + r.status, r.status === 'live' ? 'ok' : 'err');
      });
    };
    document.getElementById('btn-backup').onclick = function () {
      var blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'hk-hind-backup-' + HK.todayISO() + '.json';
      a.click();
    };
    document.getElementById('btn-restore').onchange = function () {
      var file = this.files[0]; if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = HK_DB.normalizeDB(JSON.parse(reader.result));
          HK_DB.pushFullDB(parsed).then(function (st) {
            if (st === 'live') { db = parsed; HK.toast('Backup restored to Firebase!', 'ok'); renderView(); }
            else HK.toast('Restore failed: ' + st, 'err');
          });
        } catch (err) { HK.toast('Invalid JSON backup file', 'err'); }
      };
      reader.readAsText(file);
    };
  }

  function renderView() {
    var root = document.getElementById('admin-view');
    if (activeTab === 'main') renderMain(root);
    else if (activeTab === 'attendance') renderAttendance(root);
    else if (activeTab === 'diary') renderDiary(root);
    else if (activeTab === 'students') renderStudents(root);
    else if (activeTab === 'teachers') renderTeachers(root);
    else if (activeTab === 'staff') renderStaff(root);
    else if (activeTab === 'fees') renderFees(root);
    else if (activeTab === 'exams') renderExams(root);
    else if (activeTab === 'syllabus') renderSyllabus(root);
    else if (activeTab === 'calendar') renderCalendar(root);
    else if (activeTab === 'leave') renderLeaves(root);
    else if (activeTab === 'notices') renderNotices(root);
    else if (activeTab === 'settings') renderSettings(root);
  }

  document.getElementById('admin-logout-btn').onclick = function () {
    HK.clearSession();
    window.location.href = './home.html';
  };

  HK.renderHeader('hk-header', { settings: db.settings });
  HK.renderPreviewBar('preview-bar', updateGreeting);
  renderTabs();
  renderView();
  updateGreeting();
  setInterval(updateGreeting, 1000);

  HK_DB.subscribeDB(
    function (liveDb) {
      db = liveDb;
      HK.renderHeader('hk-header', { settings: db.settings });
      updateGreeting();
      renderView();
    },
    function (status) { HK.setSyncBadge(status); }
  );
})();
