/*
 * TulusSG Sports Carnival — event page. Registration itself is on register/ and is switched on in config.js.
 * While the switch is off the page is exactly as written in the HTML ("Registration is not open yet").
 */
(function () {
  'use strict';
  var c = window.CARNIVAL_CONFIG || {};
  if (c.open && c.api) {
    var set = function (sel, key) { var el = document.querySelector(sel); if (el) el.setAttribute('data-i18n', key); return el; };
    set('.facts .status-pill', 'reg.status.open').className = 'status-pill status-open';
    set('[data-i18n="facts.registrationFull"]', 'reg.places');
    set('#notice-title', 'reg.title');
    set('[data-i18n="notice.p"]', 'reg.places');
    var a = document.createElement('a');
    a.className = 'btn';
    a.href = '/campaigns/sports-carnival/register/';
    a.setAttribute('data-keep-lang', '');
    a.setAttribute('data-i18n', 'reg.submit');
    var cta = document.querySelector('[data-i18n="notice.cta"]');
    cta.parentNode.insertBefore(a, cta);
    cta.classList.add('btn-outline');
  }
  TulusI18n.start();
})();
