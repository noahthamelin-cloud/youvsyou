/* ============================================================
   You vs You v4 - training logic built on calc.js.
   Reads the saved state (S), draws nothing.
   ============================================================ */

/* ---------- dates ---------- */
function localISO(t){ const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
function today(){ return localISO(Date.now()); }
function addDays(iso, n){ return addDaysISO(iso, n); }
function dayStr(back){ return addDays(today(), -back); }
function dayDiff(a, b){ return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }

/* ---------- cache, cleared by any save ---------- */
let CACHE_ = { rev:-1, m:new Map() };
function memo(key, fn){ if(CACHE_.rev !== REV) CACHE_ = { rev:REV, m:new Map() }; if(!CACHE_.m.has(key)) CACHE_.m.set(key, fn()); return CACHE_.m.get(key); }

/* ---------- exercises ---------- */
function rid(id){ let n = 0; while(S.alias[id] && n++ < 5) id = S.alias[id].to; return id; }
function ex(id){
  id = rid(id);
  const c = S.exCfg[id] || {}, base = EXDB[id] || c.custom || { id, name:id, load:'stack', cat:'iso', p:[], s:[], dbs:1, uni:false };
  const o = Object.assign({}, base);
  ['name','load','dbs','uni','rest','p','s','e','rack'].forEach(k => { if(c[k] !== undefined) o[k] = c[k]; });
  if(o.load === 'db' && c.dbs === undefined && base.load !== 'db') o.dbs = 2;
  o.inc = c.inc || defaultInc(o); o.incSet = !!c.inc;
  return o;
}
function exName(id){ return ex(id).name; }
function defaultInc(e){
  const kg = unit() === 'kg';
  const v = e.load === 'bar' ? (kg ? 2.5 : 5) : e.load === 'db' ? (kg ? 2.5 : 5) : e.load === 'plates' ? (kg ? 5 : 10) : e.load === 'side' ? (kg ? 2.5 : 5) : e.load === 'bwplus' ? (kg ? 2.5 : 5) : (kg ? 5 : 10);
  return { v, u:unit() };
}
function cueFor(id){
  id = rid(id);
  const list = [EXDB[id] && EXDB[id].name].concat(Object.keys(EX_BY_NAME).filter(n => EX_BY_NAME[n] === id));
  for(const n of list) if(EX_META[n]) return EX_META[n];
  return null;
}
function allExercises(){ return Object.keys(EXDB).concat(Object.keys(S.exCfg).filter(k => S.exCfg[k].custom)).filter(id => !S.alias[id]); }

/* ---------- programs ---------- */
function unit(){ return cfg('units') === 'kg' ? 'kg' : 'lb'; }
function prog(){ return PROGRAMS[cfg('program')] ? cfg('program') : 'ppl2'; }
function isPPL(){ return PROGRAMS[prog()].kind === 'cycle'; }
function foundationIds(list){ return list.map(e => ({ id: EX_BY_NAME[e.name] || slugId(e.name), sets:e.sets || 3, reps:e.targetReps, group:e.group })); }

/* The plan for a day: base program, then your edits, then a deload if one is on. */
function dayPlan(pid, idx, raw){
  if(pid === 'foundation'){
    const p = S.pos.foundation, m = WORKOUT_DATA.program[p.m], w = m.weeks[p.w], d = w.days[idx === undefined ? p.d : idx];
    return { pid, idx:p.d, dayId:'F' + (p.d+1), fpos:p.m + '-' + p.w + '-' + p.d, name:'Day ' + d.day, focus:m.phase, emphasis:'program', priority:'',
      label:m.phase + ' · Week ' + w.week + ' · Day ' + d.day, sub:'Month ' + m.index + ' of 7 · Week ' + w.week, ex:applyDeload(foundationIds(d.exercises), raw), pv:'v1' };
  }
  const P = PROGRAMS[pid], b = P.days[idx], ed = S.progEdits[pid + ':' + b.dayId];
  const list = (ed ? ed.ex : b.ex).map(e => Object.assign({}, e, { id:rid(e.id) }));
  return { pid, idx, dayId:b.dayId, name:b.name, focus:b.focus, emphasis:b.emphasis, priority:b.priority, circuit:b.circuit || null, cardio:b.cardio || null, extra:b.extra || [],
    label:'Day ' + (idx+1) + ' · ' + b.focus, sub:P.short + ' · Day ' + (idx+1) + ' of 8', ex:applyDeload(list, raw), pv:progVersion(pid) };
}
function curPlan(){ return isPPL() ? dayPlan(prog(), Math.min(Math.max(S.pos.ppl.d|0, 0), 7)) : dayPlan('foundation'); }
/* v2, or v2.3 after three program edits. */
function progVersion(pid){ const e = S.set['progRev_' + pid]; return PROGRAMS[pid].version + (e ? '.' + e : ''); }

function deloadOn(){ const d = S.set.deload; return !!(d && d.on); }
function deloadCfg(){ return Object.assign({ on:false, cut:40, load:10, rir:'3-4', accessories:true }, S.set.deload || {}); }
function applyDeload(list, raw){
  if(raw || !deloadOn()) return list;
  const d = deloadCfg();
  return list.map(e => (d.accessories || ex(e.id).cat !== 'iso') ? Object.assign({}, e, { sets:Math.max(1, Math.round(e.sets * (1 - d.cut/100))), baseSets:e.sets, rir:d.rir, deload:true }) : Object.assign({}, e, { rir:d.rir, deload:true }));
}

/* Target RIR, from the coach's table unless the program editor says otherwise. */
function rirTarget(rx, e, emphasis){
  if(rx && rx.rir) return rx.rir;
  if(e.cat === 'core' || emphasis === 'recovery') return null;
  if(e.id === 'BB_RDL') return '1-3';
  if(e.cat === 'heavy' && emphasis !== 'hypertrophy') return '1-3';
  if(e.cat === 'heavy' || e.cat === 'comp') return '1-2';
  return '0-2';
}
function restFor(e, emphasis){
  if(e.rest) return e.rest;
  if(e.cat === 'heavy' && emphasis !== 'hypertrophy' && e.id !== 'BB_RDL') return cfg('restHeavy');
  if(e.cat === 'heavy' || e.cat === 'comp') return cfg('restComp');
  return e.cat === 'core' ? 60 : cfg('restIso');
}

/* ---------- history ---------- */
function sessTime(s){ return s.startedAt || s.finishedAt || (s.date ? Date.parse(s.date + 'T12:00:00') : 0); }
function hasSets(s){ return s && Object.values(s.logged || {}).some(l => l.some(x => YC.reps(x) > 0 || YC.num(x.w) !== null)); }
function sessList(){ return memo('sess', () => Object.values(S.sessions).filter(s => s.done || hasSets(s)).sort((a,b) => sessTime(a) - sessTime(b))); }
function sessTitle(s){
  if(s.prog === 'foundation'){
    const p = (s.fpos || '').split('-').map(Number), m = WORKOUT_DATA.program[p[0]], w = m && m.weeks[p[1]];
    return m && w ? 'Foundation M' + m.index + ' W' + w.week + ' Day ' + (p[2]+1) : 'Foundation session';
  }
  const d = PROGRAMS[s.prog] && PROGRAMS[s.prog].days[s.dayIdx];
  return d ? d.name : 'Session';
}
function contextFlags(s){
  const c = s.checkin || {}, o = [];
  if(c.hungover) o.push('hungover'); if(c.sick) o.push('sick'); if(c.rundown) o.push('run down');
  return o;
}

/* Old spreadsheet numbers. Undated. Reps marked "est" were filled in by the
   spreadsheet, so those sets only count for the weight. A peak far above
   everything else in the same log can't be trusted: it is probably two
   dumbbells added together, or a typo. */
function seedPerf(id){
  const names = Object.keys(EX_BY_NAME).filter(n => rid(EX_BY_NAME[n]) === id), sets = [], odd = [];
  if(id === 'PL_CS_ROW') return null;
  names.forEach(n => {
    const b = WORKOUT_DATA.byExercise[n]; if(!b) return;
    const own = b.lastSets.filter(s => s.weight && s.reps).map(s => ({ w:s.weight, u:'lb', r:s.reps, est:!!s.inferred }));
    const m = String(b.peakStr || '').match(/^([\d.]+) x (\d+)$/), top = Math.max(0, ...own.map(s => s.w));
    sets.push(...own);
    if(m){
      const pk = { w:+m[1], u:'lb', r:+m[2], est:true };
      if(own.some(s => s.w === pk.w && s.r === pk.r)) return;
      if(!top || pk.w > top * 1.6) odd.push(b.peakStr + ' lb'); else sets.push(pk);
    }
  });
  return sets.length || odd.length ? { sets, odd, date:null, sid:null, label:'Old log', seed:true } : null;
}
function perfs(id){
  id = rid(id);
  return memo('perf:' + id, () => {
    const out = [], sd = seedPerf(id);
    if(sd && sd.sets.length) out.push(sd);
    sessList().forEach(s => {
      const sets = []; let key = null;
      Object.keys(s.logged || {}).forEach(k => { if(rid(k) === id){ sets.push(...s.logged[k]); key = k; } });
      if(sets.length) out.push({ sets, date:s.date || null, t:sessTime(s), sid:s.id, sess:s, label:sessTitle(s), key, vari:(s.vars || {})[key] || '', rx:(s.rx || {})[key] || null, deload:!!s.deload, flags:contextFlags(s) });
    });
    return out;
  });
}
function recordsFor(id, beforeSid){
  id = rid(id);
  return memo('rec:' + id + ':' + (beforeSid || ''), () => {
    let list = perfs(id);
    if(beforeSid){ const s = S.sessions[beforeSid], t = s ? sessTime(s) : Infinity; list = list.filter(p => p.seed || (p.sid !== beforeSid && p.t < t) ); }
    return YC.records(list, ex(id));
  });
}
function prsIn(sid){
  return memo('prs:' + sid, () => {
    const s = S.sessions[sid], out = []; if(!s) return out;
    Object.keys(s.logged || {}).forEach(id => YC.newRecords(s.logged[id], ex(id), recordsFor(id, sid)).forEach(r => out.push(Object.assign({ ex:rid(id) }, r))));
    return out;
  });
}

/* Same lift, same rotation day, same rep range. Push A bench only ever meets Push A bench. */
function sameSlot(p, dayId, reps){ return p.sess && p.sess.dayId === dayId && p.rx && String(p.rx.reps) === String(reps); }
function slotHistory(id, dayId, reps, beforeSid){
  const s = beforeSid && S.sessions[beforeSid], t = s ? sessTime(s) : Infinity, vari = s ? variOf(s, id) : null;
  return perfs(id).filter(p => sameSlot(p, dayId, reps) && (vari === null || p.vari === vari) && !p.deload && p.sid !== beforeSid && p.t < t && p.sets.some(YC.isWorking));
}

/* A named way of doing a lift, such as "close grip" or "paused". */
function variOf(s, id){ const k = Object.keys(s.vars || {}).find(k => rid(k) === rid(id)); return k ? s.vars[k] : ''; }
function variDef(id, name){ return ((S.exCfg[rid(id)] || {}).vars || []).find(v => v.name === name) || null; }

/* One line of facts about a performance, for the detail page and the export. */
function perfStats(sets, rx, e, atKg){
  const w = sets.filter(YC.isWorking), rg = rx && YC.range(rx.reps); if(!w.length) return null;
  const ml = YC.mainLoad(w.filter(YC.isClean)), kg = atKg !== undefined && atKg !== null ? atKg : (ml.main ? ml.main.kg : 0);
  return { n:w.length, avg:YC.sum(w) / w.length, inRange:rg ? w.filter(s => YC.reps(s) >= rg.min).length : null, atTop:rg ? w.filter(s => YC.reps(s) >= rg.max).length : null,
    kg, atKg:YC.sum(w.filter(s => YC.same(YC.setKg(s) || 0, kg))), best:w.filter(YC.isClean).sort((a,b) => (YC.setKg(b)||0) - (YC.setKg(a)||0) || YC.reps(b) - YC.reps(a))[0] || null };
}
/* Records limited to one program, or one rotation day. The lifetime list is separate and never replaced by these. */
function scopedRecords(id, scope){
  return memo('srec:' + rid(id) + scope, () => YC.records(perfs(id).filter(p => p.sess && (scope === 'prog' ? p.sess.prog === prog() : p.sess.dayId === scope)), ex(id)));
}
/* Does back-extension work the day before drag down the RDL? Counts only, no verdict. */
function rdlInterference(){
  return memo('interf', () => {
    const o = { withB:{ up:0, level:0, down:0 }, without:{ up:0, level:0, down:0 }, n:0 };
    perfs('BB_RDL').filter(p => p.sess && p.sess.dayId === 'LEGS_B' && p.rx).forEach(p => {
      const h = slotHistory('BB_RDL', 'LEGS_B', p.rx.reps, p.sid), pv = h[h.length-1]; if(!pv) return; const v = YC.compare(p.sets, pv.sets, p.rx, ex('BB_RDL')).v; if(v === null) return;
      const did = perfs('BACK_EXT_45').some(q => q.date && p.date && dayDiff(q.date, p.date) >= 0 && dayDiff(q.date, p.date) <= 2 && q.sets.some(YC.isWorking)); o[did ? 'withB' : 'without'][v > 0 ? 'up' : v < 0 ? 'down' : 'level']++; o.n++;
    });
    return o;
  });
}

/* ---------- pain ---------- */
function painFor(id){ id = rid(id); return Object.values(S.pain).filter(p => p.ex && rid(p.ex) === id).sort((a,b) => a.at - b.at); }
function painStatus(id){
  const list = painFor(id); if(!list.length) return { paused:false };
  const last = list[list.length-1], recent = list.filter(p => dayDiff(p.date, today()) <= 60);
  const clear = perfs(id).filter(p => p.sess && p.date && p.t > last.at && !painFor(id).some(q => q.sid === p.sid)).length;
  const need = recent.length >= 2 ? 2 : 1;
  return { paused:clear < need, repeated:recent.length >= 2, n:recent.length, last, clear, need, acked:!!last.ack };
}

/* ---------- progression ---------- */
const STATE_LABEL = { up:'Increase weight', upif:'Ready if it felt controlled', build:'Build reps', repeat:'Repeat performance', review:'Review the load', none:'Set a baseline', recover:'Recovery review', paused:'Progression paused', deload:'Deload', manual:'Your call' };

function wTxt(kg, u){ return YC.showW(kg, u || unit()) + ' ' + (u || unit()); }
/* Adds one equipment step, in the step's own unit so plates still exist. */
function nextLoad(kg, e){
  if(e.rack){ const n = e.rack.w.map(w => YC.toKg(w, e.rack.u)).filter(k => k > kg + 0.15).sort((a,b) => a-b)[0]; if(n) return n; }
  return YC.toKg(Math.round((YC.fromKg(kg, e.inc.u) + e.inc.v) * 100) / 100, e.inc.u); }
/* Weight in the unit it was typed in, when that is the unit on screen. */
function loadOut(kg, sets){
  const u = unit(), hit = (sets || []).find(s => (s.u === 'kg' ? 'kg' : 'lb') === u && YC.same(YC.setKg(s) || 0, kg));
  return hit ? { w:hit.w, u } : { w:YC.showW(kg, u), u };
}

function recommend(id, rx, dayId, emphasis, beforeSid){
  const e = ex(id), rg = YC.range(rx.reps), R = (state, text, x) => Object.assign({ state, label:STATE_LABEL[state], text }, x || {});
  const pain = painStatus(id), hist = slotHistory(id, dayId, rx.reps, beforeSid), last = hist[hist.length-1];
  const lastSets = last ? last.sets.filter(YC.isWorking) : [];
  const ml = last ? YC.mainLoad(last.sets.filter(YC.isClean)) : { main:null };
  const loaded = YC.hasTonnage(e), W = ml.main ? ml.main.kg : null, isW = loaded && W > 0;
  const base = { last, main:W, target:isW ? loadOut(W, lastSets) : null };
  if(rx.method === 'manual' && !pain.paused) return R('manual', 'You chose to set this one yourself.', base);
  if(pain.paused) return R('paused', 'You reported pain on this lift' + (pain.repeated ? ' ' + pain.n + ' times lately' : '') + '. Do not add weight. Stop or modify it if the pain comes back.', Object.assign(base, { pain }));
  if(rx.deload){
    if(!isW) return R('deload', 'Easy sets, stop well short of failure.', base);
    const kg = Math.floor(YC.fromKg(W * (1 - deloadCfg().load/100), e.inc.u) / e.inc.v) * e.inc.v;
    const t = YC.toKg(Math.max(kg, e.inc.v), e.inc.u);
    return R('deload', 'Deload: about ' + wTxt(t) + ', ' + rx.rir + ' reps in reserve. Your normal targets are untouched.', Object.assign(base, { target:loadOut(t) }));
  }
  if(!last || !ml.main || !rg) return R('none', last ? 'No clean sets to compare with yet.' : 'First time in this slot. Pick a weight you can control for ' + rx.reps + ' reps.', base);

  // Two comparable drops in a row, ignoring days with a recorded reason.
  const fair = hist.filter(p => !p.flags.length), n = fair.length;
  const down = (a, b) => YC.compare(a.sets, b.sets, a.rx || rx, e).v === -1;
  if(n >= 3 && last === fair[n-1] && down(fair[n-1], fair[n-2]) && down(fair[n-2], fair[n-3]))
    return R('recover', 'Down two sessions in a row here. Before pushing, look at sleep, food, rest between sets and whether the weight is right.', base);

  const clean = last.sets.filter(YC.isClean), topSet = clean.find(s => YC.typeOf(s) === 'top') || (rx.top ? clean[0] : null), work = clean.filter(s => s !== topSet);
  const usable = work.length ? work : clean, m2 = YC.mainLoad(usable), main = m2.main.kg;
  const at = usable.filter(s => !isW || YC.setKg(s) >= main - 0.15);
  const need = Math.max(1, rx.sets - (rx.top ? 1 : 0));
  const full = at.filter(s => YC.reps(s) >= rg.max).length;
  // A planned top set is judged on its own, next to the back-off sets.
  const topKg = rx.top && topSet && isW ? YC.setKg(topSet) : null;
  const topTxt = topKg ? (YC.reps(topSet) >= rg.max ? ' Top set: hit ' + YC.reps(topSet) + ' at ' + wTxt(topKg) + ', so ' + wTxt(nextLoad(topKg, e)) + ' is there if it was controlled.' : ' Top set: stay at ' + wTxt(topKg) + ' and build past ' + YC.reps(topSet) + '.') : '';
  const ctx = topTxt + (last.flags.length ? ' Last time was logged as ' + last.flags.join(' and ') + ', so it is not held against you.' : '');
  const at_ = isW ? wTxt(main) : e.load === 'bwplus' ? 'bodyweight' : 'the same';
  const poor = last.sets.some(s => s.tech === 'bad' || YC.typeOf(s) === 'assist');

  if(e.load === 'assist'){
    if(full >= need) return R('upif', 'Every set hit ' + rg.max + '. Try less assistance if it felt controlled.', base);
    return R('build', 'Same assistance. Work every set up to ' + rg.max + ' reps.' + ctx, base);
  }
  if(full >= need){
    if(poor) return R('paused', 'Reps are there, but at least one set was compromised or assisted. Repeat ' + at_ + ' cleanly first.', base);
    if(!isW) return R(e.load === 'bwplus' ? 'upif' : 'build', e.load === 'bwplus' ? 'Every set hit ' + rg.max + '. Add ' + e.inc.v + ' ' + e.inc.u + ' if it stayed controlled.' : 'Every set hit ' + rg.max + '. Add reps or slow the lowering.', e.load === 'bwplus' ? Object.assign(base, { target:loadOut(YC.toKg(e.inc.v, e.inc.u)) }) : base);
    const nx = nextLoad(main, e), jump = nx / main - 1;
    if(jump > 0.10 && at.filter(s => YC.reps(s) >= rg.max + 2).length < need)
      return R('build', 'All sets hit ' + rg.max + '. The next step (' + wTxt(nx) + ') is a ' + Math.round(jump*100) + '% jump, so build to ' + (rg.max+2) + ' reps first.', base);
    const rir = last.sess.rir ? Object.keys(last.sess.rir).filter(k => rid(k) === rid(id)).map(k => last.sess.rir[k])[0] : undefined;
    const lastOne = usable[usable.length-1], fin = lastOne.rir !== undefined && lastOne.rir !== null ? lastOne.rir : rir;
    const tg = YC.range(rirTarget(rx, e, emphasis)), up = Object.assign(base, { target:loadOut(nx), next:nx, was:main });
    if(fin === undefined || fin === null) return R('upif', 'Rep target achieved. Consider increasing weight if technique was controlled and sufficient reserve remained.' + topTxt, up);
    if(tg && fin < tg.min) return R('repeat', 'All sets hit ' + rg.max + ', but the last one left ' + fin + ' in reserve and the target is ' + rirTarget(rx, e, emphasis) + '. Repeat ' + at_ + ' and own it.', Object.assign(base, { target:loadOut(main, lastSets) }));
    return R('up', (need === 1 ? 'Your set' : need === 2 ? 'Both sets' : 'All ' + need + ' sets') + ' hit ' + rg.max + ' at ' + at_ + '. Go to ' + wTxt(nx) + '.' + topTxt, up);
  }
  base.target = isW ? loadOut(main, lastSets) : null;
  const under = at.filter(s => YC.reps(s) < rg.min).length;
  if(under * 2 >= at.length && !last.flags.length){
    const prev = hist[hist.length-2], pu = prev ? prev.sets.filter(YC.isClean) : [];
    const again = pu.length && pu.filter(s => YC.reps(s) < rg.min).length * 2 >= pu.length;
    if(again) return R('review', 'Most sets fell short of ' + rg.min + ' reps two sessions running. ' + at_ + ' is probably too heavy for this slot.', base);
    return R('repeat', 'Most sets fell short of ' + rg.min + ' reps. Repeat ' + at_ + ' and get back into the range.', base);
  }
  const short = at.reduce((a,s) => a + Math.max(0, rg.max - YC.reps(s)), 0) + Math.max(0, need - at.length) * rg.max;
  if(at.length < need) return R('build', 'Mixed weights last time: ' + at.length + ' of ' + need + ' sets at ' + at_ + '. Hold ' + at_ + ' until all ' + need + ' reach ' + rg.max + '.' + ctx, base);
  return R('build', 'Stay at ' + at_ + '. ' + short + ' more rep' + (short === 1 ? '' : 's') + ' across the sets before you add weight.' + ctx, base);
}

/* Every lift in the active program with its current call. */
function progressionBoard(){
  return memo('board', () => {
    const out = []; if(!isPPL()) return out;
    LIFT_DAYS.forEach(i => { const p = dayPlan(prog(), i, true); p.ex.forEach(rx => { const r = recommend(rx.id, rx, p.dayId, p.emphasis); out.push({ day:p, rx, id:rx.id, r }); }); });
    return out;
  });
}
function fatigueCheck(){
  return memo('fatigue', () => {
    const b = progressionBoard().filter(x => x.r.state === 'recover' && x.r.last && x.r.last.date && dayDiff(x.r.last.date, today()) <= 16);
    const days = new Set(b.map(x => x.day.dayId));
    return { lifts:b, flag:b.length >= 3 && days.size >= 2 };
  });
}

/* ---------- sets by muscle ----------
   Direct = the lift's primary muscle. Indirect = secondary muscles, counted at a
   fraction you can change. RIR is reported next to the count, never mixed into it. */
function muscleRole(id, vari){
  const e = ex(id), v = vari ? variDef(id, vari) : null; if(!v || !v.m || e.p.indexOf(v.m) !== -1) return e;
  return Object.assign({}, e, { p:e.p.concat([v.m]), s:e.s.filter(m => m !== v.m) });
}
function addMuscles(acc, id, n, vari){
  const e = muscleRole(id, vari);
  e.p.forEach(m => { acc[m] = acc[m] || { d:0, i:0 }; acc[m].d += n; });
  e.s.forEach(m => { if(e.p.indexOf(m) !== -1) return; acc[m] = acc[m] || { d:0, i:0 }; acc[m].i += n; });
  if(e.e === 'uchest') { acc._uchest = acc._uchest || { d:0, i:0 }; acc._uchest.d += n; }
}
function plannedMuscles(pid){ const a = {}; LIFT_DAYS.forEach(i => dayPlan(pid, i, true).ex.forEach(r => addMuscles(a, r.id, r.sets))); return a; }
function doneMuscles(sessions){ const a = {}; sessions.forEach(s => Object.keys(s.logged || {}).forEach(id => { const n = s.logged[id].filter(YC.isWorking).length; if(n) addMuscles(a, id, n, (s.vars || {})[id]); })); return a; }
/* A group total counts each set once, at its largest share, so lats and mid-back never double up. */
function groupSets(list, ms){
  let t = 0; list.forEach(x => { const e = muscleRole(x.id, x.vari); if(ms.some(m => e.p.indexOf(m) !== -1)) t += x.n; else if(ms.some(m => e.s.indexOf(m) !== -1)) t += x.n * cfg('indirect'); }); return t;
}
function planList(pid){ return LIFT_DAYS.flatMap(i => dayPlan(pid, i, true).ex.map(e => ({ id:e.id, n:e.sets }))); }
function doneList(ss){ return ss.flatMap(s => Object.keys(s.logged || {}).map(id => ({ id, n:s.logged[id].filter(YC.isWorking).length, vari:(s.vars || {})[id] }))); }
function frac(m){ return m ? m.d + m.i * cfg('indirect') : 0; }
function rirSpread(sessions, muscle){
  const o = { 0:0, 1:0, 2:0, 3:0, 4:0, none:0, total:0 };
  sessions.forEach(s => Object.keys(s.logged || {}).forEach(id => {
    if(muscle && muscleRole(id, (s.vars || {})[id]).p.indexOf(muscle) === -1) return;
    const w = s.logged[id].filter(YC.isWorking);
    w.forEach((x,i) => { o.total++; const r = (x.rir !== undefined && x.rir !== null) ? x.rir : (i === w.length-1 && s.rir && s.rir[id] !== undefined && s.rir[id] !== null ? s.rir[id] : null); if(r === null) o.none++; else o[r]++; });
  }));
  return o;
}

/* ---------- rotations ---------- */
function rotations(){
  return memo('rots', () => {
    const list = sessList().filter(s => s.prog !== 'foundation' && s.date), out = []; let cur = null, prev = -1;
    list.forEach(s => { if(!cur || s.dayIdx <= prev){ cur = { n:out.length+1, sessions:[] }; out.push(cur); } cur.sessions.push(s); prev = s.dayIdx; });
    out.forEach(c => c.start = c.sessions[0].date);
    out.forEach((c,i) => {
      const lastD = c.sessions[c.sessions.length-1].date, nx = out[i+1];
      if(nx){ const e = addDays(nx.start, -1); c.end = e < lastD ? lastD : e; }
      else { const nat = addDays(c.start, 7), t = today(); c.end = t < nat ? t : (nat > lastD ? nat : lastD); c.current = true; }
      if(c.end < c.start) c.end = c.start;
      c.id = 'C' + String(c.n).padStart(2,'0');
      c.done = LIFT_DAYS.filter(d => c.sessions.some(s => s.dayIdx === d && s.done !== false));
      c.complete = LIFT_DAYS.every(d => c.sessions.some(s => s.dayIdx === d));
      c.days = dayDiff(c.start, c.end) + 1;
      c.versions = [...new Set(c.sessions.map(s => (PROGRAMS[s.prog] ? PROGRAMS[s.prog].short.replace(' v1','') : s.prog) + ' ' + s.pv))];
    });
    return out.reverse();
  });
}

/* ---------- points v2 ----------
   Written to the ledger when a session is finished, then left alone. */
function pts(k){ const c = S.set.points || {}; return c[k] === undefined ? POINTS_V2[k] : c[k]; }
const RIR_W = { 0:1, 1:1, 2:1, 3:0.85, 4:0.65 };
function scoreSession(s){
  const parts = []; let total = 0; const add = (l, p) => { if(p){ parts.push([l, p]); total += p; } };
  let hard = 0, counted = 0, heavy = 0, up = 0, pr = 0;
  const day = s.prog !== 'foundation' && PROGRAMS[s.prog] ? PROGRAMS[s.prog].days[s.dayIdx] : null, emph = day ? day.emphasis : 'program';
  const prEx = new Set(prsIn(s.id).filter(r => !r.moreSets && r.type !== 'session').map(r => r.ex));
  Object.keys(s.logged || {}).forEach(id => {
    const e = ex(id), rx = (s.rx || {})[id];
    const q = s.logged[id].filter(x => YC.isWorking(x) && YC.typeOf(x) !== 'assist' && x.tech !== 'assist');
    const cap = rx ? rx.sets : 0, take = q.slice(0, cap), rg = rx && YC.range(rx.reps), tg = rx && YC.range(rirTarget(rx, e, emph));
    take.forEach((x, i) => {
      const r = (x.rir !== undefined && x.rir !== null) ? x.rir : (i === q.length-1 && s.rir && s.rir[id] !== undefined ? s.rir[id] : null);
      let w = r === null ? 0.85 : RIR_W[r];
      if(s.deload || (r !== null && tg && tg.max >= 3 && r >= tg.min && r <= tg.max)) w = 1;      // followed an easier prescription
      hard += w; counted++;
      if(emph === 'strength' && rg && rg.max <= 6 && YC.hasTonnage(e) && (YC.setKg(x) || 0) > 0 && YC.reps(x) >= rg.min && YC.reps(x) <= rg.max && YC.isClean(x)) heavy++;
    });
    if(rx && !s.deload){ const h = slotHistory(id, s.dayId, rx.reps, s.id), p = h[h.length-1]; if(p && YC.compare(s.logged[id], p.sets, rx, e).v === 1) up++; }
    if(prEx.has(rid(id))) pr++;
  });
  add('Session complete', pts('session'));
  add(counted + ' programmed sets', Math.round(hard * pts('hardSet')));
  add(heavy + ' heavy strength sets', heavy * pts('heavySet'));
  add(up + ' lift' + (up === 1 ? '' : 's') + ' up on last time', up * pts('progress'));
  add(pr + ' lift' + (pr === 1 ? '' : 's') + ' with a new record', pr * pts('pr'));
  const c = s.checkin || {};
  if(c.energy && c.difficulty && c.performance && c.feeling) add('Check-in', pts('checkin'));
  return { total, parts };
}
/* Writes the points a finished session earned, and the rotation bonus if this completed one. */
function bankSession(s){
  const k = 'sess:' + s.id, sc = scoreSession(s), old = S.ledger[k];
  if(old && old.v === 1) S.ledger[k] = Object.assign({}, old, { p:Math.max(old.p, sc.total) });
  else S.ledger[k] = { d:s.date, l:sessTitle(s), p:sc.total, v:2, k:'lift', parts:sc.parts };
  REV++;
  const c = rotations().find(c => c.sessions.some(x => x.id === s.id));
  if(c && c.complete && !c.sessions.some(x => S.ledger['rot:' + x.id])) S.ledger['rot:' + c.sessions[0].id] = { d:s.date, l:'Full rotation, all 6 lifts', p:pts('rotation'), v:2, k:'rotation' };
  return sc;
}
function lifetimePoints(){ return Object.values(S.ledger).reduce((a,x) => a + (x.p || 0), 0); }
function cyclePoints(c, upto){
  const ids = new Set(c.sessions.map(s => s.id)), end = upto && upto < c.end ? upto : c.end, lines = [];
  Object.keys(S.ledger).forEach(k => {
    const x = S.ledger[k], own = k.indexOf('sess:') === 0 ? ids.has(k.slice(5)) : k.indexOf('rot:') === 0 ? ids.has(k.slice(4)) : (x.d >= c.start && x.d <= c.end);
    if(own && x.d <= end) lines.push(Object.assign({ key:k }, x));
  });
  lines.sort((a,b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  return { total:lines.reduce((a,x) => a + x.p, 0), lifting:lines.filter(x => x.k === 'lift').reduce((a,x) => a + x.p, 0), lines };
}

/* ---------- goals ---------- */
function goalStatus(g){
  return memo('goal:' + g.id + JSON.stringify(g), () => {
    const o = { done:null, best:null, steps:[] };
    if(g.type === 'lift' || g.type === 'maxw'){
      const tk = YC.toKg(g.w, g.u), need = g.type === 'maxw' ? 1 : g.r; let top = null, atT = 0, hi = 0;
      perfs(g.ex).forEach(p => p.sets.forEach(s => {
        if(!YC.isClean(s) || s.est) return; const kg = YC.setKg(s), r = YC.reps(s); if(kg === null) return;
        const val = kg >= tk - 1e-6 ? 1000 + Math.min(r, need) : (YC.e1rm(kg, Math.min(r,10)) || 0);
        if(!top || val > top.val) top = { val, kg, r, s, date:p.date, sid:p.sid };
        if(!p.seed && kg > hi + 0.15){ if(hi) o.steps.push({ date:p.date, sid:p.sid, text:'New heaviest: ' + setTxt(s, ex(g.ex)) }); hi = kg; }
        if(kg >= tk - 1e-6 && r > atT){ atT = r; o.steps.push({ date:p.date, sid:p.sid, text:'Target weight for ' + r + (r === 1 ? ' rep' : ' reps') }); if(r >= need && !o.done) o.done = { date:p.date, sid:p.sid }; }
      }));
      o.best = top ? setTxt(top.s, ex(g.ex)) : null; o.bestDate = top && top.date;
    } else if(g.type === 'e1rm'){
      const r = recordsFor(g.ex), tk = YC.toKg(g.w, g.u); if(r.e1){ o.best = 'Estimated ' + wTxt(r.e1.val); o.bestDate = r.e1.date; if(r.e1.val >= tk - 1e-6) o.done = { date:r.e1.date, sid:r.e1.sid }; }
    } else if(g.type === 'bwreps'){
      const r = recordsFor(g.ex); if(r.maxReps){ o.best = r.maxReps.r + ' reps'; o.bestDate = r.maxReps.date; if(r.maxReps.r >= g.r) o.done = { date:r.maxReps.date, sid:r.maxReps.sid }; }
    } else if(g.type === 'streak'){ const n = streakBest(); o.best = n + ' day streak'; if(n >= g.r) o.done = { date:today() }; }
    else if(g.type === 'rotations'){ const c = rotations().filter(c => c.complete).reverse(); o.best = c.length + ' full rotations'; if(c.length >= g.r) o.done = { date:c[g.r-1].end }; }
    else if(g.type === 'cardio'){ const l = Object.values(S.cardio).filter(c => c.date >= g.created).sort((a,b) => a.date < b.date ? -1 : 1); let t = 0; l.forEach(c => { t += c.mins || 0; if(t >= g.r && !o.done) o.done = { date:c.date }; }); o.best = t + ' minutes since ' + shortDate(g.created); }
    else if(g.type === 'bw'){ const l = bwList(), last = l[l.length-1], tk = YC.toKg(g.w, g.u); if(last){ o.best = wTxt(last.kg); o.bestDate = last.date; const st = l.filter(x => x.date <= g.created).pop() || l[0]; const h = l.find(x => x.date >= g.created && (st.kg >= tk ? x.kg <= tk + 1e-6 : x.kg >= tk - 1e-6)); if(h) o.done = { date:h.date }; } }
    else if(g.type === 'meas'){ const cm = x => x.u === 'in' ? x[g.k]*2.54 : x[g.k], l = Object.values(S.meas).filter(x => x[g.k] !== undefined).sort((a,b) => a.date < b.date ? -1 : 1), last = l[l.length-1], tk = g.u === 'in' ? g.w*2.54 : g.w; if(last){ o.best = last[g.k] + ' ' + last.u; o.bestDate = last.date; const st = l.filter(x => x.date <= g.created).pop() || l[0], dn = cm(st) >= tk, h = l.find(x => x.date >= g.created && (dn ? cm(x) <= tk + 1e-6 : cm(x) >= tk - 1e-6)); if(h) o.done = { date:h.date }; } }
    return o;
  });
}
function goalTarget(g){
  if(g.type === 'meas') return MEAS[g.k] + ' ' + g.w + ' ' + g.u;
  if(g.type === 'lift') return g.w + ' ' + g.u + ' × ' + g.r;
  if(g.type === 'maxw') return g.w + ' ' + g.u;
  if(g.type === 'e1rm') return 'Estimated 1RM of ' + g.w + ' ' + g.u;
  if(g.type === 'bwreps') return g.r + ' reps';
  if(g.type === 'streak') return g.r + ' day streak';
  if(g.type === 'rotations') return g.r + ' full rotations';
  if(g.type === 'cardio') return g.r + ' minutes of cardio';
  return g.w + ' ' + g.u;
}

/* ---------- streak ---------- */
function active(d){ const y = S.daily[d]; return !!(y && (y.workout || y.travel || y.rest || y.core || y.cardio)); }
function runFrom(d){
  const b = S.set.streakBase; let n = 0;
  while(true){ if(b && d === b.date) return n + b.n; if(!active(d)) return n; n++; d = addDays(d, -1); if(n > 4000) return n; }
}
function liveStreak(){ return memo('streak' + today(), () => { const t = today(), b = S.set.streakBase; return (active(t) || (b && b.date === t)) ? runFrom(t) : runFrom(addDays(t, -1)); }); }
function streakBest(){ return Math.max(liveStreak(), (S.set.streakBase || {}).n || 0); }

/* ---------- body ---------- */
function bwList(){ return memo('bw', () => Object.keys(S.bw).sort().map(d => ({ date:d, w:S.bw[d].w, u:S.bw[d].u, kg:YC.toKg(S.bw[d].w, S.bw[d].u) }))); }
function bwAvg(date){ const a = YC.avg(bwList().filter(x => x.date <= date && x.date > addDays(date, -7)).map(x => x.kg)); return a; }

/* ---------- nutrition ---------- */
function targetOn(date){ const k = Object.keys(S.targets).sort().filter(d => d <= date).pop() || Object.keys(S.targets).sort()[0]; return k ? Object.assign({ from:k }, S.targets[k]) : {}; }
function macroAvg(days, end){
  end = end || today(); const l = [];
  for(let i = 0; i < days; i++){ const m = S.macros[addDays(end, -i)]; if(m) l.push(m); }
  const f = k => YC.avg(l.map(m => m[k]));
  return { kcal:f('kcal'), protein:f('protein'), carbs:f('carbs'), fat:f('fat'), days:l.length };
}

/* ---------- warm-ups ---------- */
function warmPlan(id, target, isFirst, emphasis){
  const e = ex(id); if(!target || !YC.hasTonnage(e) || e.cat === 'core') return [];
  const kg = YC.toKg(target.w, target.u), u = target.u, st = e.inc.u === u ? e.inc.v : (u === 'kg' ? 2.5 : 5);
  const rd = p => Math.max(st, Math.round(YC.fromKg(kg, u) * p / st) * st);
  const bar = u === 'kg' ? 20 : 45; let out = [];
  if(isFirst ? e.cat === 'heavy' || e.cat === 'comp' : e.cat === 'heavy' && emphasis === 'strength'){
    if(e.load === 'bar') out.push({ w:bar, r:10 });
    [[.5,5],[.7,3],[.85,1]].forEach(([p,r]) => { const w = rd(p); if(e.load !== 'bar' || w > bar) out.push({ w, r }); });
  } else if(e.cat === 'comp') out = [{ w:rd(.6), r:5 }];
  else out = [{ w:rd(.5), r:8 }];
  const top = YC.fromKg(kg, u);
  return out.filter((x,i,a) => x.w < top && (i === 0 || x.w > a[i-1].w)).map(x => Object.assign(x, { u }));
}

/* ---------- text helpers ---------- */
function setTxt(s, e, u){
  u = u || unit(); const r = YC.reps(s), w = YC.showSetW(s, u);
  if(e.load === 'time') return r + ' sec';
  if(e.load === 'reps' || e.load === 'bw') return r + ' reps';
  if(w === null) return r + ' reps, no weight';
  if(w === 0 ) return 'bodyweight × ' + r;
  return (e.load === 'bwplus' ? '+' : '') + w + ' ' + u + (e.load === 'db' ? ' DBs' : '') + (r ? ' × ' + r : '');
}
function shortDate(iso){ return iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month:'short', day:'numeric' }) : 'old log'; }
function longDate(iso){ return iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric' }) : 'date not recorded'; }

/* Things in the old data that could not be settled honestly. */
function ambiguities(){
  return memo('amb', () => {
    const o = [];
    Object.keys(EXDB).forEach(id => {
      const e = EXDB[id];
      if(e.ask && !S.alias[id] && perfs(id).length) o.push({ kind:'merge', id, to:e.ask, text:'"' + e.name + '" may be the same lift as ' + exName(e.ask) + '. Kept separate until you say so.' });
      const s = seedPerf(id); if(s && s.odd.length) o.push({ kind:'peak', id, text:e.name + ': old spreadsheet peak of ' + s.odd.join(', ') + ' does not fit the rest of that log. Not counted as a record.' });
    });
    const nd = Object.values(S.sessions).filter(s => s.noDate).length;
    if(nd) o.push({ kind:'date', text:nd + ' old session' + (nd === 1 ? ' has' : 's have') + ' no date recorded. Kept, but left out of charts.' });
    return o;
  });
}
