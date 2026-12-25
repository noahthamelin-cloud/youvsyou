/* ============================================================
   You vs You v4 - the one place numbers are calculated.
   Pure functions, no screen code, so every screen, the export and
   the automated tests all use exactly the same arithmetic.
   Canonical weight is kilograms. The weight you typed, in the unit
   you typed it, is what gets stored and is never rewritten.
   ============================================================ */
(function(root){
const KG_PER_LB = 0.45359237;           // exact, by definition
const KM_PER_MI = 1.609344;
const num = v => (v === null || v === undefined || v === '' || isNaN(v)) ? null : Number(v);

function toKg(v, u){ v = num(v); return v === null ? null : (u === 'lb' ? v * KG_PER_LB : v); }
function fromKg(kg, u){ kg = num(kg); return kg === null ? null : (u === 'lb' ? kg / KG_PER_LB : kg); }
function r1(v){ return Math.round(v * 10) / 10; }
/* A canonical weight for display only. */
function showW(kg, u){ const v = fromKg(kg, u); return v === null ? null : r1(v); }
/* A stored set for display. Same unit as typed means shown exactly as typed. */
function showSetW(s, u){ const w = num(s.w); if(w === null) return null; return (s.u === 'kg' ? 'kg' : 'lb') === u ? Math.round(w*100)/100 : showW(toKg(w, s.u === 'kg' ? 'kg' : 'lb'), u); }
function setKg(s){ return s ? toKg(s.w, s.u === 'kg' ? 'kg' : 'lb') : null; }
function reps(s){ const r = num(s && s.r); return r !== null && r > 0 ? r : 0; }

/* ---------- set classes ---------- */
const TYPES = { work:'Working', warm:'Warm-up', top:'Top set', back:'Back-off', drop:'Drop set', assist:'Assisted', fail:'Failed' };
const TECH  = { clean:'Clean', ok:'Acceptable', bad:'Compromised', assist:'Assisted' };
function typeOf(s){ return s && s.type ? s.type : 'work'; }
function isWorking(s){ const t = typeOf(s); return t !== 'warm' && t !== 'fail' && reps(s) > 0; }
/* Allowed to set a clean strength record or trigger a weight increase. */
function isClean(s){
  const t = typeOf(s);
  return reps(s) > 0 && (t === 'work' || t === 'top' || t === 'back') && s.tech !== 'bad' && s.tech !== 'assist';
}
function whyExcluded(s, ex){
  const t = typeOf(s);
  if(t === 'warm') return 'warm-up';
  if(t === 'fail') return 'failed attempt';
  if(reps(s) === 0) return 'no reps recorded';
  if(!hasTonnage(ex)) return 'reps-only or timed, kept out of loaded volume';
  if(setVol(s, ex) === null) return num(s.w) === 0 ? 'bodyweight, no external load' : 'no weight recorded';
  return null;
}

/* ---------- volume ---------- */
function hasTonnage(ex){ return ['reps','time','bw','assist'].indexOf(ex.load) === -1; }
/* How many times the typed weight is really being moved per typed rep. */
function implements_(ex){ return ex.load === 'db' ? (ex.dbs || 2) : ex.load === 'side' ? 2 : 1; }
function multiplier(ex){ return implements_(ex) * (ex.uni ? 2 : 1); }
function sideReps(s, ex){ const r = reps(s); if(!ex.uni) return r; const r2 = num(s.r2); return r + (r2 === null ? r : r2); }
/* Combined external load x reps, in kg-reps. null means there is nothing honest to report. */
function setVol(s, ex){
  if(!hasTonnage(ex)) return null;
  const kg = setKg(s);
  if(kg === null || kg <= 0 || reps(s) === 0) return null;
  return kg * implements_(ex) * sideReps(s, ex);
}
function exVol(sets, ex){
  let v = 0, n = 0;
  (sets || []).forEach(s => { if(!isWorking(s)) return; const x = setVol(s, ex); if(x !== null){ v += x; n++; } });
  return { vol: n ? v : null, sets: n, working: (sets || []).filter(isWorking).length };
}

/* ---------- estimated one-rep max (Epley) ---------- */
function e1rm(kg, r){
  if(kg === null || kg <= 0 || r < 1 || r > 10) return null;
  return r === 1 ? kg : kg * (1 + r / 30);
}

const SAME = 0.15;     // kg. 225 lb and 102.06 kg are the same weight.
const same = (a, b) => Math.abs(a - b) < SAME;

/* ---------- records from a list of performances ----------
   perf = { sets, date, sid, label, seed }  in date order */
function records(perfs, ex){
  const out = { maxW:null, bestSet:null, bestSession:null, bySets:{}, e1:null, reps:[], maxReps:null, sessions:0 };
  const loaded = hasTonnage(ex);
  perfs.forEach(p => {
    let any = false;
    p.sets.forEach(s => {
      if(!isClean(s)) return;
      any = true;
      const kg = setKg(s), r = reps(s), hit = { kg, r, s, date:p.date, sid:p.sid, label:p.label, seed:!!p.seed, est:!!s.est };
      if(!loaded || kg === null || kg <= 0){
        if((!loaded || kg === 0 || ex.load === 'bwplus') && ex.load !== 'assist' && !s.est && (!out.maxReps || r > out.maxReps.r)) out.maxReps = hit;
        if(ex.load !== 'assist') return;
      }
      if(loaded && (!out.maxW || kg > out.maxW.kg + 1e-9 || (same(kg, out.maxW.kg) && r > out.maxW.r && !s.est))) out.maxW = hit;
      if(s.est) return;                      // reps were guessed in the old spreadsheet: weight only
      if(kg !== null && kg > 0){
        const row = out.reps.find(x => same(x.kg, kg));
        if(!row) out.reps.push(hit); else if(r > row.r) Object.assign(row, hit);
      }
      const v = setVol(s, ex);
      if(v !== null && (!out.bestSet || v > out.bestSet.vol + 1e-9)) out.bestSet = Object.assign({ vol:v }, hit);
      const e = loaded ? e1rm(kg, r) : null;
      if(e !== null && (!out.e1 || e > out.e1.val + 1e-9)) out.e1 = Object.assign({ val:e }, hit);
    });
    if(any && !p.seed){
      out.sessions++;
      const v = exVol(p.sets, ex);
      if(v.vol !== null){
        const row = { vol:v.vol, n:v.sets, date:p.date, sid:p.sid, label:p.label };
        if(!out.bestSession || v.vol > out.bestSession.vol + 1e-9) out.bestSession = row;
        if(!out.bySets[v.sets] || v.vol > out.bySets[v.sets].vol + 1e-9) out.bySets[v.sets] = row;
      }
    }
  });
  out.reps.sort((a,b) => b.kg - a.kg);
  return out;
}

/* Which records did this performance break, against everything before it? */
function newRecords(sets, ex, before){
  if(!before || (!before.sessions && !before.maxW && !before.maxReps && !before.reps.length)) return [];
  const now = records([{ sets, date:null, sid:null }], ex), out = [];
  if(now.maxW && before.maxW && now.maxW.kg > before.maxW.kg + SAME) out.push({ type:'weight', label:'Heaviest weight', hit:now.maxW, old:before.maxW });
  now.reps.forEach(x => { const b = before.reps.find(y => same(y.kg, x.kg)); if(b && x.r > b.r) out.push({ type:'reps', label:'Most reps at this weight', hit:x, old:b }); });
  if(now.maxReps && before.maxReps && now.maxReps.r > before.maxReps.r) out.push({ type:'reps', label:'Most reps', hit:now.maxReps, old:before.maxReps });
  if(now.e1 && before.e1 && now.e1.val > before.e1.val + 0.05) out.push({ type:'e1rm', label:'Estimated 1RM', hit:now.e1, old:before.e1 });
  if(now.bestSet && before.bestSet && now.bestSet.vol > before.bestSet.vol + 0.05) out.push({ type:'set', label:'Single-set volume', hit:now.bestSet, old:before.bestSet });
  if(now.bestSession && before.bestSession && now.bestSession.vol > before.bestSession.vol + 0.05){
    const like = before.bySets[now.bestSession.n];
    out.push({ type:'session', label:'Exercise session volume', hit:now.bestSession, old:before.bestSession,
      moreSets: now.bestSession.n > before.bestSession.n && !(like && now.bestSession.vol > like.vol + 0.05) });
  }
  return out;
}

/* ---------- comparing two sessions in the same slot ---------- */
function range(t){
  const m = String(t || '').match(/(\d+)\s*[-–to]+\s*(\d+)/);
  if(m) return { min:+m[1], max:+m[2] };
  const o = String(t || '').match(/\d+/);
  return o ? { min:+o[0], max:+o[0] } : null;
}
/* The weight that most sets used. Ties go to the heavier one. */
function mainLoad(sets){
  const g = [];
  sets.forEach(s => { const kg = setKg(s) || 0; const row = g.find(x => same(x.kg, kg)); if(row) row.sets.push(s); else g.push({ kg, sets:[s] }); });
  g.sort((a,b) => b.sets.length - a.sets.length || b.kg - a.kg);
  return { main:g[0] || null, groups:g.sort((a,b) => b.kg - a.kg), mixed:g.length > 1 };
}
function sum(sets){ return sets.reduce((a,s) => a + reps(s), 0); }
/* 1 better, 0 level, -1 worse. Only prescribed sets count, and reps under the
   bottom of the range never make a heavier weight look like progress. */
function compare(cur, prev, rx, ex){
  const rg = range(rx && rx.reps) || { min:1, max:999 }, cap = (rx && rx.sets) || 99;
  const pick = a => a.filter(isClean).slice(0, cap);
  const a = pick(cur), b = pick(prev);
  if(!a.length || !b.length) return { v:null, why:'not enough clean sets to compare' };
  if(!hasTonnage(ex) || ![...a, ...b].some(s => (setKg(s) || 0) > 0)){
    const d = Math.sign(sum(a.slice(0, Math.min(a.length,b.length))) - sum(b.slice(0, Math.min(a.length,b.length))));
    if(ex.load !== 'assist') return { v:d, why:d > 0 ? 'more total reps' : d < 0 ? 'fewer total reps' : 'same reps' };
    const ka = mainLoad(a).main.kg, kb = mainLoad(b).main.kg;
    return same(ka,kb) ? { v:d, why:'reps at the same assistance' } : { v:ka < kb ? 1 : -1, why:ka < kb ? 'less assistance' : 'more assistance' };
  }
  const inR = s => reps(s) >= rg.min;
  const top = l => l.filter(inR).reduce((m,s) => Math.max(m, setKg(s) || 0), 0);
  const ta = top(a), tb = top(b);
  if(ta && tb && !same(ta, tb)) return ta > tb ? { v:1, why:'heavier weight inside the rep range' } : { v:-1, why:'lighter top weight' };
  if(!ta !== !tb) return ta ? { v:1, why:'back inside the rep range' } : { v:-1, why:'no set reached the rep range' };
  const at = ta || Math.max(...a.map(s => setKg(s) || 0));
  const ra = sum(a.filter(s => same(setKg(s) || 0, at))), rb = sum(b.filter(s => same(setKg(s) || 0, at)));
  if(ra !== rb) return ra > rb ? { v:1, why:'more reps at the same weight (' + rb + ' to ' + ra + ')' } : { v:-1, why:'fewer reps at the same weight (' + rb + ' to ' + ra + ')' };
  const va = exVol(a, ex).vol || 0, vb = exVol(b, ex).vol || 0;
  return Math.abs(va - vb) < 0.5 ? { v:0, why:'matched' } : va > vb ? { v:1, why:'more work across the same sets' } : { v:-1, why:'less work across the other sets' };
}

function weekly(perRotation, days){ return perRotation * 7 / (days || 8); }
function avg(list){ const v = list.filter(x => num(x) !== null).map(Number); return v.length ? { avg:v.reduce((a,b) => a + b, 0) / v.length, n:v.length } : { avg:null, n:0 }; }

const YC = { KG_PER_LB, KM_PER_MI, num, toKg, fromKg, showW, showSetW, setKg, reps, TYPES, TECH, typeOf, isWorking, isClean, whyExcluded,
  hasTonnage, implements_, multiplier, sideReps, setVol, exVol, e1rm, same, records, newRecords, range, mainLoad, sum, compare, weekly, avg, r1 };
root.YC = YC;
if(typeof module !== 'undefined' && module.exports) module.exports = YC;
})(typeof window !== 'undefined' ? window : globalThis);
