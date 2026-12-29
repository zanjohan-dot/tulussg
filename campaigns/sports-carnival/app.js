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
    var facts = set('[data-i18n="facts.registrationFull"]', 'reg.d.carnival.m'); facts.style.whiteSpace = 'pre-line';
    set('#notice-title', 'reg.title');
    var places = set('[data-i18n="notice.p"]', 'reg.places'), walk = document.createElement('p');
    walk.setAttribute('data-i18n', 'reg.walk');
    places.parentNode.insertBefore(walk, places.nextSibling);
    var a = document.createElement('a');
    a.className = 'btn';
    a.href = '/campaigns/sports-carnival/register/';
    a.setAttribute('data-keep-lang', '');
    a.setAttribute('data-i18n', 'reg.submit');
    var cta = document.querySelector('[data-i18n="notice.cta"]');
    cta.parentNode.insertBefore(a, cta);
    cta.classList.add('btn-outline');
    // Full or closed: say so here too, and that people can walk in. If the answer does not come, the page stays as it is.
    if (window.fetch) fetch(c.api, { method: 'POST', body: '{"action":"status"}', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit' })
      .then(function (r) { return r.json(); }).then(function (r) {
        var s = r.ok && r.events && r.events.carnival;
        if (s !== 'full' && s !== 'closed') return;
        set('.facts .status-pill', 'reg.opt.' + s).className = 'status-pill status-open';
        facts.setAttribute('data-i18n', 'reg.walk');
        set('#notice-title', 'reg.' + s + '.title');
        places.setAttribute('data-i18n', 'reg.' + s + '.p');
        walk.hidden = true;
        if (r.state === 'open') a.setAttribute('data-i18n', 'reg.head'); // 17 January can still be booked
        else { a.hidden = true; a.style.display = 'none'; }
        [].forEach.call(document.querySelectorAll('.facts [data-i18n],.notice [data-i18n]'), function (el) { el.textContent = TulusI18n.t(el.getAttribute('data-i18n')); });
      }).catch(function () {});
  }
  TulusI18n.start();
})();
