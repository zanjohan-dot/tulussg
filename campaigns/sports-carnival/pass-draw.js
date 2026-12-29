/*
 * Draws the admission pass on a canvas. Used by pass/ on the website and, copied by its build, by the staff console.
 * Needs qrcode.js. The QR code holds only the registration reference: no name, no phone number.
 */
(function () {
  'use strict';
  var FONT = '"Plus Jakarta Sans","Noto Sans Myanmar","Noto Sans Bengali","Noto Sans Tamil","Noto Sans SC",system-ui,sans-serif';
  var W = 1080, PAD = 72;

  function pieces(text) { // units a line may be broken between; never inside a visible letter
    if (window.Intl && Intl.Segmenter) return Array.from(new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text), function (s) { return s.segment; });
    return text.split(/(\s+)/);
  }
  function letters(text) {
    if (window.Intl && Intl.Segmenter) return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), function (s) { return s.segment; });
    return [text]; // very old browser: keep the word whole (the font shrinks instead)
  }
  function wrap(g, text, max) {
    var lines = [], line = '';
    pieces(text).forEach(function (p) {
      if (g.measureText(line + p).width <= max) { line += p; return; }
      if (line.trim()) { lines.push(line.trim()); line = ''; }
      if (g.measureText(p).width <= max) { line = p.replace(/^\s+/, ''); return; }
      letters(p).forEach(function (ch) {
        if (line && g.measureText(line + ch).width > max) { lines.push(line); line = ''; }
        line += ch;
      });
    });
    if (line.trim()) lines.push(line.trim());
    return lines;
  }
  function fit(g, text, weight, size, min, maxLines) { // shrink until it fits; all of the text is always shown
    var lines;
    for (; ; size -= 4) {
      g.font = weight + ' ' + size + 'px ' + FONT;
      lines = wrap(g, text, W - PAD * 2);
      if (size <= min || (lines.length <= maxLines && lines.every(function (l) { return g.measureText(l).width <= W - PAD * 2; }))) return { lines: lines, size: size };
    }
  }

  // o: { reference, name, title, event, lines: [date, time, venue…], show, logo (image, optional), test }
  function draw(canvas, o) {
    var g = canvas.getContext('2d');
    var qr = qrcode(0, 'Q'); // Q: still readable when a quarter of the code is damaged or badly printed
    qr.addData(o.reference);
    qr.make();
    var blocks = [];
    function add(text, weight, size, min, max, color, gap) { if (text) { var f = fit(g, text, weight, size, min, max); blocks.push({ f: f, weight: weight, color: color, gap: gap }); } }
    add(o.name, 700, 64, 40, 2, '#2C2015', 26);
    add(o.reference, 700, 50, 40, 1, '#9A4820', 34);
    (o.lines || []).forEach(function (l) { add(l, 600, 38, 30, 2, '#2C2015', 12); });
    add(o.show, 400, 32, 28, 3, '#6F6052', 20);
    var n = qr.getModuleCount(), cell = Math.floor(640 / (n + 8)), box = cell * (n + 8), head = 230;
    var bodyH = blocks.reduce(function (h, b) { return h + b.f.lines.length * b.f.size * 1.4 + b.gap; }, 0);
    canvas.width = W;
    canvas.height = Math.ceil(head + 30 + box + 10 + bodyH + 60);

    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, canvas.height);
    g.fillStyle = '#9A4820'; g.fillRect(0, head - 8, W, 8); // the logo is made for a white ground: no box, only a line below
    var x = PAD;
    if (o.logo) { g.drawImage(o.logo, PAD, 26, 163, 170); x = PAD + 195; }
    g.textAlign = 'left'; g.textBaseline = 'middle';
    [[o.event, 700, 48, 86, '#2C2015'], [o.title, 600, 36, 146, '#9A4820']].forEach(function (r) {
      var s = r[2]; do { g.font = r[1] + ' ' + s + 'px ' + FONT; s -= 2; } while (g.measureText(r[0]).width > W - PAD - x && s > 18);
      g.fillStyle = r[4]; g.fillText(r[0], x, r[3]);
    });
    var left = Math.round((W - box) / 2), top = head + 30;
    g.fillStyle = '#000000';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(left + (c + 4) * cell, top + (r + 4) * cell, cell, cell);
    var y = top + box + 10;
    g.textAlign = 'center';
    blocks.forEach(function (b) {
      g.fillStyle = b.color; g.font = b.weight + ' ' + b.f.size + 'px ' + FONT;
      b.f.lines.forEach(function (l) { g.fillText(l, W / 2, y + b.f.size * 0.7); y += b.f.size * 1.4; });
      y += b.gap;
    });
    if (o.test) { g.fillStyle = '#A3261A'; g.font = '700 40px ' + FONT; g.textAlign = 'right'; g.fillText('TEST', W - PAD, 36); }
    return canvas;
  }
  // Canvas text does not wait for web fonts by itself.
  function ready(text) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var all = Promise.all(['400', '600', '700'].map(function (w) { return document.fonts.load(w + ' 40px ' + FONT, text); })).catch(function () {});
    return Promise.race([all, new Promise(function (r) { setTimeout(r, 4000); })]);
  }
  window.TulusPass = { draw: draw, ready: ready };
})();
