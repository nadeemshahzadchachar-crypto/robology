// learning.js - the 7 mini lessons. each one: short text, a slider demo, a real-life example, and 1 question.
(function () {
  const R = window.ROBO;
  const P = R.store.data.progress;

  const TOPICS = [
    { id: 'ir', title: '1. Infrared sensors', text: 'An IR reflective sensor shoots out invisible light and measures how much bounces back. More bounce = brighter surface.', ex: 'Your phone dims itself near your ear using a similar idea.',
      demo: { label: 'Distance to surface (mm)', min: 2, max: 30, val: 8, fn: (v) => 'At ' + v + 'mm roughly ' + Math.round(100 / (1 + Math.pow(v / 14, 2)) / 1.3) + '% of the light returns (illustrative curve, real sensors differ).' },
      q: { t: 'What does the sensor actually measure?', o: ['How much IR light bounces back', 'The color name of the floor', 'The temperature'], a: 0, why: 'It only measures returned light. Colors and lines are our interpretation.' } },
    { id: 'refl', title: '2. Reflectivity', text: 'Light surfaces bounce back lots of IR, matte dark surfaces absorb it. That contrast is how the robot tells line from floor.', ex: 'Black electrical tape on a white table is the classic line-following setup.',
      demo: { label: 'Surface darkness (%)', min: 0, max: 100, val: 50, fn: (v) => 'About ' + (100 - v) + '% of IR bounces back. ' + (v > 70 ? 'The sensor sees: LINE.' : v < 30 ? 'The sensor sees: FLOOR.' : 'Gray zone - this is where thresholds matter.') },
      q: { t: 'Which usually reflects more IR light?', o: ['Matte black tape', 'White paper'], a: 1, why: 'White paper reflects most light. (Shiny black can fool sensors though!)' } },
    { id: 'diff', title: '3. Differential drive', text: 'Two wheels, driven separately. Same speed = straight. One faster = it curves toward the slower side.', ex: 'Tanks and robot vacuums steer like this.',
      demo: { label: 'Left wheel speed minus right wheel speed', min: -100, max: 100, val: 0, fn: (v) => v === 0 ? 'Equal speeds: straight ahead.' : 'Left is ' + (v > 0 ? 'faster, so the robot turns RIGHT' : 'slower, so the robot turns LEFT') + ' (turn strength ' + Math.abs(v) + ').' },
      q: { t: 'Left wheel faster than right wheel. Where does it turn?', o: ['Left', 'Right'], a: 1, why: 'It curves toward the slower wheel, so to the right.' } },
    { id: 'fb', title: '4. Feedback control', text: 'Measure the result, compare it to what you wanted, correct, repeat. The robot does this about 60 times a second here.', ex: 'A thermostat, or you steering a bike.',
      demo: { label: 'How far off the line (mm, negative = left)', min: -20, max: 20, val: 0, fn: (v) => v === 0 ? 'Perfectly centered: no correction needed.' : 'Line is ' + Math.abs(v) + 'mm to the ' + (v < 0 ? 'left' : 'right') + ' -> steer ' + (v < 0 ? 'left' : 'right') + '.' },
      q: { t: 'Feedback control means...', o: ['Using the measured result to adjust the next action', 'Following a pre-recorded path'], a: 0, why: 'Pre-recorded paths drift. Feedback fixes mistakes as they happen.' } },
    { id: 'p', title: '5. Proportional control', text: 'Steer in proportion to the error: steering = Kp x error. Bigger error, bigger correction.', ex: 'Cruise control pushes harder when you are further below the target speed.',
      demo: { label: 'Kp x 10', min: 0, max: 40, val: 14, fn: (v) => { const k = v / 10; return 'Kp=' + k.toFixed(1) + ': ' + (k < 0.6 ? 'too lazy, slides off curves.' : k <= 2.5 ? 'nice and smooth.' : 'overcorrects and wobbles.'); } },
      q: { t: 'What can a Kp that is far too high cause?', o: ['Overcorrecting and wobbling', 'The robot never moves'], a: 0, why: 'It swings past the line, then overcorrects the other way.' } },
    { id: 'cal', title: '6. Calibration', text: 'Your threshold must sit between what the line reads and what the floor reads, or sensors guess wrong.', ex: 'Real robots re-calibrate when lighting changes.',
      demo: { label: 'Threshold x 100 (line reads ~6, floor reads ~79)', min: 0, max: 100, val: 45, fn: (v) => v <= 6 ? 'Too low: even the line looks like floor.' : v >= 79 ? 'Too high: the floor looks like a line!' : 'Between line and floor: works.' },
      q: { t: 'Floor reads 0.80. Threshold 0.95 does what?', o: ['Treats the floor as the line', 'Ignores everything'], a: 0, why: 'Anything below 0.95 counts as line, and 0.80 is below 0.95.' } },
    { id: 'nav', title: '7. Autonomous navigation', text: 'Two sensors only tell you which side the line is on. Real autonomous robots use many sensors (cameras, lidar, wheel encoders) and much smarter software.', ex: 'Warehouse robots follow lines and use cameras and lidar to avoid obstacles.',
      demo: { label: 'Number of sensors', min: 1, max: 8, val: 2, fn: (v) => v === 1 ? 'Cannot even tell which side the line is on.' : v === 2 ? 'Knows left vs right. Our sim stops here.' : 'Can measure WHERE the line is, so steering gets smoother.' },
      q: { t: 'Is our 2-sensor robot a full self-driving system?', o: ['Yes', 'No, it is a simple teaching model'], a: 1, why: 'It only follows a painted line. Real navigation is way more complex.' } }
  ];

  function init() {
    const grid = document.getElementById('learn-grid');
    TOPICS.forEach((t) => {
      const c = document.createElement('article'); c.className = 'panel lesson';
      const id = 'lh-' + t.id;
      c.innerHTML = '<h3></h3><p class="txt"></p><div class="demo"><label for="' + id + '"></label><input type="range" id="' + id + '"><p class="demo-out" aria-live="polite"></p></div><p class="ex"><strong>In real life:</strong> <span></span></p><div class="quiz"><p class="qt"></p><div class="opts"></div><p class="fb" aria-live="polite"></p></div>';
      c.querySelector('h3').textContent = t.title; c.querySelector('.txt').textContent = t.text; c.querySelector('.ex span').textContent = t.ex;
      const r = c.querySelector('input'), out = c.querySelector('.demo-out');
      c.querySelector('label').textContent = t.demo.label;
      r.min = t.demo.min; r.max = t.demo.max; r.value = t.demo.val;
      const upd = () => (out.textContent = t.demo.fn(+r.value)); r.addEventListener('input', upd); upd();
      c.querySelector('.qt').textContent = 'Check: ' + t.q.t;
      const fb = c.querySelector('.fb');
      t.q.o.forEach((o, i) => {
        const b = document.createElement('button'); b.className = 'btn small'; b.textContent = o;
        b.addEventListener('click', () => {
          if (i === t.q.a) { fb.textContent = 'Correct! ' + t.q.why; fb.className = 'fb ok'; P.quiz[t.id] = true; R.store.save(); }
          else { fb.textContent = 'Not quite. Try again - hint: ' + t.q.why.split('.')[0] + '.'; fb.className = 'fb bad'; }
        });
        c.querySelector('.opts').appendChild(b);
      });
      grid.appendChild(c);
    });
  }
  R.initLearning = init;
})();
