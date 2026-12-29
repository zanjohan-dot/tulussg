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
  function fit(g, text, weight, size, min, maxLines, max) { // shrink until it fits; all of the text is always shown
    var lines;
    for (; ; size -= 4) {
      g.font = weight + ' ' + size + 'px ' + FONT;
      lines = wrap(g, text, max);
      if (size <= min || (lines.length <= maxLines && lines.every(function (l) { return g.measureText(l).width <= max; }))) return { lines: lines, size: size };
    }
  }

  // o: { reference, name, title, event (optional), days: [{ date, items: [{ time, name }] }], venue: [name, address], show, logo (image, optional), test }
  // A ticket: header, who it is for, the QR code with its instruction, then one box per day and the place.
  function draw(canvas, o) {
    var g = canvas.getContext('2d'), INK = '#2C2015', TERRA = '#9A4820', SOFT = '#6F6052', TINT = '#FBF1EA', LINE = '#E9D8CB', INNER = W - PAD * 2;
    var qr = qrcode(0, 'Q'); // Q: still readable when a quarter of the code is damaged or badly printed
    qr.addData(o.reference);
    qr.make();
    var n = qr.getModuleCount(), cell = Math.floor(560 / (n + 8)), box = cell * (n + 8);
    // One pass to measure (paint = false), one to draw. Every step returns the next y.
    function text(paint, t, x, y, max, weight, size, min, lines, color, align) {
      var f = fit(g, t, weight, size, min, lines, max);
      if (paint) { g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'middle'; f.lines.forEach(function (l, i) { g.fillText(l, x, y + f.size * (0.7 + i * 1.4)); }); }
      return y + f.lines.length * f.size * 1.4;
    }
    function round(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function layout(paint) {
      var y = 40, x = PAD + (o.logo ? 178 : 0);
      if (paint && o.logo) g.drawImage(o.logo, PAD, y, 144, 150);
      var h = text(false, o.title, 0, 0, W - PAD - x, 700, 56, 32, 1) + text(false, o.event || '', 0, 0, W - PAD - x, 600, 34, 24, 2), t = y + Math.max(0, (150 - h) / 2);
      t = text(paint, o.title, x, t, W - PAD - x, 700, 56, 32, 1, INK);
      t = text(paint, o.event || '', x, t, W - PAD - x, 600, 34, 24, 2, TERRA);
      y = Math.max(y + 150, t) + 34;
      if (paint) { g.fillStyle = TERRA; g.fillRect(0, y, W, 6); }
      y += 6 + 40;
      if (o.name) y = text(paint, o.name, W / 2, y, INNER, 700, 62, 40, 2, INK, 'center') + 22;
      var left = Math.round((W - box) / 2);
      if (paint) {
        g.fillStyle = '#FFFFFF'; round(left, y, box, box, 28); g.fill(); g.strokeStyle = LINE; g.lineWidth = 3; g.stroke();
        g.fillStyle = '#000000';
        for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(left + (c + 4) * cell, y + (r + 4) * cell, cell, cell);
      }
      y += box + 22;
      y = text(paint, o.show, W / 2, y, INNER, 600, 34, 28, 3, INK, 'center') + 2;
      y = text(paint, o.reference, W / 2, y, INNER, 400, 30, 26, 1, SOFT, 'center') + 34;
      (o.days || []).forEach(function (d) {
        if (paint) { g.fillStyle = TINT; round(PAD, y, INNER, day(false, d, y) - y, 24); g.fill(); }
        y = day(paint, d, y) + 22;
      });
      y += 10;
      (o.venue || []).forEach(function (l, i) { y = text(paint, l, W / 2, y, INNER, i ? 400 : 700, i ? 32 : 36, 26, 2, i ? SOFT : INK, 'center'); });
      return y + 48;
    }
    function day(paint, d, y) { // the date once, then each activity with its time below its name
      y = text(paint, d.date, PAD + 36, y + 24, INNER - 72, 700, 32, 26, 2, TERRA) + 8;
      d.items.forEach(function (i, k) {
        if (k) { if (paint) { g.fillStyle = LINE; g.fillRect(PAD + 36, y + 10, INNER - 72, 2); } y += 22; }
        y = text(paint, i.name, PAD + 36, y, INNER - 72, 700, 42, 32, 2, INK);
        y = text(paint, i.time, PAD + 36, y, INNER - 72, 400, 36, 28, 1, INK);
      });
      return y + 22;
    }
    canvas.width = W;
    canvas.height = Math.ceil(layout(false));
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, canvas.height); // the logo is made for a white ground
    layout(true);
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
