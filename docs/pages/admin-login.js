/* Principal Blackboard Login Script (admin-login.html -> admin.html) */
(function () {
  'use strict';

  var db = HK_DB.createEmptyDB();
  var dbLoaded = false;

  document.getElementById('login-crest-pin').innerHTML = HK.logoSVG({ compact: true });
  HK.renderHeader('hk-header', { settings: db.settings });
  setInterval(function () { HK.updateClockUI(db.settings); }, 1000);

  // If already logged in as admin, offer quick redirect
  var existing = HK.getSession();
  if (existing && existing.role === 'admin') {
    window.location.replace('./admin.html');
    return;
  }

  function updateSoundBtn() {
    var on = HK.isSoundEnabled();
    document.getElementById('chalk-sound-btn').textContent = on ? '🔊 Chalk Sound On' : '🔇 Chalk Sound Off';
  }
  updateSoundBtn();
  document.getElementById('chalk-sound-btn').addEventListener('click', function () {
    HK.setSoundEnabled(!HK.isSoundEnabled());
    updateSoundBtn();
  });

  function isSetupDone() {
    return !!(db.auth && db.auth.admin && db.auth.admin.setupDone && db.auth.admin.password);
  }

  function syncFormMode() {
    var setup = isSetupDone();
    document.getElementById('login-kicker').textContent = setup ? '🛡️ Principal Office' : '🛡️ First-Time Principal Setup';
    document.getElementById('login-heading').textContent = setup ? 'Admin Sign In' : 'Set Principal Login';
    document.getElementById('login-sub').textContent = setup
      ? 'Write your credentials on the board to enter.'
      : 'Create your Admin ID and password (synced to all devices).';
    document.getElementById('confirm-wrap').classList.toggle('hidden', setup);
    document.getElementById('login-submit-btn').textContent = setup ? 'Enter Principal Office →' : 'Save Login & Enter →';
  }

  function pulseChalk(field) {
    HK.playChalk();
    var ind = document.getElementById('chalk-ind-' + field);
    if (ind) ind.classList.remove('hidden');
    var tray = document.getElementById('tray-chalk');
    if (tray) {
      tray.classList.remove('animate-chalk-write');
      void tray.offsetWidth;
      tray.classList.add('animate-chalk-write');
    }
  }

  var uInput = document.getElementById('admin-user');
  var pInput = document.getElementById('admin-pass');
  var cInput = document.getElementById('admin-confirm');

  uInput.addEventListener('input', function () { pulseChalk('user'); });
  pInput.addEventListener('input', function () { pulseChalk('pass'); });
  cInput.addEventListener('input', function () { HK.playChalk(); });
  uInput.addEventListener('focus', function () { document.getElementById('chalk-ind-user').classList.remove('hidden'); });
  uInput.addEventListener('blur', function () { document.getElementById('chalk-ind-user').classList.add('hidden'); });
  pInput.addEventListener('focus', function () { document.getElementById('chalk-ind-pass').classList.remove('hidden'); });
  pInput.addEventListener('blur', function () { document.getElementById('chalk-ind-pass').classList.add('hidden'); });

  document.getElementById('toggle-pw-btn').addEventListener('click', function () {
    var show = pInput.type === 'password';
    pInput.type = show ? 'text' : 'password';
    cInput.type = show ? 'text' : 'password';
    this.textContent = show ? 'Hide' : 'Show';
  });

  function showErr(msg) {
    var box = document.getElementById('login-error');
    box.textContent = msg;
    box.classList.remove('hidden');
  }

  document.getElementById('admin-login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    document.getElementById('login-error').classList.add('hidden');

    if (!dbLoaded) {
      showErr('Connecting to Firebase… please wait 1 second and try again.');
      return;
    }

    var idClean = uInput.value.trim().toUpperCase();
    var pwClean = pInput.value.trim();
    var remember = document.getElementById('admin-remember').checked;

    if (!isSetupDone()) {
      if (idClean.length < 3) return showErr('Enter an Admin ID (at least 3 characters).');
      if (pwClean.length < 4) return showErr('Create a password (at least 4 characters).');
      if (pwClean !== cInput.value.trim()) return showErr('Passwords do not match.');
      db.auth.admin = { id: idClean, password: pwClean, setupDone: true };
      HK_DB.patchSlices({ auth: db.auth }).then(function (status) {
        if (status === 'live') {
          HK.saveSession({ role: 'admin', id: idClean, name: 'Principal' }, remember);
          HK.playSuccess();
          HK.navigateWithWalkthrough('./admin.html');
        } else {
          showErr('Could not save to Firebase (' + status + '). Check internet connection.');
        }
      });
      return;
    }

    var expectedId = String(db.auth.admin.id || '').trim().toUpperCase();
    if (idClean !== expectedId || pwClean !== db.auth.admin.password) {
      return showErr('Incorrect username or password. Please try again.');
    }

    HK.saveSession({ role: 'admin', id: expectedId, name: 'Principal' }, remember);
    HK.playSuccess();
    HK.navigateWithWalkthrough('./admin.html');
  });

  // Load latest DB from Firebase RTDB
  HK_DB.fetchDB().then(function (res) {
    if (res.db) {
      db = res.db;
      dbLoaded = true;
      HK.renderHeader('hk-header', { settings: db.settings });
      syncFormMode();
    } else {
      showErr('Firebase connection failed (' + res.status + '). Check your internet.');
    }
    HK.setSyncBadge(res.status);
  });

  HK_DB.subscribeDB(
    function (liveDb) {
      db = liveDb;
      dbLoaded = true;
      syncFormMode();
    },
    function (status) { HK.setSyncBadge(status); }
  );
})();
