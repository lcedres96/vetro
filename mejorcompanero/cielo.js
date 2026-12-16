/* Cielo de fondo: globo de líneas de luz, polvo y halo (el mismo de la invitación de Mundo Plan). */
(function () {
  function $(id) { return document.getElementById(id); }
  var reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  /* ---------- Cielo: globo de líneas de luz, polvo y halo ---------- */
  var cv = $("sky"), g = cv.getContext && cv.getContext("2d");
  if (!g) return;
  var W = 0, H = 0, dpr = 1, dust = [], pulses = [], scrollY = 0;
  var seed = 20061211;
  function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
  for (var i = 0; i < 60; i++) dust.push({ x: rnd(), y: rnd(), r: .5 + rnd() * 1.2, a: .15 + rnd() * .5, v: .004 + rnd() * .01, ph: rnd() * 6.28, sp: .6 + rnd() * 1.6 });
  for (i = 0; i < 8; i++) pulses.push({ kind: i % 3 === 0 ? "par" : "mer", lat: (-40 + rnd() * 80) * Math.PI / 180, lon: rnd() * 6.28, sp: (.25 + rnd() * .35) * (rnd() < .5 ? -1 : 1), ph: rnd() });
  var TILT = .38, cT = Math.cos(TILT), sT = Math.sin(TILT), D = Math.PI / 180, T0 = performance.now();
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function proj(c, lat, lon) {
    var cl = Math.cos(lat), x = cl * Math.sin(lon), y = Math.sin(lat), z = cl * Math.cos(lon);
    return [c.x + x * c.r, c.y - (y * cT - z * sT) * c.r, y * sT + z * cT];
  }
  function draw(now) {
    var t = (now - T0) / 1000;
    g.clearRect(0, 0, W, H);
    var heroH = Math.max(H, 600), k = Math.min(1, scrollY / heroH);
    var c = { x: W / 2, y: H * .45 - scrollY * .35, r: Math.min(W * .62, H * .46, 460), a: .6 - .3 * k };
    if (!reduce) { c.x += Math.cos(t * .37) * 3; c.y += Math.sin(t * .5) * 4; }
    var hg = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 1.25);
    hg.addColorStop(0, "rgba(20,20,255," + (.24 * c.a).toFixed(3) + ")"); hg.addColorStop(1, "rgba(0,0,255,0)");
    g.fillStyle = hg; g.fillRect(0, 0, W, H);
    for (var i = 0; i < dust.length; i++) {
      var d = dust[i], dy = ((d.y - (reduce ? 0 : t) * d.v) % 1 + 1) % 1 * H, dx = d.x * W + Math.sin(t * .3 + d.ph) * 8;
      g.fillStyle = "rgba(220,224,255," + (d.a * (.35 + .65 * (.5 + .5 * Math.sin(t * d.sp + d.ph)))).toFixed(3) + ")";
      g.beginPath(); g.arc(dx, dy, d.r, 0, 6.283); g.fill();
    }
    var drawIn = reduce ? 1 : Math.min(1, t / 2.4), ease = 1 - Math.pow(1 - drawIn, 4), rot = reduce ? .4 : t * .14;
    g.lineCap = "round"; g.lineWidth = 1;
    function poly(fn, n) {
      var prev = null, last = Math.floor(n * ease);
      for (var j = 0; j <= last; j++) {
        var p = fn(j / n);
        if (prev) {
          var z = (p[2] + prev[2]) / 2, fa = z > 0 ? .25 + .75 * z : .12 * (1 + z);
          g.strokeStyle = "rgba(170,175,255," + (c.a * fa * .8).toFixed(3) + ")";
          g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(p[0], p[1]); g.stroke();
        }
        prev = p;
      }
    }
    for (var la = -60; la <= 60; la += 20) (function (L) { poly(function (u) { return proj(c, L * D, u * 6.2832 + rot); }, 90); })(la);
    for (var m = 0; m < 12; m++) (function (lon) { poly(function (u) { return proj(c, (u - .5) * Math.PI, lon); }, 50); })(m * 30 * D + rot);
    g.strokeStyle = "rgba(200,205,255," + (c.a * .9).toFixed(3) + ")"; g.lineWidth = 1.2;
    g.beginPath(); g.arc(c.x, c.y, c.r, -Math.PI / 2 - ease * Math.PI, -Math.PI / 2 + ease * Math.PI); g.stroke();
    if (ease >= 1 && !reduce) {
      g.globalCompositeOperation = "lighter";
      for (i = 0; i < pulses.length; i++) {
        var P = pulses[i], prog = P.ph + t * P.sp * .25;
        for (var j = 0; j < 14; j++) {
          var off = prog - j * .012, q = P.kind === "mer" ? proj(c, ((off % 1 + 1) % 1 - .5) * Math.PI, P.lon + rot) : proj(c, P.lat, off * 6.2832 + rot);
          if (q[2] <= 0) continue;
          g.fillStyle = "rgba(220,225,255," + (c.a * (1 - j / 14) * q[2] * .9).toFixed(3) + ")";
          g.beginPath(); g.arc(q[0], q[1], j ? 1.1 : 2, 0, 6.283); g.fill();
        }
      }
      g.globalCompositeOperation = "source-over";
    }
  }
  var raf = 0, running = false;
  function loop(now) { draw(now); raf = requestAnimationFrame(loop); }
  function start() { cancelAnimationFrame(raf); if (reduce) draw(T0 + 9000); else raf = requestAnimationFrame(loop); }
  size(); draw(T0); start();
  window.addEventListener("scroll", function () { scrollY = window.scrollY || 0; if (reduce) draw(T0 + 9000); }, { passive: true });
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { size(); start(); }, 120); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) cancelAnimationFrame(raf); else start(); });
})();
