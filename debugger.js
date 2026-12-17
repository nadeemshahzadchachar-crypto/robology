// debugger.js - all the live panel stuff: decision log, telemetry, graph, and the slider builder
(function () {
  const R = window.ROBO;
  const ui = (R.ui = {});
  const S = R.store.data.settings;
  const f2 = (n) => n.toFixed(2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const mmss = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return '[' + String(m).padStart(2, '0') + ':' + (s < 10 ? '0' : '') + s.toFixed(1) + ']'; };

  ui.log = function (list, t, msg, kind) {
    if (!list) return;
    const li = document.createElement('li');
    li.className = 'k-' + kind;
    const ts = document.createElement('span'); ts.className = 'ts'; ts.textContent = mmss(t || 0);
    li.append(ts, ' ' + msg);
    list.appendChild(li);
    while (list.children.length > 80) list.removeChild(list.firstChild); // dont let it grow forever
    list.scrollTop = list.scrollHeight;
  };

  // fills every [data-f="..."] element inside root with live numbers from the sim
  ui.update = function (root, sim) {
    if (!root || !sim.last) return;
    const set = (f, v) => root.querySelectorAll('[data-f="' + f + '"]').forEach((e) => (e.textContent = v));
    const { sensors: sn, ctl } = sim.last, rb = sim.robot;
    const word = (x) => f2(x.value) + (x.onLine ? ' LINE' : ' floor');
    const w = (rb.vl - rb.vr) / R.robot.WHEEL_BASE, v = (rb.vl + rb.vr) / 2;
    const deg = (((rb.heading * 180) / Math.PI) % 360 + 360) % 360;
    set('sensL', word(sn.left)); set('sensR', word(sn.right));
    set('algo', ctl.algo === 'p' ? 'Proportional (Kp=' + S.kp.toFixed(2) + ')' : 'Simple rules');
    set('error', R.controller.f2(ctl.error)); set('steer', R.controller.f2(ctl.steer));
    set('vl', Math.round(ctl.vl) + ' px/s'); set('vr', Math.round(ctl.vr) + ' px/s');
    set('x', Math.round(rb.x)); set('y', Math.round(rb.y)); set('heading', Math.round(deg) + '\u00b0');
    set('status', sim.status); set('time', sim.time.toFixed(1) + 's');
    set('chainSense', 'L ' + f2(sn.left.value) + ' / R ' + f2(sn.right.value));
    set('chainMove', 'speed ' + Math.round(v) + ' px/s, turn rate ' + w.toFixed(2) + ' rad/s');
    set('motors', 'L ' + Math.round(ctl.vl) + ' / R ' + Math.round(ctl.vr));
    const max = S.speed * 2.2;
    root.querySelectorAll('[data-bar]').forEach((b) => { b.style.width = clamp((Math.abs(ctl[b.dataset.bar]) / max) * 100, 0, 100) + '%'; });
    const code = (sn.left.onLine ? '1' : '0') + (sn.right.onLine ? '1' : '0');
    root.querySelectorAll('[data-rule]').forEach((e) => e.classList.toggle('on', S.algo === 'rules' && e.dataset.rule === code));
    const kpNote = S.kp < 0.6 ? 'Kp is LOW: the robot reacts lazily and may slide off sharp curves.'
      : S.kp <= 2.5 ? 'Kp is in a comfy range: corrections match how far off the robot is.'
      : 'Kp is HIGH: it overcorrects, so expect wobbling (worse at high speed).';
    set('kpNote', S.algo === 'p' ? kpNote : 'Simple rules mode ignores Kp. Switch the algorithm to Proportional to use it.');
  };

  // tiny live graph: error + steering over the last ~5 seconds
  ui.Graph = function (canvas) { this.c = canvas; this.err = []; this.st = []; };
  ui.Graph.prototype.push = function (e, s) {
    this.err.push(e); this.st.push(s);
    if (this.err.length > 300) { this.err.shift(); this.st.shift(); }
  };
  ui.Graph.prototype.clear = function () { this.err = []; this.st = []; this.draw(); };
  ui.Graph.prototype.draw = function () {
    const c = this.c.getContext('2d'), w = this.c.width, h = this.c.height;
    c.clearRect(0, 0, w, h); c.fillStyle = '#0a1020'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#243558'; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
    const line = (arr, col) => {
      c.strokeStyle = col; c.lineWidth = 2; c.beginPath();
      arr.forEach((v, i) => { const x = (i / 300) * w, y = h / 2 - clamp(v, -2, 2) * (h / 4.4); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.stroke();
    };
    line(this.err, '#22d3ee'); line(this.st, '#fbbf24');
  };

  // ---------- slider builder (shared settings, every slider copy stays in sync) ----------
  const SPEC = {
    algo: { label: 'Algorithm', type: 'select', opts: [['p', 'Proportional (Kp)'], ['rules', 'Simple rules']], tip: 'How the robot turns sensor readings into steering.' },
    speed: { label: 'Speed', min: 40, max: 240, step: 5, unit: ' px/s', tip: 'Base wheel speed. Faster = less time to react.' },
    kp: { label: 'Kp (proportional gain)', min: 0, max: 4, step: 0.05, unit: '', tip: 'How hard the robot steers per unit of error.' },
    turn: { label: 'Turning sensitivity (rules mode)', min: 0.2, max: 1.5, step: 0.05, unit: '', tip: 'How sharply the simple-rules robot turns.' },
    spacing: { label: 'Sensor spacing', min: 4, max: 60, step: 1, unit: ' px', tip: 'Distance between the two sensors.' },
    threshold: { label: 'Sensor threshold', min: 0.05, max: 0.95, step: 0.01, unit: '', tip: 'Readings below this count as "line".' },
    sensitivity: { label: 'Sensor sensitivity', min: 0.5, max: 2, step: 0.05, unit: 'x', tip: 'Contrast gain on the raw reading (simplified).' },
    lookahead: { label: 'Sensor position (ahead of axle)', min: 0, max: 40, step: 1, unit: ' px', tip: 'How far in front of the wheels the sensors sit.' }
  };
  const registry = [], listeners = [];

  ui.syncControls = function () {
    registry.forEach((r) => { r.el.value = S[r.k]; if (r.out) r.out.textContent = (r.k === 'algo' ? '' : (+S[r.k]).toString() + r.unit); });
  };
  ui.onChange = (fn) => listeners.push(fn);

  ui.buildControls = function (host, keys) {
    if (!host) return;
    keys.forEach((k) => {
      const sp = SPEC[k], id = host.id + '-' + k;
      const row = document.createElement('div'); row.className = 'ctl';
      const lab = document.createElement('label'); lab.htmlFor = id; lab.textContent = sp.label; lab.title = sp.tip;
      let el, out = null;
      if (sp.type === 'select') {
        el = document.createElement('select');
        sp.opts.forEach((o) => { const op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; el.appendChild(op); });
      } else {
        el = document.createElement('input'); el.type = 'range';
        el.min = sp.min; el.max = sp.max; el.step = sp.step;
        out = document.createElement('output'); out.htmlFor = id;
      }
      el.id = id; el.title = sp.tip;
      el.addEventListener('input', () => {
        S[k] = sp.type === 'select' ? el.value : parseFloat(el.value);
        R.store.save(); ui.syncControls();
        Sim_refresh(); listeners.forEach((fn) => fn(k));
      });
      row.append(lab, el); if (out) row.appendChild(out);
      host.appendChild(row);
      registry.push({ k, el, out, unit: sp.unit });
    });
    ui.syncControls();
  };
  function Sim_refresh() { R.Sim.all.forEach((s) => { if (s.track && !s.running) s.peek(); }); }
  ui.refreshSims = Sim_refresh;
})();
