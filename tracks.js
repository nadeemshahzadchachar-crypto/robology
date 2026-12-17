// tracks.js - all the tracks. The track is just math (a bunch of line segments),
// the sensors measure that same math and the canvas draws that same math, so they can never disagree.
(function () {
  const R = window.ROBO;
  const W = 900, H = 520;
  const FLOOR = 0.79, INK = 0.06, SMUDGE = 0.5; // made-up brightness values for the sim (0 = dark, 1 = bright)

  // catmull-rom spline: turns my few points into a smooth curve
  function smooth(pts) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
      const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 8));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) });
      }
    }
    const last = pts[pts.length - 1];
    out.push({ x: last[0], y: last[1] });
    return out;
  }

  function distToSeg(px, py, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - a.x) * dx + (py - a.y) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  }

  const DEFS = {
    first: { name: 'Level 1 - First Contact', width: 16, points: [[80, 260], [820, 260]] },
    turn: { name: 'Level 2 - The Turn', width: 16, points: [[60, 430], [240, 430], [340, 330], [420, 190], [560, 150], [680, 240], [760, 330], [850, 330]] },
    challenge: { name: 'Level 3 - The Challenge', width: 12, points: [[60, 90], [300, 90], [390, 200], [300, 300], [150, 300], [110, 400], [230, 470], [480, 470], [560, 360], [700, 360], [760, 250], [850, 250]] },
    engineer: {
      name: "Level 4 - Engineer's Test", width: 11,
      points: [[60, 470], [300, 470], [360, 380], [260, 300], [320, 200], [470, 150], [610, 210], [660, 310], [790, 330], [850, 210]],
      stubs: [[150, 430, 150, 510], [180, 300, 260, 300], [470, 100, 470, 200], [700, 260, 700, 380]] // junction-ish stuff
    },
    mission: {
      name: 'Final Mission Track', width: 11,
      points: [[60, 80], [280, 80], [360, 160], [320, 260], [430, 330], [560, 270], [640, 150], [780, 130], [850, 230], [780, 340], [640, 410], [500, 470], [320, 450], [160, 390]],
      stubs: [[180, 40, 180, 120], [700, 100, 700, 180]]
    },
    calib: { name: 'Calibration Bench', width: 16, points: [[40, 260], [860, 260]], smudges: [{ x: 380, y: 330, w: 190, h: 100 }] }
  };

  function build(id) {
    const def = DEFS[id];
    const path = smooth(def.points);
    const segs = [];
    for (let i = 0; i < path.length - 1; i++) segs.push([path[i], path[i + 1]]);
    (def.stubs || []).forEach((s) => segs.push([{ x: s[0], y: s[1] }, { x: s[2], y: s[3] }]));
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
    const half = def.width / 2, smudges = def.smudges || [];
    const clamp01 = (v) => Math.max(0, Math.min(1, v));

    function pointBrightness(x, y) {
      let b = FLOOR;
      for (const s of smudges) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) b = SMUDGE;
      let d = 1e9;
      for (const sg of segs) { const dd = distToSeg(x, y, sg[0], sg[1]); if (dd < d) d = dd; }
      const cover = clamp01(half + 0.5 - d); // soft edge = 1px antialias
      return b + (INK - b) * cover;
    }

    let sprite = null;
    const track = {
      id, name: def.name, width: def.width, path, total: cum[cum.length - 1],
      start: { x: path[0].x, y: path[0].y, heading: Math.atan2(path[3].y - path[0].y, path[3].x - path[0].x) },
      finish: { x: path[path.length - 1].x, y: path[path.length - 1].y },
      // a sensor looks at a tiny spot (5 samples), not one infinitely small point
      brightnessAt(x, y) {
        return (pointBrightness(x, y) + pointBrightness(x + 2, y) + pointBrightness(x - 2, y) + pointBrightness(x, y + 2) + pointBrightness(x, y - 2)) / 5;
      },
      // how far along the track are we (0..1) and how far from the line
      progressAt(x, y) {
        let bi = 0, bd = 1e9;
        for (let i = 0; i < path.length; i++) {
          const d = Math.hypot(x - path[i].x, y - path[i].y);
          if (d < bd) { bd = d; bi = i; }
        }
        return { t: cum[bi] / track.total, dist: bd };
      },
      getSprite() { // only runs in the browser, node tests skip this
        if (sprite) return sprite;
        sprite = document.createElement('canvas');
        sprite.width = W * 2; sprite.height = H * 2;
        const c = sprite.getContext('2d');
        c.scale(2, 2);
        c.fillStyle = '#c9d1db'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#bcc6d2'; c.lineWidth = 1;
        for (let x = 0; x <= W; x += 50) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
        for (let y = 0; y <= H; y += 50) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
        c.fillStyle = '#808790';
        smudges.forEach((s) => c.fillRect(s.x, s.y, s.w, s.h));
        c.strokeStyle = '#10141b'; c.lineWidth = def.width; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); path.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke();
        (def.stubs || []).forEach((s) => { c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke(); });
        return sprite;
      }
    };
    return track;
  }

  const cache = {};
  R.tracks = {
    W, H, FLOOR, INK, SMUDGE,
    ids: ['first', 'turn', 'challenge', 'engineer', 'mission'],
    get(id) { return cache[id] || (cache[id] = build(id)); },
    name(id) { return DEFS[id].name; }
  };
})();
