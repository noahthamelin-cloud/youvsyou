/* ============================================================
   You vs You v4 - saved data: shape, upgrade, merging, syncing.

   Everything lives in collections of small records. Each record
   remembers when it last changed, so two devices can be merged
   record by record and neither one can wipe the other.
   ============================================================ */

const APP_VERSION = '4.0.3';
const OLD_KEY   = 'yvy_state_v2';      // v3 data. Read once, never written again: it is the on-device safety copy.
const LOCAL_KEY = 'yvy_state_v5';
const SYNC_KEY  = 'yvy_sync';
const PASS_KEY  = 'yvy_pass';
const API = '/api/state', HEALTH = '/api/health', PHOTO_API = '/api/photos';

const COLL = ['sessions','daily','bw','cardio','circ','macros','targets','goals','pain','meas','comp','photos',
              'trash','ledger','exCfg','progEdits','alias','set','pos','travelDone'];

const DEFAULT_SET = {
  program:'ppl2', units:'lb',
  restHeavy:240, restComp:150, restIso:90, xpBW:true, xpFood:true, xpCardio:true, xpGoals:true, xpPoints:true,
  restTimer:true, vibrate:true, sound:false, showRir:true, setQuality:true, showRec:true,
  indirect:0.5, volLo:8, volHi:20, phase:'Strength focus / recomposition', athlete:'', primaryGoal:'g-225'
};
const POINTS_V2 = { hardSet:12, heavySet:3, progress:25, pr:40, session:40, checkin:5, rotation:250, cardio:30, circuit:40, rest:10 };

function blankState(){
  const s = { v:5, app:APP_VERSION, updatedAt:0, st:{}, del:{} };
  COLL.forEach(c => s[c] = {});
  s.pos = { ppl:{ d:0 }, foundation:{ m:0, w:3, d:0 } };
  s.bw = { '2026-06-20': { w:210, u:'lb' } };
  s.targets = { '2026-12-25': { kcal:2500, protein:200, carbs:null, fat:null, phase:DEFAULT_SET.phase } };
  s.goals = { 'g-225': { id:'g-225', type:'lift', title:'The 225 Challenge', ex:'BB_FLAT_BENCH', w:225, u:'lb', r:5, created:'2026-12-25' } };
  return s;
}
function cfg(k){ return S.set[k] === undefined ? DEFAULT_SET[k] : S.set[k]; }

/* ============ UPGRADE v2/v3 -> v5 ============
   Same input always gives the same output, ids included, so two
   phones upgrading separately still agree with each other. */

function upgradeOld(s){                  // v2 -> v4 shape, as v3.5 did it
  s = JSON.parse(JSON.stringify(s || {}));
  if(!s.v || s.v < 3){
    s.pos = { foundation:(s.pos && typeof s.pos.m === 'number') ? s.pos : { m:0, w:3, d:0 }, ppl:{ d:0 } };
    s.program = 'ppl'; s.v = 3;
  }
  if(s.v < 4){
    Object.keys(s.sessions || {}).forEach(k => {
      const x = s.sessions[k]; if(!x) return;
      [x.logged, x.rir].forEach(o => { if(o && o['Hack Squat'] !== undefined && o['Leverage Squat'] === undefined){ o['Leverage Squat'] = o['Hack Squat']; delete o['Hack Squat']; } });
    });
    if(s.repOnly && Object.prototype.hasOwnProperty.call(s.repOnly,'Hack Squat')){ s.repOnly['Leverage Squat'] = s.repOnly['Hack Squat']; delete s.repOnly['Hack Squat']; }
    s.v = 4;
  }
  return s;
}

function slugId(name){ return 'X_' + String(name).toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40); }

function migrate(raw){
  if(!raw || typeof raw !== 'object') return blankState();
  if(raw.v >= 5) return fillShape(raw);
  const old = upgradeOld(raw), n = blankState();
  n.updatedAt = old.updatedAt || 0;
  n.set = { program: old.program === 'foundation' ? 'foundation' : 'ppl2', units: old.units === 'kg' ? 'kg' : 'lb' };
  if(old.pos){ if(old.pos.ppl) n.pos.ppl = { d: old.pos.ppl.d|0 }; if(old.pos.foundation) n.pos.foundation = old.pos.foundation; }
  const D = window.WORKOUT_DATA, P1 = window.PROGRAMS.ppl1;
  const idFor = (name, isPullA) => {
    if(isPullA && name === 'Chest Supported DB row') return 'PL_CS_ROW';   // Noah, 25 Dec 2026: that slot was always the plate-loaded row
    if(window.EX_BY_NAME[name]) return window.EX_BY_NAME[name];
    const id = slugId(name);
    n.exCfg[id] = { custom:{ id, name, load:'stack', cat:'iso', p:[], s:[], dbs:1, uni:false } };
    return id;
  };

  Object.keys(old.sessions || {}).forEach(key => {
    const o = old.sessions[key];
    if(!o || (!o.done && !Object.keys(o.logged || {}).length)) return;      // opened, nothing recorded
    const sess = { id:key, logged:{}, names:{}, order:[], rx:{}, done:!!o.done, legacy:3, sv:1 };
    let plan = [];
    if(key.indexOf('ppl:') === 0){
      const p = key.split(':'), i = parseInt(p[1],10), day = P1.days[i];
      Object.assign(sess, { prog:'ppl1', pv:'v1', dayIdx:i, dayId:day ? day.dayId : 'D' + i, date:p[2] });
      plan = day ? day.ex.map(e => ({ id:e.id, sets:e.sets, reps:e.reps })) : [];
      if(i === 1) plan = plan.map(e => e.id === 'DB_CS_ROW' ? Object.assign({}, e, { id:'PL_CS_ROW' }) : e);
    } else {
      const p = key.split('-').map(Number), m = D.program[p[0]], w = m && m.weeks[p[1]], day = w && w.days[p[2]];
      const t = o.startedAt || o.finishedAt;
      Object.assign(sess, { prog:'foundation', pv:'v1', dayIdx:p[2], dayId:'F' + (p[2]+1), fpos:key, date: t ? localISO(t) : null });
      if(!t) sess.noDate = true;
      plan = day ? day.exercises.map(e => ({ id:idFor(e.name,false), sets:e.sets || 3, reps:e.targetReps })) : [];
    }
    plan.forEach(e => { if(!sess.rx[e.id]) sess.rx[e.id] = { sets:e.sets, reps:e.reps }; });
    const pullA = sess.dayId === 'PULL_A';
    Object.keys(o.logged || {}).forEach(name => {
      const id = idFor(name, pullA);
      const at = (sess.logged[id] = sess.logged[id] || []);
      (o.logged[name] || []).forEach(s => {
        const x = { id: key + '/' + id + '/' + at.length };
        if(s.w !== null && s.w !== undefined && !isNaN(s.w)){ x.w = Number(s.w); x.u = s.u === 'kg' ? 'kg' : 'lb'; }
        if(s.r !== null && s.r !== undefined && !isNaN(s.r)) x.r = Number(s.r);
        at.push(x);
      });
      sess.names[id] = name;
      if(sess.order.indexOf(id) === -1) sess.order.push(id);
      const r = o.rir && o.rir[name];
      if(r !== undefined && r !== null){ sess.rir = sess.rir || {}; sess.rir[id] = r; }
    });
    ['startedAt','finishedAt','pump'].forEach(f => { if(o[f]) sess[f] = o[f]; });
    if(o.checkin && Object.keys(o.checkin).length) sess.checkin = o.checkin;
    n.sessions[key] = sess;
  });

  n.daily = old.daily || {};
  if(Array.isArray(old.bw)){ n.bw = {}; old.bw.forEach(e => { if(e && e.date && !isNaN(e.lb)) n.bw[e.date] = { w:Number(e.lb), u:'lb' }; }); }
  (old.cardio || []).forEach((c,i) => { const id = cardioId(c,i); n.cardio[id] = Object.assign({ id }, c); });
  Object.keys(old.circuits || {}).forEach(d => (old.circuits[d] || []).forEach((x,i) => { const id = circId(d,x,i); n.circ[id] = { id, cid:x.id, title:x.title, at:x.at || null, secs:x.secs || null, date:d }; }));
  // v3 wrote 0 when a macro was left blank. 0 is not a measurement, so it goes back to missing.
  Object.keys(old.macros || {}).forEach(d => { const m = old.macros[d] || {}; n.macros[d] = { kcal:m.kcal || null, protein:m.protein || null, carbs:m.carbs || null, fat:m.fat || null }; });
  n.travelDone = old.travelDone || {};
  Object.keys(old.repOnly || {}).forEach(name => {
    const id = window.EX_BY_NAME[name]; if(!id) return;
    const isRep = window.EXDB[id].load === 'reps';
    if(old.repOnly[name] && !isRep) n.exCfg[id] = Object.assign({}, n.exCfg[id], { load:'reps' });
    if(!old.repOnly[name] && isRep) n.exCfg[id] = Object.assign({}, n.exCfg[id], { load:'bwplus' });
  });
  if(old.streak && old.lastStreakDate) n.set.streakBase = { date:old.lastStreakDate, n:old.streak };
  n.ledger = legacyLedger(old, window.REP_ONLY_DEFAULTS || []);
  n.set.upgradedFrom = raw.v || 2;
  return n;
}

function fillShape(s){
  const b = blankState();
  COLL.forEach(c => { if(!s[c] || typeof s[c] !== 'object') s[c] = (c === 'pos') ? b.pos : {}; });
  if(!s.pos.ppl) s.pos.ppl = { d:0 };
  if(!s.pos.foundation) s.pos.foundation = b.pos.foundation;
  s.st = s.st || {}; s.del = s.del || {}; s.app = APP_VERSION;
  return s;
}

/* ============ MERGE ============ */

function mergeStates(a, b){
  if(!b) return a;
  a = fillShape(a); b = fillShape(migrate(b));
  const newerWhole = (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a;
  const out = { v:5, app:APP_VERSION, updatedAt:Math.max(a.updatedAt || 0, b.updatedAt || 0), st:{}, del:{} }, spare = {};
  COLL.forEach(c => {
    out[c] = {};
    new Set([...Object.keys(a[c]), ...Object.keys(b[c]), ...tomb(a,c), ...tomb(b,c)]).forEach(k => {
      const id = c + '/' + k, ra = a[c][k], rb = b[c][k];
      const ta = a.st[id] || 0, tb = b.st[id] || 0, dead = Math.max(a.del[id] || 0, b.del[id] || 0);
      const t = Math.max(ra === undefined ? -1 : ta, rb === undefined ? -1 : tb);
      if(dead && dead >= t){ out.del[id] = dead; return; }
      let win;
      if(ra === undefined) win = rb; else if(rb === undefined) win = ra;
      else {
        const ja = JSON.stringify(ra), jb = JSON.stringify(rb);
        if(ja === jb) win = ra;
        else {
          const first = ta !== tb ? (ta > tb ? ra : rb) : newerWhole[c][k];
          const other = first === ra ? rb : ra;
          win = c === 'daily' ? Object.assign({}, other, first) : first;
          // The losing copy of a workout is kept, never dropped.
          if(c === 'sessions' && hasMoreSets(other, first)){
            const tid = 'conf-' + k + '-' + Math.min(ta, tb);
            spare[tid] = { id:tid, why:'Edited on two devices, this is the older copy', at:Math.max(ta, tb), rec:other };
          }
        }
      }
      out[c][k] = win;
      if(Math.max(ta, tb)) out.st[id] = Math.max(ta, tb);
    });
  });
  Object.keys(spare).forEach(k => { if(!out.trash[k] && !out.del['trash/' + k]){ out.trash[k] = spare[k]; out.st['trash/' + k] = spare[k].at || 1; } });
  return out;
}
function tomb(s, c){ const p = c + '/'; return Object.keys(s.del).filter(k => k.indexOf(p) === 0).map(k => k.slice(p.length)); }
function hasMoreSets(x, y){
  const ids = r => { const o = new Set(); Object.values((r && r.logged) || {}).forEach(l => l.forEach(s => o.add(s.id + ':' + s.w + ':' + s.r))); return o; };
  const b = ids(y); return [...ids(x)].some(i => !b.has(i));
}

/* ============ LOCAL SAVE + CHANGE TRACKING ============ */

let shadow = new Map();
let localOK = true;
let REV = 1;                                  // bumps on every change, clears calculation caches
function takeShadow(){ shadow = new Map(); COLL.forEach(c => Object.keys(S[c]).forEach(k => shadow.set(c + '/' + k, JSON.stringify(S[c][k])))); }
function stampChanges(now){
  let n = 0; const seen = new Set();
  COLL.forEach(c => Object.keys(S[c]).forEach(k => {
    const id = c + '/' + k, j = JSON.stringify(S[c][k]); seen.add(id);
    if(shadow.get(id) !== j){ S.st[id] = now; delete S.del[id]; shadow.set(id, j); n++; }
  }));
  shadow.forEach((_, id) => { if(!seen.has(id)){ S.del[id] = now; delete S.st[id]; shadow.delete(id); n++; } });
  return n;
}
function localSave(){
  try{ localStorage.setItem(LOCAL_KEY, JSON.stringify(S)); localOK = true; }
  catch(e){ if(localOK) setTimeout(() => toast('This phone could not save','storage is full, download a backup now','peak'), 0); localOK = false; }
}
/* Reads what is on this phone. If data is there but cannot be read or upgraded,
   the app stops and says so. It must never carry on as if you had no history. */
let loadProblem = null;
function loadLocal(){
  for(const key of [LOCAL_KEY, OLD_KEY]){
    let raw = null; try{ raw = localStorage.getItem(key); }catch(e){ return blankState(); }
    if(!raw) continue;
    try{ return migrate(JSON.parse(raw)); }
    catch(e){ loadProblem = { key, raw, msg:String(e && e.message || e) }; return blankState(); }
  }
  return blankState();
}
let sync = { etag:null, dirty:false };
try{ sync = Object.assign(sync, JSON.parse(localStorage.getItem(SYNC_KEY) || '{}')); }catch(e){}
function keepSync(){ try{ localStorage.setItem(SYNC_KEY, JSON.stringify(sync)); }catch(e){} }

let S = blankState();
/* Called once every file is loaded, because the upgrade needs all of them. */
function initState(){ S = loadLocal(); REV++; takeShadow(); }

/* Call after any change. On this device it is saved before this returns. */
function save(){
  const now = Date.now();
  REV++;
  if(!stampChanges(now)) return;
  S.updatedAt = now;
  sync.dirty = true; keepSync();
  localSave();
  if(!pass || offlineMode){ setSync('locked'); return; }
  setSync('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(syncNow, 1200);
}
function adopt(state){ S = state; REV++; takeShadow(); localSave(); }

/* ============ SERVER ============ */

let pass = ''; try{ pass = localStorage.getItem(PASS_KEY) || ''; }catch(e){}
let syncStatus = 'idle', saveTimer = null, retryTimer = null, retryN = 0, syncing = null, again = false;
let lastSavedAt = null, lastSyncError = null, offlineMode = false;

function noteError(where, status, detail){ lastSyncError = { where, status, detail:String(detail || '').slice(0,600), at:Date.now() }; }
function setSync(s){ syncStatus = s; const el = document.getElementById('cloudBadge'); if(el) el.outerHTML = cloudBadge(); }

/* One round trip: read the server, merge, write only if this device has something new.
   Returns { ok, reason }. Never runs twice at once. */
function syncNow(){
  if(!pass || offlineMode) return Promise.resolve({ ok:false, reason:'no-pass' });
  if(syncing){ again = true; return syncing; }
  clearTimeout(saveTimer);
  syncing = doSync().then(r => {
    syncing = null;
    if(again){ again = false; return syncNow(); }
    clearTimeout(retryTimer);
    if(!r.ok && r.reason !== 'unauthorized' && sync.dirty){
      const wait = [5,15,60,300][Math.min(retryN++, 3)] * 1000;
      retryTimer = setTimeout(syncNow, wait);
    } else retryN = 0;
    return r;
  });
  return syncing;
}
async function doSync(){
  setSync(sync.dirty ? 'saving' : 'loading');
  let where = 'load';
  try{
    let res = await fetch(API, { headers:{ 'x-yvy-pass':pass }, cache:'no-store' });
    if(res.status === 401){ noteError('load', 401, 'Passcode rejected by the server.'); setSync('offline'); return { ok:false, reason:'unauthorized' }; }
    if(!res.ok){ noteError('load', res.status, await res.text().catch(() => '')); setSync('offline'); return { ok:false, reason:'server' }; }
    let j = await res.json(), remote = j.state, etag = j.etag || null;
    for(let i = 0; i < 6; i++){
      if(remote) adopt(mergeStates(S, remote));
      const need = !remote || (remote.v || 0) < 5 || differs(S, remote);
      if(!need) break;
      where = 'save';
      const sentRev = REV;
      res = await fetch(API, { method:'PUT', headers:{ 'content-type':'application/json', 'x-yvy-pass':pass, 'x-yvy-etag':etag || 'new' }, body:JSON.stringify(S) });
      if(res.status === 409){
        j = await res.json();
        if(j.error !== 'conflict'){ noteError('save', 409, j.detail || j.error); setSync('offline'); return { ok:false, reason:'server' }; }
        remote = j.state; etag = j.etag || null; continue;
      }
      if(!res.ok){ noteError('save', res.status, await res.text().catch(() => '')); setSync('offline'); return { ok:false, reason:'server' }; }
      j = await res.json(); etag = j.etag || null; lastSavedAt = j.savedAt;
      if(REV !== sentRev) again = true;            // typed something while it was sending
      remote = null; sync.etag = etag; sync.dirty = REV !== sentRev; keepSync();
      lastSyncError = null; setSync(sync.dirty ? 'saving' : 'saved');
      return { ok:true };
    }
    if(remote && differs(S, remote)){ noteError('save', 409, 'Another device kept saving at the same time.'); setSync('offline'); return { ok:false, reason:'server' }; }
    sync.etag = etag; sync.dirty = false; keepSync(); lastSyncError = null; setSync('saved');
    return { ok:true };
  }catch(e){ noteError(where, 0, e && e.message); setSync('offline'); return { ok:false, reason:'network' }; }
}
function canon(s){ return COLL.map(c => Object.keys(s[c] || {}).sort().map(k => c + '/' + k + (s.st && s.st[c+'/'+k] || 0) + JSON.stringify(s[c][k])).join('\n')).join('\n') + Object.keys(s.del || {}).sort().join('|'); }
function differs(a, b){ return canon(a) !== canon(b); }

function flushPending(){ if(sync.dirty) syncNow(); }      // nothing new on this device means nothing is sent
