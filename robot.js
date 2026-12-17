// robot.js - differential drive robot. two wheels, each with its own speed.
// same speed = straight line, different speeds = it turns. thats literally it.
(function () {
  const R = window.ROBO;
  const WHEEL_BASE = 36; // px between the wheels

  // cl/cr = what the controller asks for, vl/vr = what the wheels actually do (motors are laggy, they cant change instantly)
const MOTOR_TAU = 0.12;
function create(x, y, heading) { return { x, y, heading, vl: 0, vr: 0, cl: 0, cr: 0 }; }

  function step(r, dt) {
    const k = 1 - Math.exp(-dt / MOTOR_TAU);
    r.vl += (r.cl - r.vl) * k;
    r.vr += (r.cr - r.vr) * k;
    const v = (r.vl + r.vr) / 2;               // forward speed
    const w = (r.vl - r.vr) / WHEEL_BASE;      // turn rate (left faster => clockwise on screen => turns right)
    const mid = r.heading + (w * dt) / 2;      // midpoint heading = less drift than plain euler
    r.x += Math.cos(mid) * v * dt;
    r.y += Math.sin(mid) * v * dt;
    r.heading += w * dt;
  }

  function draw(c, r) {
    c.save();
    c.translate(r.x, r.y); c.rotate(r.heading);
    c.fillStyle = '#0b1324'; c.fillRect(-12, -22, 24, 8); c.fillRect(-12, 14, 24, 8); // wheels
    c.fillStyle = '#1f6feb'; c.strokeStyle = '#22d3ee'; c.lineWidth = 2;
    c.beginPath(); c.roundRect ? c.roundRect(-22, -15, 44, 30, 6) : c.rect(-22, -15, 44, 30);
    c.fill(); c.stroke();
    c.fillStyle = '#e8eef9'; c.beginPath(); c.moveTo(16, 0); c.lineTo(5, -7); c.lineTo(5, 7); c.fill(); // arrow = front
    c.restore();
  }

  R.robot = { create, step, draw, WHEEL_BASE };
})();
