/* Home Portal Page Script (home.html) */
(function () {
  'use strict';

  var db = HK_DB.createEmptyDB();
  var thoughtIdx = 0;
  var kidCount = 0;
  var kidTimer = null;

  var KID_MESSAGES = ['Keep Learning!', 'Great Thought!', 'Stay Curious!', 'You Rock!', 'Shine Bright!'];

  function renderBuilding(st) {
    var isClosed = st.status === 'closed';
    var isSunday = st.status === 'holiday';
    window.HK_CURRENT_SETTINGS = db.settings;

    var startT = db.settings.startTime || '08:00';
    var lockT = db.settings.lock || '15:00';

    document.getElementById('campus-heading').textContent = isSunday
      ? 'Sunday Holiday'
      : isClosed
      ? 'School Gates Closed'
      : st.status === 'half'
      ? 'School Open · Half-Day Window'
      : 'School Open & In Session';
    document.getElementById('campus-hours').textContent = isSunday ? 'Weekly Off' : startT + ' – ' + lockT;
    document.getElementById('campus-sub').textContent = isSunday
      ? 'Enjoy your Sunday'
      : isClosed
      ? 'Gates closed · Lights on 6 PM – 6 AM'
      : 'Classes running · Lights auto 6 PM – 6 AM';
  }

  function renderBlackboard(st) {
    var kicker = document.getElementById('bb-kicker');
    var hint = document.getElementById('bb-hint');
    var body = document.getElementById('bb-content');
    var dots = document.getElementById('bb-dots');
    if (st.isSunday) {
      kicker.textContent = '● Sunday Notice';
      hint.textContent = 'Rest & Recharge';
      body.innerHTML =
        '<div style="text-align:center;padding:8px 0;">' +
          '<div class="font-display" style="font-size:clamp(26px,4.5vw,38px);font-weight:700;color:#fde68a;">Sunday is a Holiday</div>' +
          '<p style="margin:8px 0 0;font-size:15px;color:rgba(236,253,245,0.92);">रविवार अवकाश है — See you Monday morning at ' + HK.esc(db.settings.startTime || '08:00') + '!</p>' +
        '</div>';
      dots.innerHTML = '';
      return;
    }

    var thoughts = HK_DB.BLACKBOARD_THOUGHTS;
    var th = thoughts[thoughtIdx % thoughts.length];
    kicker.textContent = '● Thought of the Day';
    hint.textContent = 'Tap board for cheer!';
    body.innerHTML =
      '<div class="animate-fade-up">' +
        '<p class="thought-en">“' + HK.esc(th.en) + '”</p>' +
        '<p class="thought-hi">“' + HK.esc(th.hi) + '”</p>' +
        '<div class="thought-author">— ' + HK.esc(th.author) + '</div>' +
      '</div>';
    dots.innerHTML = thoughts.map(function (_, i) {
      return '<span class="thought-dot' + (i === (thoughtIdx % thoughts.length) ? ' active' : '') + '"></span>';
    }).join('');
  }

  function triggerKid() {
    HK.playSuccess();
    kidCount++;
    var msg = KID_MESSAGES[kidCount % KID_MESSAGES.length];
    var layer = document.getElementById('kid-layer');
    layer.innerHTML =
      '<div class="kid-stage" aria-hidden="true">' +
        '<div class="kid-bubble">👍 ' + HK.esc(msg) + '</div>' +
        '<div style="position:relative;width:96px;height:112px;">' +
          '<svg viewBox="0 0 96 116" style="width:100%;height:100%;filter:drop-shadow(0 6px 10px rgba(0,0,0,0.4));">' +
            '<rect x="35" y="84" width="9" height="20" rx="4" fill="#F1C27D"/>' +
            '<rect x="33" y="99" width="14" height="8" rx="4" fill="#111827"/>' +
            '<rect x="50" y="84" width="9" height="20" rx="4" fill="#F1C27D"/>' +
            '<rect x="48" y="99" width="14" height="8" rx="4" fill="#111827"/>' +
            '<rect x="32" y="72" width="30" height="16" rx="4" fill="#072754"/>' +
            '<rect x="32" y="71" width="30" height="4" fill="#1F2937"/>' +
            '<rect x="44" y="70.5" width="6" height="5" rx="1" fill="#FBBF24"/>' +
            '<rect x="22" y="47" width="10" height="22" rx="5" fill="#fff" stroke="#CBD5E1"/>' +
            '<circle cx="27" cy="70" r="4.5" fill="#F1C27D"/>' +
            '<rect x="31" y="45" width="32" height="28" rx="6" fill="#fff" stroke="#CBD5E1" stroke-width="1.2"/>' +
            '<polygon points="47,46 43,51 47,67 51,51" fill="#072754"/>' +
            '<line x1="45" y1="53" x2="49" y2="55" stroke="#FBBF24" stroke-width="1.5"/>' +
            '<line x1="45" y1="58" x2="49" y2="60" stroke="#FBBF24" stroke-width="1.5"/>' +
            '<rect x="61" y="46" width="11" height="19" rx="5" fill="#fff" stroke="#CBD5E1" transform="rotate(-18 64 52)"/>' +
            '<circle cx="72" cy="49" r="5" fill="#F1C27D"/>' +
            '<rect x="70" y="38" width="5" height="10" rx="2.5" fill="#F1C27D"/>' +
            '<circle cx="47" cy="28" r="15" fill="#F6C892"/>' +
            '<path d="M32 26c1-12 29-14 30 0-5-5-22-5-30 0z" fill="#1E293B"/>' +
            '<circle cx="42" cy="27" r="2" fill="#0F172A"/>' +
            '<circle cx="52" cy="27" r="2" fill="#0F172A"/>' +
            '<path d="M41 33 Q47 39 53 33" stroke="#0F172A" stroke-width="2" stroke-linecap="round" fill="none"/>' +
          '</svg>' +
          '<div class="kid-crest-pocket">' + HK.logoSVG({ compact: true }) + '</div>' +
        '</div>' +
      '</div>';
    if (kidTimer) clearTimeout(kidTimer);
    kidTimer = setTimeout(function () { layer.innerHTML = ''; }, 3850);
  }

  var lastBuildSig = '';
  var lastBoardSig = '';

  function refreshAll(force) {
    var st = HK.updateClockUI(db.settings);
    var bSig = [st.status, st.phase, db.settings.startTime || '', db.settings.lock || ''].join('|');
    if (force || bSig !== lastBuildSig) {
      lastBuildSig = bSig;
      renderBuilding(st);
    }
    var bbSig = (st.isSunday ? 'sun' : 't' + thoughtIdx) + '|' + (db.settings.startTime || '');
    if (force || bbSig !== lastBoardSig) {
      lastBoardSig = bbSig;
      renderBlackboard(st);
    }
  }

  // Bind Magnetic Doors with Walkthrough Zoom — ALWAYS clear session so login is required!
  ['door-admin', 'door-user'].forEach(function (id) {
    var card = document.getElementById(id);
    if (!card) return;
    card.addEventListener('click', function (e) {
      e.preventDefault();
      if (HK.clearSession) HK.clearSession();
      var href = card.getAttribute('href');
      card.classList.add('door-open');
      setTimeout(function () { HK.navigateWithWalkthrough(href); }, 200);
    });
  });

  document.getElementById('home-blackboard').addEventListener('click', triggerKid);

  var cachedDb = HK_DB.getCachedDB();
  if (cachedDb) db = cachedDb;
  HK.renderHeader('hk-header', { settings: db.settings });
  refreshAll(true);

  setInterval(function () {
    refreshAll(false);
  }, 1000);

  setInterval(function () {
    var st = HK.getClockState(db.settings);
    if (!st.isSunday) {
      thoughtIdx = (thoughtIdx + 1) % HK_DB.BLACKBOARD_THOUGHTS.length;
      refreshAll(false);
    }
  }, 6500);

  HK_DB.subscribeDB(
    function (liveDb) {
      db = liveDb;
      HK.updateHeaderBrand(db.settings);
      refreshAll(false);
    },
    function () {}
  );
})();
