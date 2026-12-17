// controller.js - the brain. sensors in -> wheel speeds out.
(function () {
  const R = window.ROBO;
  const f2 = (n) => (n >= 0 ? '+' : '') + n.toFixed(2);

  // mem remembers the last direction we saw the line go, so if we lose it we keep turning that way
  function run(s, sens, mem) {
    const L = sens.left, Rt = sens.right;
    let error, steer, label;

    if (s.algo === 'rules') {
      error = (Rt.onLine ? 1 : 0) - (L.onLine ? 1 : 0);
      if (L.onLine && Rt.onLine) { steer = 0; label = 'Both sensors on the line -> go straight'; }
      else if (L.onLine) { steer = -s.turn; label = 'Only LEFT sensor on the line -> turn left'; }
      else if (Rt.onLine) { steer = s.turn; label = 'Only RIGHT sensor on the line -> turn right'; }
      else { steer = (mem.lastSteer || 0); label = 'Neither sensor sees the line -> LOST, keep turning the way it went'; }
      if (error !== 0) mem.lastSteer = steer;
    } else {
      // proportional control: error = how much more the right sensor sees the line than the left
      error = Rt.strength - L.strength;
      if (!L.onLine && !Rt.onLine) { error = mem.lastError || 0; label = 'Neither sensor sees the line -> LOST, reusing last error'; }
      else { mem.lastError = error; label = 'Steering = Kp x error = ' + s.kp.toFixed(2) + ' x ' + f2(error); }
      steer = s.kp * error;
    }

    // steer>0 means turn right: left wheel speeds up, right wheel slows down
    const lo = -s.speed * 0.6, hi = s.speed * 2.2;
    const clamp = (v) => Math.max(lo, Math.min(hi, v));
    return { vl: clamp(s.speed * (1 + steer)), vr: clamp(s.speed * (1 - steer)), error, steer, label, algo: s.algo };
  }

  R.controller = { run, f2 };
})();
