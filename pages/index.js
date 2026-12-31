/* Splash Screen Page Script (index.html -> home.html) */
(function () {
  'use strict';

  var st = HK.initSky();
  var onDark = st.phase === 'night';

  var slot = document.getElementById('splash-logo-slot');
  if (slot) {
    slot.innerHTML = HK.logoSVG({ animated: true, onDark: onDark });
  }

  var ed = document.getElementById('splash-edition');
  if (ed && st.isSunday) {
    ed.innerHTML = '<span>Sunday Holiday Edition</span>';
  }

  var bar = document.getElementById('splash-progress');
  if (bar) {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        bar.style.transform = 'scaleX(1)';
      });
    });
  }

  var turned = false;
  function goHome() {
    if (turned) return;
    turned = true;
    var sheet = document.getElementById('splash-sheet');
    if (sheet) sheet.classList.add('animate-page-turn');
    setTimeout(function () {
      window.location.href = './home.html';
    }, 820);
  }

  var stage = document.getElementById('splash-stage');
  if (stage) {
    stage.addEventListener('click', goHome);
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        goHome();
      }
    });
  }

  setTimeout(goHome, 5300);
})();
