// Pure rules for cycle maths and the game. No DOM, no storage.
(function (root) {
  const XP_CHECKIN = 20;    // any honest check-in, including "nothing to report"
  const XP_MOVE_OR_REST = 10; // moving and resting earn the same
  const XP_WEEK_BONUS = 40; // 4 check-ins in one Monday-to-Sunday week
  const WEEK_GOAL = 4;
  const DAY = 86400000;

  const toNum = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / DAY);
  const toIso = (num) => new Date(num * DAY).toISOString().slice(0, 10);
  const weekStart = (iso) => toNum(iso) - ((new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7);

  function weekCounts(entries) {
    const counts = {};
    for (const iso of Object.keys(entries)) {
      const w = weekStart(iso);
      counts[w] = (counts[w] || 0) + 1;
    }
    return counts;
  }

  // XP is worked out from the entries, so editing a day can never earn it twice.
  function totalXp(entries) {
    let xp = 0;
    for (const e of Object.values(entries)) {
      xp += XP_CHECKIN + (e.activity ? XP_MOVE_OR_REST : 0);
    }
    for (const n of Object.values(weekCounts(entries))) {
      if (n >= WEEK_GOAL) xp += XP_WEEK_BONUS;
    }
    return xp;
  }

  // Level n needs 50 more XP than level n-1 did: 50, 100, 150...
  function levelFor(xp) {
    let level = 1, need = 50, left = xp;
    while (left >= need) { left -= need; level += 1; need += 50; }
    return { level, into: left, need };
  }

  // A period starts on a bleeding day with no bleeding in the 2 days before it.
  function periodStarts(entries) {
    const days = Object.keys(entries)
      .filter((d) => ['light', 'medium', 'heavy'].includes(entries[d].flow))
      .map(toNum).sort((a, b) => a - b);
    return days.filter((d, i) => i === 0 || d - days[i - 1] > 2).map(toIso);
  }

  // A range from the person's own last 6 cycles, never a single promised date.
  function nextPeriodWindow(entries) {
    const starts = periodStarts(entries).map(toNum);
    const lengths = starts.slice(1).map((s, i) => s - starts[i])
      .filter((n) => n >= 15 && n <= 90) // outside this is usually a gap in logging
      .slice(-6);
    if (lengths.length < 2) return { ready: false, cyclesNeeded: 2 - lengths.length };
    const last = starts[starts.length - 1];
    const min = Math.min(...lengths), max = Math.max(...lengths);
    return { ready: true, from: toIso(last + min), to: toIso(last + max), min, max, cycles: lengths.length };
  }

  function topSymptoms(entries, today, days = 30) {
    const counts = {};
    for (const [iso, e] of Object.entries(entries)) {
      const age = toNum(today) - toNum(iso);
      if (age < 0 || age >= days) continue;
      for (const s of e.symptoms || []) counts[s] = (counts[s] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  }

  function movementIdea(entry) {
    if (!entry) return 'Check in first and I will suggest something that fits today.';
    const sore = (entry.symptoms || []).some((s) => s === 'Joint pain' || s === 'Cramps');
    if (entry.energy === 'low') return 'Low energy: a 10 minute easy walk, or a rest day. Both count.';
    if (sore) return 'Sore today: gentle mobility. Stop anything that hurts.';
    if (entry.energy === 'high') return 'Good energy: 20 minutes of strength (squats to a chair, wall push-ups, rows).';
    return 'Steady day: a 20 minute walk, or one round of strength.';
  }

  const api = { XP_CHECKIN, XP_MOVE_OR_REST, XP_WEEK_BONUS, WEEK_GOAL, toNum, toIso, weekStart,
    weekCounts, totalXp, levelFor, periodStarts, nextPeriodWindow, topSymptoms, movementIdea };
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api;
})(this);
