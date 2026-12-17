// challenges.js - the 4 levels + the final mission. nothing auto-completes, the robot has to actually drive there.
(function () {
  const R = window.ROBO;
  const S = R.store.data.settings, P = R.store.data.progress;
  const $ = (s) => document.querySelector(s);

  const LEVELS = [
    { id: 'first', name: 'First Contact', obj: 'Get the robot along a straight line to the checkered finish square.', concept: 'Feedback loop: sense -> decide -> act, over and over. Even a straight line needs it, because tiny errors add up.', hint: 'Default settings should work. Try changing one thing and see what happens!' },
    { id: 'turn', name: 'The Turn', obj: 'Follow the curvy track to the finish.', concept: 'Curves make the line drift sideways under the sensors, so the error grows and the controller has to correct it.', hint: 'If it slides off, raise Kp a bit or slow down.' },
    { id: 'challenge', name: 'The Challenge', obj: 'Handle sharper turns and a skinnier line (12 px).', concept: 'Narrow line + wide sensors = the sensors straddle it and see nothing. Sensor spacing should be about the line width.', hint: 'Try spacing near 8-12 px and keep an eye on speed.' },
    { id: 'engineer', name: "Engineer's Test", obj: 'Cross the junction-like side lines without getting fooled.', concept: 'Crossing lines trigger both sensors at once. A good controller treats "both on line" as "go straight", not as a reason to panic.', hint: 'Slow down a little on the tricky bits. Fast + sharp = trouble.' }
  ];

  // generic helpful feedback after a failed run (based on the actual settings, not random)
  function advice(reason, s) {
    if (reason === 'offmap') return 'The robot drove off the arena. It was probably going too fast to correct in time' + (s.speed > 150 ? ' (your speed is ' + s.speed + ').' : '.') + ' Try slowing down or raising Kp.';
    if (reason === 'timeout') return 'Too slow. Raise the speed a bit.';
    if (s.spacing > 20) return 'Your sensors are ' + s.spacing + 'px apart - the line is skinnier than that, so both sensors see floor. Bring them closer.';
    if (s.threshold > 0.75 || s.threshold < 0.15) return 'Threshold ' + s.threshold + ' is badly calibrated, so the sensors misjudge floor vs line. Try ~0.4.';
    if (s.algo === 'p' && s.kp < 0.6) return 'Kp is low, so the robot corrects too lazily. Raise it.';
    return 'It lost the line. Slower speed or a better Kp usually helps.';
  }
  R.advice = advice;

  function setBar(el, v) { if (el) el.style.width = Math.round(v * 100) + '%'; }
  function btnLabel(btn, sim) { btn.textContent = sim.running ? 'Pause' : sim.status === 'paused' ? 'Resume' : 'Start'; }

  function initArena() {
    let cur = 0;
    const msg = $('#arena-status');
    const sim = new R.Sim($('#arena-canvas'), {
      lostLimit: 3, timeLimit: 60,
      onFrame: (s) => { setBar($('#arena-bar'), s.progress); btnLabel($('#arena-start'), s); },
      onEnd: (r) => {
        btnLabel($('#arena-start'), sim);
        if (r.status === 'done') {
          P.levels[LEVELS[cur].id] = Math.min(P.levels[LEVELS[cur].id] || 999, +r.time.toFixed(1)); R.store.save();
          msg.className = 'status ok'; msg.textContent = 'Level complete in ' + r.time.toFixed(1) + 's! ' + (cur < 3 ? 'Try the next level, or tweak settings to beat your time.' : 'You beat all four levels. Time for the final mission!');
        } else { msg.className = 'status bad'; msg.textContent = 'Failed: ' + advice(r.reason, S); }
        drawButtons();
      }
    });
    const host = $('#lv-buttons');
    function drawButtons() {
      host.innerHTML = '';
      LEVELS.forEach((lv, i) => {
        const b = document.createElement('button');
        b.className = 'btn' + (i === cur ? ' primary' : '');
        b.textContent = (P.levels[lv.id] ? '\u2713 ' : '') + (i + 1) + '. ' + lv.name;
        b.addEventListener('click', () => select(i));
        host.appendChild(b);
      });
      $('#arena-count').textContent = LEVELS.filter((l) => P.levels[l.id]).length + ' / 4 levels cleared';
    }
    function select(i) {
      cur = i; const lv = LEVELS[i];
      $('#arena-obj').textContent = lv.obj; $('#arena-concept').textContent = lv.concept; $('#arena-hint').textContent = lv.hint;
      msg.className = 'status'; msg.textContent = 'Adjust settings, then press Start.';
      sim.setTrack(lv.id); setBar($('#arena-bar'), 0); drawButtons(); btnLabel($('#arena-start'), sim);
    }
    $('#arena-start').addEventListener('click', () => { sim.toggle(); btnLabel($('#arena-start'), sim); });
    $('#arena-reset').addEventListener('click', () => { sim.reset(); setBar($('#arena-bar'), 0); msg.className = 'status'; msg.textContent = 'Reset. Ready when you are.'; btnLabel($('#arena-start'), sim); });
    R.ui.buildControls($('#arena-controls'), ['algo', 'speed', 'kp', 'turn', 'spacing', 'threshold']);
    select(0);
  }

  function initMission() {
    const msg = $('#m-status'), done = $('#m-done');
    const sim = new R.Sim($('#m-canvas'), {
      lostLimit: 2.5, timeLimit: 60,
      onFrame: (s) => { setBar($('#m-bar'), s.progress); btnLabel($('#m-start'), s); },
      onEnd: (r) => {
        btnLabel($('#m-start'), sim);
        if (r.status === 'done') { P.mission = true; R.store.save(); showDone(r.time); msg.className = 'status ok'; msg.textContent = 'MISSION COMPLETE.'; }
        else { msg.className = 'status bad'; msg.textContent = 'Mission failed: ' + advice(r.reason, S); }
      }
    });
    function showDone(t) {
      done.hidden = false;
      $('#m-summary').textContent = 'Finished in ' + t.toFixed(1) + 's | ' + (S.algo === 'p' ? 'Proportional, Kp ' + S.kp : 'Simple rules, turn ' + S.turn) + ' | speed ' + S.speed + ' px/s | sensor spacing ' + S.spacing + ' px | threshold ' + S.threshold + ' | sensitivity ' + S.sensitivity + 'x | sensors ' + S.lookahead + ' px ahead';
      const learned = ['Sensors only measure reflected light, the robot never "knows" what a line is'];
      if (LEVELS.some((l) => P.levels[l.id])) learned.push('Error = what the sensors say about being off-line; steering = what you do about it');
      if (P.calib) learned.push('Calibration: the threshold has to sit between the line reading and the floor reading');
      if (Object.keys(P.quiz).length) learned.push('You answered ' + Object.keys(P.quiz).length + ' of 7 Learning Hub questions correctly');
      learned.push('Faster robots have less time to correct, so tuning always trades speed vs stability');
      const ul = $('#m-concepts'); ul.innerHTML = '';
      learned.forEach((x) => { const li = document.createElement('li'); li.textContent = x; ul.appendChild(li); });
      done.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    $('#m-start').addEventListener('click', () => { done.hidden = true; sim.toggle(); btnLabel($('#m-start'), sim); });
    $('#m-reset').addEventListener('click', () => { sim.reset(); done.hidden = true; setBar($('#m-bar'), 0); msg.className = 'status'; msg.textContent = 'Reset.'; btnLabel($('#m-start'), sim); });
    $('#m-replay').addEventListener('click', () => { sim.reset(); done.hidden = true; setBar($('#m-bar'), 0); msg.className = 'status'; msg.textContent = 'Replay: tweak the settings and try to go faster.'; $('#mission').scrollIntoView({ behavior: 'smooth' }); });
    R.ui.buildControls($('#m-controls'), ['algo', 'speed', 'kp', 'turn', 'spacing', 'threshold', 'sensitivity', 'lookahead']);
    sim.setTrack('mission');
  }

  R.initArena = initArena; R.initMission = initMission;
})();
