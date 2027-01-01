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
    var isOpen = st.status === 'open' || st.status === 'half';
    var isNight = st.phase === 'night' && !isSunday;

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
      ? 'Opens tomorrow morning'
      : 'Classes running';

    var winFill = isOpen ? '#fde68a' : isSunday ? '#e2e8f0' : isNight ? '#1e293b' : '#cbd5e1';
    var doorLeftW = isOpen ? 10 : 27;
    var doorRightX = isOpen ? 297 : 280;
    var gateScale = isOpen ? '0.22' : '1';

    var placard = '';
    if (isClosed || isSunday) {
      placard =
        '<g>' +
          '<rect x="230" y="183" width="100" height="22" rx="5" fill="' + (isSunday ? '#15803d' : '#b91c1c') + '" stroke="#fff" stroke-width="1.5"/>' +
          '<text x="280" y="197.5" text-anchor="middle" font-size="8.8" font-weight="800" fill="#fff" letter-spacing="0.8">' + (isSunday ? 'SUNDAY HOLIDAY' : 'CLOSED') + '</text>' +
        '</g>';
    }

    var windows = [134, 174, 360, 400].map(function (x) {
      return (
        '<rect x="' + x + '" y="114" width="26" height="24" rx="3" fill="' + winFill + '" stroke="#072754" stroke-width="1.5"/>' +
        '<line x1="' + (x + 13) + '" y1="114" x2="' + (x + 13) + '" y2="138" stroke="#072754" stroke-width="1" opacity="0.6"/>' +
        '<rect x="' + x + '" y="148" width="26" height="24" rx="3" fill="' + winFill + '" stroke="#072754" stroke-width="1.5"/>' +
        '<line x1="' + (x + 13) + '" y1="148" x2="' + (x + 13) + '" y2="172" stroke="#072754" stroke-width="1" opacity="0.6"/>'
      );
    }).join('');

    document.getElementById('building-svg-wrap').innerHTML =
      '<svg viewBox="0 0 560 225" style="width:100%;height:auto;display:block;" role="img" aria-label="H.K. Hind Public School building">' +
        '<rect x="0" y="186" width="560" height="39" rx="10" fill="' + (isNight ? '#15312c' : isSunday ? '#bbf7d0' : '#dcfce7') + '"/>' +
        '<polygon points="232,186 328,186 355,225 205,225" fill="' + (isNight ? '#334155' : '#e2e8f0') + '"/>' +
        '<line x1="76" y1="78" x2="76" y2="188" stroke="' + (isNight ? '#94a3b8' : '#475569') + '" stroke-width="3.5" stroke-linecap="round"/>' +
        '<circle cx="76" cy="76" r="4" fill="#f39c12"/>' +
        '<g class="' + (isOpen ? 'animate-flag' : '') + '">' +
          '<rect x="78" y="81" width="42" height="9" fill="#FF9933"/>' +
          '<rect x="78" y="90" width="42" height="9" fill="#FFFFFF"/>' +
          '<circle cx="99" cy="94.5" r="2.8" fill="none" stroke="#072754" stroke-width="1.2"/>' +
          '<rect x="78" y="99" width="42" height="9" fill="#138808"/>' +
        '</g>' +
        '<rect x="478" y="156" width="12" height="32" rx="3" fill="#7c4d24"/>' +
        '<circle cx="484" cy="140" r="24" fill="' + (isNight ? '#14532d' : '#16a34a') + '"/>' +
        '<circle cx="470" cy="148" r="16" fill="' + (isNight ? '#166534' : '#22c55e') + '"/>' +
        '<circle cx="498" cy="148" r="16" fill="' + (isNight ? '#166534' : '#15803d') + '"/>' +
        '<rect x="34" y="160" width="10" height="28" rx="3" fill="#7c4d24"/>' +
        '<circle cx="39" cy="146" r="20" fill="' + (isNight ? '#14532d' : '#22c55e') + '"/>' +
        '<rect x="118" y="96" width="324" height="92" rx="4" fill="' + (isNight ? '#1e293b' : '#fffaf0') + '" stroke="' + (isNight ? '#475569' : '#cbd5e1') + '" stroke-width="2"/>' +
        '<rect x="110" y="86" width="340" height="14" rx="4" fill="#072754"/>' +
        '<rect x="110" y="98" width="340" height="3" fill="#f39c12"/>' +
        '<rect x="212" y="50" width="136" height="138" rx="4" fill="' + (isNight ? '#1e3a5f' : '#ffffff') + '" stroke="' + (isNight ? '#475569' : '#cbd5e1') + '" stroke-width="2"/>' +
        '<polygon points="200,52 280,18 360,52" fill="#072754"/>' +
        '<line x1="205" y1="52" x2="355" y2="52" stroke="#f39c12" stroke-width="3.5"/>' +
        '<circle cx="280" cy="74" r="13" fill="#fff" stroke="#072754" stroke-width="2.2"/>' +
        '<line x1="280" y1="74" x2="280" y2="66" stroke="#072754" stroke-width="2" stroke-linecap="round"/>' +
        '<line x1="280" y1="74" x2="' + (isClosed ? 280 : 287) + '" y2="' + (isClosed ? 82 : 74) + '" stroke="#f39c12" stroke-width="2" stroke-linecap="round"/>' +
        '<rect x="224" y="94" width="112" height="18" rx="3" fill="#072754"/>' +
        '<text x="280" y="106.5" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff" letter-spacing="0.8">H.K. HIND SCHOOL</text>' +
        windows +
        '<rect x="252" y="132" width="56" height="56" rx="4" fill="#041938"/>' +
        (isOpen ? '<rect x="263" y="133" width="34" height="54" fill="#fef3c7" opacity="0.88"/>' : '') +
        '<rect x="253" y="133" width="' + doorLeftW + '" height="54" rx="1" fill="#8b5a2b" stroke="#5e3b1b" style="transition:width 0.7s ease;"/>' +
        '<rect x="' + doorRightX + '" y="133" width="' + doorLeftW + '" height="54" rx="1" fill="#8b5a2b" stroke="#5e3b1b" style="transition:all 0.7s ease;"/>' +
        '<rect x="198" y="176" width="12" height="32" rx="2" fill="#072754"/>' +
        '<rect x="350" y="176" width="12" height="32" rx="2" fill="#072754"/>' +
        '<g style="transform:scaleX(' + gateScale + ');transform-origin:210px 194px;transition:transform 0.8s ease;">' +
          '<rect x="210" y="182" width="70" height="24" fill="none" stroke="#1e293b" stroke-width="2.4"/>' +
          '<line x1="224" y1="182" x2="224" y2="206" stroke="#1e293b" stroke-width="2"/>' +
          '<line x1="238" y1="182" x2="238" y2="206" stroke="#1e293b" stroke-width="2"/>' +
          '<line x1="252" y1="182" x2="252" y2="206" stroke="#1e293b" stroke-width="2"/>' +
          '<line x1="266" y1="182" x2="266" y2="206" stroke="#1e293b" stroke-width="2"/>' +
        '</g>' +
        '<g style="transform:scaleX(' + gateScale + ');transform-origin:350px 194px;transition:transform 0.8s ease;">' +
          '<rect x="280" y="182" width="70" height="24" fill="none" stroke="#1e293b" stroke-width="2.4"/>' +
          '<line x1="294" y1="182" x2="294" y2="206" stroke="#1e293b" stroke-width="2"/>' +
          '<line x1="308" y1="182" x2="308" y2="206" stroke="#1e293b" stroke-width="2"/>' +
          '<line x1="322" y1="182" x2="322" y2="206" stroke="#1e293b" stroke-width="2"/>' +
          '<line x1="336" y1="182" x2="336" y2="206" stroke="#1e293b" stroke-width="2"/>' +
        '</g>' +
        placard +
      '</svg>';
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

  // Bind Magnetic Doors with Walkthrough Zoom to separate HTML pages
  ['door-admin', 'door-user'].forEach(function (id) {
    var card = document.getElementById(id);
    if (!card) return;
    card.addEventListener('click', function (e) {
      e.preventDefault();
      if (id === 'door-admin' && HK.clearAdminSession) HK.clearAdminSession();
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
