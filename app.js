// app.js - glues everything together: nav, discover demo, lab, studio, notebook.
(function () {
  const R = window.ROBO, ui = R.ui;
  const S = R.store.data.settings, D = R.store.data;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const f2 = (n) => n.toFixed(2);

  // ---------- nav ----------
  const burger = $('#burger'), links = $('#navlinks');
  burger.addEventListener('click', () => { const o = links.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
  $$('a', links).forEach((a) => a.addEventListener('click', () => { links.classList.remove('open'); burger.setAttribute('aria-expanded', false); }));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) $$('a', links).forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section').forEach((s) => io.observe(s));
  }
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const hero = $('#hero-svg'); if (hero && hero.pauseAnimations) hero.pauseAnimations();
  }

  // ---------- discover: how does a robot see ----------
  const SURF = { white: ['White paper', 0.85], wood: ['Wooden floor', 0.55], shiny: ['Glossy black plastic', 0.3], tape: ['Matte black tape', 0.08] };
  ['l', 'r'].forEach((side) => {
    const sel = $('#dz-' + side + '-surf');
    Object.keys(SURF).forEach((k) => { const o = document.createElement('option'); o.value = k; o.textContent = SURF[k][0]; sel.appendChild(o); });
    sel.value = side === 'l' ? 'white' : 'tape';
    sel.addEventListener('input', discover);
  });
  $('#dz-dist').addEventListener('input', discover);
  function discover() {
    const d = +$('#dz-dist').value; $('#dz-dist-out').textContent = d + ' mm';
    const fall = (x) => 1 / (1 + Math.pow(x / 14, 2));
    const reading = {};
    ['l', 'r'].forEach((side) => {
      const refl = SURF[$('#dz-' + side + '-surf').value][1];
      const v = Math.min(1, refl * (fall(d) / fall(8))); // pretend 8mm is the sweet spot (made up number)
      reading[side] = v;
      $('#dz-' + side + '-bar').style.width = v * 100 + '%';
      $('#dz-' + side + '-val').textContent = f2(v);
      $('#dz-' + side + '-state').textContent = v < 0.4 ? 'reads DARK' : 'reads LIGHT';
    });
    const dk = (v) => v < 0.4;
    $('#dz-explain').textContent = dk(reading.l) && dk(reading.r) ? 'Both sensors read dark: either the line is under both, or you are too far away and everything looks dim.'
      : !dk(reading.l) && !dk(reading.r) ? 'Both read light: the robot sees plain floor and does not know where the line is.'
      : dk(reading.l) ? 'Left reads dark, right reads light: the line is on the LEFT, so steer left.' : 'Right reads dark, left reads light: the line is on the RIGHT, so steer right.';
  }
  discover();
  $('#pl-spacing').addEventListener('input', placement);
  function placement() {
    const sp = +$('#pl-spacing').value; $('#pl-out').textContent = sp + ' px';
    const lx = 150 - sp * 1.5, rx = 150 + sp * 1.5; // line is 16px wide in the sim, drawn 3x here
    [['pl-l', lx], ['pl-r', rx]].forEach((p) => { const e = $('#' + p[0]); e.setAttribute('cx', p[1]); e.setAttribute('fill', Math.abs(p[1] - 150) < 24 ? '#34d399' : '#e8eef9'); });
    $('#pl-note').textContent = sp < 6 ? 'Sensors almost on top of each other: they cannot tell which side the line drifted to.' : sp <= 14 ? 'Both sensors sit around the line edges. A tiny drift flips one sensor, which is exactly what we want.' : 'Sensors are wider than the line, so both see floor and the robot has no clue where the line is.';
  }
  placement();

  // ---------- robot lab ----------
  const labRoot = $('#lab');
  const graph = new ui.Graph($('#lab-graph'));
  const dbg = $('#dbg-log');
  let lastUI = 0;
  const lab = new R.Sim($('#lab-canvas'), {
    lostLimit: 6, timeLimit: 180,
    onEvent: (t, m, k) => ui.log(dbg, t, m, k),
    onFrame: (s) => {
      if (s.running) graph.push(s.last.ctl.error, s.last.ctl.steer);
      const now = performance.now();
      if (now - lastUI > 90 || !s.running) { lastUI = now; ui.update(labRoot, s); graph.draw(); }
      $('#lab-start').textContent = s.running ? 'Pause' : s.status === 'paused' ? 'Resume' : 'Start';
    },
    onEnd: (r) => {
      const st = $('#lab-status'); $('#lab-start').textContent = 'Start';
      if (r.status === 'done') {
        st.className = 'status ok'; st.textContent = 'Finished in ' + r.time.toFixed(1) + 's. Saved to your notebook as a candidate for "best run".';
        if (!D.best || r.time < D.best.time) { D.best = { time: +r.time.toFixed(1), track: lab.track.name, settings: Object.assign({}, S) }; R.store.save(); renderNotebook(); }
      } else { st.className = 'status bad'; st.textContent = 'Failed: ' + R.advice(r.reason, S); }
    }
  });
  R.tracks.ids.forEach((id) => { const o = document.createElement('option'); o.value = id; o.textContent = R.tracks.name(id); $('#lab-track').appendChild(o); });
  $('#lab-track').addEventListener('change', (e) => { lab.setTrack(e.target.value); graph.clear(); ui.update(labRoot, lab); });
  ui.buildControls($('#lab-controls'), ['algo', 'speed', 'kp', 'turn', 'spacing', 'threshold', 'sensitivity', 'lookahead']);
  $('#lab-start').addEventListener('click', () => { lab.toggle(); $('#lab-status').className = 'status'; $('#lab-status').textContent = lab.running ? 'Running...' : 'Paused.'; });
  $('#lab-reset').addEventListener('click', () => { lab.reset(); graph.clear(); ui.update(labRoot, lab); $('#lab-status').className = 'status'; $('#lab-status').textContent = 'Reset. Change a setting and hit Start.'; });
  const stepBtn = (n) => () => { for (let i = 0; i < n; i++) lab.stepOnce(); ui.update(labRoot, lab); };
  $('#lab-step').addEventListener('click', stepBtn(1)); $('#dbg-step').addEventListener('click', stepBtn(1)); $('#dbg-step10').addEventListener('click', stepBtn(10));
  $('#dbg-clear').addEventListener('click', () => (dbg.innerHTML = ''));
  lab.setTrack('first'); ui.update(labRoot, lab);

  // tabs (arrow keys work too)
  const tabs = $$('.tab', labRoot);
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); select(n); } });
  });
  function select(t) { tabs.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('#' + x.dataset.panel).hidden = !on; }); }
  select(tabs[0]);

  // ---------- sensor studio ----------
  const studio = new R.Sim($('#studio-canvas'), { onFrame: studioUI });
  studio.setTrack('calib'); studio.robot.x = 200; studio.robot.y = 262; studio.peek();
  ui.buildControls($('#studio-controls'), ['spacing', 'threshold', 'sensitivity', 'lookahead']);
  const cv = $('#studio-canvas');
  let dragging = false;
  const moveTo = (e) => { const r = cv.getBoundingClientRect(); studio.robot.x = Math.max(20, Math.min(880, ((e.clientX - r.left) * 900) / r.width)); studio.robot.y = Math.max(20, Math.min(500, ((e.clientY - r.top) * 520) / r.height)); studio.peek(); };
  cv.addEventListener('pointerdown', (e) => { dragging = true; cv.setPointerCapture(e.pointerId); moveTo(e); });
  cv.addEventListener('pointermove', (e) => { if (dragging) moveTo(e); });
  cv.addEventListener('pointerup', () => (dragging = false));
  cv.addEventListener('keydown', (e) => {
    const m = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (m) { e.preventDefault(); studio.robot.x += m[0]; studio.robot.y += m[1]; studio.peek(); }
  });
  const PROBES = [['The black line', 100, 260, true], ['Clean floor', 120, 140, false], ['Shadowy patch (should count as floor)', 470, 380, false]];
  function studioUI(s) {
    const sn = s.last.sensors;
    $('#st-l').textContent = f2(sn.left.value) + (sn.left.onLine ? ' -> LINE' : ' -> floor');
    $('#st-r').textContent = f2(sn.right.value) + (sn.right.onLine ? ' -> LINE' : ' -> floor');
    const track = R.tracks.get('calib'), list = $('#calib-list'); list.innerHTML = '';
    let good = 0, why = [];
    PROBES.forEach((p) => {
      const r = R.sensors.interpret(track.brightnessAt(p[1], p[2]), S), ok = r.onLine === p[3];
      if (ok) good++; else why.push(p[3] ? 'The line is not detected (threshold too low or sensitivity too low).' : p[0].indexOf('Shadow') === 0 ? 'The shadow fools it (threshold too high).' : 'The floor looks like a line (threshold too high).');
      const li = document.createElement('li'); li.className = ok ? 'ok' : 'bad';
      li.textContent = (ok ? '\u2713 ' : '\u2717 ') + p[0] + ': reads ' + f2(r.value) + ' -> ' + (r.onLine ? 'LINE' : 'floor');
      list.appendChild(li);
    });
    const msg = $('#calib-msg');
    if (good === 3) { msg.className = 'status ok'; msg.textContent = 'Calibrated! The threshold sits between the line and the shadow/floor readings, so detection is reliable.'; if (!D.progress.calib) { D.progress.calib = true; R.store.save(); } }
    else { msg.className = 'status bad'; msg.textContent = why[0] + ' Bad calibration = unreliable detection: the robot will think it sees lines that are not there (or miss real ones).'; }
  }

  // ---------- experiment notebook ----------
  function fmtSet(s) { return (s.algo === 'p' ? 'P Kp ' + s.kp : 'rules ' + s.turn) + ', speed ' + s.speed + ', spacing ' + s.spacing + ', thr ' + s.threshold + ', sens ' + s.sensitivity; }
  function renderNotebook() {
    $('#nb-cur').textContent = fmtSet(S);
    $('#nb-best').textContent = D.best ? D.best.time + 's on ' + D.best.track + ' | ' + fmtSet(D.best.settings) : 'No successful run yet - finish a track in the Robot Lab.';
    const ul = $('#nb-list'); ul.innerHTML = '';
    D.notebook.slice().reverse().forEach((n) => {
      const li = document.createElement('li');
      const t = document.createElement('div'); t.textContent = new Date(n.at).toLocaleString() + ' | ' + n.outcome + ' | ' + fmtSet(n.settings);
      const o = document.createElement('div'); o.className = 'obs'; o.textContent = n.note || '(no note)';
      const b = document.createElement('button'); b.className = 'btn small'; b.textContent = 'Load these settings';
      b.addEventListener('click', () => { Object.assign(S, n.settings); R.store.save(); ui.syncControls(); ui.refreshSims(); renderNotebook(); });
      li.append(t, o, b); ul.appendChild(li);
    });
  }
  ui.onChange(() => $('#nb-cur') && ($('#nb-cur').textContent = fmtSet(S)));
  $('#nb-save').addEventListener('click', () => {
    const note = $('#nb-note').value.trim();
    D.notebook.push({ at: Date.now(), settings: Object.assign({}, S), note, outcome: lab.status + (lab.status === 'done' ? ' ' + lab.time.toFixed(1) + 's' : '') });
    if (D.notebook.length > 40) D.notebook.shift();
    R.store.save(); $('#nb-note').value = ''; renderNotebook();
  });
  $('#nb-reset').addEventListener('click', () => {
    if (!window.confirm('Wipe your notebook, best run, settings and progress? This cannot be undone.')) return;
    R.store.resetAll(); ui.syncControls(); ui.refreshSims(); renderNotebook(); location.reload();
  });
  renderNotebook();

  // ---------- other modules ----------
  try { R.initArena(); R.initMission(); R.initLearning(); } catch (e) { console.error('init crashed:', e); }
  window.addEventListener('error', (e) => console.error('uncaught:', e.message));
})();
