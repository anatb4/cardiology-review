(function () {
  'use strict';
  var root = document.documentElement;
  var cfg = window.SITE || {};

  // ---- Time-of-day palette from real sunrise/sunset (SunCalc-style algorithm) ----
  var rad = Math.PI / 180, dayMs = 86400000, J1970 = 2440588, J2000 = 2451545, J0 = 0.0009, e = rad * 23.4397;
  function toDays(d) { return d.valueOf() / dayMs - 0.5 + J1970 - J2000; }
  function fromJulian(j) { return new Date((j + 0.5 - J1970) * dayMs); }
  function sunTimes(date, lat, lng) {
    var lw = rad * -lng, phi = rad * lat, d = toDays(date);
    var n = Math.round(d - J0 - lw / (2 * Math.PI));
    var ds = J0 + lw / (2 * Math.PI) + n;
    var M = rad * (357.5291 + 0.98560028 * ds);
    var C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    var L = M + C + rad * 102.9372 + Math.PI;
    var dec = Math.asin(Math.sin(e) * Math.sin(L));
    var Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    var w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
    var a = J0 + (w + lw) / (2 * Math.PI) + n;
    var Jset = J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    var Jrise = Jnoon - (Jset - Jnoon);
    return { rise: fromJulian(Jrise), set: fromJulian(Jset), noon: fromJulian(Jnoon) };
  }
  function phaseNow() {
    var now = new Date(), t = sunTimes(now, cfg.lat || 32.07, cfg.lon || 34.82), m = 60000;
    var r = t.rise.getTime(), s = t.set.getTime(), noon = t.noon.getTime(), x = now.getTime();
    if (x < r - 60 * m) return 'night';
    if (x < r - 10 * m) return 'dawn';
    if (x < r + 45 * m) return 'sunrise';
    if (x < noon - 90 * m) return 'morning';
    if (x < s - 45 * m) return 'day';
    if (x < s + 15 * m) return 'sunset';
    if (x < s + 50 * m) return 'dusk';
    if (x < s + 150 * m) return 'evening';
    return 'night';
  }
  function applyPhase() {
    var p = phaseNow();
    root.setAttribute('data-phase', p);
    var el = document.getElementById('phase');
    if (el) el.textContent = 'Palette: ' + p + ' in ' + (cfg.city || 'Ramat Gan');
  }
  applyPhase();
  setInterval(applyPhase, 5 * 60000);

  // ---- Toast + copy link ----
  var toast = document.createElement('div');
  toast.className = 'toast'; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite');
  document.body.appendChild(toast);
  function say(msg) { toast.textContent = msg; toast.classList.add('on'); setTimeout(function () { toast.classList.remove('on'); }, 1800); }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-copy]');
    if (!b) return;
    var url = new URL(b.getAttribute('data-copy'), location.href).href;
    var done = function () { say('Link copied'); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt('Copy this link:', url); });
    else prompt('Copy this link:', url);
  });

  // ---- Topic chips + search ----
  var chips = document.querySelectorAll('.chip[data-f]');
  var tchips = document.querySelectorAll('.chip[data-t]');
  var activeT = 'all';
  var search = document.getElementById('q');
  var items = document.querySelectorAll('[data-id][data-f]');
  var topics = document.querySelectorAll('details.topic');
  var count = document.getElementById('count');
  var active = 'all', hits = null, index = null;

  function apply() {
    var shown = 0;
    items.forEach(function (it) {
      var okF = active === 'all' || it.getAttribute('data-f') === active;
      var okQ = !hits || hits.has(it.getAttribute('data-id'));
      var okT = activeT === 'all' || (activeT === 'ed' ? it.getAttribute('data-ed') === '1' : it.getAttribute('data-t') === activeT);
      it.hidden = !(okF && okQ && okT);
      if (!it.hidden && !it.closest('.archive')) shown++;
    });
    topics.forEach(function (t) {
      var any = t.querySelector('[data-id]:not([hidden])');
      t.hidden = !any;
      if (hits && any) t.open = true;
    });
    document.querySelectorAll('details.archive').forEach(function (a) { if (hits && a.querySelector('[data-id]:not([hidden])')) a.open = true; });
    if (count) count.textContent = (active === 'all' && activeT === 'all' && !hits) ? '' : shown + ' paper' + (shown === 1 ? '' : 's') + ' this week match';
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      active = c.getAttribute('data-f');
      chips.forEach(function (o) { o.setAttribute('aria-pressed', o === c ? 'true' : 'false'); });
      apply();
    });
  });
  tchips.forEach(function (c) {
    c.addEventListener('click', function () {
      activeT = c.getAttribute('data-t');
      tchips.forEach(function (o) { o.setAttribute('aria-pressed', o === c ? 'true' : 'false'); });
      apply();
    });
  });
  function runSearch() {
    var q = search.value.trim().toLowerCase();
    if (!q) { hits = null; apply(); return; }
    var words = q.split(/\s+/);
    hits = new Set();
    (index || []).forEach(function (row) {
      if (words.every(function (w) { return row.x.indexOf(w) !== -1; })) hits.add(row.id);
    });
    apply();
  }
  if (search) {
    fetch(search.getAttribute('data-index')).then(function (r) { return r.json(); }).then(function (d) { index = d; if (search.value) runSearch(); });
    search.addEventListener('input', runSearch);
  }

  // ---- Forms ----
  document.querySelectorAll('[data-open]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = document.getElementById(b.getAttribute('data-open'));
      f.hidden = !f.hidden;
      b.setAttribute('aria-expanded', String(!f.hidden));
      if (!f.hidden) { var i = f.querySelector('input,textarea'); if (i) i.focus(); }
    });
  });
  var th = new URLSearchParams(location.search).get('thanks');
  if (th) {
    var n = document.getElementById('thanks');
    if (n) { n.hidden = false; n.textContent = th === 'suggest' ? 'Thank you — your suggestion was sent to the editor.' : 'Thank you — your request to subscribe was received. The editor approves new subscribers.'; n.focus(); }
  }
})();
