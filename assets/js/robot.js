/* Kaierda – interaktif kaynak robotu
   İmleci takip eden 6 eksenli kaynak robotu. Basılı tutunca ark açılır,
   dikiş çekilir, kıvılcım çıkar ve dikiş soğuyarak renk değiştirir.
   Bağımlılık yok. Kullanım: new KaierdaWeldRobot(canvasEl, { hud: el }) */
(function () {
  'use strict';

  var RED = '#E10024';
  var INK = '#0B0F16';
  var BODY = '#F3F2EE';
  var BODY_SH = '#D9DAD6';

  // ---- Sahne geometrisi (dünya birimleri, y yukarı) ----
  var BASE_X = 70;
  var S = { x: 46, y: 214 };          // omuz (A2)
  var L1 = 282, L2 = 266, LT = 104;   // üst kol, ön kol, torç
  var D = { x: 70, y: 58 };            // derinlik vektörü (eğik izdüşüm)
  var PL = { x0: -540, x1: -186, y: 150, t: 18 };   // plaka ön kenarı
  var TB = { x0: -604, x1: -146, y: 132, t: 26, k: 1.22 }; // tezgâh
  var WORLD = { x0: -650, x1: 230, y0: -14, y1: 548 };

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function plateAt(u, v) { // plaka üst yüzeyinde (u: soldan sağa, v: önden arkaya)
    return { x: lerp(PL.x0, PL.x1, u) + D.x * v, y: PL.y + D.y * v };
  }
  function plateUV(x, y) {
    var v = (y - PL.y) / D.y;
    var u = (x - D.x * v - PL.x0) / (PL.x1 - PL.x0);
    return { u: u, v: v };
  }
  function mix(c1, c2, t) {
    return [Math.round(lerp(c1[0], c2[0], t)), Math.round(lerp(c1[1], c2[1], t)), Math.round(lerp(c1[2], c2[2], t))];
  }
  var HEAT = [[255, 252, 236], [255, 214, 110], [255, 128, 34], [214, 52, 20], [120, 34, 26], [96, 92, 96], [150, 158, 168]];
  function heatRGB(age) { // 0 → beyaz sıcak, ~2.6 s → soğuk çelik
    var p = clamp(age / 2.6, 0, 1) * (HEAT.length - 1);
    var i = Math.min(Math.floor(p), HEAT.length - 2);
    var c = mix(HEAT[i], HEAT[i + 1], p - i);
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }

  function Robot(canvas, opts) {
    opts = opts || {};
    this.c = canvas; this.x = canvas.getContext('2d');
    this.hud = opts.hud || null;
    this.reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.bake = document.createElement('canvas'); this.bx = this.bake.getContext('2d');
    this.beads = []; this.sparks = []; this.smoke = [];
    this.tip = plateAt(0.62, 0.45); this.goal = { x: this.tip.x, y: this.tip.y };
    this.pointer = null; this.down = false; this.arc = false; this.arcAmt = 0;
    this.auto = !this.reduce; this.idle = 0; this.t = 0; this.len = 0;
    this.prog = null; this.visible = true; this.running = false;
    this.pose = this.ik(this.tip);
    this.resize();
    this.bind();
    this.loop = this.loop.bind(this);
    this.start();
  }
  var P = Robot.prototype;

  P.resize = function () {
    var r = this.c.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); this.dpr = dpr;
    this.c.width = Math.round(this.w * dpr); this.c.height = Math.round(this.h * dpr);
    var ww = WORLD.x1 - WORLD.x0, wh = WORLD.y1 - WORLD.y0;
    this.s = Math.min(this.w / ww, this.h / wh) * 0.98;
    this.ox = (this.w - ww * this.s) / 2 - WORLD.x0 * this.s;
    this.oy = this.h - (this.h - wh * this.s) / 2 + WORLD.y0 * this.s;
    this.bake.width = this.c.width; this.bake.height = this.c.height;
    this.rebake();
  };
  P.X = function (x) { return this.ox + x * this.s; };
  P.Y = function (y) { return this.oy - y * this.s; };
  P.toWorld = function (px, py) { return { x: (px - this.ox) / this.s, y: (this.oy - py) / this.s }; };

  P.bind = function () {
    var self = this, c = this.c;
    function pos(e) { var r = c.getBoundingClientRect(); return self.toWorld(e.clientX - r.left, e.clientY - r.top); }
    c.addEventListener('pointermove', function (e) { self.pointer = pos(e); self.idle = 0; self.stopAuto(); });
    c.addEventListener('pointerdown', function (e) {
      self.pointer = pos(e); self.down = true; self.idle = 0; self.stopAuto();
      if (c.setPointerCapture) try { c.setPointerCapture(e.pointerId); } catch (_) {}
    });
    function up() { self.down = false; }
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', function () { self.down = false; self.pointer = null; });
    c.addEventListener('keydown', function (e) { // klavye: ok tuşları + boşluk
      var g = plateUV(self.goal.x, self.goal.y), st = 0.03;
      if (e.key === 'ArrowLeft') g.u -= st; else if (e.key === 'ArrowRight') g.u += st;
      else if (e.key === 'ArrowUp') g.v += st; else if (e.key === 'ArrowDown') g.v -= st;
      else if (e.key === ' ' || e.key === 'Enter') { self.down = true; } else return;
      e.preventDefault(); self.stopAuto(); self.idle = 0;
      var p = plateAt(clamp(g.u, 0.03, 0.97), clamp(g.v, 0.08, 0.92)); self.pointer = p;
    });
    c.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') self.down = false; });
    var ro = window.ResizeObserver ? new ResizeObserver(function () { self.resize(); }) : null;
    if (ro) ro.observe(c); else window.addEventListener('resize', function () { self.resize(); });
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (en) { self.visible = en[0].isIntersecting; if (self.visible) self.start(); }, { threshold: 0.01 }).observe(c);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) self.start(); });
  };

  P.start = function () { if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.loop); } };
  P.stopAuto = function () { if (this.prog) { this.prog = null; } this.autoHold = 3.5; };
  P.setAuto = function (on) { this.auto = on; if (!on) this.prog = null; else this.idle = 99; };
  P.clear = function () { this.beads = []; this.len = 0; this.bx.clearRect(0, 0, this.bake.width, this.bake.height); };

  // ---- Ters kinematik ----
  P.torchDir = function (tip) {
    var g = plateUV(tip.x, tip.y);
    var a = (-128 + 26 * clamp(g.u, 0, 1)) * Math.PI / 180; // uzakta daha yatık
    return { x: Math.cos(a), y: Math.sin(a), a: a };
  };
  P.ik = function (tip) {
    var d = this.torchDir(tip);
    var W = { x: tip.x - d.x * LT, y: tip.y - d.y * LT };
    var dx = W.x - S.x, dy = W.y - S.y, r = Math.hypot(dx, dy);
    var rr = clamp(r, Math.abs(L1 - L2) + 2, L1 + L2 - 0.5);
    if (rr !== r) { W.x = S.x + dx / r * rr; W.y = S.y + dy / r * rr; dx = W.x - S.x; dy = W.y - S.y; r = rr; }
    var base = Math.atan2(dy, dx);
    var cosA = clamp((L1 * L1 + r * r - L2 * L2) / (2 * L1 * r), -1, 1);
    var a1 = base - Math.acos(cosA); // dirsek yukarıda (robot sola bakıyor)
    if (Math.sin(a1) < Math.sin(base + Math.acos(cosA))) a1 = base + Math.acos(cosA);
    var E = { x: S.x + Math.cos(a1) * L1, y: S.y + Math.sin(a1) * L1 };
    var a2 = Math.atan2(W.y - E.y, W.x - E.x);
    return { E: E, W: W, a1: a1, a2: a2, at: d.a, tip: { x: W.x + d.x * LT, y: W.y + d.y * LT } };
  };

  // ---- Otomatik program: doğrusal ve dairesel dikişler, sabit hızda pürüzsüz yol ----
  // Dikiş yolları levha koordinatında (u: 0–1 → 1200 mm, v: 0–1 → 600 mm)
  var SEAMS = [
    { tip: 'lin', a: [0.08, 0.2], b: [0.9, 0.2] },
    { tip: 'circ', c: [0.3, 0.62], r: 150 },          // Ø300 mm dairesel dikiş
    { tip: 'lin', a: [0.56, 0.5], b: [0.9, 0.82] }    // eğik doğrusal dikiş
  ];
  function seamUV(sm, f) {
    if (sm.tip === 'lin') return [sm.a[0] + (sm.b[0] - sm.a[0]) * f, sm.a[1] + (sm.b[1] - sm.a[1]) * f];
    var ang = -Math.PI / 2 + f * Math.PI * 2 * 1.04;  // %4 bindirmeyle kapanan daire
    return [sm.c[0] + Math.cos(ang) * sm.r / 1200, sm.c[1] + Math.sin(ang) * sm.r / 600];
  }
  function seamAt(sm, f) { var q = seamUV(sm, f); return plateAt(q[0], q[1]); }
  function seamLen(sm) { var L = 0, p = seamAt(sm, 0); for (var k = 1; k <= 120; k++) { var n = seamAt(sm, k / 120); L += Math.hypot(n.x - p.x, n.y - p.y); p = n; } return L; }
  P.makeProgram = function () {
    var steps = [], home = plateAt(0.9, 0.5);
    SEAMS.forEach(function (sm) {
      var a = seamAt(sm, 0), b = seamAt(sm, 1);
      steps.push({ to: { x: a.x, y: a.y + 46 }, arc: false, sp: 700 });
      steps.push({ to: a, arc: false, sp: 300 });
      steps.push({ seam: sm, L: seamLen(sm), f: 0, arc: true, sp: 120 });
      steps.push({ to: { x: b.x, y: b.y + 46 }, arc: false, sp: 300 });
    });
    steps.push({ to: { x: home.x, y: home.y + 70 }, arc: false, sp: 600 });
    steps.push({ wait: 2.2, clearAfter: true });
    return { steps: steps, i: 0, w: 0 };
  };

  P.update = function (dt) {
    this.t += dt; this.idle += dt; if (this.autoHold > 0) this.autoHold -= dt;
    var want = null, arcWant = false, maxV = 900;
    if (this.auto && !this.pointer && !this.down && this.idle > 2.2 && !(this.autoHold > 0)) {
      if (!this.prog) this.prog = this.makeProgram();
    }
    if (this.prog && this.auto) {
      var st = this.prog.steps[this.prog.i];
      if (st.wait) {
        this.prog.w += dt; want = this.goal;
        if (this.prog.w > st.wait) { if (st.clearAfter) this.fadeOut = 1; this.prog.i = 0; this.prog.w = 0; }
      } else if (st.seam) {
        // yol üzerinde sabit hızla ilerle: salınım yok, dikiş pürüzsüz
        st.f = Math.min(1, st.f + st.sp * dt / st.L);
        want = seamAt(st.seam, st.f); maxV = 1e6; arcWant = true; this.weave = 0; this.smooth = true;
        if (st.f >= 1) { st.f = 0; this.prog.i = (this.prog.i + 1) % this.prog.steps.length; }
      } else {
        want = st.to; maxV = st.sp; arcWant = st.arc; this.weave = 0; this.smooth = false;
        var dx = st.to.x - this.goal.x, dy = st.to.y - this.goal.y;
        if (Math.hypot(dx, dy) < 1.5) { this.prog.i = (this.prog.i + 1) % this.prog.steps.length; }
      }
    } else if (this.pointer) {
      var g = plateUV(this.pointer.x, this.pointer.y);
      want = plateAt(clamp(g.u, 0.03, 0.97), clamp(g.v, 0.08, 0.92));
      arcWant = this.down; maxV = this.down ? 230 : 1100; this.weave = 0; this.smooth = false;
    } else {
      want = this.goal; arcWant = false;
    }
    // hız sınırlı hedef takibi
    var gx = want.x - this.goal.x, gy = want.y - this.goal.y, gd = Math.hypot(gx, gy), mv = maxV * dt;
    if (gd > mv && gd > 1e-6) { this.goal.x += gx / gd * mv; this.goal.y += gy / gd * mv; } else { this.goal.x = want.x; this.goal.y = want.y; }
    // yumuşatılmış TCP
    var k = this.smooth && this.prog ? 1 : 1 - Math.exp(-dt * 14);
    var wv = this.weave || 0;
    var tgt = { x: this.goal.x + wv * 0.35, y: this.goal.y + wv };
    this.tip.x += (tgt.x - this.tip.x) * k; this.tip.y += (tgt.y - this.tip.y) * k;
    this.pose = this.ik(this.tip);

    var onPlate = (function (p) { var q = plateUV(p.x, p.y); return q.u > 0.0 && q.u < 1 && q.v > 0.02 && q.v < 0.98 && Math.abs(p.y - (PL.y + D.y * q.v)) < 3; })(this.pose.tip);
    this.arc = arcWant && onPlate;
    this.arcAmt += ((this.arc ? 1 : 0) - this.arcAmt) * (1 - Math.exp(-dt * (this.arc ? 30 : 10)));

    // dikiş
    if (this.arc) {
      var tp = this.pose.tip, lb = this.beads[this.beads.length - 1];
      var dd = lb ? Math.hypot(tp.x - lb.x, tp.y - lb.y) : 99;
      if (!lb || dd > 1.1 || (this.t - lb.b) > 0.12) {
        if (lb && dd < 40 && !lb.end) this.len += dd;
        // ara noktalarla boşluksuz, sabit genişlikte dikiş
        var nIns = lb && !lb.end && dd > 2.2 && dd < 40 ? Math.floor(dd / 1.1) : 0;
        for (var z = 1; z < nIns; z++) this.beads.push({ x: lb.x + (tp.x - lb.x) * z / nIns, y: lb.y + (tp.y - lb.y) * z / nIns, b: this.t, r: 4.4 });
        this.beads.push({ x: tp.x, y: tp.y, b: this.t, r: 4.4 });
        if (this.beads.length > 5000) this.beads.splice(0, 400);
      }
      // kıvılcım
      var n = this.reduce ? 1 : 7 + (Math.random() * 6 | 0);
      for (var i = 0; i < n; i++) {
        var ang = (-Math.PI / 2) + (Math.random() - 0.5) * 2.6, sp = 160 + Math.random() * 520;
        this.sparks.push({ x: tp.x, y: tp.y + 1, vx: Math.cos(ang) * sp * 0.9, vy: -Math.sin(ang) * sp * 0.25 + Math.random() * 380, life: 0.25 + Math.random() * 0.75, a: 0, floor: tp.y - 2 });
      }
      if (Math.random() < 0.18) this.smoke.push({ x: tp.x + (Math.random() - 0.5) * 6, y: tp.y + 8, r: 4 + Math.random() * 4, a: 0, life: 1.6 + Math.random() });
    } else {
      var lb2 = this.beads[this.beads.length - 1]; if (lb2) lb2.end = true;
    }
    // parçacıklar
    for (var j = this.sparks.length - 1; j >= 0; j--) {
      var s = this.sparks[j]; s.a += dt;
      if (s.a > s.life) { this.sparks.splice(j, 1); continue; }
      s.px = s.x; s.py = s.y; s.vy -= 1300 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y < s.floor - 30 && s.vy < 0) { s.y = s.floor - 30; s.vy *= -0.32; s.vx *= 0.6; }
    }
    for (var m = this.smoke.length - 1; m >= 0; m--) {
      var sm = this.smoke[m]; sm.a += dt; if (sm.a > sm.life) { this.smoke.splice(m, 1); continue; }
      sm.y += 34 * dt; sm.x += 10 * dt; sm.r += 9 * dt;
    }
    // soğuyan dikişi pişir
    for (var q = 0; q < this.beads.length; q++) {
      var bd = this.beads[q];
      if (!bd.k && this.t - bd.b > 2.8) { this.bakeBead(bd); bd.k = true; }
    }
    if (this.fadeOut) {
      this.fadeOut -= dt * 1.4;
      if (this.fadeOut <= 0) { this.fadeOut = 0; this.clear(); }
    }
  };

  P.bakeBead = function (b) {
    var x = this.bx, d = this.dpr, s = this.s;
    x.save(); x.setTransform(d, 0, 0, d, 0, 0);
    var X = this.X(b.x), Y = this.Y(b.y), r = b.r * s;
    x.fillStyle = 'rgba(70,96,190,0.05)'; x.beginPath(); x.ellipse(X, Y, r * 3.6, r * 2.4, 0, 0, 7); x.fill();
    x.fillStyle = 'rgba(214,170,92,0.08)'; x.beginPath(); x.ellipse(X, Y, r * 2.3, r * 1.6, 0, 0, 7); x.fill();
    var g = x.createRadialGradient(X - r * 0.3, Y - r * 0.4, r * 0.1, X, Y, r * 1.05);
    g.addColorStop(0, '#E4E8EC'); g.addColorStop(0.55, '#A5ADB7'); g.addColorStop(1, '#5D6570');
    x.fillStyle = g; x.beginPath(); x.ellipse(X, Y, r, r * 0.78, 0, 0, 7); x.fill();
    x.strokeStyle = 'rgba(40,46,56,0.55)'; x.lineWidth = Math.max(0.6, s * 0.7);
    x.beginPath(); x.ellipse(X, Y, r * 0.98, r * 0.76, 0, 0.2, 2.9); x.stroke();
    x.restore();
  };
  P.rebake = function () {
    this.bx.clearRect(0, 0, this.bake.width, this.bake.height);
    for (var i = 0; i < this.beads.length; i++) if (this.beads[i].k) this.bakeBead(this.beads[i]);
  };

  // ---- Çizim ----
  P.poly = function (pts, fill, stroke, lw) {
    var x = this.x; x.beginPath();
    for (var i = 0; i < pts.length; i++) { var p = pts[i]; if (i) x.lineTo(this.X(p[0]), this.Y(p[1])); else x.moveTo(this.X(p[0]), this.Y(p[1])); }
    x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 1.6; x.stroke(); }
  };
  P.circ = function (cx, cy, r, fill, stroke, lw) {
    var x = this.x; x.beginPath(); x.arc(this.X(cx), this.Y(cy), r * this.s, 0, Math.PI * 2);
    if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 1.6; x.stroke(); }
  };
  // a→b arasında yuvarlak uçlu, konik kol
  P.link = function (a, b, wa, wb, fill, extA, extB) {
    var dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    extA = extA || 0; extB = extB || 0;
    var A = { x: a.x - ux * extA, y: a.y - uy * extA }, B = { x: b.x + ux * extB, y: b.y + uy * extB };
    var x = this.x, s = this.s, ang = Math.atan2(-(dy), dx);
    x.beginPath();
    x.moveTo(this.X(A.x + nx * wa), this.Y(A.y + ny * wa));
    x.lineTo(this.X(B.x + nx * wb), this.Y(B.y + ny * wb));
    x.arc(this.X(B.x), this.Y(B.y), wb * s, ang - Math.PI / 2, ang + Math.PI / 2, false);
    x.lineTo(this.X(A.x - nx * wa), this.Y(A.y - ny * wa));
    x.arc(this.X(A.x), this.Y(A.y), wa * s, ang + Math.PI / 2, ang + Math.PI * 1.5, false);
    x.closePath();
    var g = x.createLinearGradient(this.X(a.x + nx * wa), this.Y(a.y + ny * wa), this.X(a.x - nx * wa), this.Y(a.y - ny * wa));
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, fill || BODY); g.addColorStop(1, BODY_SH);
    x.fillStyle = g; x.fill(); x.strokeStyle = INK; x.lineWidth = Math.max(1.2, this.s * 2.2); x.stroke();
    return { ux: ux, uy: uy, nx: nx, ny: ny };
  };
  P.joint = function (p, r, red) {
    this.circ(p.x, p.y, r, '#E8E8E4', INK, Math.max(1.2, this.s * 2.2));
    this.circ(p.x, p.y, r * 0.66, red ? RED : '#2A313C', INK, Math.max(1, this.s * 1.6));
    this.circ(p.x, p.y, r * 0.2, '#F3F2EE', null);
  };

  P.drawScene = function () {
    var x = this.x, s = this.s, lw = Math.max(1, s * 1.8);
    // zemin
    x.strokeStyle = 'rgba(230,233,238,0.22)'; x.lineWidth = 1; x.setLineDash([]);
    x.beginPath(); x.moveTo(this.X(WORLD.x0 + 10), this.Y(0)); x.lineTo(this.X(WORLD.x1 - 10), this.Y(0)); x.stroke();
    // tezgâh
    var k = TB.k, tFL = [TB.x0, TB.y], tFR = [TB.x1, TB.y], tBR = [TB.x1 + D.x * k, TB.y + D.y * k], tBL = [TB.x0 + D.x * k, TB.y + D.y * k];
    var legc = '#1C2533';
    [[TB.x0 + 22 + D.x * k, TB.y + D.y * k - TB.t], [TB.x1 - 22 + D.x * k, TB.y + D.y * k - TB.t]].forEach(function (p) {
      this.poly([[p[0] - 8, p[1]], [p[0] + 8, p[1]], [p[0] + 8, D.y * k], [p[0] - 8, D.y * k]], '#141B26', 'rgba(230,233,238,0.25)', 1);
    }, this);
    this.poly([tFL, tFR, tBR, tBL], '#2B3646', 'rgba(230,233,238,0.55)', lw);
    this.poly([[TB.x1, TB.y], tBR, [tBR[0], tBR[1] - TB.t], [TB.x1, TB.y - TB.t]], '#18202C', 'rgba(230,233,238,0.45)', lw);
    this.poly([tFL, tFR, [TB.x1, TB.y - TB.t], [TB.x0, TB.y - TB.t]], '#1F2836', 'rgba(230,233,238,0.55)', lw);
    [[TB.x0 + 22, TB.y - TB.t], [TB.x1 - 22, TB.y - TB.t]].forEach(function (p) {
      this.poly([[p[0] - 9, p[1]], [p[0] + 9, p[1]], [p[0] + 9, 0], [p[0] - 9, 0]], legc, 'rgba(230,233,238,0.45)', lw);
    }, this);
    // plaka
    var a = plateAt(0, 0), b = plateAt(1, 0), c = plateAt(1, 1), d = plateAt(0, 1), t = PL.t;
    var g = x.createLinearGradient(this.X(a.x), this.Y(d.y), this.X(b.x), this.Y(a.y));
    g.addColorStop(0, '#7B8592'); g.addColorStop(0.5, '#9AA3AE'); g.addColorStop(1, '#6E7884');
    this.poly([[a.x, a.y], [b.x, b.y], [c.x, c.y], [d.x, d.y]], g, INK, lw);
    this.poly([[a.x, a.y], [b.x, b.y], [b.x, b.y - t], [a.x, a.y - t]], '#56606C', INK, lw);
    this.poly([[b.x, b.y], [c.x, c.y], [c.x, c.y - t], [b.x, b.y - t]], '#4A535E', INK, lw);
    // fırçalanmış çelik çizgileri
    x.save(); x.globalAlpha = 0.12; x.strokeStyle = '#fff'; x.lineWidth = 1;
    for (var i = 1; i < 14; i++) { var p0 = plateAt(0.02, i / 14), p1 = plateAt(0.98, i / 14); x.beginPath(); x.moveTo(this.X(p0.x), this.Y(p0.y)); x.lineTo(this.X(p1.x), this.Y(p1.y)); x.stroke(); }
    x.restore();
    // programlı dikiş çizgileri
    x.save(); x.setLineDash([6, 6]); x.strokeStyle = 'rgba(255,255,255,0.28)'; x.lineWidth = 1;
    SEAMS.forEach(function (sm, i) {
      x.beginPath();
      var n = sm.tip === 'lin' ? 1 : 96;
      for (var k = 0; k <= n; k++) { var q = seamAt(sm, sm.tip === 'lin' ? k : k / n / 1.04); if (k) x.lineTo(this.X(q.x), this.Y(q.y)); else x.moveTo(this.X(q.x), this.Y(q.y)); }
      x.stroke();
      var p0 = seamAt(sm, 0);
      x.setLineDash([]); x.fillStyle = 'rgba(255,255,255,0.5)'; x.font = '700 ' + Math.max(9, 11 * s * 1.25) + 'px KMono, monospace';
      x.fillText('0' + (i + 1), this.X(p0.x) - 26 * s, this.Y(p0.y) + 4 * s); x.setLineDash([6, 6]);
    }, this);
    x.restore();
    // işkenceler (sıkıştırma)
    [0.06, 0.94].forEach(function (u) {
      var p = plateAt(u, 0.02);
      this.poly([[p.x - 10, p.y - t - 4], [p.x + 10, p.y - t - 4], [p.x + 10, p.y + 10], [p.x - 10, p.y + 10]], '#2A313C', INK, lw);
      this.poly([[p.x - 3, p.y + 10], [p.x + 3, p.y + 10], [p.x + 12, p.y + 26], [p.x + 6, p.y + 29]], RED, INK, lw * 0.8);
    }, this);
  };

  P.drawBeads = function () {
    var x = this.x;
    x.save();
    if (this.fadeOut) x.globalAlpha = this.fadeOut;
    x.drawImage(this.bake, 0, 0, this.bake.width, this.bake.height, 0, 0, this.w, this.h);
    for (var i = 0; i < this.beads.length; i++) {
      var b = this.beads[i]; if (b.k) continue;
      var age = this.t - b.b, r = b.r * this.s;
      if (age < 1.2) { // ısı halesi
        x.fillStyle = 'rgba(255,120,30,' + (0.22 * (1 - age / 1.2)) + ')';
        x.beginPath(); x.ellipse(this.X(b.x), this.Y(b.y), r * 3, r * 2, 0, 0, 7); x.fill();
      }
      x.fillStyle = heatRGB(age);
      x.beginPath(); x.ellipse(this.X(b.x), this.Y(b.y), r, r * 0.78, 0, 0, 7); x.fill();
    }
    x.restore();
  };

  P.drawRobot = function () {
    var x = this.x, s = this.s, P0 = this.pose, lw = Math.max(1.2, s * 2.2);
    var E = P0.E, W = P0.W, T = P0.tip;
    // kablo paketi (arka)
    var rear = { x: E.x - Math.cos(P0.a2) * 70, y: E.y - Math.sin(P0.a2) * 70 + 34 };
    x.strokeStyle = '#151A22'; x.lineWidth = Math.max(2, 9 * s); x.lineCap = 'round';
    x.beginPath(); x.moveTo(this.X(BASE_X + 40), this.Y(120));
    x.bezierCurveTo(this.X(BASE_X + 120), this.Y(200), this.X(rear.x + 60), this.Y(rear.y + 60), this.X(rear.x), this.Y(rear.y)); x.stroke();
    x.strokeStyle = '#2A323E'; x.lineWidth = Math.max(1.5, 5 * s);
    x.beginPath(); x.moveTo(this.X(rear.x), this.Y(rear.y));
    var wd = this.torchDir(T);
    x.bezierCurveTo(this.X(rear.x - 40), this.Y(rear.y + 40), this.X(W.x + 40), this.Y(W.y + 60), this.X(W.x - wd.x * -10), this.Y(W.y + 8)); x.stroke();
    // taban
    this.poly([[BASE_X - 92, 0], [BASE_X + 92, 0], [BASE_X + 92, 16], [BASE_X - 92, 16]], '#2A313C', INK, lw);
    this.poly([[BASE_X - 70, 16], [BASE_X + 70, 16], [BASE_X + 58, 70], [BASE_X - 58, 70]], BODY, INK, lw);
    this.poly([[BASE_X - 64, 70], [BASE_X + 64, 70], [BASE_X + 64, 150], [BASE_X - 64, 150]], '#ECEBE7', INK, lw);
    x.fillStyle = RED; x.fillRect(this.X(BASE_X - 64) + lw / 2, this.Y(82), (128 * s) - lw, 6 * s);
    // A1 motoru
    this.poly([[BASE_X + 64, 92], [BASE_X + 96, 92], [BASE_X + 96, 138], [BASE_X + 64, 138]], '#20262F', INK, lw);
    // omuz gövdesi
    this.poly([[BASE_X - 66, 150], [BASE_X + 30, 150], [S.x + 52, S.y - 18], [S.x - 40, S.y + 18]], '#E9E8E4', INK, lw);
    // denge silindiri
    var cw = { x: S.x + 70, y: S.y - 40 };
    x.strokeStyle = INK; x.lineWidth = Math.max(4, 16 * s); x.beginPath();
    x.moveTo(this.X(cw.x), this.Y(cw.y)); x.lineTo(this.X(S.x + Math.cos(P0.a1) * 120), this.Y(S.y + Math.sin(P0.a1) * 120)); x.stroke();
    x.strokeStyle = '#8E96A1'; x.lineWidth = Math.max(2, 10 * s); x.stroke();
    // üst kol
    this.link(S, E, 44, 34, BODY, 20, 6);
    // ön kol (dirsek arkasında motor)
    var back = { x: E.x - Math.cos(P0.a2) * 74, y: E.y - Math.sin(P0.a2) * 74 };
    this.poly(rectAlong(back, E, 30), '#20262F', INK, lw);
    var f = this.link(E, W, 34, 20, BODY, 40, 4);
    // tel sürücü kutusu
    var mid = { x: lerp(E.x, W.x, 0.28), y: lerp(E.y, W.y, 0.28) };
    var bxp = { x: mid.x + f.nx * 44, y: mid.y + f.ny * 44 };
    this.poly(rectAlong({ x: bxp.x - f.ux * 34, y: bxp.y - f.uy * 34 }, { x: bxp.x + f.ux * 34, y: bxp.y + f.uy * 34 }, 18), '#2A313C', INK, lw);
    this.circ(bxp.x, bxp.y, 9, RED, INK, lw * 0.8);
    // logo
    var lp = { x: lerp(E.x, W.x, 0.56), y: lerp(E.y, W.y, 0.56) };
    x.save(); x.translate(this.X(lp.x), this.Y(lp.y));
    var ang = -P0.a2; if (Math.cos(P0.a2) < 0) ang += Math.PI;
    x.rotate(ang); x.fillStyle = RED; x.font = '900 ' + Math.max(8, 17 * s) + 'px Inter, Arial, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Kaierda', 0, 0); x.restore();
    // eklemler
    this.joint(S, 34, true);
    this.joint(E, 26, true);
    // bilek + torç
    var td = this.torchDir(T);
    this.joint(W, 17, false);
    var n1 = { x: W.x + td.x * 30, y: W.y + td.y * 30 };
    x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = Math.max(4, 15 * s);
    x.beginPath(); x.moveTo(this.X(W.x), this.Y(W.y)); x.lineTo(this.X(n1.x), this.Y(n1.y)); x.stroke();
    x.strokeStyle = '#3A424E'; x.lineWidth = Math.max(3, 11 * s); x.stroke();
    // nozul (bakır)
    var n2 = { x: T.x - td.x * 12, y: T.y - td.y * 12 };
    var nn = { x: -td.y, y: td.x };
    this.poly([[n1.x + nn.x * 8, n1.y + nn.y * 8], [n2.x + nn.x * 5, n2.y + nn.y * 5], [n2.x - nn.x * 5, n2.y - nn.y * 5], [n1.x - nn.x * 8, n1.y - nn.y * 8]], '#C9874F', INK, Math.max(1, s * 1.6));
    x.strokeStyle = '#C9CED6'; x.lineWidth = Math.max(1, s * 1.6); x.beginPath(); x.moveTo(this.X(n2.x), this.Y(n2.y)); x.lineTo(this.X(T.x), this.Y(T.y)); x.stroke();
    function rectAlong(a, b, w) {
      var dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w, ny = dx / L * w;
      return [[a.x + nx, a.y + ny], [b.x + nx, b.y + ny], [b.x - nx, b.y - ny], [a.x - nx, a.y - ny]];
    }
  };

  P.drawFx = function () {
    var x = this.x, s = this.s, T = this.pose.tip, A = this.arcAmt;
    // duman
    for (var m = 0; m < this.smoke.length; m++) {
      var sm = this.smoke[m], al = 0.10 * Math.sin(Math.PI * sm.a / sm.life);
      x.fillStyle = 'rgba(190,196,206,' + al + ')'; x.beginPath(); x.arc(this.X(sm.x), this.Y(sm.y), sm.r * s, 0, 7); x.fill();
    }
    x.save(); x.globalCompositeOperation = 'lighter';
    if (A > 0.01) {
      var fl = 0.8 + Math.random() * 0.35, R = 260 * s * fl;
      var g = x.createRadialGradient(this.X(T.x), this.Y(T.y), 0, this.X(T.x), this.Y(T.y), R);
      g.addColorStop(0, 'rgba(255,255,255,' + 0.95 * A + ')');
      g.addColorStop(0.05, 'rgba(200,225,255,' + 0.75 * A + ')');
      g.addColorStop(0.22, 'rgba(120,160,255,' + 0.22 * A + ')');
      g.addColorStop(0.55, 'rgba(255,110,40,' + 0.07 * A + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.beginPath(); x.arc(this.X(T.x), this.Y(T.y), R, 0, 7); x.fill();
      // ark çekirdeği
      x.fillStyle = 'rgba(255,255,255,' + A + ')'; x.beginPath(); x.arc(this.X(T.x), this.Y(T.y), 4.5 * s * fl + 1, 0, 7); x.fill();
    }
    for (var i = 0; i < this.sparks.length; i++) {
      var sp = this.sparks[i], k = 1 - sp.a / sp.life;
      x.strokeStyle = 'rgba(255,' + Math.round(170 + 80 * k) + ',' + Math.round(60 + 120 * k * k) + ',' + k + ')';
      x.lineWidth = Math.max(1, 1.6 * s * (0.5 + k));
      x.beginPath(); x.moveTo(this.X(sp.px == null ? sp.x : sp.px), this.Y(sp.py == null ? sp.y : sp.py)); x.lineTo(this.X(sp.x), this.Y(sp.y)); x.stroke();
    }
    x.restore();
    // hedef nişangâhı (ark kapalıyken)
    if (A < 0.5 && (this.pointer || this.prog)) {
      var X = this.X(T.x), Y = this.Y(T.y), r = 11;
      x.strokeStyle = 'rgba(225,0,36,' + (0.9 - A) + ')'; x.lineWidth = 1.5;
      x.beginPath(); x.ellipse(X, Y, r, r * 0.7, 0, 0, 7); x.stroke();
      x.beginPath(); x.moveTo(X - r - 6, Y); x.lineTo(X - r + 3, Y); x.moveTo(X + r - 3, Y); x.lineTo(X + r + 6, Y); x.stroke();
    }
  };

  P.drawHud = function () {
    if (!this.hud || (this.t - (this.hudT || 0)) < 0.08) return;
    this.hudT = this.t;
    var p = this.pose, g = plateUV(p.tip.x, p.tip.y);
    function nz(a) { while (a > 180) a -= 360; while (a < -180) a += 360; return a; }
    function f(v) { v = nz(v); var s = (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1); return s.padStart(6, ' ') + '°'; }
    var a1 = (g.v - 0.5) * 38, a2 = 90 - p.a1 * 180 / Math.PI, a3 = (p.a2 - p.a1) * 180 / Math.PI, a5 = (p.at - p.a2) * 180 / Math.PI;
    var H = this.hud;
    var a4 = (clamp(g.u, 0, 1) - 0.5) * 22 - (g.v - 0.5) * 9, a6 = -a1 * 1.15 + (clamp(g.u, 0, 1) - 0.5) * 34;
    set('a1', f(a1)); set('a2', f(a2)); set('a3', f(a3)); set('a4', f(a4)); set('a5', f(a5)); set('a6', f(a6));
    set('amp', this.arc ? Math.round(205 + Math.random() * 12) + ' A' : '0 A');
    set('volt', this.arc ? (21.6 + Math.random() * 0.8).toFixed(1) + ' V' : '0,0 V');
    set('len', Math.round(this.len * 2.2) + ' mm');
    H.setAttribute('data-arc', this.arc ? '1' : '0');
    H.setAttribute('data-mode', this.prog ? 'auto' : 'manual');
    function set(k, v) { var el = H.querySelector('[data-k="' + k + '"]'); if (el) { v = document.documentElement.lang === 'en' ? String(v) : String(v).replace('.', ','); if (el.textContent !== v) el.textContent = v; } }
  };

  P.loop = function (now) {
    if (!this.visible || document.hidden) { this.running = false; return; }
    var dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000)); this.last = now;
    this.update(dt);
    var x = this.x; x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); x.clearRect(0, 0, this.w, this.h);
    this.drawScene(); this.drawBeads(); this.drawRobot(); this.drawFx(); this.drawHud();
    requestAnimationFrame(this.loop);
  };

  window.KaierdaWeldRobot = Robot;
})();
