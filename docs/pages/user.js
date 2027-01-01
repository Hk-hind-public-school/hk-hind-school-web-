/* User / Staff & Teacher Portal Script (user.html) — Refined Workspace, Instant Optimistic Sync, Gliding Tabs & Expanding Search */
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
  var myCalYear = new Date().getFullYear();
  var myCalMonth = new Date().getMonth();
  var popupDismissedThisSession = false;
  var busyActions = {};
  var userCalMonthIdx = null;
  var isFreshSignup = false;
  var dashboardMounted = false;
  var renderedSessionKey = '';
  var activeKidCtrl = null;
  function cleanupKid() {
    if (activeKidCtrl) { try { activeKidCtrl.destroy(); } catch (e) {} activeKidCtrl = null; }
  }

  function idCardHash(rec) {
    if (!rec) return '';
    return [rec.name || '', rec.phone || '', rec.subject || '', rec.classes || '', rec.qualification || '', rec.vehicle || '', rec.route || '', rec.duty || '', rec.gender || '', rec.bloodGroup || ''].join('|');
  }

  function idVerKey() { return 'hk_id_seen_' + (session ? session.id : 'x'); }
  function idDirtyKey() { return 'hk_id_dirty_' + (session ? session.id : 'x'); }

  function markIdCardUpdatedIfChanged(oldHash, rec) {
    var newHash = idCardHash(rec);
    if (newHash !== oldHash) {
      try { localStorage.setItem(idDirtyKey(), newHash); } catch (e) {}
    }
  }

  function shouldShowIdUpdateBanner(rec) {
    if (!session || !rec) return false;
    try {
      var dirty = localStorage.getItem(idDirtyKey());
      var seen = localStorage.getItem(idVerKey());
      return !!dirty && dirty !== seen;
    } catch (e) { return false; }
  }

  function dismissIdUpdateBanner(rec) {
    try {
      var dirty = localStorage.getItem(idDirtyKey()) || idCardHash(rec);
      localStorage.setItem(idVerKey(), dirty);
      localStorage.removeItem(idDirtyKey());
    } catch (e) {}
    var bar = document.getElementById('idc-update-bar');
    if (bar) bar.remove();
  }

  function openIdCardModal(opts) {
    opts = opts || {};
    var rec = getMyRecord() || { name: session.name };
    var cred = (db.auth.staff && db.auth.staff[session.id]) || {};
    var roleName = session.role === 'teacher' ? 'Teacher' : session.role === 'driver' ? 'School Driver' : (session.roleName || 'Staff Member');
    var cardOpts = {
      kind: session.role,
      roleName: roleName,
      staffId: cred.id || session.staffId,
      schoolName: (db.settings && db.settings.schoolName) || 'H.K. Hind Public School',
    };
    var mr = document.getElementById('user-modal-root');
    if (!mr) return;
    if (opts.clearBanner) dismissIdUpdateBanner(rec);
    isFreshSignup = false;
    mr.innerHTML =
      '<div class="modal-backdrop" id="idc-modal">' +
        '<div class="modal-box space-y-4" style="max-width:420px;background:rgba(255,255,255,0.96);text-align:center;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<strong class="font-display" style="font-size:19px;color:#072754;">Official ID Card</strong>' +
            '<button type="button" id="idc-close" class="btn btn-ghost btn-sm">Close</button>' +
          '</div>' +
          HK.staffIdCardHtml(rec, cardOpts) +
          '<div class="flex-row" style="justify-content:center;gap:10px;">' +
            '<button type="button" id="idc-dl-btn" class="btn btn-primary">' + HK.uiIcon('download', 15) + '<span>Download ID Card</span></button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('idc-close').onclick = function () { mr.innerHTML = ''; };
    document.getElementById('idc-modal').onclick = function (e) { if (e.target.id === 'idc-modal') mr.innerHTML = ''; };
    document.getElementById('idc-dl-btn').onclick = function () {
      var dlBtn = this;
      HK.setBtnLoading(dlBtn, true, 'Generating…');
      dismissIdUpdateBanner(rec);
      HK.downloadIdCardPng(rec, cardOpts).then(function () {
        HK.setBtnLoading(dlBtn, false);
      }).catch(function () {
        HK.setBtnLoading(dlBtn, false);
        HK.toast('Could not download right now.', 'err');
      });
    };
  }

  function cacheNow() {
    if (HK_DB.setCachedDB) HK_DB.setCachedDB(db, true);
    else { try { localStorage.setItem('hk_school_cache_v2', JSON.stringify(db)); } catch (e) {} }
  }

  function saveSlices(slices, msg, btn, loadingTxt) {
    cacheNow();
    if (btn) HK.setBtnLoading(btn, true, loadingTxt || 'Saving…');
    return HK_DB.patchSlices(slices, db).then(function (status) {
      if (btn) HK.setBtnLoading(btn, false);
      if (status === 'live') { if (msg) HK.toast(msg, 'ok'); }
      else HK.toast('Could not save right now. Check connection.', 'err');
      return status;
    });
  }

  function saveAttPath(pathParts, val) {
    cacheNow();
    return HK_DB.putPath(pathParts, val, db).then(function (status) {
      if (status !== 'live') HK.toast('Could not save attendance. Check connection.', 'err');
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

  function selfAttPath(date) {
    if (session.role === 'teacher') return ['att', date, 'teachers', session.id];
    if (session.role === 'driver') return ['att', date, 'drivers', session.id];
    return ['att', date, 'custom', session.roleId, session.id];
  }

  function markSelfAttOnce(status, btn) {
    if (busyActions.selfAtt) return Promise.resolve();
    var today = HK.todayISO();
    var lv = HK.getApprovedLeave(db, session.id, today);
    if (lv) { HK.toast('You are on approved leave today.', 'err'); return Promise.resolve(); }
    if (getSelfAtt(today)) { HK.toast('Attendance already marked for today.', 'err'); return Promise.resolve(); }

    var st = HK.getClockState(db.settings);
    if (st.curMin > st.cutoffMin && status === 'P') {
      status = 'H';
      HK.toast('Half-day cutoff passed — marked Half Day (H).', 'ok');
    }

    busyActions.selfAtt = true;
    var day = ensureDay(today);
    if (session.role === 'teacher') day.teachers[session.id] = status;
    else if (session.role === 'driver') day.drivers[session.id] = status;
    else if (session.role === 'custom') {
      if (!day.custom[session.roleId]) day.custom[session.roleId] = {};
      day.custom[session.roleId][session.id] = status;
    }
    if (!db.stamps[today]) db.stamps[today] = {};
    var stampObj = { at: st.timeStr, late: status === 'H', by: 'self' };
    db.stamps[today][session.id] = stampObj;

    // Instant optimistic UI update + pulse on button while saving in background
    if (btn) HK.setBtnLoading(btn, true, 'Saving…');
    cacheNow();
    HK.playSuccess();
    var label = status === 'P' ? 'Present' : status === 'H' ? 'Half Day' : 'Absent';

    return Promise.all([
      HK_DB.putPath(selfAttPath(today), status, db),
      HK_DB.putPath(['stamps', today, session.id], stampObj, db),
    ]).then(function (results) {
      busyActions.selfAtt = false;
      if (results[0] === 'live') HK.toast('Marked ' + label + ' — locked for today.', 'ok');
      else HK.toast('Saved locally. Please check your connection.', 'err');
      render();
    });
  }

  /* ── Clean First-Login Daily Attendance Check-In Dialog ── */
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
    var rec = getMyRecord();
    var nm = (rec && rec.name) || session.name;

    mr.innerHTML =
      '<div class="modal-backdrop">' +
        '<div class="t-popup-card">' +
          '<div style="width:58px;height:58px;margin:0 auto 14px;border-radius:16px;background:#f8fafc;border:1px solid rgba(7,39,84,0.12);padding:6px;display:flex;align-items:center;justify-content:center;">' +
            HK.logoSVG({ compact: true }) +
          '</div>' +
          '<div style="font-size:12px;font-weight:600;color:#64748b;margin-bottom:4px;" class="tabular-nums">' + HK.fmtDayLabel(today) + ' · ' + st.timeStr + '</div>' +
          '<h2 class="font-display" style="margin:0;font-size:24px;line-height:1.18;color:#072754;">' + st.greeting + ', ' + HK.esc(nm) + '</h2>' +
          '<div style="margin-top:4px;font-size:13px;font-weight:600;color:#1d4ed8;">' + HK.esc(myClassBadgeText()) + '</div>' +
          '<p style="margin:14px 0 20px;font-size:13.5px;color:#475569;line-height:1.52;">' +
            (isHalfWindow
              ? 'It is past the ' + HK.esc(db.settings.cutoff || '09:15') + ' cutoff time. Only Half Day can be marked now.'
              : 'Mark your attendance for today. Once recorded, it stays locked until tomorrow.') +
          '</p>' +
          '<button type="button" id="pop-mark" class="btn ' + (isHalfWindow ? 'btn-gold' : 'btn-success') + '" style="width:100%;padding:12px;font-size:14px;">' +
            (isHalfWindow ? 'Mark Half Day' : 'Mark Present') +
          '</button>' +
          '<button type="button" id="pop-ignore" class="att-popup-ignore">Ignore it</button>' +
        '</div>' +
      '</div>';

    var pm = document.getElementById('pop-mark');
    pm.onclick = function () {
      if (busyActions.selfAtt) return;
      popupDismissedThisSession = true;
      markSelfAttOnce(markCode, pm).then(function () { mr.innerHTML = ''; });
    };
    document.getElementById('pop-ignore').onclick = function () {
      mr.innerHTML = '';
      popupDismissedThisSession = true;
      HK.toast('Reminder skipped until next login.');
    };
  }

  /* ── Active Notices (5 days / expiresDate) & 1-day Personal Leave Approval ── */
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

  /* ── Lobby & Auth (Gliding Toggle Pills + Pulse Submit) ── */
  function renderLobby(root) {
    var roles = getRoles();
    if (selectedRole) return renderRoleAuth(root);

    root.innerHTML =
      '<div class="space-y-4">' +
        '<section class="t-hero">' +
          '<div style="min-width:0;flex:1 1 220px;">' +
            '<div class="t-hero-meta">Staff Classroom Doors</div>' +
            '<h1 class="t-hero-title">Choose Your Portal</h1>' +
            '<p class="t-hero-sub">Teachers, drivers, and any added staff role appear here.</p>' +
          '</div>' +
          '<a href="./home.html" class="t-ghost-on-dark">' + HK.uiIcon('home', 15) + '<span>Campus Home</span></a>' +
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
            '<div style="flex:1 1 200px;"><div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#92400e;">School Transport</div><div class="font-display" style="font-size:20px;font-weight:700;margin-top:2px;">Safe Bus Fleet · ' + db.drivers.length + ' Driver' + (db.drivers.length === 1 ? '' : 's') + '</div></div>' +
            '<div style="flex:1 1 260px;">' + HK.schoolBusSVG('H.K. HIND SCHOOL BUS') + '</div>' +
          '</div>' +
        '</section>' +
        '<div class="subtle-toggle-wrap">' +
          '<div class="tab-glide-bar light-pill round-pill" id="lobby-mode-tabs">' +
            '<button type="button" id="m-ex" class="tab-glide-btn' + (entryMode === 'existing' ? ' active' : '') + '">Existing Staff</button>' +
            '<button type="button" id="m-nw" class="tab-glide-btn' + (entryMode === 'new' ? ' active' : '') + '">New Registration</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    HK.initGlideTabs(document.getElementById('lobby-mode-tabs'), 'lobby-mode');
    root.querySelectorAll('[data-ri]').forEach(function (c) {
      c.onclick = function () { HK.playDoorChime(); selectedRole = roles[Number(c.getAttribute('data-ri'))]; render(); };
    });
    document.getElementById('m-ex').onclick = function () { entryMode = 'existing'; render(); };
    document.getElementById('m-nw').onclick = function () { entryMode = 'new'; render(); };
  }

  function renderRoleAuth(root) {
    var r = selectedRole, isNew = entryMode === 'new';
    cleanupKid();
    var soundOn = HK.isSoundEnabled();
    var idPlaceholder = r.kind === 'teacher' ? 'TCH01' : r.kind === 'driver' ? 'DRV01' : 'STF01';
    var fieldLblStyle = 'display:block;margin-bottom:5px;font-size:11px;font-weight:800;letter-spacing:0.13em;text-transform:uppercase;color:#fde68a;';
    var newFieldsHtml = isNew
      ? '<div class="form-grid">' +
          '<div><label for="ua-nm" style="' + fieldLblStyle + '">Full Name</label><input id="ua-nm" class="chalk-input" required placeholder="Your full name"/></div>' +
          '<div><label for="ua-ph" style="' + fieldLblStyle + '">Phone</label><input id="ua-ph" class="chalk-input" placeholder="10-digit mobile"/></div>' +
        '</div>' +
        (r.kind === 'teacher'
          ? '<div class="form-grid">' +
              '<div><label for="ua-ex1" style="' + fieldLblStyle + '">Subject</label><input id="ua-ex1" class="chalk-input" placeholder="Hindi, Math"/></div>' +
              '<div><label for="ua-ex2" style="' + fieldLblStyle + '">Classes</label><input id="ua-ex2" class="chalk-input" placeholder="e.g. 1 or 1, 2"/></div>' +
            '</div>'
          : r.kind === 'driver'
            ? '<div class="form-grid">' +
                '<div><label for="ua-ex1" style="' + fieldLblStyle + '">Bus No.</label><input id="ua-ex1" class="chalk-input" placeholder="UP 86 AB 1234"/></div>' +
                '<div><label for="ua-ex2" style="' + fieldLblStyle + '">Route</label><input id="ua-ex2" class="chalk-input" placeholder="Bisawar – Vidhipur"/></div>' +
              '</div>'
            : '<div><label for="ua-ex1" style="' + fieldLblStyle + '">Duty / Shift</label><input id="ua-ex1" class="chalk-input" placeholder="Morning shift"/></div>')
      : '';

    root.innerHTML =
      '<div class="container-narrow" style="padding:0;">' +
        '<div class="flex-row" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:16px;">' +
          '<button type="button" id="bk-dr" class="btn btn-ghost btn-sm">← Back to Role Doors</button>' +
          '<div class="flex-row" style="gap:8px;">' +
            '<button type="button" id="ua-snd-btn" class="btn btn-ghost btn-sm">' + (soundOn ? '🔊 Sound On' : '🔇 Sound Off') + '</button>' +
            '<div class="tab-glide-bar light-pill round-pill" id="auth-mode-tabs">' +
              '<button type="button" id="am-ex" class="tab-glide-btn' + (!isNew ? ' active' : '') + '">Existing</button>' +
              '<button type="button" id="am-nw" class="tab-glide-btn' + (isNew ? ' active' : '') + '">New</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="kid-chalk-stage animate-fade-up">' +
          '<div id="usr-kid-mount">' + HK.kidPeekerMarkup('usr-kid') + '</div>' +
          '<div class="chalkboard-frame" style="position:relative;width:100%;">' +
            '<span class="chalk-bracket tl" aria-hidden="true"></span>' +
            '<span class="chalk-bracket tr" aria-hidden="true"></span>' +
            '<span class="chalk-bracket bl" aria-hidden="true"></span>' +
            '<span class="chalk-bracket br" aria-hidden="true"></span>' +
            '<div class="chalkboard-surface" style="padding-top:26px;padding-bottom:26px;">' +
              '<div id="usr-doodles" aria-hidden="true">' + HK.chalkDoodlesSVG(r.kind) + '</div>' +
              '<div class="chalk-board-body">' +
                '<div style="text-align:center;margin-bottom:18px;">' +
                  (r.kind === 'driver' ? '<div style="max-width:210px;margin:0 auto 6px;">' + HK.schoolBusSVG('DRIVER LOGIN') + '</div>' : '') +
                  '<div style="font-size:11px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;color:#fde68a;margin-bottom:4px;">' + HK.esc(r.name) + ' Portal</div>' +
                  '<h2 class="font-display" style="margin:0;font-size:26px;font-weight:700;color:#fff;">' + (isNew ? 'New Registration' : 'Sign In') + '</h2>' +
                  '<p style="margin:6px 0 0;font-size:12.5px;color:rgba(209,250,229,0.82);">' + (isNew ? 'Register once — Principal office receives your profile immediately.' : 'Write your Login ID and PIN on the board to enter.') + '</p>' +
                '</div>' +
                '<form id="ra-form" class="space-y-3">' +
                  newFieldsHtml +
                  '<div class="form-grid">' +
                    '<div><label for="ua-id" style="' + fieldLblStyle + '">Login ID</label><input id="ua-id" class="chalk-input" autocomplete="username" required placeholder="' + idPlaceholder + '"/></div>' +
                    '<div>' +
                      '<label for="ua-pin" style="' + fieldLblStyle + '">PIN</label>' +
                      '<div style="position:relative;">' +
                        '<input id="ua-pin" type="password" class="chalk-input" autocomplete="' + (isNew ? 'new-password' : 'current-password') + '" required placeholder="4+ digits" style="padding-right:60px;"/>' +
                        '<button type="button" id="ua-pw-tog" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:#fde68a;font-size:12px;font-weight:700;cursor:pointer;padding:6px 8px;">Show</button>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                  '<div id="ua-err" class="hidden" style="border-radius:12px;border:1px solid rgba(253,164,175,0.6);background:rgba(225,29,72,0.22);padding:9px 12px;font-size:12px;font-weight:700;color:#ffe4e6;"></div>' +
                  '<button type="submit" id="ra-submit" class="btn btn-gold" style="width:100%;padding:13px;font-size:14px;text-transform:uppercase;letter-spacing:0.08em;">' + (isNew ? 'Register & Enter →' : 'Sign In →') + '</button>' +
                '</form>' +
              '</div>' +
            '</div>' +
            '<div class="chalk-tray">' +
              '<div class="chalk-sticks">' +
                '<span id="ua-tray-chalk" class="chalk-stick" style="width:38px;height:7px;background:#fff;"></span>' +
                '<span class="chalk-stick" style="width:26px;height:7px;background:#fde68a;"></span>' +
                '<span class="chalk-stick" style="width:22px;height:7px;background:#bae6fd;"></span>' +
              '</div>' +
              '<div class="chalk-duster">' +
                '<span style="width:52px;height:11px;background:#a16207;display:block;"></span>' +
                '<span style="width:10px;height:11px;background:#fef3c7;display:block;"></span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div style="width:82%;max-width:440px;height:12px;margin:12px auto 0;border-radius:0 0 12px 12px;background:linear-gradient(90deg,#5c3618,#8b5a2b,#5c3618);opacity:0.65;"></div>' +
        '</div>' +
      '</div>';

    HK.initGlideTabs(document.getElementById('auth-mode-tabs'), 'auth-mode');

    var pinInp = document.getElementById('ua-pin');
    var textInps = [
      document.getElementById('ua-id'),
      document.getElementById('ua-nm'),
      document.getElementById('ua-ph'),
      document.getElementById('ua-ex1'),
      document.getElementById('ua-ex2'),
    ].filter(Boolean);

    activeKidCtrl = HK.bindKidMascot({
      prefix: 'usr-kid',
      textInputs: textInps,
      passwordInputs: [pinInp],
      chalkTrayEl: document.getElementById('ua-tray-chalk'),
    });

    document.getElementById('ua-pw-tog').onclick = function () {
      var show = pinInp.type === 'password';
      pinInp.type = show ? 'text' : 'password';
      this.textContent = show ? 'Hide' : 'Show';
      if (activeKidCtrl) activeKidCtrl.onTogglePassword();
    };
    document.getElementById('ua-snd-btn').onclick = function () {
      HK.setSoundEnabled(!HK.isSoundEnabled());
      this.textContent = HK.isSoundEnabled() ? '🔊 Sound On' : '🔇 Sound Off';
    };

    document.getElementById('bk-dr').onclick = function () { cleanupKid(); selectedRole = null; render(); };
    document.getElementById('am-ex').onclick = function () { entryMode = 'existing'; render(); };
    document.getElementById('am-nw').onclick = function () { entryMode = 'new'; render(); };
    document.getElementById('ra-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.roleAuth) return;
      var err = document.getElementById('ua-err'); err.classList.add('hidden');
      var btn = document.getElementById('ra-submit');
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
        busyActions.roleAuth = true;
        HK.setBtnLoading(btn, true, 'Registering…');
        cacheNow();
        HK_DB.patchSlices(slices, db).then(function (st) {
          busyActions.roleAuth = false;
          if (st !== 'live') {
            HK.setBtnLoading(btn, false);
            err.textContent = 'Could not register right now. Check connection.';
            err.classList.remove('hidden');
            return;
          }
          if (activeKidCtrl) activeKidCtrl.celebrate();
          session = r.kind === 'custom' ? { role: 'custom', roleId: r.roleId, roleName: r.name, id: id, staffId: uidC, name: nm } : { role: r.kind, id: id, staffId: uidC, name: nm };
          popupDismissedThisSession = false;
          isFreshSignup = true;
          dashboardMounted = false;
          HK.saveSession(session); HK.playSuccess(); HK.toast('Registered! Your ID Card is ready below.', 'ok');
          cleanupKid(); render(); maybeShowFirstLoginPopup();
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
      busyActions.roleAuth = true;
      if (activeKidCtrl) activeKidCtrl.celebrate();
      HK.setBtnLoading(btn, true, 'Signing in…');
      session = r.kind === 'custom' ? { role: 'custom', roleId: r.roleId, roleName: r.name, id: rec.id, staffId: uidC, name: rec.name } : { role: r.kind, id: rec.id, staffId: uidC, name: rec.name };
      popupDismissedThisSession = false;
      dashboardMounted = false;
      HK.saveSession(session); HK.playSuccess();
      setTimeout(function () {
        busyActions.roleAuth = false;
        cleanupKid(); render(); maybeShowFirstLoginPopup();
      }, 140);
    };
  }

  /* ── Shared Date Stepper helper ── */
  function dateStepperHtml(idPrefix, val) {
    return '<div class="date-stepper">' +
      '<button type="button" class="date-step-btn" id="' + idPrefix + '-prev" aria-label="Previous day">‹</button>' +
      '<input id="' + idPrefix + '-input" type="date" class="input tabular-nums" value="' + HK.esc(val) + '"/>' +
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

  /* ── Main Dashboard Shell (Zero-Shake In-Place Tab Switching) ── */
  function buildStatusGridInner() {
    var st = HK.getClockState(db.settings);
    var today = HK.todayISO();
    var todayLeave = HK.getApprovedLeave(db, session.id, today);
    var todayStatus = getSelfAtt(today);
    var stamp = (db.stamps[today] && db.stamps[today][session.id]) || null;
    var isHalfWindow = st.curMin > st.cutoffMin;

    var attSquareHtml = '';
    if (todayLeave) {
      attSquareHtml =
        '<div class="t-status-card state-L">' +
          '<div><div class="t-card-meta">Today · ' + HK.fmtDate(today) + '</div>' +
          '<h2 class="t-card-title">You are on leave</h2>' +
          '<p class="t-card-body">' + HK.fmtDate(todayLeave.from) + ' to ' + HK.fmtDate(todayLeave.to) + (todayLeave.reason ? ' — ' + HK.esc(todayLeave.reason) : '') + '</p></div>' +
          '<div class="t-lock-note">' + HK.uiIcon('lock', 14) + '<span>Attendance locked for leave period</span></div>' +
        '</div>';
    } else if (todayStatus && todayStatus !== 'L') {
      var stWord = todayStatus === 'P' ? 'Present' : todayStatus === 'H' ? 'Half Day' : 'Absent';
      attSquareHtml =
        '<div class="t-status-card state-' + todayStatus + '">' +
          '<div><div class="t-card-meta">Today · ' + HK.fmtDate(today) + '</div>' +
          '<h2 class="t-card-title">' + stWord + '</h2>' +
          '<p class="t-card-body">' + (stamp ? 'Recorded at ' + HK.esc(stamp.at) : 'Attendance recorded for today.') + '</p></div>' +
          '<div class="t-lock-note">' + HK.uiIcon('lock', 14) + '<span>Locked for today</span></div>' +
        '</div>';
    } else {
      attSquareHtml =
        '<div class="t-status-card">' +
          '<div><div class="t-card-meta">Today · ' + HK.fmtDate(today) + '</div>' +
          '<h2 class="t-card-title">Daily Attendance</h2>' +
          '<p class="t-card-body">' + (isHalfWindow ? 'Past ' + HK.esc(db.settings.cutoff || '09:15') + ' cutoff — mark Half Day or Absent.' : 'Mark your presence for today. Locks after marking.') + '</p></div>' +
          '<div class="flex-row">' +
            (isHalfWindow
              ? '<button type="button" class="btn btn-gold btn-sm" data-sq-att="H">Half Day</button>'
              : '<button type="button" class="btn btn-success btn-sm" data-sq-att="P">Present</button>') +
            '<button type="button" class="btn btn-danger btn-sm" data-sq-att="A">Absent</button>' +
          '</div>' +
        '</div>';
    }

    var lvAlert = getOneDayApprovedLeaveAlert();
    var lvAlertSquare = lvAlert
      ? '<div class="t-status-card state-lv-ok">' +
          '<div><div class="t-card-meta">Personal Update · Today</div>' +
          '<h2 class="t-card-title">Leave Approved</h2>' +
          '<p class="t-card-body">' + HK.fmtDate(lvAlert.from) + ' to ' + HK.fmtDate(lvAlert.to) + ' approved by Principal. Attendance updated to Leave.</p></div>' +
          '<button type="button" class="t-link-btn" style="color:#15803d;" id="go-lv-tab">View leave history →</button>' +
        '</div>'
      : '';

    var activeNotices = getActiveHomeNotices();
    var noticeSquare = activeNotices.length
      ? '<div class="t-status-card state-notice">' +
          '<div><div class="t-card-meta">Notice · ' + HK.fmtDate(activeNotices[0].date) + '</div>' +
          '<h2 class="t-card-title" style="font-size:18px;">' + HK.esc(activeNotices[0].title) + '</h2>' +
          '<p class="t-card-body break-words">' + HK.esc(activeNotices[0].body) + '</p></div>' +
          '<button type="button" class="t-link-btn" id="go-nt-tab">Open notices →</button>' +
        '</div>'
      : '';

    return attSquareHtml + lvAlertSquare + noticeSquare;
  }

  function bindStatusGridActions() {
    var sg = document.getElementById('u-status-grid');
    if (!sg) return;
    sg.querySelectorAll('[data-sq-att]').forEach(function (b) {
      b.onclick = function () { markSelfAttOnce(b.getAttribute('data-sq-att'), b); };
    });
    var glv = document.getElementById('go-lv-tab'); if (glv) glv.onclick = function () { switchUserTab('leave'); };
    var gnt = document.getElementById('go-nt-tab'); if (gnt) gnt.onclick = function () { switchUserTab('notices'); };
  }

  function renderActiveTabPanel() {
    var p = document.getElementById('u-panel');
    if (!p) return;
    if (userTab === 'self') renderMyAttendanceCalendar(p);
    else if (userTab === 'class_att') renderClassAtt(p);
    else if (userTab === 'diary') renderDiary(p);
    else if (userTab === 'planner') renderTeacherPlanner(p);
    else if (userTab === 'bus_duty') renderDriverBusDuty(p);
    else if (userTab === 'staff_duty') renderGeneralStaffDuty(p);
    else if (userTab === 'notices') renderNotices(p);
    else if (userTab === 'leave') renderLeave(p);
    else if (userTab === 'calendar') renderYearlyCalendar(p);
    else if (userTab === 'students') renderStudents(p);
    else if (userTab === 'settings') renderSettings(p);
  }

  function switchUserTab(nextTab) {
    if (!nextTab) return;
    userTab = nextTab;
    var tabBar = document.getElementById('teacher-main-tabs');
    if (tabBar) {
      tabBar.querySelectorAll('.tab-glide-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-ut') === userTab);
      });
      HK.initGlideTabs(tabBar, 'teacher-tabs');
    }
    renderActiveTabPanel();
  }

  function renderDashboard(root) {
    cleanupKid();
    var perms = currentPerms(), st = HK.getClockState(db.settings);
    var today = HK.todayISO();
    var myClasses = getMyClasses();
    if (!attCls || myClasses.indexOf(attCls) === -1) attCls = myClasses[0];
    if (!diaryCls || myClasses.indexOf(diaryCls) === -1) diaryCls = myClasses[0];
    if (!stuFilterCls || myClasses.indexOf(stuFilterCls) === -1) stuFilterCls = myClasses[0];

    var rec = getMyRecord();
    var displayName = (rec && rec.name) || session.name;

    // Fast in-place refresh when dashboard is already mounted for this user (NO tab bar teardown / NO shake!)
    if (dashboardMounted && renderedSessionKey === session.id && document.getElementById('teacher-main-tabs') && document.getElementById('u-panel')) {
      var ht = document.getElementById('u-hero-title');
      if (ht) ht.textContent = st.greeting + ', ' + displayName;
      var sg = document.getElementById('u-status-grid');
      if (sg) { sg.innerHTML = buildStatusGridInner(); bindStatusGridActions(); }
      switchUserTab(userTab);
      return;
    }

    var tabs = [{ id: 'self', label: 'My Attendance', ic: 'calendar' }];
    if (perms.canMarkStudents) tabs.push({ id: 'class_att', label: 'Class Attendance', ic: 'check' });
    if (perms.canUploadDiary) tabs.push({ id: 'diary', label: 'Class Diary', ic: 'book' });
    if (session.role === 'teacher') tabs.push({ id: 'planner', label: 'Planner', ic: 'clipboard' });
    if (session.role === 'driver') tabs.push({ id: 'bus_duty', label: 'Bus Duty', ic: 'bus' });
    if (session.role === 'custom') tabs.push({ id: 'staff_duty', label: 'Duty & Logs', ic: 'clipboard' });
    tabs.push({ id: 'notices', label: 'Notices', ic: 'bell' });
    tabs.push({ id: 'leave', label: 'Leave', ic: 'clock' });
    tabs.push({ id: 'calendar', label: 'Calendar', ic: 'calendar' });
    if (session.role === 'teacher' || perms.canMarkStudents) tabs.push({ id: 'students', label: 'Students', ic: 'users' });
    tabs.push({ id: 'settings', label: 'Settings', ic: 'sliders' });
    if (!tabs.some(function (t) { return t.id === userTab; })) userTab = 'self';

    var driverRec = session.role === 'driver' ? db.drivers.find(function (d) { return d.id === session.id; }) : null;
    var driverCard = driverRec ? '<section class="bus-showcase">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">' +
        '<div style="flex:1 1 200px;"><div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#92400e;">Assigned School Bus</div>' +
        '<h2 class="font-display" style="margin:3px 0 4px;font-size:22px;">' + HK.esc(driverRec.vehicle || 'School Bus') + '</h2>' +
        '<p style="margin:0;font-size:13px;color:#78350f;">Route: <strong>' + HK.esc(driverRec.route || 'Not assigned') + '</strong></p></div>' +
        '<div style="flex:1 1 260px;">' + HK.schoolBusSVG(driverRec.vehicle || driverRec.route || 'SCHOOL BUS') + '</div>' +
      '</div></section>' : '';

    var showUpdateBar = shouldShowIdUpdateBanner(rec);

    var idFooterHtml =
      '<section class="idc-footer-cta">' +
        '<div style="min-width:0;flex:1 1 220px;">' +
          '<div style="font-size:11.5px;font-weight:700;color:#fde68a;letter-spacing:0.08em;">' + (isFreshSignup ? 'Welcome · New Staff ID Ready' : 'Official School Identity') + '</div>' +
          '<div class="font-display" style="font-size:20px;font-weight:700;margin-top:2px;">Your Digital School ID Card</div>' +
          '<div style="font-size:12.5px;opacity:0.84;margin-top:2px;">With school crest, role badge &amp; downloadable card image.</div>' +
        '</div>' +
        '<button type="button" id="open-my-idc" class="btn btn-gold">' + HK.uiIcon('idcard', 16) + '<span>View Your ID Card</span></button>' +
      '</section>';

    var updateBarHtml = showUpdateBar
      ? '<div id="idc-update-bar" class="idc-update-bar">' +
          '<div style="min-width:0;flex:1 1 200px;">' +
            '<strong style="font-size:13px;display:block;">Download your new ID card</strong>' +
            '<span style="font-size:11.5px;opacity:0.82;">Your details were updated. Save your fresh card once.</span>' +
          '</div>' +
          '<div class="flex-row" style="gap:6px;">' +
            '<button type="button" id="idc-bar-view" class="btn btn-gold btn-sm">View &amp; Download</button>' +
            '<button type="button" id="idc-bar-x" class="btn btn-ghost btn-sm" style="color:#fff;border-color:rgba(255,255,255,0.28);">Dismiss</button>' +
          '</div>' +
        '</div>'
      : '';

    root.innerHTML =
      '<div class="space-y-4">' +
        '<section class="t-hero">' +
          '<div style="min-width:0;flex:1 1 240px;">' +
            '<div class="t-hero-meta">' + HK.fmtDayLabel(today) + ' · ' + HK.esc(myClassBadgeText()) + '</div>' +
            '<h1 id="u-hero-title" class="t-hero-title">' + st.greeting + ', ' + HK.esc(displayName) + '</h1>' +
            '<p class="t-hero-sub">ID ' + HK.esc(session.staffId) + (rec && rec.subject ? ' · ' + HK.esc(rec.subject) : '') + '</p>' +
          '</div>' +
          '<div class="t-hero-actions">' +
            '<a href="./home.html" class="t-ghost-on-dark">' + HK.uiIcon('home', 14) + '<span>Home</span></a>' +
            '<button type="button" id="u-out" class="t-logout-btn">' + HK.uiIcon('logout', 14) + '<span>Sign Out</span></button>' +
          '</div>' +
        '</section>' +
        '<section id="u-status-grid" class="t-status-grid">' + buildStatusGridInner() + '</section>' +
        driverCard +
        '<nav class="tab-glide-bar full-row" id="teacher-main-tabs">' + tabs.map(function (t) {
          return '<button type="button" class="tab-glide-btn' + (userTab === t.id ? ' active' : '') + '" data-ut="' + t.id + '">' +
            HK.uiIcon(t.ic, 14) + '<span>' + t.label + '</span></button>';
        }).join('') + '</nav>' +
        '<div id="u-panel"></div>' +
        idFooterHtml +
        '<div id="u-idc-bar-slot">' + updateBarHtml + '</div>' +
      '</div>';

    dashboardMounted = true;
    renderedSessionKey = session.id;

    HK.initGlideTabs(document.getElementById('teacher-main-tabs'), 'teacher-tabs');
    bindStatusGridActions();

    document.getElementById('u-out').onclick = function () {
      HK.clearSession(); session = null; selectedRole = null; popupDismissedThisSession = false; isFreshSignup = false; dashboardMounted = false; renderedSessionKey = ''; render();
    };
    document.getElementById('open-my-idc').onclick = function () { openIdCardModal({ clearBanner: true }); };
    var bv = document.getElementById('idc-bar-view');
    if (bv) bv.onclick = function () { openIdCardModal({ clearBanner: true }); };
    var bx = document.getElementById('idc-bar-x');
    if (bx) bx.onclick = function () { dismissIdUpdateBanner(rec); };

    root.querySelectorAll('[data-ut]').forEach(function (b) {
      b.onclick = function () { switchUserTab(b.getAttribute('data-ut')); };
    });

    renderActiveTabPanel();
  }

  /* ── 1. My Attendance (Clean Month Calendar + Tabular Summary Strip) ── */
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
      cells.push('<div class="att-cal-cell ' + cls + '" title="' + HK.fmtDate(iso) + '"><span class="tabular-nums">' + d + '</span>' + (tag ? '<span style="font-size:8.5px;opacity:0.9;">' + tag + '</span>' : '') + '</div>');
    }

    p.innerHTML =
      '<section class="t-panel space-y-4">' +
        '<div class="panel-head" style="margin-bottom:0;">' +
          '<h2 class="panel-title">My Attendance</h2>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<button type="button" id="mc-prev" class="date-step-btn" aria-label="Previous month">‹</button>' +
            '<strong class="font-display" style="font-size:17px;min-width:136px;text-align:center;">' + HK.MONS_FULL[myCalMonth] + ' ' + myCalYear + '</strong>' +
            '<button type="button" id="mc-next" class="date-step-btn" aria-label="Next month">›</button>' +
          '</div>' +
        '</div>' +
        '<div class="t-stat-strip">' +
          '<div class="t-stat-cell"><div class="t-stat-num" style="color:#059669;">' + counts.P + '</div><div class="t-stat-lbl">Present</div></div>' +
          '<div class="t-stat-cell"><div class="t-stat-num" style="color:#d97706;">' + counts.H + '</div><div class="t-stat-lbl">Half Day</div></div>' +
          '<div class="t-stat-cell"><div class="t-stat-num" style="color:#e11d48;">' + counts.A + '</div><div class="t-stat-lbl">Absent</div></div>' +
          '<div class="t-stat-cell"><div class="t-stat-num" style="color:#4f46e5;">' + counts.L + '</div><div class="t-stat-lbl">Leave</div></div>' +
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

    document.getElementById('mc-prev').onclick = function () { myCalMonth--; if (myCalMonth < 0) { myCalMonth = 11; myCalYear--; } renderMyAttendanceCalendar(p); };
    document.getElementById('mc-next').onclick = function () { myCalMonth++; if (myCalMonth > 11) { myCalMonth = 0; myCalYear++; } renderMyAttendanceCalendar(p); };
  }

  /* ── 2. Class Attendance (INSTANT 0ms optimistic P / H / A / L, zero blink!) ── */
  function renderClassAtt(p) {
    var myClasses = getMyClasses();
    var day = ensureDay(attDate);
    var sts = db.students.filter(function (s) { return s.cls === attCls; });
    var pCnt = sts.filter(function (s) { return day.students[s.id] === 'P'; }).length;
    var hCnt = sts.filter(function (s) { return day.students[s.id] === 'H'; }).length;
    var aCnt = sts.filter(function (s) { return day.students[s.id] === 'A'; }).length;
    var lCnt = sts.filter(function (s) { return day.students[s.id] === 'L'; }).length;

    p.innerHTML =
      '<section class="t-panel space-y-4">' +
        '<div class="panel-head" style="margin-bottom:0;">' +
          '<div>' +
            '<h2 class="panel-title">' + HK.clsLabel(attCls) + ' Register</h2>' +
            '<div style="font-size:12.5px;opacity:0.72;margin-top:2px;">Tap P, H, A, or L — saves instantaneously</div>' +
          '</div>' +
          '<div class="flex-row">' +
            dateStepperHtml('tc-att-dt', attDate) +
            (myClasses.length > 1 ? '<select id="uc" class="select" style="width:auto;">' + myClasses.map(function (c) { return '<option value="' + c + '"' + (c === attCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' : '') +
            (sts.length ? '<button type="button" id="uall" class="btn btn-success btn-sm">Mark All P</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="t-stat-strip">' +
          '<div class="t-stat-cell"><div id="t-cnt-p" class="t-stat-num" style="color:#059669;">' + pCnt + '</div><div class="t-stat-lbl">Present</div></div>' +
          '<div class="t-stat-cell"><div id="t-cnt-h" class="t-stat-num" style="color:#d97706;">' + hCnt + '</div><div class="t-stat-lbl">Half Day</div></div>' +
          '<div class="t-stat-cell"><div id="t-cnt-a" class="t-stat-num" style="color:#e11d48;">' + aCnt + '</div><div class="t-stat-lbl">Absent</div></div>' +
          '<div class="t-stat-cell"><div id="t-cnt-l" class="t-stat-num" style="color:#4f46e5;">' + lCnt + '</div><div class="t-stat-lbl">Leave</div></div>' +
        '</div>' +
        (sts.length ? '<div>' + sts.map(function (s) {
          var cur = day.students[s.id] || '';
          return '<div class="t-student-row">' +
            '<div style="min-width:0;flex:1;"><div style="font-weight:700;font-size:14.5px;" class="break-words">' + HK.esc(s.name) + '</div>' +
            (s.roll ? '<div style="font-size:12px;opacity:0.66;">Roll ' + HK.esc(s.roll) + '</div>' : '') + '</div>' +
            '<div class="att-group">' + ['P', 'H', 'A', 'L'].map(function (cd) {
              return '<button type="button" class="att-btn' + (cur === cd ? ' active-' + cd : '') + '" data-si="' + HK.esc(s.id) + '" data-sv="' + cd + '">' + cd + '</button>';
            }).join('') + '</div></div>';
        }).join('') + '</div>' : '<div class="empty-state">No students in ' + HK.clsLabel(attCls) + ' yet. Add them from the Students tab.</div>') +
      '</section>';

    function refreshCountsInPlace() {
      var ep = document.getElementById('t-cnt-p'), eh = document.getElementById('t-cnt-h'), ea = document.getElementById('t-cnt-a'), el = document.getElementById('t-cnt-l');
      if (ep) ep.textContent = sts.filter(function (s) { return day.students[s.id] === 'P'; }).length;
      if (eh) eh.textContent = sts.filter(function (s) { return day.students[s.id] === 'H'; }).length;
      if (ea) ea.textContent = sts.filter(function (s) { return day.students[s.id] === 'A'; }).length;
      if (el) el.textContent = sts.filter(function (s) { return day.students[s.id] === 'L'; }).length;
    }

    bindDateStepper('tc-att-dt', attDate, function (next) { attDate = next; renderClassAtt(p); });
    var cs = document.getElementById('uc'); if (cs) cs.onchange = function () { attCls = this.value; renderClassAtt(p); };
    var allBtn = document.getElementById('uall');
    if (allBtn) allBtn.onclick = function () {
      if (busyActions.classAllP) return;
      busyActions.classAllP = true;
      sts.forEach(function (s) { day.students[s.id] = 'P'; });
      p.querySelectorAll('[data-sv]').forEach(function (btn) {
        btn.className = 'att-btn' + (btn.getAttribute('data-sv') === 'P' ? ' active-P' : '');
      });
      refreshCountsInPlace();
      saveSlices({ att: db.att }, 'All students marked Present.', allBtn, 'Saving…').then(function () {
        busyActions.classAllP = false;
      });
    };
    p.querySelectorAll('[data-si]').forEach(function (b) {
      b.onclick = function () {
        var sid = b.getAttribute('data-si'), val = b.getAttribute('data-sv');
        day.students[sid] = val;
        var grp = b.parentElement;
        if (grp) {
          grp.querySelectorAll('.att-btn').forEach(function (sib) {
            sib.className = 'att-btn' + (sib === b ? ' active-' + val : '');
          });
        }
        refreshCountsInPlace();
        saveAttPath(['att', attDate, 'students', sid], val);
      };
    });
  }

  /* ── 3. Class Diary (Share opens WhatsApp FIRST & auto-marks Done!) ── */
  function renderDiary(p) {
    var myClasses = getMyClasses();
    var map = (db.diaryPhotos[diaryDate] && db.diaryPhotos[diaryDate][diaryCls]) || {};
    var list = Object.keys(map).map(function (k) { return map[k]; }).filter(Boolean).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    var noteKey = diaryDate + '__' + diaryCls;
    var savedNote = (db.diaryMeta && typeof db.diaryMeta[noteKey] === 'string') ? db.diaryMeta[noteKey] : '';
    var alreadyShared = !!(db.diarySent && db.diarySent[noteKey]);

    p.innerHTML =
      '<section class="t-panel space-y-4">' +
        '<div class="panel-head" style="margin-bottom:0;">' +
          '<div>' +
            '<h2 class="panel-title">' + HK.clsLabel(diaryCls) + ' Diary</h2>' +
            '<div id="t-diary-status" style="font-size:12.5px;opacity:0.74;margin-top:2px;">' + (alreadyShared || list.length || savedNote ? 'Uploaded for ' + HK.fmtDate(diaryDate) : 'Not uploaded yet for ' + HK.fmtDate(diaryDate)) + '</div>' +
          '</div>' +
          '<div class="flex-row">' +
            dateStepperHtml('tc-di-dt', diaryDate) +
            (myClasses.length > 1 ? '<select id="udc" class="select" style="width:auto;">' + myClasses.map(function (c) { return '<option value="' + c + '"' + (c === diaryCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' : '') +
          '</div>' +
        '</div>' +
        '<div class="field"><label>Homework Note</label><textarea id="udn" class="textarea" rows="4" placeholder="Write today\'s homework for ' + HK.clsLabel(diaryCls) + '...">' + HK.esc(savedNote) + '</textarea></div>' +
        '<div class="diary-actions">' +
          '<label class="btn btn-ghost file-btn" id="udcam-lbl">' + HK.uiIcon('camera', 15) + '<span>Click Photo</span><input id="udcam" type="file" accept="image/*" capture="environment"/></label>' +
          '<label class="btn btn-gold file-btn" id="udi-lbl">' + HK.uiIcon('image', 15) + '<span>Choose Photo</span><input id="udi" type="file" accept="image/*"/></label>' +
          '<button type="button" id="ud-wa" class="btn btn-success">' + HK.uiIcon('share', 15) + '<span>Share to ' + HK.clsLabel(diaryCls) + ' Group</span></button>' +
        '</div>' +
        (list.length ? '<div class="photo-grid">' + list.map(function (ph) {
          return '<div class="photo-card"><img src="' + HK.esc(ph.dataUrl) + '" alt="' + HK.esc(ph.name) + '"/>' +
            '<div class="photo-card-body"><strong>' + HK.esc(ph.name) + '</strong>' +
            '<div style="margin-top:6px;"><button type="button" class="btn btn-danger btn-sm" data-del-dp="' + HK.esc(ph.id) + '">Delete</button></div></div></div>';
        }).join('') + '</div>' : '<div class="empty-state">No diary photos uploaded for ' + HK.clsLabel(diaryCls) + ' on ' + HK.fmtDate(diaryDate) + '.</div>') +
      '</section>';

    bindDateStepper('tc-di-dt', diaryDate, function (next) { diaryDate = next; renderDiary(p); });
    var udc = document.getElementById('udc'); if (udc) udc.onchange = function () { diaryCls = this.value; renderDiary(p); };

    function uploadFile(f, lblEl) {
      if (busyActions.diaryUp) return;
      busyActions.diaryUp = true;
      var note = document.getElementById('udn').value.trim() || (HK.clsLabel(diaryCls) + ' Diary');
      HK.setBtnLoading(lblEl, true, 'Uploading…');
      HK.compressImage(f).then(function (dataUrl) {
        var ph = { id: HK.uid('dp'), date: diaryDate, cls: diaryCls, name: note, dataUrl: dataUrl, createdAt: Date.now(), uploadedBy: session.name };
        return HK_DB.uploadDiaryPhoto(ph).then(function (st) {
          busyActions.diaryUp = false;
          HK.setBtnLoading(lblEl, false);
          if (st !== 'live') return HK.toast('Upload failed. Try again.', 'err');
          if (!db.diaryPhotos[diaryDate]) db.diaryPhotos[diaryDate] = {};
          if (!db.diaryPhotos[diaryDate][diaryCls]) db.diaryPhotos[diaryDate][diaryCls] = {};
          db.diaryPhotos[diaryDate][diaryCls][ph.id] = ph;
          db.diarySent[noteKey] = new Date().toISOString();
          db.diaryMeta[noteKey] = note;
          saveSlices({ diarySent: db.diarySent, diaryMeta: db.diaryMeta }, 'Photo saved!').then(function () { renderDiary(p); });
        });
      }).catch(function () {
        busyActions.diaryUp = false;
        HK.setBtnLoading(lblEl, false);
      });
    }
    document.getElementById('udi').onchange = function () { if (this.files && this.files[0]) uploadFile(this.files[0], document.getElementById('udi-lbl')); };
    document.getElementById('udcam').onchange = function () { if (this.files && this.files[0]) uploadFile(this.files[0], document.getElementById('udcam-lbl')); };

    // Share opens WhatsApp FIRST synchronously, then auto-marks Done
    document.getElementById('ud-wa').onclick = function () {
      var noteVal = document.getElementById('udn').value.trim();
      var msg = '*H.K. Hind Public School*\n' + HK.clsLabel(diaryCls) + ' Diary (' + HK.fmtDate(diaryDate) + ')\n\n' +
        (noteVal || (list.length ? 'Please check the attached class diary photo.' : 'Today\'s class diary update.'));

      window.open(HK.whatsappUrl('', msg), '_blank', 'noopener');

      db.diarySent[noteKey] = new Date().toISOString();
      if (noteVal) db.diaryMeta[noteKey] = noteVal;
      var stEl = document.getElementById('t-diary-status');
      if (stEl) stEl.textContent = 'Uploaded for ' + HK.fmtDate(diaryDate);
      saveSlices({ diarySent: db.diarySent, diaryMeta: db.diaryMeta });
    };

    p.querySelectorAll('[data-del-dp]').forEach(function (b) {
      HK.bindHoldToDelete(b, function () {
        var pid = b.getAttribute('data-del-dp');
        if (busyActions['dp_' + pid]) return;
        busyActions['dp_' + pid] = true;
        HK.setBtnLoading(b, true, '…');
        HK_DB.deleteDiaryPhoto(diaryDate, diaryCls, pid).then(function (st) {
          busyActions['dp_' + pid] = false;
          if (st === 'live') {
            if (db.diaryPhotos[diaryDate] && db.diaryPhotos[diaryDate][diaryCls]) delete db.diaryPhotos[diaryDate][diaryCls][pid];
            cacheNow(); HK.toast('Deleted', 'ok'); renderDiary(p);
          } else HK.setBtnLoading(b, false);
        });
      });
    });
  }

  /* ── 4. Notices (Clean Hairline List — All School Notices + Personal Leave Approvals) ── */
  function renderNotices(p) {
    var visible = getMyVisibleNotices();
    p.innerHTML =
      '<section class="t-panel space-y-3">' +
        '<h2 class="panel-title">Notices &amp; Updates (' + visible.length + ')</h2>' +
        (visible.length ? '<div>' + visible.map(function (n) {
          var isMine = !!n.targetUserId;
          return '<article class="t-notice-row' + (isMine ? ' personal' : '') + '">' +
            '<div class="t-notice-meta">' + (isMine ? 'Personal · Leave Approval' : HK.esc(n.kind || 'General')) + ' · ' + HK.fmtDate(n.date) + '</div>' +
            '<h3 style="margin:2px 0 2px;font-size:15.5px;font-weight:700;">' + HK.esc(n.title) + '</h3>' +
            '<p style="margin:0;font-size:13.5px;line-height:1.5;opacity:0.86;" class="break-words">' + HK.esc(n.body) + '</p>' +
          '</article>';
        }).join('') + '</div>' : '<div class="empty-state">No notices right now.</div>') +
      '</section>';
  }

  /* ── 5. Leave Application + Pulse Loading + Double-Submit Lock + History ── */
  function renderLeave(p) {
    var mine = (db.leaves || []).filter(function (l) { return l.teacherId === session.id; });
    p.innerHTML =
      '<section class="t-panel space-y-4">' +
        '<div>' +
          '<h2 class="panel-title">Apply for Leave</h2>' +
          '<p style="margin:4px 0 0;font-size:13px;opacity:0.74;">Submit once — Principal approval automatically marks those dates as Leave.</p>' +
        '</div>' +
        '<form id="lvf" class="space-y-3">' +
          '<div class="form-grid">' +
            '<div class="field"><label>From Date</label><input id="lf" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
            '<div class="field"><label>To Date</label><input id="lt" type="date" class="input" required value="' + HK.todayISO() + '"/></div>' +
          '</div>' +
          '<div class="field"><label>Reason</label><textarea id="lr" class="textarea" required placeholder="Write why you need leave..."></textarea></div>' +
          '<button type="submit" id="lv-submit" class="btn btn-primary">Send Leave Request</button>' +
        '</form>' +
        '<div style="padding-top:8px;border-top:1px solid rgba(7,39,84,0.09);">' +
          '<h3 class="font-display" style="margin:0 0 10px;font-size:18px;">Leave History (' + mine.length + ')</h3>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th></tr></thead><tbody>' +
            (mine.length ? mine.map(function (l) {
              var cnt = HK.datesInRange(l.from, l.to).length;
              return '<tr><td class="tabular-nums">' + HK.fmtDate(l.from) + ' → ' + HK.fmtDate(l.to) + '</td><td class="tabular-nums"><strong>' + cnt + '</strong></td><td>' + HK.esc(l.reason) + '</td><td><strong>' + (l.approved ? '<span style="color:#047857;">Approved</span>' : '<span style="color:#b45309;">Pending</span>') + '</strong></td></tr>';
            }).join('') : '<tr><td colspan="4" style="text-align:center;padding:18px;">No leave history yet.</td></tr>') +
          '</tbody></table></div>' +
        '</div>' +
      '</section>';

    document.getElementById('lvf').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.leaveSubmit) return; // Strict double-tap lock!
      var from = document.getElementById('lf').value;
      var to = document.getElementById('lt').value;
      var reason = document.getElementById('lr').value.trim();
      if (to < from) return HK.toast('"To Date" cannot be before "From Date".', 'err');
      if (!reason) return HK.toast('Please write a reason for leave.', 'err');

      busyActions.leaveSubmit = true;
      var btn = document.getElementById('lv-submit');
      db.leaves.unshift({
        id: HK.uid('lv'), teacherId: session.id, roleKey: session.role,
        from: from, to: to, reason: reason,
        approved: false, appliedAt: new Date().toISOString(),
      });
      saveSlices({ leaves: db.leaves }, 'Leave request sent to Principal!', btn, 'Sending…').then(function () {
        busyActions.leaveSubmit = false;
        renderLeave(p);
      });
    };
  }

  /* ── 5B. Teacher Planner: Timetable, Lesson Notes & Syllabus Tracker ── */
  function renderTeacherPlanner(p) {
    var myClasses = getMyClasses();
    var myPlans = (db.plan || []).filter(function (x) { return x.teacherId === session.id; });
    var myPeriods = (db.tt || []).filter(function (x) { return x.teacherId === session.id; });
    var clsKey = myClasses[0];
    var sylList = (db.syl && db.syl[clsKey]) || [];

    p.innerHTML =
      '<div class="space-y-4">' +
        '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">Today\'s Timetable / Periods</h2>' +
          '<form id="tt-form" class="form-grid">' +
            '<div class="field"><label>Period / Time</label><input id="tt-time" class="input" required placeholder="e.g. 1st · 08:30 AM"/></div>' +
            '<div class="field"><label>Class</label><select id="tt-cls" class="select">' + myClasses.map(function (c) { return '<option value="' + c + '">' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
            '<div class="field"><label>Subject</label><input id="tt-sub" class="input" required placeholder="e.g. Mathematics"/></div>' +
            '<div class="field" style="justify-content:flex-end;"><button type="submit" id="tt-save" class="btn btn-primary">+ Add Period</button></div>' +
          '</form>' +
          (myPeriods.length ? '<div>' + myPeriods.map(function (pr) {
            return '<div class="t-student-row">' +
              '<div><strong>' + HK.esc(pr.time) + '</strong><div style="font-size:12.5px;opacity:0.74;">' + HK.clsLabel(pr.cls) + ' · ' + HK.esc(pr.subject) + '</div></div>' +
              '<button type="button" class="btn btn-danger btn-sm" data-del-tt="' + HK.esc(pr.id) + '">Remove</button>' +
            '</div>';
          }).join('') + '</div>' : '<div class="empty-state">No periods added yet. Save your daily class schedule above.</div>') +
        '</section>' +
        '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">Lesson Notes &amp; Quick Tasks</h2>' +
          '<form id="pl-form" class="form-grid">' +
            '<div class="field"><label>Date</label><input id="pl-dt" type="date" class="input" value="' + HK.todayISO() + '"/></div>' +
            '<div class="field"><label>Class</label><select id="pl-cls" class="select">' + myClasses.map(function (c) { return '<option value="' + c + '">' + HK.clsLabel(c) + '</option>'; }).join('') + '</select></div>' +
            '<div class="field" style="grid-column:1 / -1;"><label>Topic / Teaching Note</label><input id="pl-note" class="input" required placeholder="e.g. Complete Ch-4 exercises &amp; conduct oral test"/></div>' +
            '<div class="field"><button type="submit" id="pl-save" class="btn btn-gold">Save Lesson Note</button></div>' +
          '</form>' +
          (myPlans.length ? '<div class="space-y-2">' + myPlans.map(function (pl) {
            return '<label class="duty-check-row' + (pl.done ? ' done' : '') + '">' +
              '<input type="checkbox" data-tog-pl="' + HK.esc(pl.id) + '"' + (pl.done ? ' checked' : '') + '/>' +
              '<span style="flex:1;min-width:0;"><strong>' + HK.esc(pl.note) + '</strong><small style="display:block;opacity:0.7;">' + HK.fmtDate(pl.date) + ' · ' + HK.clsLabel(pl.cls) + '</small></span>' +
              '<button type="button" class="btn btn-danger btn-sm" data-del-pl="' + HK.esc(pl.id) + '">×</button>' +
            '</label>';
          }).join('') + '</div>' : '<div class="empty-state">No lesson notes yet. Plan your next class above.</div>') +
        '</section>' +
        (sylList.length ? '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">Syllabus Snapshot (' + HK.clsLabel(clsKey) + ')</h2>' +
          sylList.map(function (s) {
            var chs = s.chapters || [];
            var done = chs.filter(function (c) { return c.done || c.status === 'done'; }).length;
            var pct = chs.length ? Math.round((done / chs.length) * 100) : 0;
            return '<div style="padding:8px 0;border-bottom:1px solid rgba(7,39,84,0.08);">' +
              '<div style="display:flex;justify-content:space-between;font-size:13.5px;font-weight:700;"><span>' + HK.esc(s.subject) + '</span><span class="tabular-nums">' + done + '/' + chs.length + ' (' + pct + '%)</span></div>' +
              '<div style="height:7px;border-radius:99px;background:rgba(7,39,84,0.1);margin-top:5px;overflow:hidden;"><div style="height:100%;width:' + pct + '%;background:#059669;border-radius:99px;"></div></div>' +
            '</div>';
          }).join('') +
        '</section>' : '') +
      '</div>';

    document.getElementById('tt-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.ttAdd) return;
      busyActions.ttAdd = true;
      db.tt.push({ id: HK.uid('tt'), teacherId: session.id, time: document.getElementById('tt-time').value.trim(), cls: document.getElementById('tt-cls').value, subject: document.getElementById('tt-sub').value.trim() });
      saveSlices({ tt: db.tt }, 'Period added!', document.getElementById('tt-save'), 'Saving…').then(function () { busyActions.ttAdd = false; renderTeacherPlanner(p); });
    };
    p.querySelectorAll('[data-del-tt]').forEach(function (b) {
      HK.bindHoldToDelete(b, function () {
        db.tt = db.tt.filter(function (x) { return x.id !== b.getAttribute('data-del-tt'); });
        saveSlices({ tt: db.tt }, 'Removed').then(function () { renderTeacherPlanner(p); });
      });
    });
    document.getElementById('pl-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.plAdd) return;
      busyActions.plAdd = true;
      db.plan.unshift({ id: HK.uid('pl'), teacherId: session.id, date: document.getElementById('pl-dt').value, cls: document.getElementById('pl-cls').value, note: document.getElementById('pl-note').value.trim(), done: false });
      saveSlices({ plan: db.plan }, 'Note saved!', document.getElementById('pl-save'), 'Saving…').then(function () { busyActions.plAdd = false; renderTeacherPlanner(p); });
    };
    p.querySelectorAll('[data-tog-pl]').forEach(function (cb) {
      cb.onchange = function () {
        var x = db.plan.find(function (y) { return y.id === cb.getAttribute('data-tog-pl'); });
        if (x) x.done = cb.checked;
        saveSlices({ plan: db.plan }); renderTeacherPlanner(p);
      };
    });
    p.querySelectorAll('[data-del-pl]').forEach(function (b) {
      HK.bindHoldToDelete(b, function () {
        db.plan = db.plan.filter(function (x) { return x.id !== b.getAttribute('data-del-pl'); });
        saveSlices({ plan: db.plan }, 'Deleted').then(function () { renderTeacherPlanner(p); });
      }, { ms: 700, label: '…' });
    });
  }

  /* ── 5C. Driver Bus Duty: Trip Logs, Safety Checklist, Issue Reporter & Contacts ── */
  function renderDriverBusDuty(p) {
    var today = HK.todayISO();
    var rec = getMyRecord() || {};
    var logs = (db.vehicles || []).filter(function (v) { return v.driverId === session.id; }).slice(0, 12);
    var chkKey = 'hk_bus_chk_' + session.id + '_' + today;
    var chkState = {};
    try { chkState = JSON.parse(localStorage.getItem(chkKey) || '{}'); } catch (e) {}
    var checks = ['Fuel level checked', 'Brakes & clutch OK', 'Tyre air pressure OK', 'Horn & indicators working', 'First-aid kit inside bus', 'Clean seats & doors latch'];
    var contacts = (db.students || []).filter(function (s) { return s.phone; }).slice(0, 20);

    p.innerHTML =
      '<div class="space-y-4">' +
        '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">Live Bus Trip Status</h2>' +
          '<p style="margin:0;font-size:13px;opacity:0.74;">Tap once to log today\'s bus run for ' + HK.esc(rec.vehicle || 'School Bus') + '.</p>' +
          '<div class="flex-row" style="gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-trip="Started Morning Pickup">Start Morning Pickup</button>' +
            '<button type="button" class="btn btn-success btn-sm" data-trip="Reached School Safely">Reached School</button>' +
            '<button type="button" class="btn btn-gold btn-sm" data-trip="Started Afternoon Drop">Start Afternoon Drop</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-trip="All Students Dropped">Drop Complete</button>' +
          '</div>' +
          (logs.length ? '<div>' + logs.map(function (lg) {
            return '<div class="t-student-row"><div><strong>' + HK.esc(lg.status) + '</strong><div style="font-size:12px;opacity:0.7;">' + HK.fmtDate(lg.date) + ' · ' + HK.esc(lg.time || '') + (lg.vehicle ? ' · ' + HK.esc(lg.vehicle) : '') + '</div></div></div>';
          }).join('') + '</div>' : '<div class="empty-state">No trip logs recorded yet.</div>') +
        '</section>' +
        '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">Daily Bus Safety Checklist</h2>' +
          '<div class="space-y-2">' + checks.map(function (c, i) {
            var ck = !!chkState[i];
            return '<label class="duty-check-row' + (ck ? ' done' : '') + '"><input type="checkbox" data-bchk="' + i + '"' + (ck ? ' checked' : '') + '/><span>' + c + '</span></label>';
          }).join('') + '</div>' +
        '</section>' +
        '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">Report Fuel / Repair Issue</h2>' +
          '<form id="iss-form" class="form-grid">' +
            '<div class="field" style="grid-column:1 / -1;"><label>Issue / Fuel / Maintenance Note</label><input id="iss-txt" class="input" required placeholder="e.g. Diesel refill ₹2500 / Front tyre puncture"/></div>' +
            '<div class="field"><button type="submit" id="iss-save" class="btn btn-danger btn-sm">Send Report to Office</button></div>' +
          '</form>' +
        '</section>' +
        (contacts.length ? '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">Parent Contact Quick Dial</h2>' +
          contacts.map(function (s) {
            return '<div class="t-student-row"><div><strong>' + HK.esc(s.name) + '</strong><div style="font-size:12px;opacity:0.72;">' + HK.clsLabel(s.cls) + ' · ' + HK.esc(s.phone) + '</div></div>' +
              '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(s.phone, 'Namaste from H.K. Hind School Bus (' + (rec.vehicle || '') + ') regarding ' + s.name) + '">WhatsApp</a></div>';
          }).join('') +
        '</section>' : '') +
      '</div>';

    p.querySelectorAll('[data-trip]').forEach(function (b) {
      b.onclick = function () {
        if (busyActions.tripLog) return;
        busyActions.tripLog = true;
        var st = HK.getClockState(db.settings);
        db.vehicles.unshift({ id: HK.uid('tr'), driverId: session.id, driverName: rec.name || session.name, vehicle: rec.vehicle || '', route: rec.route || '', date: today, time: st.timeStr, status: b.getAttribute('data-trip') });
        saveSlices({ vehicles: db.vehicles }, 'Trip logged!', b, 'Logging…').then(function () { busyActions.tripLog = false; renderDriverBusDuty(p); });
      };
    });
    p.querySelectorAll('[data-bchk]').forEach(function (cb) {
      cb.onchange = function () {
        chkState[cb.getAttribute('data-bchk')] = cb.checked;
        try { localStorage.setItem(chkKey, JSON.stringify(chkState)); } catch (e) {}
        cb.parentElement.classList.toggle('done', cb.checked);
      };
    });
    document.getElementById('iss-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.issAdd) return;
      busyActions.issAdd = true;
      db.issues.unshift({ id: HK.uid('is'), byId: session.id, byName: rec.name || session.name, role: 'Driver', date: today, text: document.getElementById('iss-txt').value.trim(), createdAt: Date.now() });
      saveSlices({ issues: db.issues }, 'Reported to Principal Office!', document.getElementById('iss-save'), 'Sending…').then(function () { busyActions.issAdd = false; renderDriverBusDuty(p); });
    };
  }

  /* ── 5D. General / Any Added Staff Duty Checklist & Logs ── */
  function renderGeneralStaffDuty(p) {
    var today = HK.todayISO();
    var rec = getMyRecord() || {};
    var theme = HK.detectStaffTheme(session.roleName || 'Staff', 'custom');
    var myItems = (db.items || []).filter(function (x) { return x.staffId === session.id; });
    var myLogs = (db.issues || []).filter(function (x) { return x.byId === session.id; }).slice(0, 12);

    var defaults = theme.key === 'guard'
      ? ['Open main gate on time', 'Check visitor entry register', 'Inspect campus boundary', 'Switch ON lights at 6 PM']
      : theme.key === 'support'
      ? ['Clean classrooms & corridors', 'Refill drinking water', 'Ring school period bells', 'Lock rooms after dismissal']
      : ['Check daily assigned duty', 'Update register / logbook', 'Coordinate with Principal office'];

    p.innerHTML =
      '<div class="space-y-4">' +
        '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">' + HK.esc(session.roleName || 'Staff') + ' Daily Checklist</h2>' +
          '<div class="space-y-2">' + defaults.map(function (d, i) {
            var k = 'hk_stf_chk_' + session.id + '_' + today + '_' + i;
            var checked = false; try { checked = localStorage.getItem(k) === '1'; } catch (e) {}
            return '<label class="duty-check-row' + (checked ? ' done' : '') + '"><input type="checkbox" data-schk="' + k + '"' + (checked ? ' checked' : '') + '/><span>' + d + '</span></label>';
          }).join('') + '</div>' +
          '<form id="st-tsk-form" class="flex-row" style="gap:8px;margin-top:8px;">' +
            '<input id="st-tsk-in" class="input" style="flex:1;" required placeholder="Add your own task or reminder..."/>' +
            '<button type="submit" id="st-tsk-btn" class="btn btn-primary btn-sm">Add</button>' +
          '</form>' +
          (myItems.length ? '<div class="space-y-2">' + myItems.map(function (it) {
            return '<label class="duty-check-row' + (it.done ? ' done' : '') + '"><input type="checkbox" data-itog="' + HK.esc(it.id) + '"' + (it.done ? ' checked' : '') + '/><span style="flex:1;">' + HK.esc(it.title) + '</span><button type="button" class="btn btn-danger btn-sm" data-idel="' + HK.esc(it.id) + '">×</button></label>';
          }).join('') + '</div>' : '') +
        '</section>' +
        '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">' + (theme.key === 'guard' ? 'Visitor / Gate Log & Reports' : 'Daily Work Log / Report') + '</h2>' +
          '<form id="st-log-form" class="form-grid">' +
            '<div class="field" style="grid-column:1 / -1;"><label>Entry / Issue Note</label><input id="st-log-txt" class="input" required placeholder="' + (theme.key === 'guard' ? 'e.g. Visitor Ramesh Sharma met Principal (10:15 AM)' : 'Write update or issue for office...') + '"/></div>' +
            '<div class="field"><button type="submit" id="st-log-btn" class="btn btn-gold btn-sm">Save Log</button></div>' +
          '</form>' +
          (myLogs.length ? '<div>' + myLogs.map(function (lg) {
            return '<div class="t-student-row"><div><strong>' + HK.esc(lg.text) + '</strong><div style="font-size:12px;opacity:0.7;">' + HK.fmtDate(lg.date) + '</div></div></div>';
          }).join('') + '</div>' : '<div class="empty-state">No entries yet.</div>') +
        '</section>' +
      '</div>';

    p.querySelectorAll('[data-schk]').forEach(function (cb) {
      cb.onchange = function () {
        try { localStorage.setItem(cb.getAttribute('data-schk'), cb.checked ? '1' : '0'); } catch (e) {}
        cb.parentElement.classList.toggle('done', cb.checked);
      };
    });
    document.getElementById('st-tsk-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.stTask) return;
      busyActions.stTask = true;
      db.items.unshift({ id: HK.uid('it'), staffId: session.id, title: document.getElementById('st-tsk-in').value.trim(), done: false, date: today });
      saveSlices({ items: db.items }, 'Task added!', document.getElementById('st-tsk-btn'), '…').then(function () { busyActions.stTask = false; renderGeneralStaffDuty(p); });
    };
    p.querySelectorAll('[data-itog]').forEach(function (cb) {
      cb.onchange = function () {
        var it = db.items.find(function (x) { return x.id === cb.getAttribute('data-itog'); });
        if (it) it.done = cb.checked;
        saveSlices({ items: db.items }); renderGeneralStaffDuty(p);
      };
    });
    p.querySelectorAll('[data-idel]').forEach(function (b) {
      b.onclick = function (e) { e.preventDefault(); db.items = db.items.filter(function (x) { return x.id !== b.getAttribute('data-idel'); }); saveSlices({ items: db.items }); renderGeneralStaffDuty(p); };
    });
    document.getElementById('st-log-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.stLog) return;
      busyActions.stLog = true;
      db.issues.unshift({ id: HK.uid('lg'), byId: session.id, byName: rec.name || session.name, role: session.roleName || 'Staff', date: today, text: document.getElementById('st-log-txt').value.trim(), createdAt: Date.now() });
      saveSlices({ issues: db.issues }, 'Log saved!', document.getElementById('st-log-btn'), 'Saving…').then(function () { busyActions.stLog = false; renderGeneralStaffDuty(p); });
    };
  }

  /* ── 6. Single-Month 3D Flip Calendar (Apr 2027 – Mar 2028) ── */
  function renderYearlyCalendar(p) {
    var entries = db.cal && db.cal.length ? db.cal : HK_DB.buildOptional2027Calendar();
    p.innerHTML = '<div id="user-flip-cal"></div>';
    HK.renderFlipCalendar(document.getElementById('user-flip-cal'), {
      entries: entries,
      allowDelete: false,
      initialIndex: userCalMonthIdx,
      onMonthChange: function (i) { userCalMonthIdx = i; },
    });
  }

  /* ── 7. Students (Expanding Search Bar with zero-redraw filtering + Add Student + Calendar Modal) ── */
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
        cells.push('<div class="att-cal-cell ' + cls + '"><span class="tabular-nums">' + d + '</span>' + (tag ? '<span style="font-size:8.5px;opacity:0.9;">' + tag + '</span>' : '') + '</div>');
      }

      var allTimePresent = 0;
      Object.keys(db.att || {}).forEach(function (dt) {
        if (db.att[dt] && db.att[dt].students && db.att[dt].students[stu.id] === 'P') allTimePresent++;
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
          '<div style="padding:12px 14px;border-radius:12px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;text-align:center;font-weight:700;font-size:14px;" class="tabular-nums">' +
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

  function openAddStudentModal(defaultCls, panelEl) {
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
            '<button type="submit" id="ts-save" class="btn btn-primary">Add Student</button>' +
          '</div>' +
        '</form>' +
      '</div></div>';

    document.getElementById('ts-x').onclick = function () { mr.innerHTML = ''; };
    document.getElementById('t-st-m').onclick = function (e) { if (e.target.id === 't-st-m') mr.innerHTML = ''; };
    document.getElementById('t-st-f').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.addStu) return;
      busyActions.addStu = true;
      var btn = document.getElementById('ts-save');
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
      saveSlices({ students: db.students }, 'Student added!', btn, 'Adding…').then(function () {
        busyActions.addStu = false;
        mr.innerHTML = '';
        renderStudents(panelEl);
      });
    };
  }

  function renderStudents(p) {
    var myClasses = getMyClasses();

    function updateList() {
      var wrap = document.getElementById('t-st-list');
      var cntEl = document.getElementById('t-st-cnt');
      if (!wrap) return;
      var q = stuSearch.trim().toLowerCase();
      var list = db.students.filter(function (s) {
        if (s.cls !== stuFilterCls) return false;
        if (q && (s.name + ' ' + (s.guardian || '') + ' ' + (s.phone || '')).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      if (cntEl) cntEl.textContent = list.length;
      if (!list.length) {
        wrap.innerHTML = '<div class="empty-state">No students found in ' + HK.clsLabel(stuFilterCls) + '.</div>';
        return;
      }
      wrap.innerHTML = '<div class="cards-grid">' + list.map(function (s) {
        return '<article class="person-card">' +
          '<div class="person-head">' +
            '<div class="avatar-circle" style="background:linear-gradient(135deg,#072754,#1d4ed8);">' + HK.esc(HK.initials(s.name)) + '</div>' +
            '<div style="min-width:0;flex:1;"><div style="font-weight:700;font-size:15px;" class="break-words">' + HK.esc(s.name) + '</div><div style="font-size:12px;opacity:0.72;">' + HK.clsLabel(s.cls) + (s.roll ? ' · Roll ' + HK.esc(s.roll) : '') + '</div></div>' +
          '</div>' +
          '<div>' +
            '<div class="id-detail-row"><span class="id-detail-k">Guardian</span><span class="id-detail-v">' + HK.esc(s.guardian || '—') + '</span></div>' +
            '<div class="id-detail-row"><span class="id-detail-k">Phone</span><span class="id-detail-v tabular-nums">' + HK.esc(s.phone || '—') + '</span></div>' +
            (s.address ? '<div class="id-detail-row"><span class="id-detail-k">Address</span><span class="id-detail-v">' + HK.esc(s.address) + '</span></div>' : '') +
          '</div>' +
          '<div class="flex-row" style="justify-content:space-between;margin-top:4px;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-scal="' + HK.esc(s.id) + '">' + HK.uiIcon('calendar', 14) + '<span>Calendar</span></button>' +
            (s.phone ? '<a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="' + HK.whatsappUrl(s.phone, 'Namaste from H.K. Hind Public School regarding ' + s.name) + '">WhatsApp</a>' : '') +
          '</div>' +
        '</article>';
      }).join('') + '</div>';

      wrap.querySelectorAll('[data-scal]').forEach(function (b) {
        b.onclick = function () {
          var stu = db.students.find(function (x) { return x.id === b.getAttribute('data-scal'); });
          if (stu) openStudentCalendarModal(stu);
        };
      });
    }

    p.innerHTML =
      '<section class="t-panel space-y-4">' +
        '<div class="panel-head" style="margin-bottom:0;">' +
          '<h2 class="panel-title">' + HK.clsLabel(stuFilterCls) + ' Students (<span id="t-st-cnt">0</span>)</h2>' +
          '<div class="flex-row">' +
            HK.searchExpandHtml('t-st-srch', 'Search student…', stuSearch) +
            (myClasses.length > 1 ? '<select id="st-fc" class="select" style="width:auto;min-height:40px;">' + myClasses.map(function (c) { return '<option value="' + c + '"' + (c === stuFilterCls ? ' selected' : '') + '>' + HK.clsLabel(c) + '</option>'; }).join('') + '</select>' : '') +
            '<button type="button" id="t-add-st" class="btn btn-gold btn-sm">' + HK.uiIcon('plus', 14) + '<span>Add Student</span></button>' +
          '</div>' +
        '</div>' +
        '<div id="t-st-list"></div>' +
      '</section>';

    updateList();
    HK.bindSearchExpand('t-st-srch', function (val) {
      stuSearch = val;
      updateList();
    });
    var fc = document.getElementById('st-fc'); if (fc) fc.onchange = function () { stuFilterCls = this.value; renderStudents(p); };
    document.getElementById('t-add-st').onclick = function () { openAddStudentModal(stuFilterCls, p); };
  }

  /* ── 8. Settings (Profile + Password/PIN synced everywhere + Sound toggle) ── */
  function renderSettings(p) {
    var rec = getMyRecord() || {};
    var cred = (db.auth.staff && db.auth.staff[session.id]) || {};
    var soundOn = HK.isSoundEnabled();

    p.innerHTML =
      '<div class="space-y-4">' +
        '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">Profile Details</h2>' +
          '<form id="pf-form" class="space-y-3">' +
            '<div class="form-grid">' +
              '<div class="field"><label>Full Name</label><input id="pf-nm" class="input" required value="' + HK.esc(rec.name || session.name) + '"/></div>' +
              '<div class="field"><label>Phone</label><input id="pf-ph" class="input" value="' + HK.esc(rec.phone || '') + '"/></div>' +
              '<div class="field"><label>ID Card Avatar</label><select id="pf-gd" class="select"><option value="">Auto-detect from name</option><option value="male"' + (rec.gender === 'male' ? ' selected' : '') + '>Male</option><option value="female"' + (rec.gender === 'female' ? ' selected' : '') + '>Female</option></select></div>' +
              '<div class="field"><label>Blood Group (optional)</label><input id="pf-bg" class="input" value="' + HK.esc(rec.bloodGroup || '') + '" placeholder="e.g. O+, B+"/></div>' +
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
            '<button type="submit" id="pf-save" class="btn btn-primary">Save Profile</button>' +
          '</form>' +
        '</section>' +
        '<section class="t-panel space-y-3">' +
          '<h2 class="panel-title">Change Password / PIN</h2>' +
          '<p style="margin:0;font-size:13px;opacity:0.74;">Login ID: <strong>' + HK.esc(cred.id || session.staffId) + '</strong></p>' +
          '<form id="tpw-form" class="form-grid">' +
            '<div class="field"><label>New PIN / Password</label><input id="tpw-1" type="password" minlength="4" class="input" required placeholder="4+ digits"/></div>' +
            '<div class="field"><label>Confirm PIN</label><input id="tpw-2" type="password" minlength="4" class="input" required placeholder="Re-enter PIN"/></div>' +
            '<div class="field" style="justify-content:flex-end;"><button type="submit" id="tpw-save" class="btn btn-gold">Update Password</button></div>' +
          '</form>' +
        '</section>' +
        '<section class="t-panel flex-row" style="justify-content:space-between;">' +
          '<div><strong>Bell &amp; Sound Effects</strong><div style="font-size:12.5px;opacity:0.72;">Toggle bell and confirmation chimes</div></div>' +
          '<button type="button" id="snd-tog" class="btn ' + (soundOn ? 'btn-success' : 'btn-ghost') + ' btn-sm">' + (soundOn ? 'Sound On' : 'Sound Off') + '</button>' +
        '</section>' +
      '</div>';

    document.getElementById('pf-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.pfSave) return;
      busyActions.pfSave = true;
      var btn = document.getElementById('pf-save');
      var oldRecHash = idCardHash(rec);
      var newName = document.getElementById('pf-nm').value.trim();
      var newPh = document.getElementById('pf-ph').value.trim();
      var newGd = document.getElementById('pf-gd').value;
      var newBg = document.getElementById('pf-bg').value.trim().toUpperCase();
      var slices = {};
      var updatedRec = null;
      if (session.role === 'teacher') {
        var t = db.teachers.find(function (x) { return x.id === session.id; });
        if (t) {
          t.name = newName; t.phone = newPh; t.gender = newGd; t.bloodGroup = newBg;
          t.subject = document.getElementById('pf-sb').value.trim();
          t.classes = document.getElementById('pf-cl').value.trim();
          t.qualification = document.getElementById('pf-ql').value.trim();
          slices.teachers = db.teachers;
          updatedRec = t;
        }
      } else if (session.role === 'driver') {
        var d = db.drivers.find(function (x) { return x.id === session.id; });
        if (d) { d.name = newName; d.phone = newPh; d.gender = newGd; d.bloodGroup = newBg; d.vehicle = document.getElementById('pf-vh').value.trim(); d.route = document.getElementById('pf-rt').value.trim(); slices.drivers = db.drivers; updatedRec = d; }
      } else {
        var c = db.customStaff.find(function (x) { return x.id === session.id; });
        if (c) { c.name = newName; c.phone = newPh; c.gender = newGd; c.bloodGroup = newBg; slices.customStaff = db.customStaff; updatedRec = c; }
      }
      if (updatedRec) markIdCardUpdatedIfChanged(oldRecHash, updatedRec);
      session.name = newName; HK.saveSession(session);
      saveSlices(slices, 'Profile updated!', btn, 'Saving…').then(function () {
        busyActions.pfSave = false;
        render();
      });
    };

    document.getElementById('tpw-form').onsubmit = function (e) {
      e.preventDefault();
      if (busyActions.pwSave) return;
      var p1 = document.getElementById('tpw-1').value.trim(), p2 = document.getElementById('tpw-2').value.trim();
      if (p1 !== p2) return HK.toast('PINs do not match.', 'err');
      busyActions.pwSave = true;
      var btn = document.getElementById('tpw-save');
      if (!db.auth.staff[session.id]) db.auth.staff[session.id] = { id: session.staffId };
      db.auth.staff[session.id].pin = p1;
      saveSlices({ auth: db.auth }, 'Password updated!', btn, 'Updating…').then(function () {
        busyActions.pwSave = false;
        renderSettings(p);
      });
    };

    document.getElementById('snd-tog').onclick = function () {
      HK.setSoundEnabled(!HK.isSoundEnabled());
      renderSettings(p);
    };
  }

  function render() {
    var root = document.getElementById('user-root');
    if (session) renderDashboard(root);
    else { dashboardMounted = false; renderedSessionKey = ''; cleanupKid(); renderLobby(root); }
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
      var anyBusy = Object.keys(busyActions).some(function (k) { return busyActions[k]; });
      var editing = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      if (modalOpen || anyBusy || editing) return;

      // Never rebuild the peeking-kid chalkboard while user is on the role sign-in/signup screen
      if (!session && selectedRole) return;

      if (session && dashboardMounted && renderedSessionKey === session.id) {
        // Soft in-place update without tearing down #teacher-main-tabs
        var st = HK.getClockState(db.settings);
        var rec = getMyRecord();
        var ht = document.getElementById('u-hero-title');
        if (ht) ht.textContent = st.greeting + ', ' + ((rec && rec.name) || session.name);
        var sg = document.getElementById('u-status-grid');
        if (sg) { sg.innerHTML = buildStatusGridInner(); bindStatusGridActions(); }
        if (userTab !== 'class_att' && userTab !== 'settings' && userTab !== 'diary' && userTab !== 'calendar') {
          renderActiveTabPanel();
        }
      } else {
        render();
      }
      maybeShowFirstLoginPopup();
    },
    function () {}
  );
})();
