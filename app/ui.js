(function () {
  const L = window.Logic;
  const KEY = 'moonstep.entries.v1';
  const $ = (id) => document.getElementById(id);

  const FIELDS = {
    flow: ['none', 'spotting', 'light', 'medium', 'heavy'],
    energy: ['low', 'okay', 'high'],
    mood: ['low', 'okay', 'good'],
    sleep: ['poor', 'okay', 'good'],
    symptoms: ['Cramps', 'Headache', 'Bloating', 'Hot flushes', 'Night sweats', 'Joint pain', 'Brain fog', 'Anxiety'],
    activity: ['walk', 'strength', 'other', 'rest'],
  };
  // Garden stages by level. Cosmetic only: no health feature is ever locked.
  const STAGES = [[1, '🌰', 'Seed'], [2, '🌱', 'Sprout'], [4, '🌿', 'Leafy'], [6, '🌷', 'Bud'],
    [9, '🌸', 'Blossom'], [13, '🌳', 'Tree']];

  let memory = {};
  let storageWorks = true;
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; }
    catch { storageWorks = false; return memory; }
  }
  function save(entries) {
    memory = entries;
    try { localStorage.setItem(KEY, JSON.stringify(entries)); }
    catch { storageWorks = false; }
  }

  function today() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  const nice = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  for (const [name, options] of Object.entries(FIELDS)) {
    for (const value of options) {
      const label = document.createElement('label');
      label.className = 'chip';
      const input = document.createElement('input');
      input.type = name === 'symptoms' ? 'checkbox' : 'radio';
      input.name = name;
      input.value = value;
      const text = document.createElement('span');
      text.textContent = value[0].toUpperCase() + value.slice(1);
      label.append(input, text);
      $(name).append(label);
    }
  }

  function fill(entry = {}) {
    for (const input of $('form').querySelectorAll('.chip input')) {
      input.checked = input.name === 'symptoms'
        ? (entry.symptoms || []).includes(input.value)
        : entry[input.name] === input.value;
    }
  }

  function readForm() {
    const data = new FormData($('form'));
    const entry = { symptoms: data.getAll('symptoms') };
    for (const name of ['flow', 'energy', 'mood', 'sleep', 'activity']) {
      if (data.get(name)) entry[name] = data.get(name);
    }
    return entry;
  }

  function render() {
    const entries = load();
    const now = today();
    const xp = L.totalXp(entries);
    const { level, into, need } = L.levelFor(xp);
    const stage = STAGES.filter((s) => level >= s[0]).pop();
    const next = STAGES.find((s) => s[0] > level);
    const week = L.weekCounts(entries)[L.weekStart(now)] || 0;

    $('plant').textContent = stage[1];
    $('level').textContent = `Level ${level} · ${stage[2]}`;
    $('barFill').style.width = `${(into / need) * 100}%`;
    $('xpText').textContent = `${into} of ${need} XP to level ${level + 1}`;
    $('weekText').textContent = week >= L.WEEK_GOAL
      ? `Weekly goal reached: +${L.XP_WEEK_BONUS} XP 🎉`
      : `${week} of ${L.WEEK_GOAL} check-ins this week`;
    $('unlockText').textContent = next ? `Level ${next[0]} grows into: ${next[2]} ${next[1]}` : 'Your garden is fully grown.';
    $('idea').textContent = L.movementIdea(entries[now]);

    const w = L.nextPeriodWindow(entries);
    $('period').textContent = w.ready
      ? `Next period likely between ${nice(w.from)} and ${nice(w.to)} (your last ${w.cycles} cycles ran ${w.min} to ${w.max} days).`
      : `Log ${w.cyclesNeeded} more full cycle${w.cyclesNeeded > 1 ? 's' : ''} to see a period window.`;
    const top = L.topSymptoms(entries, now);
    $('symptomSummary').textContent = top.length
      ? 'Most logged in 30 days: ' + top.map(([s, n]) => `${s} (${n})`).join(', ')
      : 'No symptoms logged in the last 30 days.';
  }

  $('date').max = today();
  $('date').value = today();
  fill(load()[today()]);
  $('date').addEventListener('change', () => { fill(load()[$('date').value]); $('saved').textContent = ''; });

  $('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const day = $('date').value;
    if (!day || day > today()) { $('saved').textContent = 'Pick today or an earlier day.'; return; }
    const entries = load();
    const before = L.levelFor(L.totalXp(entries)).level;
    const xpBefore = L.totalXp(entries);
    entries[day] = readForm();
    save(entries);
    const gained = L.totalXp(entries) - xpBefore;
    const after = L.levelFor(L.totalXp(entries)).level;
    $('saved').textContent = !storageWorks
      ? 'Saved for now, but this browser is blocking storage, so it will be lost on reload.'
      : after > before ? `Level up! You reached level ${after}.`
      : gained > 0 ? `Saved. +${gained} XP` : 'Updated.';
    render();
  });

  $('copy').addEventListener('click', async () => {
    const text = JSON.stringify(load(), null, 2);
    try { await navigator.clipboard.writeText(text); $('dataMsg').textContent = 'Copied.'; }
    catch { $('dump').hidden = false; $('dump').value = text; $('dataMsg').textContent = 'Select and copy the text below.'; }
  });

  let armed = false;
  $('wipe').addEventListener('click', () => {
    if (!armed) { armed = true; $('wipe').textContent = 'Tap again to delete'; return; }
    armed = false;
    memory = {};
    try { localStorage.removeItem(KEY); } catch {}
    $('wipe').textContent = 'Delete everything';
    $('dump').hidden = true;
    $('dump').value = '';
    $('dataMsg').textContent = 'Deleted.';
    fill();
    render();
  });

  // Keep an unsaved check-in if the page reloads for a new version.
  const hot = window.claude?.hot;
  hot?.snapshot(() => ({ day: $('date').value, draft: readForm() }));
  const restore = (s) => { if (s?.day) { $('date').value = s.day; fill(s.draft); } };
  if (hot?.ready) hot.ready(restore); else restore(hot?.data);

  render();
})();
