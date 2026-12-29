/*
 * Sports Carnival — registration form. Talks to the public Apps Script deployment set in ../config.js.
 * The backend decides everything (open/closed/full, duplicates, the human check, the number format). The checks here
 * only give quick, translated help. Success is shown ONLY when the backend confirms the registration was stored.
 */
(function () {
  'use strict';
  var t = TulusI18n.t, $ = function (id) { return document.getElementById(id); };
  var api = (window.CARNIVAL_CONFIG || {}).api, DRAFT = 'tulus.carnival.draft', DONE = 'tulus.carnival.done';
  var form = $('reg-form'), EVENTS = ['carnival', 'pickleball', 'drums'], SHORT = { carnival: 'c', pickleball: 'p', drums: 'd' }, FIELDS = ['category', 'events', 'name', 'phone', 'nationality', 'robot', 'human', 'consent'];
  var challenge = null, site = '', widget = null, robotToken = '', robotLang = '', state = 'loading', states = {}, dup = [], errors = {}, note = '', sending = false, done = null, requestId = newId();

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    var h = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
  }
  function store(k, v) { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function load(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }

  // text/plain keeps this a "simple" request: Apps Script cannot answer a CORS preflight.
  function call(body, ms) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 30000);
    return fetch(api, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); }) // an HTML error or sign-in page is not JSON and lands in catch
      .then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
  }

  // ---- Cloudflare Turnstile: used when the backend gives a site key; otherwise the small sum is used
  function robotLoad() {
    if (window.turnstile) return Promise.resolve(); // so no element here may have the id "turnstile"
    return robotLoad.p = robotLoad.p || new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.onload = ok; s.onerror = function () { robotLoad.p = null; s.remove(); no(Error('blocked')); }; document.head.appendChild(s);
    });
  }
  function robot() {
    if (!site || state !== 'open') return;
    var lang = { en: 'en', id: 'id', tl: 'tl', zh: 'zh-cn' }[TulusI18n.lang()] || 'auto'; // no Burmese, Bengali or Tamil at Cloudflare: the label above is ours
    robotLoad().then(function () {
      if (widget !== null && robotLang === lang) return;
      if (widget !== null) turnstile.remove(widget);
      robotLang = lang; robotToken = '';
      widget = turnstile.render('#robot-box', { sitekey: site, action: 'carnival', language: lang, size: 'flexible', theme: 'light',
        callback: function (k) { robotToken = k; if (errors.robot) { delete errors.robot; if (note === 'check') note = ''; render(); } },
        'expired-callback': function () { robotToken = ''; },
        'error-callback': function () { robotToken = ''; errors.robot = 'robot'; render(); return true; } });
    }).catch(function () { errors.robot = 'robot'; render(); });
  }
  function robotReset() { robotToken = ''; if (widget !== null && window.turnstile) turnstile.reset(widget); }

  // ---- phone: one number box plus a country list, sent as one international number
  function digits(s) { return s.replace(/[\u1040-\u1049\u09e6-\u09ef\u0be6-\u0bef\uff10-\uff19]/g, function (c) { var n = c.charCodeAt(0), b = n >= 0xff10 ? 0xff10 : n >= 0x1040 ? 0x1040 : n >= 0x0be6 ? 0x0be6 : 0x09e6; return String(n - b); }); }
  var RULE = { 65: /^[3689]\d{7}$/, 62: /^8\d{8,11}$/, 63: /^9\d{9}$/, 95: /^9\d{7,10}$/, 91: /^[6-9]\d{9}$/, 880: /^1\d{9}$/, 94: /^7\d{8}$/, 60: /^1\d{8,9}$/, 86: /^1\d{10}$/, 66: /^[689]\d{8}$/, 84: /^[35789]\d{8}$/, 855: /^[1-9]\d{7,8}$/, 977: /^9\d{9}$/, 92: /^3\d{9}$/ };
  function phone() {
    var raw = digits(form.phone.value).replace(/[\s().\-\u2010-\u2015\u00a0]/g, '').replace(/^00/, '+'), cc = form.phoneCountry.value;
    if (!raw) return { code: 'phone' };
    if (raw.charAt(0) === '+') return /^\+[1-9]\d{7,14}$/.test(raw) ? { value: raw } : { code: 'invalid_phone' };
    if (!/^\d+$/.test(raw)) return { code: 'invalid_phone' };
    var n = raw.replace(/^0+/, '');
    if (!RULE[cc].test(n) && n.indexOf(cc) === 0) n = n.slice(cc.length).replace(/^0+/, ''); // country code typed twice
    return RULE[cc].test(n) ? { value: '+' + cc + n } : { code: 'invalid_phone' };
  }

  function category() { var c = form.querySelector('[name=category]:checked'); return c ? c.value : ''; }
  // Why an event cannot be chosen now, or ''. When the Carnival is full its online registration is closed for everyone: people walk in.
  function why(k) {
    var s = states[k] || 'soon', cat = category();
    if (k !== 'carnival' && cat === 'employer') return 'mdw';
    return s === 'open' ? '' : s;
  }
  function chosen() { return EVENTS.filter(function (k) { return $('ev-' + k).checked; }); }
  function eventName(k) { return t('reg.d.' + k); }
  function passUrl(d) { var s = (d.events || ['carnival']).map(function (k) { return SHORT[k]; }).join(''); return '?lang=' + TulusI18n.lang() + (s === 'c' ? '' : '&d=' + s) + '#' + d.reference; }
  function check() {
    var e = {}, p = phone();
    if (!category()) e.category = 'category';
    if (!chosen().length) e.events = 'events';
    if (!form.name.value.trim()) e.name = 'name';
    if (p.code) e.phone = p.code;
    if (!form.nationality.value) e.nationality = 'nationality';
    if (site) { if (!robotToken) { e.robot = 'robot'; robot(); } } else if (!form.human.value.trim()) e.human = 'human_expired';
    if (!form.consent.checked) e.consent = 'consent';
    return e;
  }
  var SHARED = { invalid_phone: 'err.invalid_phone', rate_limited: 'err.rate_limited', too_fast: 'err.too_fast' };
  function msg(code) {
    var own = 'reg.e.' + code, s = t(SHARED[code] || own).replace('{events}', dup.map(eventName).join('; '));
    return s === own ? t('err.server') : s; // an unknown code is never shown as it is
  }

  // ---- drawing
  function nationalities() {
    var N = window.CARNIVAL_NATIONALITIES, names = N.names[TulusI18n.lang()] || N.names.en, keep = form.nationality.value;
    var name = {}; N.codes.forEach(function (c, i) { name[c] = names[i]; });
    var sort; try { sort = new Intl.Collator(document.documentElement.lang).compare; } catch (e) { sort = function (a, b) { return a < b ? -1 : 1; }; }
    var sel = form.nationality; sel.textContent = '';
    sel.appendChild(new Option(t('form.choose'), ''));
    [['reg.nat.common', N.common], ['reg.nat.all', N.codes]].forEach(function (g) {
      var og = document.createElement('optgroup'); og.label = t(g[0]);
      g[1].slice().sort(function (a, b) { return sort(name[a], name[b]); }).forEach(function (c) { og.appendChild(new Option(name[c], c)); });
      sel.appendChild(og);
    });
    sel.value = keep;
  }
  function render() {
    var mode = done ? 'done' : state === 'open' ? 'form' : 'message';
    $('reg-done').hidden = mode !== 'done'; form.hidden = mode !== 'form'; var over = Date.now() > Date.parse('2027-01-10T18:00:00+08:00'), top = state !== 'open' ? state : !over && (states.carnival === 'full' || states.carnival === 'closed') ? states.carnival : ''; // the Carnival can be full while 17 January is still open
    $('reg-message').hidden = mode === 'done' || !top;
    if (mode === 'done') {
      $('done-ref').textContent = done.reference;
      $('done-events').textContent = '';
      (done.events || ['carnival']).forEach(function (k) { var li = document.createElement('li'); li.textContent = eventName(k); $('done-events').appendChild(li); });
      $('done-next').textContent = t('done.next').replace('{phone}', done.phone);
      $('done-gift').hidden = done.gift !== 'S$5 EZ-Link';
      $('done-wa').hidden = $('done-wa-help').hidden = !done.whatsapp;
      if (done.whatsapp) $('done-wa').href = 'https://wa.me/' + done.whatsapp.slice(1) + '?text=' + encodeURIComponent(t('done.wa.msg') + '\n' + done.reference + '\n' + 'https://www.tulussg.com/campaigns/sports-carnival/pass/' + passUrl(done));
      $('done-pass').href = '../pass/' + passUrl(done);
      return;
    }
    var M = { loading: ['reg.loading', ''], error: ['reg.e.load', ''], soon: ['notice.title', 'notice.p'], full: ['reg.full.title', 'reg.full.p'], closed: ['reg.closed.title', 'reg.closed.p'] }[top];
    if (M) { $('reg-message-title').textContent = t(M[0]); $('reg-message-text').textContent = M[1] && !(top === 'closed' && over) ? t(M[1]) : ''; } // walk-ins are only for the Carnival
    $('reg-retry').hidden = state !== 'error';
    $('ev-gift').hidden = !!states.carnival && states.carnival !== 'open';
    EVENTS.forEach(function (k) {
      var w = why(k), box = $('ev-' + k), note = $('ev-' + k + '-state');
      box.disabled = !!w; if (w) box.checked = false;
      note.hidden = !w; note.textContent = w ? t('reg.opt.' + w) : '';
    });
    $('robot').hidden = !site; $('sum').hidden = !!site;
    if (challenge) $('human-label').textContent = t('reg.human').replace('{a}', challenge.a).replace('{b}', challenge.b);
    FIELDS.forEach(function (f) {
      var p = $(f + '-error'), c = errors[f]; p.hidden = !c; p.textContent = c ? msg(c) : '';
      Array.prototype.forEach.call(form.querySelectorAll('[name=' + f + ']'), function (el) { if (c) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); });
    });
    $('reg-note').hidden = !note; $('reg-note').textContent = note ? (note === 'network' || note === 'server' ? t('err.' + note) : msg(note)) : '';
    $('reg-submit').disabled = sending; $('reg-submit').textContent = t(sending ? 'form.submitting' : 'reg.submit');
    $('reg-wait').hidden = !sending;
  }
  function draft() { store(DRAFT, { category: category(), events: chosen(), name: form.name.value, phone: form.phone.value, cc: form.phoneCountry.value, nationality: form.nationality.value, consent: form.consent.checked, id: requestId }); }
  function focusFirst() {
    for (var i = 0; i < FIELDS.length; i++) if (errors[FIELDS[i]]) { var el = form.querySelector('[name=' + FIELDS[i] + ']:not(:disabled)') || $(FIELDS[i]); el.focus({ preventScroll: true }); el.closest('.field,fieldset').scrollIntoView({ block: 'center' }); return; }
  }

  function status() {
    if (!api) { state = 'soon'; render(); return; }
    state = 'loading'; render();
    call({ action: 'status' }).then(function (r) {
      if (!r.ok) throw Error(r.code);
      challenge = r.challenge; site = r.turnstile || ''; state = r.state; states = r.events || {}; keep.forEach(function (k) { $('ev-' + k).checked = true; }); keep = []; $('reg-test').hidden = !r.test; render(); robot();
    }).catch(function () { state = 'error'; render(); });
  }

  function send(body, again) {
    return call(body).catch(function () {
      // No answer: it may or may not have been stored. The same requestId makes a second try safe.
      if (again) throw Error('no answer');
      return new Promise(function (r) { setTimeout(r, 2500); }).then(function () { return send(body, true); });
    });
  }
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (sending) return;
    errors = check(); note = '';
    if (Object.keys(errors).length) { note = 'check'; render(); focusFirst(); return; }
    var p = phone().value; sending = true; draft(); render();
    send({ action: 'register', events: chosen(), category: category(), name: form.name.value, phone: p, nationality: form.nationality.value, language: TulusI18n.lang(),
      consent: form.consent.checked, requestId: requestId, website: form.website.value, human: site ? { turnstile: robotToken } : { token: challenge.token, answer: form.human.value } }).then(function (r) {
      sending = false;
      if (r.ok) {
        done = { reference: r.reference, gift: r.gift, events: r.events, phone: p, whatsapp: r.whatsapp };
        store(DONE, done); store(DRAFT, null); render(); $('done-title').focus(); window.scrollTo(0, 0); return;
      }
      if (site) { robotReset(); if (r.field === 'human') { r.field = ''; r.code = 'unsure'; } } // each token works once; the widget renews itself, so ask for one more tap
      if (r.challenge) { challenge = r.challenge; form.human.value = ''; }
      if (r.code === 'full' || r.code === 'closed' || r.code === 'soon') { state = r.code; render(); $('reg-message').scrollIntoView({ block: 'center' }); return; }
      if (r.events) states = r.events;
      dup = (r.dup || []).filter(function (k) { return EVENTS.indexOf(k) !== -1; });
      if (r.field && FIELDS.indexOf(r.field) !== -1) { errors[r.field] = r.code; note = 'check'; render(); focusFirst(); return; }
      note = r.code; render();
    }).catch(function () { sending = false; if (site) robotReset(); note = navigator.onLine === false ? 'network' : 'unsure'; render(); });
  });
  form.addEventListener('input', function (e) { if (e.target.name === 'category') render(); if (errors[e.target.name]) { delete errors[e.target.name]; note = ''; render(); } draft(); });
  $('reg-retry').addEventListener('click', status);
  $('done-another').addEventListener('click', function () {
    store(DONE, null); store(DRAFT, null); done = null; errors = {}; note = ''; requestId = newId(); form.reset(); robotReset(); status(); window.scrollTo(0, 0);
  });

  TulusI18n.onChange(function () { nationalities(); render(); robot(); });
  TulusI18n.start();
  // A reload (common in WhatsApp's own browser) must not lose the answers or the result.
  done = load(DONE);
  var d = load(DRAFT), keep = [];
  if (d) {
    if (d.category) $('cat-' + d.category).checked = true;
    keep = d.events || [];
    form.name.value = d.name; form.phone.value = d.phone; form.phoneCountry.value = d.cc; form.nationality.value = d.nationality; form.consent.checked = d.consent; requestId = d.id;
  }
  if (done) render(); else status();
})();
