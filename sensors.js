// sensors.js - the two IR sensors. they stick out in front of the robot, left and right.
(function () {
  const R = window.ROBO;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // sensitivity = contrast gain around 0.5 (simplified! real sensors depend on hardware, distance, ambient light etc)
  function interpret(raw, s) {
    const value = clamp01(0.5 + (raw - 0.5) * s.sensitivity);
    const onLine = value < s.threshold;
    return { raw, value, onLine, strength: onLine ? (s.threshold - value) / s.threshold : 0 };
  }

  function readOne(track, s, x, y) {
    const r = interpret(track.brightnessAt(x, y), s);
    r.x = x; r.y = y;
    return r;
  }

  // sensor positions are relative to the robot's heading (rotate them with the robot)
  function read(robot, s, track) {
    const fx = Math.cos(robot.heading), fy = Math.sin(robot.heading);
    const rx = -fy, ry = fx; // the robot's "right" (screen y points down so this is clockwise)
    const cx = robot.x + fx * s.lookahead, cy = robot.y + fy * s.lookahead, off = s.spacing / 2;
    return {
      left: readOne(track, s, cx - rx * off, cy - ry * off),
      right: readOne(track, s, cx + rx * off, cy + ry * off)
    };
  }

  R.sensors = { read, readOne, interpret };
})();
