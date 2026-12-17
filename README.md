# 🤖 ROBOLOGY — Teach a Robot to See.

### An Interactive Robotics Laboratory | Learn by Experimenting, Not Just Reading.

**ROBOLOGY** is an interactive educational experience that explores how autonomous line-following robots perceive their surroundings, interpret sensor readings, make decisions, and navigate using feedback control.

Instead of simply explaining robotics through text, ROBOLOGY invites visitors to become engineers: configure sensors, experiment with control algorithms, observe robot behaviour, debug decisions, and solve navigation challenges.

> What happens when a robot loses the line? Can you figure out why — and teach it to navigate better?

## 🌐 Explore ROBOLOGY

**Live Website:** [ADD YOUR GITHUB PAGES URL]

**Source Code:** [ADD YOUR GITHUB REPOSITORY URL]

## ✨ What You Can Explore

1. **Discover** – How an IR reflective sensor "sees" different surfaces, and why sensor placement matters.
2. **Robot Lab** – A virtual line-following robot driven by real simulated sensor readings. Start, pause, reset, step, and change speed, Kp, turning sensitivity, sensor spacing, threshold, sensitivity and sensor position. Three tabs sit beside the canvas:
   - **Settings** – all the sliders.
   - **Control Room** – rule-based vs proportional control, live error / steering / motor outputs and a response graph.
   - **Live Debugger** – a decision log generated from real simulation events, live telemetry, and single-step mode.
3. **Sensor Studio** – Drag the robot across a line, clean floor and a shadowy patch, and find a threshold that calibrates all three.
4. **Challenge Arena** – Four levels (First Contact, The Turn, The Challenge, Engineer's Test). Nothing auto-completes: the robot has to really reach the finish.
5. **Experiment Notebook** – Save settings and observations in LocalStorage, keep your best successful run, reload old configurations.
6. **Learning Hub** – Seven short lessons with a mini demo and a question each.
7. **Final Mission** – Configure, tune and finish a long track, then get a completion summary.

## 🎯 Learning Objectives

- Infrared reflective sensing
- Sensor calibration and thresholds
- Differential-drive movement
- Robot positioning and orientation
- Rule-based control
- Proportional control
- Feedback systems
- Autonomous line navigation
- Engineering experimentation and debugging

## 🧪 How It Works

ROBOLOGY uses a simplified two-dimensional simulation model.

The virtual robot has a position, heading, sensor locations, and independently controlled left and right wheel speeds. The simulation runs on a fixed 60 Hz timestep; the display just decides how many fixed steps to run per frame.

Each tick: sensors sample the real track geometry (positions rotated with the robot's heading) → the controller calculates error and steering → wheel speeds are set (with a little motor lag) → differential-drive movement updates position and heading (`v = (vl + vr) / 2`, `ω = (vl − vr) / wheelBase`).

**Environment → Sensors → Controller → Motors → Movement → Environment**

The track is one set of line segments that is used both to draw the picture and to measure brightness, so sensors can never disagree with what you see.

## 🛠️ Technology

HTML5 · CSS3 · Vanilla JavaScript · Canvas API · SVG · Browser LocalStorage

Static website: no backend, database, authentication, build tools, paid APIs or external assets. Works offline.

## 🚀 Getting Started

### Run locally
1. Clone or download this repository.
2. Open the project folder.
3. Double-click `index.html` (any modern browser). VS Code Live Server also works.

### Deploy on GitHub Pages
1. Open repository **Settings**.
2. Select **Pages**.
3. Choose **Deploy from a branch**.
4. Select `main` and `/ (root)`.
5. Save.

Your website will be available at `https://YOUR-USERNAME.github.io/robology/`

## 📁 Project Structure

```text
ROBOLOGY/
├── index.html
├── README.md
├── LICENSE
├── css/
│   ├── style.css        main look
│   ├── responsive.css   phones and tablets
│   └── animations.css   small animations + reduced-motion
├── js/
│   ├── storage.js       LocalStorage (settings, notebook, progress)
│   ├── tracks.js        track geometry + brightness lookup + drawing
│   ├── sensors.js       the two sensors (threshold, sensitivity)
│   ├── robot.js         differential drive + motor lag
│   ├── controller.js    rules + proportional control
│   ├── simulator.js     fixed-timestep engine, events, pause/reset/step
│   ├── debugger.js      log, telemetry, graph, slider builder
│   ├── challenges.js    four levels + final mission
│   ├── learning.js      seven lessons
│   └── app.js           navigation, Discover, Lab, Studio, Notebook
└── assets/              (empty - everything is drawn with code)
```

## 📚 Educational Approach

1. Ask a question.
2. Change a variable.
3. Observe the result.
4. Understand the underlying concept.
5. Experiment again.

## ⚙️ Simulation Limitations

ROBOLOGY is an educational simulation, not a replacement for physical robotics hardware.

- Flat 2D world, no wheel slip or real inertia (only a simple first-order motor lag).
- Sensor readings are an illustrative brightness model with no noise or ambient light. They are **not** hardware specifications; real readings depend on sensor design, surface reflectivity, distance and calibration.
- A two-sensor robot can only tell which side the line is on. It is not a full autonomous navigation system.
- Simulations that are scrolled off-screen freeze to save battery.

## 🌍 Project Motivation

Robotics can appear intimidating when presented only through equations, documentation, or hardware demos. ROBOLOGY lets anyone experiment with a virtual robot and discover how autonomous navigation works.

## 🏁 Challenge

Created as an educational explorable for the Hack Club Explorables Challenge.

## 👨‍💻 Creator

Created by **Nadeem Shahzad**

An independent student engineering project exploring robotics, programming, interactive learning, and educational technology.

## 📄 License

MIT — see [LICENSE](LICENSE).

---

**ROBOLOGY — Don't just watch robots work. Discover how they think.**
