/* 河床剖面：从画面底部一直铺到页尾，砂砾、粗砂、粉砂、黏土一层层往下。只在尺寸变时画一次 */
(function (g) {
  var PEB = [[104, 116, 122], [138, 132, 116], [122, 98, 72], [72, 88, 97], [168, 164, 150], [92, 100, 96]];
  g.WQ.drawGround = function (cv, W, H, cut) {
    var k = Math.min(g.devicePixelRatio || 1, 2, Math.sqrt(9e6 / (W * H))); cv.width = Math.round(W * k); cv.height = Math.round(H * k); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    var c = cv.getContext('2d'), s = 7, PAD = 30; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    function wave(x, a, p) { return a * (Math.sin(x * .0052 + p) + .55 * Math.sin(x * .0131 + p * 2.3) + .28 * Math.sin(x * .031 + p * 4.1)); }
    function edge(x) { return PAD + 6 + wave(x, 4, 1.2); }
    var rest = H - cut, L = [[0, [35, 38, 36], [40, 39, 33]], [cut + rest * .10, [66, 55, 38], [56, 47, 35]], [cut + rest * .42, [47, 45, 40], [40, 41, 39]], [cut + rest * .70, [33, 44, 48], [22, 31, 35]]];
    /* 剖面上沿先压一道暗影，接住水里的河床 */
    var sh = c.createLinearGradient(0, 0, 0, PAD + 12); sh.addColorStop(0, 'rgba(8,16,18,0)'); sh.addColorStop(1, 'rgba(8,16,18,.62)'); c.fillStyle = sh; c.fillRect(0, 0, W, PAD + 12);
    L.forEach(function (l, i) {
      var y1 = i + 1 < L.length ? L[i + 1][0] : H, f = i ? function (x) { return l[0] + wave(x, 11, i * 2.1); } : edge; c.save(); c.beginPath(); c.moveTo(0, H); for (var x = 0; x <= W + 8; x += 8) c.lineTo(x, f(x)); c.lineTo(W, H); c.closePath(); c.clip();
      var gr = c.createLinearGradient(0, l[0], 0, y1); gr.addColorStop(0, 'rgb(' + l[1] + ')'); gr.addColorStop(1, 'rgb(' + l[2] + ')'); c.fillStyle = gr; c.fillRect(0, l[0] - 40, W, H - l[0] + 40);
      /* 层里的水平纹理 */
      for (var n = 0, m = (y1 - l[0]) * W / 9000; n < m; n++) { var y = l[0] + 14 + (y1 - l[0]) * rnd(), x0 = rnd() * W - 60, len = 40 + rnd() * rnd() * 260, h = .8 + rnd() * 2.6, p = rnd() * 6; c.fillStyle = rnd() < .5 ? 'rgba(255,238,205,' + (.018 + rnd() * .03) + ')' : 'rgba(0,0,0,' + (.05 + rnd() * .10) + ')'; c.beginPath(); for (x = 0; x <= 12; x++) c.lineTo(x0 + len * x / 12, y + wave(x0 + len * x / 12, 5, p) - h * Math.sin(x / 12 * Math.PI)); for (x = 12; x >= 0; x--) c.lineTo(x0 + len * x / 12, y + wave(x0 + len * x / 12, 5, p) + h * Math.sin(x / 12 * Math.PI)); c.fill(); }
      if (i) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 5; c.beginPath(); for (x = 0; x <= W + 8; x += 8) c.lineTo(x, f(x)); c.stroke(); }
      c.restore();
    });
    /* 颗粒：上粗下细 */
    var N = Math.min(42000, W * H / 60); for (var i = 0; i < N; i++) { var x = rnd() * W, y = PAD + 14 + rnd() * (H - PAD - 14), d = clamp(1 - (y - cut) / rest, 0, 1), r = .35 + rnd() * rnd() * (d > .9 ? 1.9 : d > .55 ? 1.35 : .7); c.fillStyle = rnd() < .55 ? 'rgba(0,0,0,.26)' : 'rgba(235,220,190,' + (.05 + rnd() * .11) + ')'; c.fillRect(x, y, r * 2, r * 1.6); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function stone(x, y, r, b) {
      var q = PEB[Math.floor(rnd() * PEB.length)], a = (rnd() - .5) * .7, f = .58 + rnd() * .22, m = function (z) { return 'rgb(' + q.map(function (v) { return Math.round(Math.min(255, v * z * b)); }) + ')'; }; c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(1, r * f * .22, r * 1.06, r * f * 1.08, 0, 0, 7); c.fill();
      var gd = c.createRadialGradient(-r * .25, -r * f * .75, r * .08, 0, 0, r * 1.05); gd.addColorStop(0, m(1.25)); gd.addColorStop(.5, m(.82)); gd.addColorStop(1, m(.36)); c.fillStyle = gd; c.beginPath(); for (var t = 0, w1 = rnd() * 6; t < 6.29; t += .22) { var rr = 1 + .055 * Math.sin(t * 2 + w1) + .035 * Math.sin(t * 3 + w1 * 2); c.lineTo(Math.cos(t) * r * rr, Math.sin(t) * r * f * rr); } c.closePath(); c.fill(); c.restore();
    }
    /* 埋在砂砾里的暗石子，越往下越少；再把河床表面那一排摆上去 */
    for (i = 0; i < W * .20; i++) { var dy = Math.pow(rnd(), 1.5) * (cut + rest * .13); x = rnd() * W; stone(x, edge(x) + 12 + dy, 2.5 + rnd() * rnd() * 9, .50 - .20 * dy / (cut + rest * .13)); }
    for (var row = 0; row < 2; row++) for (x = -6 + row * 7; x < W + 14;) { var r = 5 + Math.pow(rnd(), 2.4) * 21; x += r * .86; stone(x, edge(x) - 1 + row * 7 - r * .16, r, row ? .72 : .62); x += r * .86; }
  };
})(window);
