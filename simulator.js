// simulator.js - the sim engine. fixed timestep (1/60s) so the physics behave the same on every laptop.
// rendering is separate from updating: requestAnimationFrame just decides how many fixed steps to run.
(function () {
  const R = window.ROBO;
  const DT = 1 / 60, MAX_STEPS = 6; // MAX_STEPS stops the "spiral of death" if the tab lags
  const W = R.tracks.W, H = R.tracks.H;
  const f2 = (n) => n.toFixed(2);

  function Sim(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas || null;                       // no canvas = headless (i use this for tests)
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.settings = R.store.data.settings;              // shared settings object
    this.onEvent = opts.onEvent || null;
    this.onEnd = opts.onEnd || null;
    this.onFrame = opts.onFrame || null;
    this.lostLimit = opts.lostLimit || 6;               // seconds without seeing the line before we call it
    this.timeLimit = opts.timeLimit || 120;
    this.visible = true; this.dirty = true; this.acc = 0;
    this.track = null; this.last = null;
    if (canvas) {
      const dpr = (this.dpr = Math.min(window.devicePixelRatio || 1, 2));
      canvas.width = W * dpr; canvas.height = H * dpr;
      Sim.all.push(this);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((e) => { this.visible = e[0].isIntersecting; this.dirty = true; }).observe(canvas);
      }
    }
  }
  Sim.all = [];

  Sim.prototype.log = function (msg, kind) { if (this.onEvent) this.onEvent(this.time, msg, kind || 'info'); };

  Sim.prototype.setTrack = function (id) { this.track = R.tracks.get(id); this.reset(); };

  Sim.prototype.reset = function () {
    const t = this.track;
    this.robot = R.robot.create(t.start.x, t.start.y, t.start.heading);
    this.status = 'ready'; this.running = false; this.time = 0; this.acc = 0;
    this.lostTime = 0; this.progress = 0; this.prevCode = null; this.lastLogT = -1;
    this.mem = {}; this.trail = []; this.reason = '';
    this.peek();
    this.log('Simulation reset. Robot is at the start line.', 'sys');
  };

  // look at the world + decide, but dont move. used for redraws when sliders change while paused
  Sim.prototype.peek = function () {
    const sens = R.sensors.read(this.robot, this.settings, this.track);
    this.last = { sensors: sens, ctl: R.controller.run(this.settings, sens, this.mem) };
    this.dirty = true;
  };

  Sim.prototype.start = function () {
    if (this.status === 'done' || this.status === 'failed') this.reset();
    this.status = 'running'; this.running = true;
    this.log('Started.', 'sys');
  };
  Sim.prototype.pause = function () {
    if (!this.running) return;
    this.running = false; this.status = 'paused'; this.dirty = true;
    this.log('Paused.', 'sys');
  };
  Sim.prototype.toggle = function () { this.running ? this.pause() : this.start(); };

  // step mode: advance exactly ONE update (verbose logging)
  Sim.prototype.stepOnce = function () {
    if (this.status === 'done' || this.status === 'failed') return;
    if (this.running) this.pause();
    this.status = 'paused';
    this.step(true);
    this.dirty = true;
  };

  Sim.prototype.end = function (status, reason) {
    this.running = false; this.status = status; this.reason = reason || '';
    if (this.onEnd) this.onEnd({ status, reason, time: this.time });
  };

  // ONE fixed update: sense -> decide -> move -> check stuff
  Sim.prototype.step = function (verbose) {
    const s = this.settings, rb = this.robot;
    const sens = R.sensors.read(rb, s, this.track);
    const ctl = R.controller.run(s, sens, this.mem);
    this.last = { sensors: sens, ctl };

    // events are logged from real changes in the sim (sensor state flipped), not just on a timer
    const code = (sens.left.onLine ? '1' : '0') + (sens.right.onLine ? '1' : '0');
    if (verbose || (code !== this.prevCode && this.time - this.lastLogT > 0.12)) {
      const word = (x) => f2(x.value) + (x.onLine ? ' (line)' : ' (floor)');
      this.log('Sensors read the surface: left ' + word(sens.left) + ', right ' + word(sens.right), 'sense');
      this.log('Error calculated: ' + R.controller.f2(ctl.error) + '. ' + ctl.label, 'decide');
      this.log('Controller sets motors: left ' + Math.round(ctl.vl) + ', right ' + Math.round(ctl.vr) + ' px/s', 'drive');
      if (verbose) this.log('Robot moves for one tick (1/60 s) and turns ' + (ctl.vl > ctl.vr ? 'right' : ctl.vl < ctl.vr ? 'left' : 'not at all'), 'move');
      this.prevCode = code; this.lastLogT = this.time;
    }

    rb.cl = ctl.vl; rb.cr = ctl.vr;
    R.robot.step(rb, DT);
    this.time += DT;
    if (this.trail.length === 0 || Math.hypot(rb.x - this.trail[this.trail.length - 1].x, rb.y - this.trail[this.trail.length - 1].y) > 6) {
      this.trail.push({ x: rb.x, y: rb.y }); if (this.trail.length > 250) this.trail.shift();
    }

    const p = this.track.progressAt(rb.x, rb.y);
    this.progress = Math.max(this.progress, p.t);
    const seesLine = sens.left.onLine || sens.right.onLine;
    const wasLost = this.lostTime > 0.5;
    this.lostTime = seesLine ? 0 : this.lostTime + DT;
    if (!seesLine && !wasLost && this.lostTime > 0.5) this.log('Neither sensor has seen the line for 0.5s - robot is lost!', 'warn');
    if (seesLine && wasLost) this.log('Line found again.', 'ok');

    const fin = this.track.finish;
    if (this.progress > 0.9 && Math.hypot(rb.x - fin.x, rb.y - fin.y) < 26) {
      this.log('Reached the finish in ' + f2(this.time) + 's!', 'ok');
      return this.end('done');
    }
    if (rb.x < -30 || rb.x > W + 30 || rb.y < -30 || rb.y > H + 30) { this.log('Robot left the arena.', 'warn'); return this.end('failed', 'offmap'); }
    if (this.lostTime > this.lostLimit) { this.log('Lost the line for too long.', 'warn'); return this.end('failed', 'lost'); }
    if (this.time > this.timeLimit) { this.log('Ran out of time.', 'warn'); return this.end('failed', 'timeout'); }
  };

  Sim.prototype.draw = function () {
    const c = this.ctx;
    if (!c || !this.track) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.drawImage(this.track.getSprite(), 0, 0, W, H);
    const t = this.track;
    // start marker + finish (checkered square)
    c.strokeStyle = '#34d399'; c.lineWidth = 2; c.beginPath(); c.arc(t.start.x, t.start.y, 20, 0, 7); c.stroke();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#111'; c.fillRect(t.finish.x - 16 + i * 8, t.finish.y - 16 + j * 8, 8, 8); }
    c.strokeStyle = '#34d399'; c.strokeRect(t.finish.x - 16, t.finish.y - 16, 32, 32);
    // trail
    c.strokeStyle = 'rgba(34,211,238,.55)'; c.lineWidth = 2; c.beginPath();
    this.trail.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke();
    R.robot.draw(c, this.robot);
    // sensor spots (green when they think they see the line)
    if (this.last) [this.last.sensors.left, this.last.sensors.right].forEach((sn) => {
      c.fillStyle = sn.onLine ? '#34d399' : '#e8eef9'; c.strokeStyle = '#0a1020'; c.lineWidth = 2;
      c.beginPath(); c.arc(sn.x, sn.y, 5, 0, 7); c.fill(); c.stroke();
    });
    c.fillStyle = 'rgba(10,16,32,.8)'; c.fillRect(10, 10, 150, 26);
    c.fillStyle = this.status === 'done' ? '#34d399' : this.status === 'failed' ? '#f87171' : '#22d3ee';
    c.font = '14px monospace'; c.fillText(this.status.toUpperCase() + '  ' + f2(this.time) + 's', 18, 28);
    this.dirty = false;
  };

  let lastTs = 0;
  function loop(ts) {
    const dt = Math.min((ts - lastTs) / 1000 || 0, 0.1); lastTs = ts;
    Sim.all.forEach((s) => {
      if (!s.visible) return; // offscreen sims freeze, saves battery
      if (s.running) {
        s.acc += dt; let n = 0;
        while (s.acc >= DT && n < MAX_STEPS && s.running) { s.step(false); s.acc -= DT; n++; }
        if (n === MAX_STEPS) s.acc = 0;
        s.dirty = true;
      }
      if (s.dirty) { s.draw(); if (s.onFrame) { try { s.onFrame(s); } catch (e) { console.error(e); } } }
    });
    requestAnimationFrame(loop);
  }
  if (typeof window.requestAnimationFrame === 'function') requestAnimationFrame(loop);

  Sim.DT = DT;
  R.Sim = Sim;
})();
