/*
 * Sports Carnival — admission pass. The reference is after "#", so it is not sent to the web host. The QR code is
 * drawn on the phone at once; only the name comes from the backend, and the pass still works if that fails.
 */
(function () {
  'use strict';
  var t = TulusI18n.t, $ = function (id) { return document.getElementById(id); };
  var api = (window.CARNIVAL_CONFIG || {}).api, ref, name, note, run = 0;
  // Which events the pass is for: from the link at once ("d=cpd"), then from the backend, which knows about cancellations.
  var LETTER = { c: 'carnival', p: 'pickleball', d: 'drums' }, TIME = { carnival: '9:00 AM – 6:00 PM', pickleball: '10:00 AM – 11:30 AM', drums: '11:30 AM – 12:30 PM' }, events = ['carnival'];
  function fromLink() { var m = /[?&]d=([cpd]{1,3})(?:&|$)/.exec(location.search); return m ? m[1].split('').map(function (x) { return LETTER[x]; }) : ['carnival']; }
  var logo = new Image();
  function paint() {
    var me = ++run;
    $('pass-note').hidden = !note; $('pass-note').textContent = note ? t(note) : '';
    $('pass-view').hidden = !ref || note === 'pass.missing';
    if (!ref || note === 'pass.missing') return;
    var o = { reference: ref, name: name, title: t('pass.title'), event: events.length > 1 ? 'TulusSG' : events[0] === 'carnival' ? t('hero.title') : t('pass.t.' + events[0]), show: t('pass.show'), logo: logo.naturalWidth ? logo : null,
      lines: (events.length === 1 && events[0] === 'carnival' ? [t('facts.dateFull'), TIME.carnival] : [].concat.apply([], events.map(function (k) { return [t('reg.d.' + k), TIME[k]]; }))).concat(['Old Kallang Airport (OKA)', '9 Kallang Airport Way, Singapore 397750']) };
    TulusPass.ready([name, o.title, o.show].concat(o.lines).join(' ')).then(function () {
      if (me !== run) return;
      TulusPass.draw($('pass-canvas'), o);
      $('pass-canvas').setAttribute('aria-label', [o.title, name, ref].concat(o.lines).join(', '));
    });
  }
  function open() {
    ref = decodeURIComponent(location.hash.slice(1)).trim().toUpperCase(); name = ''; note = ''; events = fromLink();
    if (!/^TSC[A-F0-9]{12}$/.test(ref)) { ref = ''; note = 'pass.missing'; paint(); return; }
    paint();
    if (!api) { note = 'pass.offline'; paint(); return; }
    fetch(api, { method: 'POST', body: JSON.stringify({ action: 'pass', reference: ref }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (r.ok) { name = r.name; if (r.events && r.events.length) events = r.events; } else note = r.code === 'not_found' ? 'pass.missing' : 'pass.offline'; paint(); })
      .catch(function () { note = 'pass.offline'; paint(); });
  }
  $('pass-save').addEventListener('click', function () {
    var c = $('pass-canvas');
    c.toBlob(function (b) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'TulusSG-' + ref + '.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
    }, 'image/png');
  });
  logo.onload = paint; logo.src = '/campaigns/shared/tulussg-logo-192.png';
  window.addEventListener('hashchange', open);
  TulusI18n.onChange(paint);
  TulusI18n.start();
  open();
})();
