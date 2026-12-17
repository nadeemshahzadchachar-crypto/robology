// storage.js - saves stuff in localStorage so ur progress doesnt vanish on refresh
// (every js file hangs its stuff off window.ROBO so we dont spam the global scope)
(function () {
  const R = (window.ROBO = window.ROBO || {});
  const KEY = 'robology.v1';

  const DEFAULTS = {
    settings: { algo: 'p', speed: 110, turn: 0.7, spacing: 12, threshold: 0.45, sensitivity: 1, lookahead: 24, kp: 1.4 },
    notebook: [],
    best: null,
    progress: { levels: {}, quiz: {}, calib: false, mission: false }
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function load() {
    const d = clone(DEFAULTS);
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        Object.assign(d.settings, s.settings || {});
        if (Array.isArray(s.notebook)) d.notebook = s.notebook;
        d.best = s.best || null;
        Object.assign(d.progress, s.progress || {});
      }
    } catch (e) {
      // private mode / blocked storage / corrupted json -> just use defaults, no crash
      console.warn('localStorage is being weird, using defaults', e);
    }
    return d;
  }

  const store = {
    data: load(),
    save() { try { window.localStorage.setItem(KEY, JSON.stringify(store.data)); } catch (e) { /* oh well */ } },
    // we mutate in place because the simulators hold a reference to data.settings
    resetAll() {
      const d = clone(DEFAULTS);
      Object.assign(store.data.settings, d.settings);
      store.data.notebook.length = 0;
      store.data.best = null;
      store.data.progress = d.progress;
      store.save();
    }
  };
  R.store = store;
})();
