/* ============================================================
   You vs You - Scoring

   The formula follows the resistance-training literature rather
   than intuition, so the number goes up when you do the things
   that actually drive adaptation.

   What the evidence says, and what each part of this implements:

   1. Hard sets per muscle per week is the dose variable with the
      strongest, most consistent dose-response for hypertrophy,
      with a step up past roughly 10 sets a muscle a week and
      diminishing returns past about 20. So sets are the currency
      here, not tonnage. (Schoenfeld 2017; Baz-Valle 2022)

   2. Hypertrophy is largely load-independent, while maximal
      strength is strongly load-dependent. So heavy work earns a
      small separate bonus for the strength goal instead of being
      rewarded twice through tonnage. (Schoenfeld 2017 low vs high
      load; Lopez 2021 network meta-analysis)

   3. Proximity to failure matters for hypertrophy but barely for
      strength, so each set is weighted by its RIR rather than all
      sets counting the same. (Refalo 2023; Robinson 2024)

   Tonnage and a self-rated difficulty multiplier were both removed.
   Tonnage pays you for choosing heavy exercises rather than for
   training hard, and self-rated difficulty is both redundant once
   RIR weights every set and far easier to inflate.

   Scores are COMPUTED, never stored, so the whole history rescores
   itself whenever this file changes and nothing needs migrating.
   ============================================================ */

const PTS = {
  hardSet:        12,   // one RIR-weighted hard set
  heavySet:        3,   // a compound set at 6 reps or fewer, for strength
  beatLast:       25,   // beat the last result on a lift
  beatAllTime:    40,   // on top, for an all-time best
  sessionBase:    40,   // for finishing at all
  checkin:         5,
  rotation:      250,   // all six lifting days inside one cycle
  cardioSession:  30,
  circuit:        40,
  restDay:        10
};

/* Weight per set by how close it was taken to failure. Hypertrophy improves
   as sets end nearer failure, so a set three or four reps shy is real work
   but not worth the same as one at the limit. An unrecorded RIR is treated
   as neutral rather than punished. */
const RIR_WEIGHT = { 0:1, 1:1, 2:1, 3:0.85, 4:0.65 };
const RIR_UNKNOWN = 0.85;

/* Multi-joint lifts, where loading heavy is the point. Matched loosely by
   name so a renamed or newly added variation is still recognised. */
const COMPOUND = /bench|squat|deadlift|rdl|romanian|row|pulldown|pull up|pull-up|chin|shoulder press|overhead press|hip thrust|leg press|dip|lunge|step up/i;

function isCompound(name){ return COMPOUND.test(name); }

/* Muscle group for the weekly-sets view, derived from the target muscle
   already written on each exercise rather than a second hand-kept list. */
const MUSCLE_MAP = [
  [/chest|pec/i,                 'Chest'],
  [/lat\b|lats/i,                'Back'],
  [/back|trap/i,                 'Back'],
  [/rear delt/i,                 'Rear delts'],
  [/side delt|front delt|delt|shoulder/i, 'Shoulders'],
  [/tricep/i,                    'Triceps'],
  [/bicep|brachialis|forearm/i,  'Biceps'],
  [/quad/i,                      'Quads'],
  [/hamstring/i,                 'Hamstrings'],
  [/glute/i,                     'Glutes'],
  [/calf|calves|soleus/i,        'Calves'],
  [/adductor|inner thigh/i,      'Adductors'],
  [/abductor/i,                  'Abductors'],
  [/core|oblique|abs/i,          'Core'],
  [/posterior chain/i,           'Posterior chain'],
  [/hip/i,                       'Hips']
];

/* The primary muscle is whichever is named FIRST in the exercise's target
   text, not whichever regex happens to sit highest in the list above.
   "Glutes and hamstrings" is a glute movement; "Hamstrings and glutes" is not. */
function muscleSplit(name){
  const meta = META[name];
  const target = meta ? meta[0] : '';
  if(!target) return [];
  const hits = [];
  MUSCLE_MAP.forEach(([re, group]) => {
    const m = target.match(re);
    if(m && !hits.some(h => h.group === group)) hits.push({ group, at: m.index });
  });
  hits.sort((a,b) => a.at - b.at);
  if(!hits.length) return [];
  // Secondary muscles count as half a set, the fractional-counting convention
  // used in the volume literature for indirect work.
  const out = [{ group: hits[0].group, share: 1 }];
  if(hits[1]) out.push({ group: hits[1].group, share: 0.5 });
  return out;
}

function muscleOf(name){
  const sp = muscleSplit(name);
  return sp.length ? sp[0].group : null;
}

/* Evidence-based working range for hard sets per muscle per week. */
const SETS_FLOOR = 10, SETS_CEIL = 20;

/* ---------- per-session scoring ---------- */

function weightedSets(sess, name, sets){
  const rir = sess.rir ? sess.rir[name] : undefined;
  const w = (rir === undefined || rir === null) ? RIR_UNKNOWN : (RIR_WEIGHT[rir] !== undefined ? RIR_WEIGHT[rir] : 0.65);
  return sets.length * w;
}

function computeScores(){
  const entries = [];
  Object.keys(S.sessions).forEach(key => {
    if(key.indexOf('ppl:') !== 0) return;
    const parts = key.split(':');
    const sess = S.sessions[key];
    if(!sess || (!sess.done && !Object.keys(sess.logged || {}).length)) return;
    entries.push({ key, dayIdx: parseInt(parts[1],10), date: parts[2], sess });
  });
  entries.sort((a,b) => a.date === b.date
    ? (a.sess.startedAt||0) - (b.sess.startedAt||0)
    : (a.date < b.date ? -1 : 1));

  const best = {};   // all-time best work per exercise, up to this point
  const last = {};   // best work in the most recent session that had it
  const byKey = {};

  entries.forEach(e => {
    const sess = e.sess;
    const logged = sess.logged || {};
    let hard = 0, heavy = 0, beaten = 0, peaks = 0, rawSets = 0;
    const muscles = {};

    Object.keys(logged).forEach(name => {
      const sets = logged[name];
      rawSets += sets.length;

      const ws = weightedSets(sess, name, sets);
      hard += ws;

      muscleSplit(name).forEach(m => {
        muscles[m.group] = (muscles[m.group] || 0) + ws * m.share;
      });

      if(isCompound(name)){
        sets.forEach(st => {
          const reps = Number(st.r);
          if(reps > 0 && reps <= 6 && st.w != null && Number(st.w) > 0) heavy++;
        });
      }

      let top = 0;
      sets.forEach(st => { const wk = setWork(name, st); if(wk > top) top = wk; });
      if(top > 0){
        // A first-ever entry is a baseline, not an achievement. Scoring it
        // would inflate the opening cycle and make the next look like a drop.
        const prevSession = last[name], allTime = best[name];
        if(prevSession !== undefined && top > prevSession) beaten++;
        if(allTime !== undefined && top > allTime) peaks++;
        last[name] = top;
        if(allTime === undefined || top > allTime) best[name] = top;
      }
    });

    const parts = [];
    let total = PTS.sessionBase;
    parts.push(['Session complete', PTS.sessionBase]);

    const hardPts = Math.round(hard * PTS.hardSet);
    if(hardPts){ total += hardPts; parts.push([(Math.round(hard*10)/10) + ' hard sets', hardPts]); }

    if(heavy){ const p = heavy * PTS.heavySet; total += p; parts.push([heavy + ' heavy sets', p]); }
    if(beaten){ const p = beaten * PTS.beatLast; total += p; parts.push([beaten + ' lifts beaten', p]); }
    if(peaks){ const p = peaks * PTS.beatAllTime; total += p; parts.push([peaks + ' all-time bests', p]); }

    const ci = sess.checkin || {};
    if(ci.energy && ci.difficulty && ci.performance && ci.feeling){
      total += PTS.checkin; parts.push(['Check-in', PTS.checkin]);
    }

    byKey[e.key] = { total, parts, date:e.date, dayIdx:e.dayIdx, hard, rawSets, muscles };
  });

  return byKey;
}

/* ---------- cycle scoring ---------- */

/* The six lifting days. Recovery days, abs and cardio are bonuses on top and
   never gate the rotation, because a day off is a legitimate choice. */
const LIFT_DAYS = [0,1,2,4,5,6];

function rotationStatus(c, scores){
  const done = {};
  c.sessions.forEach(s => { if(scores[s.key] && LIFT_DAYS.indexOf(s.dayIdx) !== -1) done[s.dayIdx] = true; });
  const hit = LIFT_DAYS.filter(d => done[d]);
  return { done: hit.length, need: LIFT_DAYS.length, complete: hit.length === LIFT_DAYS.length, missing: LIFT_DAYS.filter(d => !done[d]) };
}

function extraPointsInRange(start, end){
  const out = [];
  Object.keys(S.circuits || {}).forEach(d => {
    if(d < start || d > end) return;
    (S.circuits[d] || []).forEach(x => out.push({ date:d, label:x.title, pts:PTS.circuit }));
  });
  (S.cardio || []).forEach(x => {
    if(x.date < start || x.date > end) return;
    out.push({ date:x.date, label:(x.type||'Cardio') + ' ' + x.mins + ' min', pts:PTS.cardioSession });
  });
  Object.keys(S.daily || {}).forEach(d => {
    if(d < start || d > end) return;
    const dy = S.daily[d] || {};
    if(dy.rest && !dy.workout) out.push({ date:d, label:'Rest day', pts:PTS.restDay });
  });
  return out;
}

function scoreCycle(c, scores){
  let lifting = 0;
  const lines = [];
  const muscles = {};

  c.sessions.forEach(s => {
    const sc = scores[s.key];
    if(!sc) return;
    lifting += sc.total;
    const day = PPL.days[s.dayIdx] || { n:'?', name:'Session' };
    lines.push({ date:s.date, label:'Day ' + day.n + ' ' + day.name, pts:sc.total });
    Object.keys(sc.muscles).forEach(g => { muscles[g] = (muscles[g] || 0) + sc.muscles[g]; });
  });

  const extras = extraPointsInRange(c.start, c.end);
  const extraTotal = extras.reduce((a,x) => a + x.pts, 0);
  extras.forEach(x => lines.push(x));
  lines.sort((a,b) => a.date < b.date ? -1 : 1);

  const rot = rotationStatus(c, scores);
  const rotPts = rot.complete ? PTS.rotation : 0;
  if(rotPts) lines.push({ date:c.end, label:'Full rotation, all 6 lifts', pts:rotPts });

  return { total: lifting + extraTotal + rotPts, lifting, extras: extraTotal, rotation: rotPts, rot, lines, muscles };
}

function pointsByDay(c, scores, days){
  const cutoff = addDays(c.start, days - 1);
  let t = 0;
  const partial = { sessions: c.sessions.filter(s => s.date <= cutoff), start:c.start, end:cutoff };
  partial.sessions.forEach(s => { const sc = scores[s.key]; if(sc) t += sc.total; });
  extraPointsInRange(c.start, cutoff < c.end ? cutoff : c.end).forEach(x => t += x.pts);
  const rot = rotationStatus(partial, scores);
  if(rot.complete) t += PTS.rotation;
  return t;
}

function daysElapsed(c){
  const end = c.current ? today() : c.end;
  const a = new Date(c.start + 'T00:00:00Z').getTime();
  const b = new Date(end + 'T00:00:00Z').getTime();
  return Math.min(CYCLE_LEN, Math.max(1, Math.round((b - a) / 86400000) + 1));
}

/* ---------- home screen card ---------- */

function scoreCardHTML(){
  const cycles = buildCycles();
  if(!cycles.length) return '';
  const scores = computeScores();
  const cur = cycles[0], prev = cycles[1] || null;
  const curScore = scoreCycle(cur, scores);
  const elapsed = daysElapsed(cur);
  const rot = curScore.rot;

  let cmp;
  if(prev){
    const at = pointsByDay(prev, scores, elapsed);
    const diff = curScore.total - at;
    const pct = at ? Math.round(diff / at * 100) : null;
    cmp = `<div class="sc-cmp ${diff >= 0 ? 'up':'down'}">
      <span class="sc-arrow">${diff >= 0 ? '▲':'▼'}</span>
      <span class="sc-diff">${diff >= 0 ? '+':''}${fmt(diff)}</span>
      <span class="sc-vs">vs cycle ${prev.n} at day ${elapsed}${pct !== null ? ' · ' + (diff>=0?'+':'') + pct + '%' : ''}</span>
    </div>`;
  } else {
    cmp = `<div class="sc-cmp first"><span class="sc-vs">First cycle. This is the bar everything after gets measured against.</span></div>`;
  }

  const pips = LIFT_DAYS.map(d => {
    const hit = cur.sessions.some(s => s.dayIdx === d && scores[s.key]);
    const day = PPL.days[d];
    return `<span class="rot-pip ${hit?'on':''}" title="${esc(day.name)}">${esc(day.name.replace(' ',''))}</span>`;
  }).join('');

  return `
    <button class="score-card" onclick="go('points')">
      <div class="sc-top">
        <div class="sc-label">Cycle ${cur.n} score</div>
        <div class="sc-day">Day ${elapsed} of 8</div>
      </div>
      <div class="sc-total">${fmt(curScore.total)}<small>pts</small></div>
      ${cmp}
      <div class="rot-row">${pips}</div>
      <div class="sc-foot">${rot.complete
        ? 'Rotation complete · +' + PTS.rotation + ' banked'
        : rot.done + ' of 6 lifts · +' + PTS.rotation + ' for the full rotation'}</div>
    </button>`;
}

/* ---------- points screen ---------- */

function renderPoints(){
  const cycles = buildCycles();
  if(!cycles.length){
    document.getElementById('app').innerHTML = `
      <div class="shead"><button class="back" onclick="backHome()">← Back</button>
        <div class="shead-meta">Score</div></div>
      <div class="stitle">Score</div>
      <div class="hist-empty">Nothing scored yet.<br>Finish a session on the 8-day rotation and points start counting.</div>
      <div style="height:40px"></div>`;
    return;
  }

  const scores = computeScores();
  const cur = cycles[0];
  const curScore = scoreCycle(cur, scores);
  const rot = curScore.rot;

  const shown = cycles.slice(0,6);
  const max = Math.max(...shown.map(x => scoreCycle(x, scores).total), 1);
  const chart = shown.map(c => {
    const sc = scoreCycle(c, scores);
    const h = Math.max(4, Math.round(sc.total / max * 100));
    return `<div class="bar-col">
      <div class="bar-val">${fmt(sc.total)}</div>
      <div class="bar-track"><div class="bar-fill ${c.n===cur.n?'cur':''}" style="height:${h}%"></div></div>
      <div class="bar-lbl">C${c.n}</div></div>`;
  }).reverse().join('');

  const rotRows = LIFT_DAYS.map(d => {
    const hit = cur.sessions.some(s => s.dayIdx === d && scores[s.key]);
    const day = PPL.days[d];
    return `<div class="rot-line ${hit?'on':''}"><span class="rot-tick">${hit?'✓':'○'}</span> Day ${day.n} · ${esc(day.name)}</div>`;
  }).join('');

  // Hard sets per muscle across the cycle, against the evidence-based band.
  const mus = Object.keys(curScore.muscles).sort((a,b) => curScore.muscles[b] - curScore.muscles[a]);
  const musRows = mus.map(g => {
    const n = Math.round(curScore.muscles[g] * 10) / 10;
    const pct = Math.min(100, Math.round(n / SETS_CEIL * 100));
    const band = n >= SETS_FLOOR ? (n > SETS_CEIL ? 'over' : 'in') : 'under';
    return `<div class="mus-row">
      <div class="mus-name">${esc(g)}</div>
      <div class="mus-track"><div class="mus-floor"></div><div class="mus-fill ${band}" style="width:${pct}%"></div></div>
      <div class="mus-n ${band}">${n}</div></div>`;
  }).join('');

  const lines = curScore.lines.map(l => `
    <div class="pt-row">
      <div><div class="pt-lbl">${esc(l.label)}</div>
        <div class="pt-date">${new Date(l.date+'T00:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}</div></div>
      <div class="pt-val">+${fmt(l.pts)}</div></div>`).join('');

  document.getElementById('app').innerHTML = `
    <div class="shead"><button class="back" onclick="backHome()">← Back</button>
      <div class="shead-meta">Score</div></div>
    <div class="stitle">Cycle ${cur.n}${cur.current?' · in progress':''}</div>

    <div class="sum-stats" style="margin-bottom:14px">
      <div class="sum-stat"><div class="sum-num">${fmt(curScore.total)}</div><div class="sum-lbl">Total points</div></div>
      <div class="sum-stat"><div class="sum-num">${fmt(curScore.lifting)}</div><div class="sum-lbl">From lifting</div></div>
      <div class="sum-stat"><div class="sum-num">${fmt(curScore.extras + curScore.rotation)}</div><div class="sum-lbl">Bonuses</div></div>
    </div>

    <div class="sect-label">The rotation</div>
    <div class="set-card">
      <div class="rot-grid">${rotRows}</div>
      <div class="set-note">${rot.complete
        ? '<b style="color:var(--win)">Complete.</b> All six lifting days inside the cycle, +' + PTS.rotation + ' points.'
        : 'Hit all six lifting days in one cycle for <b>+' + PTS.rotation + '</b>. Recovery days, abs and cardio are bonuses and never block it, so a day off costs you nothing here.'}</div>
    </div>

    <div class="sect-label">Hard sets by muscle</div>
    <div class="set-card">
      ${musRows || '<div class="set-note" style="margin-top:0">Nothing logged in this cycle yet.</div>'}
      ${musRows ? `<div class="set-note">The marker is <b>${SETS_FLOOR}</b> sets, the point where the research shows growth stepping up. Past <b>${SETS_CEIL}</b> returns flatten out. Sets are weighted by RIR, so a set near failure counts more than one stopped well short, and a muscle worked indirectly counts as half a set.</div>` : ''}
    </div>

    <div class="sect-label">Cycle by cycle</div>
    <div class="set-card"><div class="bar-chart">${chart}</div></div>

    <div class="sect-label">This cycle</div>
    ${lines ? `<div class="hist-card plain">${lines}</div>` : `<div class="hist-empty">Nothing logged yet.</div>`}

    <div class="sect-label">How points work</div>
    <div class="set-card">
      <div class="set-note" style="margin-top:0">
        <b>${PTS.hardSet}</b> a hard set, weighted by RIR: a set at 0-2 RIR counts fully, 3 RIR counts 0.85,
        4+ counts 0.65, and an unrecorded RIR counts 0.85. <b>${PTS.heavySet}</b> extra for a compound set at
        six reps or fewer. <b>${PTS.beatLast}</b> for beating a lift's last result and <b>${PTS.beatAllTime}</b>
        more for an all-time best, though the first time you log a lift is a baseline and scores neither.
        <b>${PTS.sessionBase}</b> for finishing, <b>${PTS.checkin}</b> for the check-in.
        <b>${PTS.rotation}</b> for a full rotation. Cardio is <b>${PTS.cardioSession}</b> a session, a core
        routine <b>${PTS.circuit}</b>, a rest day <b>${PTS.restDay}</b>.
        <br><br>Sets are the currency rather than tonnage, because hard sets per muscle per week is the
        variable with the clearest dose-response for growth, while hypertrophy itself is largely
        load-independent. Heavy work earns its own small bonus instead, since maximal strength
        <i>is</i> load-dependent. There is no self-rated difficulty multiplier: RIR already measures
        effort, and measures it better.
      </div>
    </div>
    <div style="height:40px"></div>`;
}

/* ---------- live score on the session summary ---------- */

function previewScore(){
  if(!summaryData) return 0;
  const key = summaryData.key;
  const sess = S.sessions[key] || {};
  const stashCi = sess.checkin, stashDone = sess.done;
  sess.checkin = summaryData.checkin;
  sess.done = true;
  const scores = computeScores();
  sess.checkin = stashCi; sess.done = stashDone;
  return scores[key] ? scores[key].total : 0;
}

function paintScore(){
  const el = document.getElementById('sumScore');
  if(el) el.textContent = fmt(previewScore());
}
