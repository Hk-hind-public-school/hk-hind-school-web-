/* H.K. Hind Public School — Live Firebase Realtime Database Client (Pure JS) */
(function (global) {
  'use strict';

  var FIREBASE_RTDB_URL = 'https://hk-hind-web-default-rtdb.firebaseio.com';
  var SCHOOL_PATH = FIREBASE_RTDB_URL + '/school';
  var SCHOOL_MAPS_URL =
    'https://www.google.com/maps/search/?api=1&query=H.K.+Hind+Public+School+Vidhipur+Bisawar+Sadabad+Hathras+Uttar+Pradesh';

  var CLASSES = ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
  var EXAM_TABS = [
    { key: 'fa1', label: 'FA1' },
    { key: 'fa2', label: 'FA2' },
    { key: 'fa3', label: 'FA3' },
    { key: 'fa4', label: 'FA4' },
    { key: 'half', label: 'Half Yearly' },
    { key: 'yearly', label: 'Yearly' },
  ];

  var STANDARD_SUBJECTS = {
    Nursery: ['Hindi', 'English', 'Math'],
    LKG: ['Hindi', 'English', 'Math'],
    UKG: ['Hindi', 'English', 'Math'],
    '1': ['Hindi', 'English', 'Math', 'Computer'],
    '2': ['Hindi', 'English', 'Math', 'EVS', 'Computer', 'Sanskrit', 'GK'],
    '3': ['Hindi', 'English', 'Math', 'EVS', 'Computer', 'Sanskrit', 'GK'],
    '4': ['Hindi', 'English', 'Math', 'EVS', 'Computer', 'Sanskrit', 'GK'],
    '5': ['Hindi', 'English', 'Math', 'EVS', 'Computer', 'Sanskrit', 'GK'],
    '6': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
    '7': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
    '8': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
    '9': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
    '10': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
  };

  var BLACKBOARD_THOUGHTS = [
    {
      en: 'Education is the most powerful weapon which you can use to change the world.',
      hi: 'शिक्षा सबसे शक्तिशाली हथियार है, जिससे आप दुनिया बदल सकते हैं।',
      author: 'Nelson Mandela',
    },
    {
      en: 'Arise, awake, and stop not till the goal is reached.',
      hi: 'उठो, जागो और लक्ष्य पाने तक रुको मत।',
      author: 'Swami Vivekananda',
    },
    {
      en: 'The roots of education are bitter, but the fruit is sweet.',
      hi: 'शिक्षा की जड़ें कड़वी होती हैं, पर उसका फल मीठा होता है।',
      author: 'Aristotle',
    },
    {
      en: 'Success is the sum of small efforts repeated day in and day out.',
      hi: 'सफलता रोज़ दोहराए छोटे प्रयासों का जोड़ है।',
      author: 'Robert Collier',
    },
    {
      en: 'Learn something new every day — small steps build bright futures.',
      hi: 'हर दिन कुछ नया सीखें — छोटे कदम उज्ज्वल भविष्य बनाते हैं।',
      author: 'H.K. Hind Public School',
    },
  ];

  var ROLE_COLORS = ['#1d4ed8', '#d97706', '#0f766e', '#7c3aed', '#be123c', '#0369a1', '#4d7c0f', '#9a3412'];

  var DEFAULT_TILES = [
    'main', 'attendance', 'diary', 'students', 'teachers', 'staff',
    'fees', 'exams', 'syllabus', 'calendar', 'leave', 'notices',
  ];

  function createEmptyDB() {
    return {
      v: 3,
      session: '2027-28',
      updated: new Date().toISOString(),
      students: [],
      teachers: [],
      drivers: [],
      staffRoles: [],
      customStaff: [],
      att: {},
      stamps: {},
      exams: { fa1: [], fa2: [], fa3: [], fa4: [], half: [], yearly: [] },
      tt: [],
      holidays: [],
      cal: [],
      syl: {},
      marks: [],
      plan: [],
      rpub: {},
      vehicles: [],
      leaves: [],
      items: [],
      issues: [],
      fees: [],
      expenses: [],
      notices: [],
      diaryMeta: {},
      diarySent: {},
      diaryPhotos: {},
      auth: {
        admin: { id: 'HKADMIN', password: '', setupDone: false },
        staff: {},
      },
      settings: {
        startTime: '08:00',
        cutoff: '09:15',
        lock: '15:00',
        schoolName: 'H.K. Hind Public School',
        address: 'Vidhipur, Bisawar, Sadabad, Hathras, Uttar Pradesh',
        session: '2027-28',
        mapsUrl: SCHOOL_MAPS_URL,
        soundEnabled: true,
        dashboardTiles: DEFAULT_TILES.slice(),
      },
    };
  }

  function toArray(val) {
    if (Array.isArray(val)) return val.filter(Boolean);
    if (val && typeof val === 'object') return Object.values(val).filter(Boolean);
    return [];
  }

  function normalizeDB(raw) {
    var blank = createEmptyDB();
    if (!raw || typeof raw !== 'object') return blank;

    var sylOut = {};
    if (raw.syl && typeof raw.syl === 'object') {
      Object.keys(raw.syl).forEach(function (cls) {
        sylOut[cls] = toArray(raw.syl[cls]).map(function (subj) {
          return Object.assign({}, subj, { chapters: toArray(subj && subj.chapters) });
        });
      });
    }

    var merged = Object.assign({}, blank, raw, {
      students: toArray(raw.students),
      teachers: toArray(raw.teachers),
      drivers: toArray(raw.drivers),
      staffRoles: toArray(raw.staffRoles),
      customStaff: toArray(raw.customStaff),
      tt: toArray(raw.tt),
      holidays: toArray(raw.holidays),
      cal: toArray(raw.cal),
      marks: toArray(raw.marks),
      plan: toArray(raw.plan),
      vehicles: toArray(raw.vehicles),
      leaves: toArray(raw.leaves),
      items: toArray(raw.items),
      issues: toArray(raw.issues),
      fees: toArray(raw.fees).map(function (f) {
        return Object.assign({}, f, { pay: toArray(f && f.pay) });
      }),
      expenses: toArray(raw.expenses),
      notices: toArray(raw.notices),
      att: raw.att && typeof raw.att === 'object' ? raw.att : {},
      stamps: raw.stamps && typeof raw.stamps === 'object' ? raw.stamps : {},
      rpub: raw.rpub && typeof raw.rpub === 'object' ? raw.rpub : {},
      syl: sylOut,
      exams: {
        fa1: toArray(raw.exams && raw.exams.fa1),
        fa2: toArray(raw.exams && raw.exams.fa2),
        fa3: toArray(raw.exams && raw.exams.fa3),
        fa4: toArray(raw.exams && raw.exams.fa4),
        half: toArray(raw.exams && raw.exams.half),
        yearly: toArray(raw.exams && raw.exams.yearly),
      },
      diaryMeta: raw.diaryMeta && typeof raw.diaryMeta === 'object' ? raw.diaryMeta : {},
      diarySent: raw.diarySent && typeof raw.diarySent === 'object' ? raw.diarySent : {},
      diaryPhotos: raw.diaryPhotos && typeof raw.diaryPhotos === 'object' ? raw.diaryPhotos : {},
      auth: {
        admin: Object.assign({}, blank.auth.admin, (raw.auth && raw.auth.admin) || {}),
        staff: raw.auth && raw.auth.staff && typeof raw.auth.staff === 'object' ? raw.auth.staff : {},
      },
      settings: Object.assign({}, blank.settings, raw.settings || {}, {
        soundEnabled: raw.settings && typeof raw.settings.soundEnabled === 'boolean'
          ? raw.settings.soundEnabled
          : blank.settings.soundEnabled,
        dashboardTiles:
          raw.settings && Array.isArray(raw.settings.dashboardTiles) && raw.settings.dashboardTiles.length
            ? raw.settings.dashboardTiles.filter(function (t) { return t !== 'salary'; })
            : DEFAULT_TILES.slice(),
      }),
    });

    if (merged.settings.dashboardTiles.indexOf('main') === -1) {
      merged.settings.dashboardTiles.unshift('main');
    }
    return merged;
  }

  var CACHE_KEY = 'hk_school_cache_v2';
  var lastPayloadSig = '';
  var lastLocalWriteAt = 0;

  function stripVolatile(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    var copy = {};
    var keys = Object.keys(obj).sort();
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === 'updated') continue;
      copy[k] = obj[k];
    }
    return copy;
  }

  function computeSig(rawObj) {
    try {
      return JSON.stringify(stripVolatile(rawObj || {}));
    } catch (e) {
      return '';
    }
  }

  function getCachedDB() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!lastPayloadSig) lastPayloadSig = computeSig(parsed);
      return normalizeDB(parsed);
    } catch (e) { return null; }
  }

  function setCachedDB(rawObj, isLocal) {
    try {
      var json = JSON.stringify(rawObj || {});
      lastPayloadSig = computeSig(rawObj || {});
      if (isLocal) lastLocalWriteAt = Date.now();
      localStorage.setItem(CACHE_KEY, json);
    } catch (e) {}
  }

  function fetchDB() {
    return fetch(SCHOOL_PATH + '.json', { cache: 'no-store' })
      .then(function (res) {
        if (res.status === 401 || res.status === 403) return { db: null, status: 'permission_denied' };
        if (!res.ok) return { db: null, status: 'error' };
        return res.json().then(function (data) {
          var normalized = data ? normalizeDB(data) : createEmptyDB();
          setCachedDB(data || {}, false);
          return { db: normalized, status: 'live' };
        });
      })
      .catch(function () {
        return { db: null, status: 'offline' };
      });
  }

  function pushFullDB(db) {
    setCachedDB(db, true);
    var payload = Object.assign({}, db, { updated: new Date().toISOString() });
    return fetch(SCHOOL_PATH + '.json', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        if (res.status === 401 || res.status === 403) return 'permission_denied';
        return res.ok ? 'live' : 'error';
      })
      .catch(function () { return 'offline'; });
  }

  function patchSlices(slices, fullDbOpt) {
    if (fullDbOpt) setCachedDB(fullDbOpt, true);
    else lastLocalWriteAt = Date.now();
    var payload = Object.assign({}, slices, { updated: new Date().toISOString() });
    return fetch(SCHOOL_PATH + '.json', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        if (res.status === 401 || res.status === 403) return 'permission_denied';
        return res.ok ? 'live' : 'error';
      })
      .catch(function () { return 'offline'; });
  }

  function putPath(pathParts, value, fullDbOpt) {
    if (fullDbOpt) setCachedDB(fullDbOpt, true);
    else lastLocalWriteAt = Date.now();
    var safePath = (pathParts || []).map(encodeURIComponent).join('/');
    return fetch(SCHOOL_PATH + '/' + safePath + '.json', {
      method: value === null ? 'DELETE' : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: value === null ? undefined : JSON.stringify(value),
    })
      .then(function (res) {
        if (res.status === 401 || res.status === 403) return 'permission_denied';
        return res.ok ? 'live' : 'error';
      })
      .catch(function () { return 'offline'; });
  }

  function uploadDiaryPhoto(photo) {
    lastLocalWriteAt = Date.now();
    var url =
      SCHOOL_PATH + '/diaryPhotos/' +
      encodeURIComponent(photo.date) + '/' +
      encodeURIComponent(photo.cls) + '/' +
      encodeURIComponent(photo.id) + '.json';
    return fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(photo),
    })
      .then(function (res) {
        if (res.status === 401 || res.status === 403) return 'permission_denied';
        return res.ok ? 'live' : 'error';
      })
      .catch(function () { return 'offline'; });
  }

  function deleteDiaryPhoto(date, cls, photoId) {
    lastLocalWriteAt = Date.now();
    var url =
      SCHOOL_PATH + '/diaryPhotos/' +
      encodeURIComponent(date) + '/' +
      encodeURIComponent(cls) + '/' +
      encodeURIComponent(photoId) + '.json';
    return fetch(url, { method: 'DELETE' })
      .then(function (res) {
        if (res.status === 401 || res.status === 403) return 'permission_denied';
        return res.ok ? 'live' : 'error';
      })
      .catch(function () { return 'offline'; });
  }

  function setAtPath(obj, pathParts, value) {
    if (!pathParts.length) return;
    var cur = obj;
    for (var i = 0; i < pathParts.length - 1; i++) {
      var key = pathParts[i];
      if (!cur[key] || typeof cur[key] !== 'object' || Array.isArray(cur[key])) {
        cur[key] = {};
      }
      cur = cur[key];
    }
    var last = pathParts[pathParts.length - 1];
    if (value === null) delete cur[last];
    else cur[last] = value;
  }

  function subscribeDB(onData, onStatus) {
    if (typeof EventSource === 'undefined') {
      fetchDB().then(function (r) {
        if (r.db) onData(r.db);
        onStatus(r.status);
      });
      return function () {};
    }

    var closed = false;
    var currentRaw = {};
    var source = null;
    var timer = null;
    var emitTimer = null;

    function scheduleEmit(isInitial) {
      if (closed) return;
      var sig = computeSig(currentRaw);
      if (sig === lastPayloadSig) return;
      // Suppress immediate echo of our own optimistic write so UI never blinks
      if (!isInitial && Date.now() - lastLocalWriteAt < 1600) {
        lastPayloadSig = sig;
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(currentRaw)); } catch (e) {}
        return;
      }
      lastPayloadSig = sig;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(currentRaw)); } catch (e) {}
      if (emitTimer) clearTimeout(emitTimer);
      emitTimer = setTimeout(function () {
        if (!closed) onData(normalizeDB(currentRaw));
      }, 40);
    }

    function connect() {
      if (closed) return;
      onStatus('connecting');
      try {
        source = new EventSource(SCHOOL_PATH + '.json');
      } catch (e) {
        onStatus('offline');
        return;
      }

      source.addEventListener('open', function () {
        if (!closed) onStatus('live');
      });

      source.addEventListener('put', function (evt) {
        if (closed) return;
        try {
          var msg = JSON.parse(evt.data);
          var isInit = msg.path === '/';
          if (isInit) {
            currentRaw = msg.data && typeof msg.data === 'object' ? msg.data : {};
          } else {
            var parts = msg.path.split('/').filter(Boolean);
            setAtPath(currentRaw, parts, msg.data);
          }
          onStatus('live');
          scheduleEmit(isInit);
        } catch (e) {}
      });

      source.addEventListener('patch', function (evt) {
        if (closed) return;
        try {
          var msg = JSON.parse(evt.data);
          if (!msg.data || typeof msg.data !== 'object') return;
          var base = msg.path === '/' ? [] : msg.path.split('/').filter(Boolean);
          Object.keys(msg.data).forEach(function (k) {
            setAtPath(currentRaw, base.concat([k]), msg.data[k]);
          });
          onStatus('live');
          scheduleEmit(false);
        } catch (e) {}
      });

      source.addEventListener('cancel', function () {
        if (!closed) onStatus('permission_denied');
      });

      source.onerror = function () {
        if (closed) return;
        try { source.close(); } catch (e) {}
        timer = setTimeout(connect, 6000);
      };
    }

    connect();
    return function () {
      closed = true;
      if (timer) clearTimeout(timer);
      if (emitTimer) clearTimeout(emitTimer);
      if (source) try { source.close(); } catch (e) {}
    };
  }

  function buildOptional2027Calendar() {
    var base = [
      ['2027-04-15', 'Ram Navami', 'holiday'],
      ['2027-04-19', 'Mahavir Jayanti', 'holiday'],
      ['2027-05-17', 'Id-ul-Zuha (Bakrid)', 'holiday'],
      ['2027-05-20', 'Buddha Purnima', 'holiday'],
      ['2027-05-24', 'Summer vacation begins', 'holiday'],
      ['2027-06-16', 'Muharram', 'holiday'],
      ['2027-06-30', 'School reopens after summer vacation', 'holiday'],
      ['2027-07-24', 'School trip', 'event'],
      ['2027-08-15', 'Independence Day', 'function'],
      ['2027-08-17', 'Raksha Bandhan', 'holiday'],
      ['2027-08-25', 'Janmashtami', 'holiday'],
      ['2027-09-04', 'Ganesh Chaturthi', 'holiday'],
      ['2027-10-02', 'Gandhi Jayanti', 'holiday'],
      ['2027-10-09', 'Dussehra', 'holiday'],
      ['2027-10-29', 'Diwali', 'holiday'],
      ['2027-11-04', 'Chhath Puja', 'holiday'],
      ['2027-11-14', 'Guru Nanak Jayanti', 'holiday'],
      ['2027-11-20', 'Sports day', 'event'],
      ['2027-12-24', 'Winter vacation begins', 'holiday'],
      ['2027-12-25', 'Christmas Day', 'holiday'],
      ['2028-01-01', 'New Year', 'holiday'],
      ['2028-01-03', 'School reopens after winter vacation', 'holiday'],
      ['2028-01-15', 'Makar Sankranti', 'holiday'],
      ['2028-01-22', 'Science exhibition', 'event'],
      ['2028-01-26', 'Republic Day', 'function'],
      ['2028-01-31', 'Saraswati Puja', 'function'],
      ['2028-02-19', 'Annual day', 'function'],
      ['2028-02-23', 'Maha Shivaratri', 'holiday'],
      ['2028-02-27', 'Eid-ul-Fitr', 'holiday'],
      ['2028-03-11', 'Holi', 'holiday'],
    ];

    var entries = base.map(function (b, idx) {
      return { id: 'cd_' + (idx + 1), date: b[0], name: b[1], type: b[2] };
    });

    var holidaySet = {};
    entries.forEach(function (e) { if (e.type === 'holiday') holidaySet[e.date] = true; });

    function addDays(iso, n) {
      var p = iso.split('-').map(Number);
      var d = new Date(p[0], p[1] - 1, p[2]);
      d.setDate(d.getDate() + n);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function addSpan(start, days, name) {
      var cur = start, n = 0, guard = 0;
      while (n < days && guard < 40) {
        guard++;
        var p = cur.split('-').map(Number);
        var dt = new Date(p[0], p[1] - 1, p[2]);
        if (dt.getDay() !== 0 && !holidaySet[cur]) {
          entries.push({ id: 'cd_ex_' + n + '_' + start, date: cur, name: name, type: 'exam' });
          n++;
        }
        cur = addDays(cur, 1);
      }
    }

    addSpan('2027-07-12', 5, 'FA1 Exam');
    addSpan('2027-09-06', 5, 'FA2 Exam');
    addSpan('2027-12-06', 6, 'Half Yearly Exam');
    addSpan('2028-01-10', 5, 'FA3 Exam');
    addSpan('2028-02-07', 5, 'FA4 Exam');
    addSpan('2028-03-06', 10, 'Yearly Exam');
    return entries;
  }

  global.HK_DB = {
    FIREBASE_RTDB_URL: FIREBASE_RTDB_URL,
    SCHOOL_MAPS_URL: SCHOOL_MAPS_URL,
    CLASSES: CLASSES,
    EXAM_TABS: EXAM_TABS,
    STANDARD_SUBJECTS: STANDARD_SUBJECTS,
    BLACKBOARD_THOUGHTS: BLACKBOARD_THOUGHTS,
    ROLE_COLORS: ROLE_COLORS,
    createEmptyDB: createEmptyDB,
    normalizeDB: normalizeDB,
    getCachedDB: getCachedDB,
    setCachedDB: setCachedDB,
    fetchDB: fetchDB,
    pushFullDB: pushFullDB,
    patchSlices: patchSlices,
    putPath: putPath,
    uploadDiaryPhoto: uploadDiaryPhoto,
    deleteDiaryPhoto: deleteDiaryPhoto,
    subscribeDB: subscribeDB,
    buildOptional2027Calendar: buildOptional2027Calendar,
  };
})(window);
