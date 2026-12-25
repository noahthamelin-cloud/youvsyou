/* ============================================================
   You vs You v4.0 - The Complete Athlete Update
   This file: helpers, sync screens, router, home, settings.
     calc.js     all arithmetic          engine.js   training logic
     store.js    data, upgrade, merge    app-*.js    screens
   See MANUAL.md for the plain-language guide.
   ============================================================ */

const D = window.WORKOUT_DATA, CIRCUITS = window.CIRCUITS || {};

/* ============ HELPERS ============ */

function dayObj(d){ d = d || today(); S.daily[d] = S.daily[d] || {}; return S.daily[d]; }
function fmt(n){ return n === null || n === undefined ? '—' : Math.round(n).toLocaleString('en-US'); }
function esc(s){ return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function fmtClock(ms){
  const t = Math.max(0, Math.floor(ms/1000)), h = Math.floor(t/3600), m = Math.floor(t%3600/60), s = t%60;
  return (h ? h + ':' + String(m).padStart(2,'0') : m) + ':' + String(s).padStart(2,'0');
}
function fmtTimeOfDay(ts){ return ts ? new Date(ts).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}) : '—'; }
function fmtMinutes(ms){ const m = Math.max(0, Math.round(ms/60000)); return m < 60 ? m + 'm' : Math.floor(m/60) + 'h ' + (m%60) + 'm'; }
function other(){ return unit() === 'kg' ? 'lb' : 'kg'; }
function volNum(kgReps){ return kgReps === null || kgReps === undefined ? null : YC.fromKg(kgReps, unit()); }
function volTxt(kgReps){ return kgReps === null || kgReps === undefined ? '—' : fmt(volNum(kgReps)) + ' ' + unit() + '-reps'; }
function newId(p){ return p + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,7); }
function $(id){ return document.getElementById(id); }
function val(id){ const e = $(id); return e ? e.value : ''; }
function numVal(id){ return YC.num(val(id)); }
function paint(html){ $('app').innerHTML = html; }
function head(meta, back){ return `<div class="shead"><button class="back" onclick="${back || 'goBack()'}">← Back</button><div class="shead-meta">${esc(meta)}</div></div>`; }
function sect(t){ return `<div class="sect-label">${t}</div>`; }

/* one modal at a time */
function modal(html){
  closeModal();
  const m = document.createElement('div'); m.className = 'modal-bg'; m.id = 'modal';
  m.innerHTML = `<div class="modal">${html}</div>`;
  m.addEventListener('click', e => { if(e.target === m) closeModal(); });
  document.body.appendChild(m);
}
function closeModal(){ const m = $('modal'); if(m) m.remove(); }
function closeBtn(t){ return `<button class="modal-btn cancel wide" onclick="closeModal()">${t || 'Close'}</button>`; }

let toastTimer = null;
function toast(main, sub, kind){
  const t = $('toast'); if(!t) return;
  t.className = 'toast show ' + (kind || '');
  t.innerHTML = esc(main) + (sub ? '<small>' + esc(sub) + '</small>' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}
function buzz(p){ if(!cfg('vibrate')) return; try{ if(navigator.vibrate) navigator.vibrate(p || 200); }catch(e){} }
let audio = null;
function wakeAudio(){ try{ if(!audio && (window.AudioContext || window.webkitAudioContext)) audio = new (window.AudioContext || window.webkitAudioContext)(); if(audio && audio.state === 'suspended') audio.resume(); }catch(e){} }
function beep(){
  if(!cfg('sound')) return;
  try{ wakeAudio(); [0,.22,.44].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.25, audio.currentTime+t); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime+t+.18); o.connect(g); g.connect(audio.destination); o.start(audio.currentTime+t); o.stop(audio.currentTime+t+.2); }); }catch(e){}
}
function copyText(txt, msg){
  const ok = () => toast(msg || 'Copied','paste it wherever you need it','green'), no = () => toast('Could not copy','long-press the text instead','peak');
  const old = () => { try{ const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly',''); ta.style.cssText = 'position:fixed;top:-1000px'; document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, txt.length); const r = document.execCommand('copy'); ta.remove(); r ? ok() : no(); }catch(e){ no(); } };
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, old); else old();
}
function saveFile(name, text, type){
  try{ const url = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type:type || 'text/plain' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); return true; }
  catch(e){ toast('Could not download','','peak'); return false; }
}

/* ============ ROUTER ============ */

let view = 'home', VP = {}, trail = [];
function go(v, p, replace){ if(!replace && v !== view) trail.push([view, VP]); view = v; VP = p || {}; render(); window.scrollTo(0,0); }
function goBack(){ const t = trail.pop(); if(!t || ['summary','circuit','circuitDone','gate'].indexOf(t[0]) !== -1) return backHome(); view = t[0]; VP = t[1]; render(); window.scrollTo(0,0); }
function backHome(){ stopSessionClock(); trail = []; view = 'home'; VP = {}; render(); window.scrollTo(0,0); }
const VIEWS = {
  gate:() => renderGate(), diag:() => renderDiagnostics(), settings:() => renderSettings(), backups:() => renderBackups(), trash:() => renderTrash(),
  session:() => renderSession(), summary:() => renderSummary(), history:() => renderHistory(), workout:() => renderWorkout(), calendar:() => renderCalendar(),
  lifts:() => renderLifts(), lift:() => renderLift(), goals:() => renderGoals(), volume:() => renderVolume(), points:() => renderPoints(), program:() => renderProgram(),
  macros:() => renderMacros(), macroImport:() => renderMacroImport(), cardio:() => renderCardio(), body:() => renderBody(), compare:() => renderCompare(),
  circuitList:() => renderCircuitList(), circuit:() => renderCircuit(), circuitDone:() => renderCircuitDone(), exportWorkouts:() => renderExport(), board:() => renderBoard()
};
function render(){
  if(view !== 'session') stopSessionClock();
  const f = VIEWS[view];
  if(!f){ renderHome(); return; }
  try{ f(); }catch(e){
    // One broken screen must never strand you mid-workout.
    console.error(e);
    paint(`${head('Something broke','backHome()')}<div class="hist-empty">This screen could not open.<br>Your data is safe on this phone.<br><br><small>${esc(e && e.message)}</small></div>`);
  }
}

/* ============ PASSCODE ============ */

function renderGate(){
  paint(`<div class="gate">
      <div class="gate-mark">YOU<span>vs</span>YOU</div>
      <div class="gate-title">Unlock your log</div>
      <div class="gate-sub">Enter the passcode you set in Netlify. It links this device to your saved progress, so your numbers follow you to any phone.</div>
      <input class="modal-inp" id="passInput" type="password" inputmode="text" autocomplete="current-password" placeholder="passcode">
      <button class="btn-primary" onclick="submitPass()">Unlock</button>
      <button class="mini-link" onclick="skipPass()">Skip for now and use this device only</button>
      <button class="mini-link" onclick="go('diag')">Sync not working? Run diagnostics →</button>
    </div>`);
  setTimeout(() => { const i = $('passInput'); if(i) i.focus(); }, 60);
}
async function submitPass(){
  const v = val('passInput').trim(); if(!v) return;
  pass = v; offlineMode = false;
  const r = await syncNow();
  if(!r.ok && r.reason === 'unauthorized'){ pass = ''; toast('Passcode rejected','try again','peak'); return; }
  if(!r.ok) toast('Cannot reach the server','saved on this phone for now','peak');
  try{ localStorage.setItem(PASS_KEY, pass); }catch(e){}
  backHome();
}
function skipPass(){ offlineMode = true; setSync('locked'); backHome(); toast('Local only mode','progress stays on this device','peak'); }

/* ============ SYNC + DATA MENU ============ */

function cloudBadge(){
  const map = { idle:['○','Ready','var(--muted)'], saved:['●','Synced','var(--win)'], saving:['◐','Saving','var(--warn)'], loading:['◐','Loading','var(--warn)'],
    offline:['⚠', sync.dirty ? 'On phone' : 'Offline','var(--warn)'], locked:['🔒','Local only','var(--dim)'] };
  const [icon,label,color] = map[syncStatus] || map.idle;
  return `<button id="cloudBadge" class="cloud" style="color:${color}" onclick="openSyncMenu()"><span class="cloud-dot">${icon}</span><span class="cloud-txt">${label}</span></button>`;
}
function openSyncMenu(){
  const stamp = lastSavedAt ? new Date(lastSavedAt).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}) : 'not yet since opening';
  const state = offlineMode || !pass ? 'This device is saving locally only.' : sync.dirty ? 'You have changes waiting to upload. They are safe on this phone and will send by themselves.' : 'Everything on this phone is on the server.';
  const b = (t,f) => `<button class="modal-btn cancel wide" onclick="${f}">${t}</button>`;
  modal(`<div class="modal-title">Your data</div>
    <div class="modal-sub">${state}<br>Last upload: ${stamp}</div>
    ${lastSyncError ? `<div class="diag-warn">Last error: ${esc(lastSyncError.where)} returned ${esc(lastSyncError.status || 'no response')}</div>` : ''}
    <button class="modal-btn save wide" onclick="manualSync()">Sync now</button>
    ${b('Download full backup (JSON)','exportData()')}${b('Download workouts (CSV)','exportCSV()')}${b('Restore from a file','triggerImport()')}
    ${b('Server backups',"closeModal();go('backups')")}${b('Recently replaced or deleted',"closeModal();go('trash')")}
    ${b('Sync diagnostics',"closeModal();go('diag')")}${b('Change passcode','changePass()')}${closeBtn()}`);
}
async function manualSync(){
  closeModal(); if(!pass){ go('gate'); return; } offlineMode = false;
  const r = await syncNow(); if(view === 'home') render();
  r.ok ? toast('Synced','both sides match','green') : toast('Not synced yet','safe on this phone, will keep trying','peak');
}
function changePass(){ closeModal(); try{ localStorage.removeItem(PASS_KEY); }catch(e){} pass = ''; view = 'gate'; render(); }

function exportData(){ closeModal(); if(saveFile('YouVsYou-backup-' + today() + '.json', JSON.stringify({ app:'YouVsYou', version:5, exported_at:new Date().toISOString(), state:S }, null, 2), 'application/json')) toast('Backup downloaded','keep it somewhere safe','green'); }
function exportCSV(){ closeModal(); if(saveFile('YouVsYou-workouts-' + today() + '.csv', workoutCSV(), 'text/csv')) toast('CSV downloaded','one row per set','green'); }
function workoutCSV(){
  const q = v => { v = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g,'""') + '"' : v; };
  const rows = [['date','program','version','day','session_id','exercise_id','exercise','set','set_id','type','weight','unit','weight_means','weight_kg','reps','reps_other_side','rir','technique','volume_kg_reps','points_scoring_version']];
  sessList().forEach(s => orderOf(s).forEach(id => (s.logged[id] || []).forEach((x,i) => { const e = ex(id), v = YC.isWorking(x) ? YC.setVol(x,e) : null, kg = YC.setKg(x);
    rows.push([s.date, s.prog, s.pv, sessTitle(s), s.id, rid(id), e.name, i+1, x.id, YC.typeOf(x), x.w, x.w === undefined ? '' : x.u, LOADS[e.load], kg === null ? '' : Math.round(kg*1e4)/1e4, x.r, x.r2, x.rir, x.tech, v === null ? '' : Math.round(v*100)/100, s.sv || 1]); })));
  return rows.map(r => r.map(q).join(',')).join('\n');
}
function triggerImport(){
  closeModal(); let el = $('importFile');
  if(!el){ el = document.createElement('input'); el.type = 'file'; el.id = 'importFile'; el.accept = 'application/json,.json'; el.className = 'hidden'; el.onchange = handleImport; document.body.appendChild(el); }
  el.value = ''; el.click();
}
let pendingImport = null;
function handleImport(evt){
  const f = evt.target.files && evt.target.files[0]; if(!f) return;
  const r = new FileReader();
  r.onload = () => { try{ const p = JSON.parse(r.result), st = p.state || p; if(!st || typeof st !== 'object' || !st.sessions) throw 0; askRestore(migrate(st), f.name); }catch(e){ toast('That file will not load','not a valid backup','peak'); } };
  r.readAsText(f);
}
function askRestore(st, name){
  pendingImport = st;
  modal(`<div class="modal-title">Restore this backup?</div>
    <div class="modal-sub">${esc(name)}<br>${Object.keys(st.sessions).length} sessions, ${Object.keys(st.bw).length} weigh-ins. You have ${Object.keys(S.sessions).length} sessions now.</div>
    <button class="modal-btn save wide" onclick="doRestore(true)">Add what is missing</button>
    <button class="modal-btn cancel wide" onclick="doRestore(false)">Replace everything</button>
    <div class="set-note">Adding keeps all your current data. Replacing downloads a backup of it first.</div>${closeBtn('Cancel')}`);
}
function doRestore(add){
  const inc = pendingImport; if(!inc) return closeModal();
  if(add) COLL.forEach(c => { if(c === 'set' || c === 'pos') return; Object.keys(inc[c]).forEach(k => { if(S[c][k] === undefined) S[c][k] = inc[c][k]; }); });
  else { exportData(); COLL.forEach(c => { S[c] = inc[c]; }); }
  pendingImport = null; closeModal(); save(); backHome(); toast('Backup restored','your numbers are back','green');
}
let backupList = null;
function renderBackups(){
  paint(`${head('Server Backups')}<div class="stitle">Server backups</div>
    <div class="travel-intro">The server keeps one copy a day, plus the untouched copy from before the v4 upgrade.</div>
    <div id="bkList" class="hist-card plain"><div class="set-note" style="padding:12px 0">Loading…</div></div>`);
  fetch(API + '?backups=1', { headers:{ 'x-yvy-pass':pass }, cache:'no-store' }).then(r => r.json()).then(j => {
    const el = $('bkList'); if(!el) return; if(!j.backups) throw 0;
    el.innerHTML = j.backups.length ? j.backups.map(k => `<button class="row-btn" onclick="pickBackup('${esc(k)}')"><span>${esc(k.indexOf('pre-v4') === 0 ? 'Before the v4 upgrade' : k.replace('backup-','').replace('-first',' (start of day)'))}</span><span class="row-go">Open →</span></button>`).join('') : '<div class="set-note" style="padding:12px 0">No backups yet.</div>';
  }).catch(() => { const el = $('bkList'); if(el) el.innerHTML = '<div class="set-note" style="padding:12px 0">Could not reach the server. Backups need a connection and your passcode.</div>'; });
}
function pickBackup(k){ fetch(API + '?backup=' + encodeURIComponent(k), { headers:{ 'x-yvy-pass':pass }, cache:'no-store' }).then(r => r.json()).then(j => { if(!j.state) throw 0; askRestore(migrate(j.state), k); }).catch(() => toast('Could not open that backup','','peak')); }

/* Replaced or deleted workouts stay here so any edit can be undone. */
function toTrash(rec, why){ const id = newId('t'); S.trash[id] = { id, why, at:Date.now(), rec:JSON.parse(JSON.stringify(rec)) }; const k = Object.keys(S.trash).sort((a,b) => S.trash[b].at - S.trash[a].at); k.slice(40).forEach(x => delete S.trash[x]); }
function renderTrash(){
  const l = Object.values(S.trash).sort((a,b) => b.at - a.at);
  paint(`${head('Recover')}<div class="stitle">Replaced or deleted</div><div class="travel-intro">The last 40 workout copies that were edited, discarded or overtaken by another device.</div>
    ${l.length ? `<div class="hist-card plain">${l.map(t => `<div class="macro-row"><div><div class="mr-day">${esc(sessTitle(t.rec))} · ${shortDate(t.rec.date)}</div><div class="mr-sub">${esc(t.why)} · ${Object.values(t.rec.logged || {}).reduce((a,x) => a + x.length, 0)} sets</div></div><button class="mini-btn" onclick="untrash('${t.id}')">Restore</button></div>`).join('')}</div>` : '<div class="hist-empty">Nothing here.</div>'}`);
}
function untrash(id){ const t = S.trash[id]; if(!t) return; const cur = S.sessions[t.rec.id]; if(cur) toTrash(cur, 'Replaced by a restored copy'); S.sessions[t.rec.id] = t.rec; delete S.trash[id]; if(t.rec.done) bankSession(t.rec); save(); render(); toast('Restored','','green'); }

/* ============ DIAGNOSTICS ============ */

let diagResult = null;

function renderDiagnostics(){
  const r = diagResult;
  let body;
  if(!r){
    body = `<div class="diag-card"><div class="diag-idle">Tap below and the app will call the server, then print exactly what came back.</div></div>`;
  } else {
    body = r.lines.map(l => `
      <div class="diag-row ${l.ok===true?'good':(l.ok===false?'bad':'')}">
        <div class="diag-k">${esc(l.k)}</div>
        <div class="diag-v">${esc(l.v)}</div>
      </div>`).join('');
    body = `<div class="diag-card">${body}</div>
      <div class="sect-label">What it means</div>
      <div class="diag-card"><div class="diag-verdict">${r.verdict}</div></div>`;
  }
  document.getElementById('app').innerHTML = `
    <div class="shead"><button class="back" onclick="backHome()">← Back</button>
      <div class="shead-meta">Sync Diagnostics</div></div>
    <div class="stitle">Diagnostics</div>
    ${body}
    <button class="btn-primary" style="margin-top:14px" onclick="runDiagnostics()">${r?'Run again':'Run the check'}</button>
    <button class="mini-link" onclick="copyDiag()">Copy the result as text</button>
    <div style="height:40px"></div>`;
}

async function runDiagnostics(){
  const lines = [];
  const add = (k,v,ok)=>lines.push({k,v,ok});
  add('App origin', location.origin, null);
  add('Passcode on device', pass ? 'yes' : 'no', !!pass);
  add('App version', APP_VERSION, null);
  add('Local sessions', String(Object.keys(S.sessions).length), null);
  add('Unsent changes', sync.dirty ? 'yes' : 'no', !sync.dirty);
  add('Saves on this phone', localOK ? 'working' : 'FAILING, storage is full', localOK);

  // 1. is the function deployed at all?
  let healthOk = false, fnDeployed = false;
  try{
    const res = await fetch(HEALTH, { cache:'no-store' });
    const ct = res.headers.get('content-type') || '';
    add('GET /api/health', res.status + ' ' + (ct.split(';')[0] || 'no content-type'), res.ok);
    if(ct.indexOf('json') === -1){
      add('Health response', 'HTML, not JSON. The function is not deployed at this path.', false);
    } else {
      fnDeployed = true;
      const j = await res.json();
      add('Passcode env var set', j.passcodeSet ? 'yes' : 'NO', !!j.passcodeSet);
      add('Blobs store reachable', j.blobsOk ? 'yes' : 'NO', !!j.blobsOk);
      if(j.blobsError) add('Blobs error', j.blobsError, false);
      add('Function runtime', j.node || 'unknown', null);
      healthOk = !!j.passcodeSet && !!j.blobsOk;
    }
  }catch(e){
    add('GET /api/health', 'request failed: ' + (e && e.message), false);
  }

  // 2. does the real endpoint accept this passcode?
  if(pass){
    try{
      const res = await fetch(API, { headers:{ 'x-yvy-pass':pass }, cache:'no-store' });
      const ct = res.headers.get('content-type') || '';
      add('GET /api/state', res.status + ' ' + (ct.split(';')[0] || 'no content-type'), res.ok);
      const txt = await res.text();
      if(res.ok && ct.indexOf('json') !== -1){
        const j = JSON.parse(txt);
        const n = j.state ? Object.keys(j.state.sessions || {}).length : 0;
        add('Sessions on server', String(n), true);
        add('Server last saved', j.state && j.state.savedAt ? j.state.savedAt : 'never', null);
      } else {
        add('Response body', txt.slice(0,200), false);
      }
    }catch(e){
      add('GET /api/state', 'request failed: ' + (e && e.message), false);
    }
  }

  if(lastSyncError){
    add('Last sync error', lastSyncError.where + ' → ' + (lastSyncError.status || 'no response'), false);
    if(lastSyncError.detail) add('Error detail', lastSyncError.detail.slice(0,200), false);
  }

  // verdict
  const bad = lines.filter(l => l.ok === false);
  let verdict;
  if(!bad.length){
    verdict = 'Everything checks out. The server is reachable, the passcode is accepted, and your data is stored. If a second phone is out of date, open the data menu there and tap Sync now.';
  } else if(!fnDeployed){
    verdict = 'The function is not responding as JSON, which means <b>/api/state was never deployed</b>. In Netlify check that the functions directory is <b>netlify/functions</b> and that it sits <b>outside</b> the publish directory. Then redeploy.';
  } else if(lines.some(l => l.k==='Passcode env var set' && l.ok===false)){
    verdict = 'The function is live but <b>YVY_PASSCODE is not set</b>. Add it in Netlify under Site configuration → Environment variables, then trigger a fresh deploy so the function picks it up.';
  } else if(lines.some(l => l.k==='Blobs store reachable' && l.ok===false)){
    verdict = 'The function is live and the passcode is set, but <b>Netlify Blobs is not available</b>. That is usually an old @netlify/blobs version or blobs not being enabled for the site. The error line above says which.';
  } else {
    verdict = 'Something in the chain failed. The red lines above are the ones to act on.';
  }
  diagResult = { lines, verdict, at: Date.now() };
  render();
}

function copyDiag(){
  if(!diagResult) return toast('Run the check first','nothing to copy','peak');
  const txt = diagResult.lines.map(l => l.k + ': ' + l.v).join('\n');
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(
      ()=>toast('Copied','paste it anywhere','green'),
      ()=>toast('Could not copy','read it off the screen','peak'));
  } else toast('Could not copy','read it off the screen','peak');
}

/* ============ HOME ============ */

function openDrafts(){ return Object.values(S.sessions).filter(s => !s.done && hasSets(s)).sort((a,b) => sessTime(b) - sessTime(a)); }
function draftFor(p){ return Object.values(S.sessions).filter(s => !s.done && s.prog === p.pid && s.dayId === p.dayId && (!p.fpos || s.fpos === p.fpos) && Date.now() - sessTime(s) < 18*3600000).sort((a,b) => sessTime(b) - sessTime(a))[0] || null; }
function doneToday(p){ return Object.values(S.sessions).filter(s => s.done && s.date === today() && s.prog === p.pid && s.dayId === p.dayId)[0] || null; }

function renderHome(){
  const p = curPlan(), P = PROGRAMS[prog()], now = new Date();
  paint(`
    <div class="topbar">
      <div><div class="eyebrow">${now.toLocaleDateString('en-US',{weekday:'long'})}</div><div class="date-main">${now.toLocaleDateString('en-US',{month:'long',day:'numeric'})}</div></div>
      <div class="top-right">${cloudBadge()}
        <button class="streak" onclick="go('calendar')"><span class="streak-flame">🔥</span><div><div class="streak-num">${liveStreak()}</div><div class="streak-label">Day streak</div></div></button></div>
    </div>
    <button class="prog-strip" style="width:100%;text-align:left" onclick="openProgramMenu()">
      <div class="prog-top"><div class="prog-title">${esc(P.title)}${deloadOn() ? ' · <span style="color:var(--hold)">Deload</span>' : ''}</div><div class="prog-pct">Change</div></div>
      ${progressBar()}<div class="prog-sub">${esc(p.sub)}</div>
    </button>
    ${draftBanner(p)}
    ${todayCard(p)}
    ${progressCard()}
    ${bossCard()}
    ${scoreCardHTML()}
    ${sect('Quick Log')}
    <div class="tile-row">${tiles()}</div>
    ${nutritionCard()}
    ${sect('Daily Check-In')}${checksHTML()}
    ${bwStrip()}
    ${sect('Everything else')}
    <div class="more-grid">
      ${[['lifts','Lifts and records'],['volume','Sets by muscle'],['goals','Goals'],['compare','Trends'],['body','Body'],['history','Workout log'],['exportWorkouts','Coach export'],['settings','Settings']].map(x => `<button class="more" onclick="${x[0]==='exportWorkouts' ? 'openExport()' : `go('${x[0]}')`}">${x[1]}<span>→</span></button>`).join('')}
    </div>
    <div class="footnote">You vs You ${APP_VERSION} · weights in ${unit().toUpperCase()}<br>${offlineMode || !pass ? 'Local only. Tap the badge up top to connect.' : 'Every set is saved on this phone first, then synced.'}</div>`);
}

function progressBar(){
  if(isPPL()) return `<div class="prog-bar">${PROGRAMS[prog()].days.map((d,i) => `<div class="prog-seg ${i < S.pos.ppl.d ? 'done' : i === S.pos.ppl.d ? 'cur' : ''}${d.emphasis==='recovery'?' rec':''}"></div>`).join('')}</div>`;
  return `<div class="prog-bar">${D.program.map((m,i) => `<div class="prog-seg ${i < S.pos.foundation.m ? 'done' : i === S.pos.foundation.m ? 'cur' : ''}"></div>`).join('')}</div>`;
}
function draftBanner(p){
  const cur = draftFor(p), d = openDrafts().filter(s => !cur || s.id !== cur.id)[0];
  if(!d) return '';
  return `<div class="draft"><div><b>Unfinished ${esc(sessTitle(d))}</b><span>${shortDate(d.date)} · ${Object.values(d.logged).reduce((a,l) => a + l.length, 0)} sets saved</span></div>
    <div class="draft-btns"><button class="mini-btn on" onclick="go('session',{sid:'${d.id}'})">Open</button><button class="mini-btn" onclick="closeDraft('${d.id}')">Finish as is</button></div></div>`;
}
function closeDraft(id){ const s = S.sessions[id]; if(!s) return; finalize(s); save(); render(); toast('Saved to your log','you can still edit it there','green'); }
function estDuration(p){
  const l = sessList().filter(s => s.dayId === p.dayId && s.done && s.startedAt && s.finishedAt).map(s => s.finishedAt - s.startedAt).filter(x => x > 10*60000 && x < 4*3600000).slice(-4).sort((a,b) => a-b);
  return l.length >= 2 ? Math.round(l[Math.floor(l.length/2)]/60000) : null;
}
function todayCard(p){
  const pills = isPPL() ? dayPills() : foundationPills();
  if(p.circuit){
    const c = CIRCUITS[p.circuit], done = Object.values(S.circ).some(x => x.date === today() && x.cid === p.circuit), rest = (S.daily[today()] || {}).rest;
    return `${sect('Today · Recovery Day')}
      <div class="lift-card rec ${done||rest?'done-card':''}">
        <div class="lift-tag">${esc(p.label)}</div><div class="lift-name">${esc(c.title)}</div><div class="lift-meta">${esc(p.priority)}</div>
        <button class="btn-primary warn" onclick="startCircuit('${p.circuit}')">${done?'Run it again →':'Start guided routine →'}</button>
        <button class="sub-btn" onclick="go('cardio')">Optional cardio · ${esc(p.cardio.label)}, ${esc(p.cardio.mins)} min</button>
        <button class="sub-btn" onclick="fullRest()">${rest ? 'Full rest logged ✓ · next day →' : 'Take full rest and move on →'}</button>
        ${done ? '<button class="sub-btn" onclick="skipToNext()">Go to the next day →</button>' : ''}${pills}
      </div>`;
  }
  const dr = draftFor(p), dn = !dr && doneToday(p), mins = estDuration(p), n = p.ex.reduce((a,e) => a + e.sets, 0);
  const tag = p.emphasis === 'strength' ? ' · Strength' : p.emphasis === 'hypertrophy' ? ' · Growth' : '';
  return `${sect("Today's Session")}
    <div class="lift-card ${dn?'done-card':''}">
      <div class="lift-tag">${esc(p.label)}${tag}</div><div class="lift-name">${esc(p.name)}</div>
      <div class="lift-meta">${p.ex.length} lifts · ${n} working sets${mins ? ' · about ' + mins + ' min' : ''}</div>
      <details class="plan-list"><summary>See the plan</summary>${p.ex.map(e => `<div><span>${esc(exName(e.id))}</span><b>${e.sets} × ${esc(e.reps||'—')}</b></div>`).join('')}</details>
      <button class="btn-primary" onclick="enterSession()">${dr ? 'Resume workout →' : dn ? 'Start it again →' : 'Start workout →'}</button>
      ${dn ? `<button class="sub-btn" onclick="go('workout',{sid:'${dn.id}'})">Review today's session</button>` : ''}${pills}
    </div>`;
}
function dayPills(){ return `<div class="day-pills grid">${PROGRAMS[prog()].days.map((d,i) => `<button class="day-pill ${i===S.pos.ppl.d?'cur':''} ${d.emphasis==='recovery'?'rec':''}" onclick="jumpPPL(${i})"><span class="dp-day">${d.emphasis==='recovery'?'Rec':d.name.replace(' ','')}</span>${i+1}</button>`).join('')}</div>`; }
function foundationPills(){
  const p = S.pos.foundation;
  return `<div class="day-pills">${D.program[p.m].weeks[p.w].days.map((dd,i) => { const f = p.m+'-'+p.w+'-'+i, done = Object.values(S.sessions).some(s => s.fpos === f && s.done); return `<button class="day-pill ${i===p.d?'cur':''} ${done?'done':''}" onclick="jumpFoundation(${i})"><span class="dp-day">Day ${dd.day}</span>${done?'✓':(i===p.d?'●':'·')}</button>`; }).join('')}</div>`;
}
function jumpPPL(i){ S.pos.ppl = { d:i }; save(); render(); }
function jumpFoundation(i){ S.pos.foundation = Object.assign({}, S.pos.foundation, { d:i }); save(); render(); }
function skipToNext(){ advanceDay(); save(); render(); toast('Moved on','next day ready','green'); }
function fullRest(){ dayObj().rest = true; bankDay(today()); advanceDay(); save(); render(); toast('Full rest logged','streak intact, next day ready','green'); }
function advanceDay(){
  if(isPPL()){ S.pos.ppl = { d:((S.pos.ppl.d|0)+1) % 8 }; return; }
  const p = Object.assign({}, S.pos.foundation), m = D.program[p.m], w = m.weeks[p.w];
  if(p.d < w.days.length-1) p.d++; else if(p.w < m.weeks.length-1){ p.w++; p.d = 0; } else if(p.m < D.program.length-1){ p.m++; p.w = 0; p.d = 0; }
  S.pos.foundation = p;
}

/* What needs attention, in one card. Silent when there is nothing to say. */
function progressCard(){
  if(!isPPL() || !cfg('showRec')) return '';
  const b = progressionBoard(), has = b.filter(x => x.r.last || x.r.state === 'paused');
  if(!has.length) return '';
  const up = b.filter(x => x.r.state === 'up' || x.r.state === 'upif'), rec = b.filter(x => x.r.state === 'recover' || x.r.state === 'review'), pain = [...new Set(b.filter(x => x.r.state === 'paused').map(x => x.id))];
  const cut = dayStr(8), pr = new Set(); sessList().filter(s => s.date >= cut).forEach(s => prsIn(s.id).filter(r => r.type === 'weight' || r.type === 'reps').forEach(r => pr.add(r.ex)));
  const row = (cls, n, t) => n ? `<div class="pg-row ${cls}"><b>${n}</b><span>${t}</span></div>` : '';
  const f = fatigueCheck();
  return `<button class="pg-card" onclick="go('board')"><div class="pg-top"><span>Progression</span><span class="pg-go">See all →</span></div>
    ${row('up', up.length, 'ready for more weight: ' + up.slice(0,3).map(x => esc(exName(x.id))).join(', ') + (up.length > 3 ? '…' : ''))}
    ${row('pr', pr.size, 'with a new record in the last 8 days: ' + [...pr].slice(0,3).map(x => esc(exName(x))).join(', ') + (pr.size > 3 ? '…' : ''))}
    ${row('warn', rec.length, 'worth a second look: ' + rec.slice(0,2).map(x => esc(exName(x.id))).join(', '))}
    ${row('bad', pain.length, 'paused for pain or technique: ' + pain.slice(0,2).map(x => esc(exName(x))).join(', '))}
    ${!up.length && !pr.size && !rec.length && !pain.length ? '<div class="pg-row"><span>Holding steady. Keep building reps.</span></div>' : ''}
    ${f.flag ? '<div class="pg-note">Several lifts are sliding at once. That looks like built-up fatigue. Consider a deload from the program menu.</div>' : ''}</button>`;
}
function bossCard(){
  const g = S.goals[cfg('primaryGoal')] || Object.values(S.goals).filter(g => !g.archived)[0]; if(!g) return '';
  const st = goalStatus(g);
  return `<button class="boss ${st.done?'won':''}" onclick="go('goals')"><div class="boss-tag">${st.done ? '★ Boss beaten ' + shortDate(st.done.date) : 'Boss fight'}</div><div class="boss-name">${esc(g.title)}</div>
    <div class="boss-row"><div><small>Target</small>${esc(goalTarget(g))}</div><div><small>Closest so far</small>${st.best ? esc(st.best) : 'Nothing logged yet'}</div></div></button>`;
}
function tiles(){
  const t = today(), core = Object.values(S.circ).filter(x => x.date === t).length, cd = Object.values(S.cardio).filter(c => c.date === t), m = S.macros[t], r = (S.daily[t] || {}).rest;
  const T = (c,i,n,s,f) => `<button class="tile ${c}" onclick="${f}"><div class="tile-ico">${i}</div><div class="tile-name">${n}</div><div class="tile-sub">${s}</div></button>`;
  return T('core','◴','Core', core ? core + ' done' : 'Guided',"go('circuitList')") + T('cardio','▲','Cardio', cd.length ? cd.reduce((a,c) => a + (c.mins||0),0) + ' min' : 'Log it',"go('cardio')")
    + T('macro','◇','Macros', m ? 'Logged ✓' : 'Log it',"go('macros')") + T('rest ' + (r?'on':''),'🌿','Rest', r ? 'Logged ✓' : 'Keeps streak','toggleRest()');
}
function checksHTML(){
  const dy = S.daily[today()] || {};
  return `<div class="checks"><div class="check water ${dy.water?'on':''}" onclick="toggleWater()"><div class="check-top"><div class="check-q">Drank enough water?</div><div class="check-icon">💧</div></div><div class="check-state">${dy.water?'Locked in ✓':'Tap to log'}</div></div>
    <div class="check"><div class="check-top"><div class="check-q">Ate on track?</div><div class="check-icon">🍽️</div></div><div class="track-opts">${[['yes','Yes'],['close','Close'],['no','No']].map(x => `<button class="track-opt ${dy.ate===x[0]?'sel':''}" data-v="${x[0]}" onclick="setAte('${x[0]}')">${x[1]}</button>`).join('')}</div></div></div>`;
}
function toggleWater(){ const d = dayObj(); d.water = !d.water; save(); render(); }
function setAte(v){ const d = dayObj(); d.ate = d.ate === v ? null : v; save(); render(); }
function toggleRest(){ const d = dayObj(); d.rest = !d.rest; bankDay(today()); save(); render(); if(d.rest) toast('Rest day logged','streak intact, recovery counts','green'); }
/* Rest-day points exist only while the day is logged as rest and has no workout. */
function bankDay(d){ const y = S.daily[d] || {}, k = 'rest:' + d; if(y.rest && !y.workout){ if(!S.ledger[k]) S.ledger[k] = { d, l:'Rest day', p:pts('rest'), v:2, k:'rest' }; } else delete S.ledger[k]; }

/* ============ SETTINGS ============ */

function setCfg(k, v){ S.set[k] = v; save(); render(); }
function sw(k, label, note){ return `<button class="sw-row" onclick="setCfg('${k}',${!cfg(k)})"><span>${label}${note?`<small>${note}</small>`:''}</span><i class="sw ${cfg(k)?'on':''}"></i></button>`; }
function renderSettings(){
  const u = unit(), amb = ambiguities();
  paint(`${head('Settings')}<div class="stitle">Settings</div>
    <div class="travel-intro">Everything here already has a sensible default. You never need to open this to train.</div>
    ${sect('Weight units')}<div class="set-card">
      <div class="switch units"><button class="switch-btn ${u==='lb'?'active on':''}" onclick="setUnit('lb')">Pounds</button><button class="switch-btn ${u==='kg'?'active on':''}" onclick="setUnit('kg')">Kilograms</button></div>
      <div class="set-note">Every set stays stored exactly as you typed it. Switching only changes what you see.</div>
      <div class="conv-row" style="margin-top:12px"><input class="modal-inp conv-inp" id="cvLb" inputmode="decimal" type="number" placeholder="lb" oninput="convFrom('lb')"><div class="conv-eq">=</div><input class="modal-inp conv-inp" id="cvKg" inputmode="decimal" type="number" placeholder="kg" oninput="convFrom('kg')"></div></div>
    ${sect('During a workout')}<div class="set-card">
      ${sw('restTimer','Rest timer','Starts when you finish typing a set')}${sw('vibrate','Vibrate','iPhones do not allow this for web apps')}${sw('sound','Beep when rest ends','Only while the app is on screen')}
      ${sw('showRec','Weight recommendations')}${sw('showRir','RIR row on each lift')}${sw('setQuality','Per-set RIR and technique','Tap the mark beside a set')}</div>
    ${sect('Default rest, seconds')}<div class="set-card"><div class="field-row">${[['restHeavy','Heavy bench, squat'],['restComp','Other compounds'],['restIso','Isolation']].map(x => `<label class="field"><span>${x[1]}</span><input class="modal-inp sm" id="s_${x[0]}" type="number" inputmode="numeric" value="${cfg(x[0])}" onchange="saveNum('${x[0]}','s_${x[0]}',15,900)"></label>`).join('')}</div></div>
    ${sect('Program')}<div class="set-card"><button class="modal-btn cancel wide" onclick="openProgramMenu()">Choose program or deload</button><button class="modal-btn cancel wide" onclick="go('program')">Edit the program</button><button class="modal-btn cancel wide" onclick="go('lifts')">Lift settings (weight steps, rest, what the weight means)</button><button class="modal-btn cancel wide" onclick="go('goals')">Boss fights</button></div>
    ${sect('Sets by muscle')}<div class="set-card"><div class="field-row">
      <label class="field"><span>Indirect set counts as</span><input class="modal-inp sm" id="sInd" type="number" step="0.05" inputmode="decimal" value="${cfg('indirect')}" onchange="saveNum('indirect','sInd',0,1)"></label>
      <label class="field"><span>Guide low (week)</span><input class="modal-inp sm" id="sLo" type="number" inputmode="numeric" value="${cfg('volLo')}" onchange="saveNum('volLo','sLo',0,60)"></label>
      <label class="field"><span>Guide high</span><input class="modal-inp sm" id="sHi" type="number" inputmode="numeric" value="${cfg('volHi')}" onchange="saveNum('volHi','sHi',0,60)"></label></div>
      <div class="set-note">A rough guide, not a pass mark. You can set a different range for any muscle on its own screen.</div></div>
    ${sect('Points')}<div class="set-card"><div class="pt-grid">${Object.entries({hardSet:'Working set',heavySet:'Heavy set',progress:'Lift up on last time',pr:'New record',session:'Session',checkin:'Check-in',rotation:'Full rotation',cardio:'Cardio',circuit:'Core routine',rest:'Rest day'}).map(([k,l]) => `<label class="field"><span>${l}</span><input class="modal-inp sm" id="pt_${k}" type="number" inputmode="numeric" value="${pts(k)}" onchange="savePts('${k}')"></label>`).join('')}</div><div class="set-note">Applies from now on. Points you already earned never change.</div></div>
    ${sect('Food and phase')}<div class="set-card"><button class="modal-btn cancel wide" onclick="go('macros')">Targets and training phase</button></div>
    ${sect('What the coach export includes')}<div class="set-card">${sw('xpBW','Bodyweight')}${sw('xpFood','Food averages')}${sw('xpCardio','Cardio and recovery')}${sw('xpGoals','Boss fights')}${sw('xpPoints','Motivation score')}<div class="set-note">Workouts, records, pain and context are always included.</div></div>
    ${sect('Share card')}<div class="set-card"><label class="field"><span>Name on record cards (optional)</span><input class="modal-inp sm" id="sName" type="text" maxlength="24" value="${esc(cfg('athlete'))}" onchange="S.set.athlete=val('sName').trim();save()"></label></div>
    ${sect('Data')}<div class="set-card"><button class="modal-btn cancel wide" onclick="openSyncMenu()">Sync, backup and restore</button><button class="modal-btn cancel wide" onclick="go('diag')">Sync diagnostics</button>
      <div class="set-note">${sessList().length} sessions · ${Object.keys(S.cardio).length} cardio · ${Object.keys(S.circ).length} routines · ${Object.keys(S.bw).length} weigh-ins · ${fmt(lifetimePoints())} lifetime points</div></div>
    ${amb.length ? sect('Old records I could not settle') + `<div class="set-card">${amb.map(a => `<div class="amb">${esc(a.text)}${a.kind==='merge' ? `<button class="mini-btn" onclick="mergeLift('${a.id}','${a.to}')">Same lift</button>` : ''}</div>`).join('')}</div>` : ''}
    ${Object.keys(S.alias).length ? sect('Joined lifts') + `<div class="set-card">${Object.keys(S.alias).map(k => `<div class="amb">${esc(EXDB[k] ? EXDB[k].name : k)} counts as ${esc(exName(k))}<button class="mini-btn" onclick="delete S.alias['${k}'];save();render()">Undo</button></div>`).join('')}</div>` : ''}
    <div style="height:40px"></div>`);
}
function saveNum(k, id, lo, hi){ const v = numVal(id); if(v === null || v < lo || v > hi){ toast('Out of range',lo + ' to ' + hi,'peak'); render(); return; } S.set[k] = v; save(); }
function savePts(k){ const v = numVal('pt_' + k); if(v === null || v < 0 || v > 5000){ render(); return; } S.set.points = Object.assign({}, S.set.points, { [k]:Math.round(v) }); save(); toast('Saved','from the next session on','green'); }
function mergeLift(a, b){ S.alias[a] = { to:b }; save(); render(); toast('Joined','history now counts together','green'); }
function setUnit(u){ if(unit() === u) return; S.set.units = u; save(); render(); }
function convFrom(src){ const a = numVal(src === 'lb' ? 'cvLb' : 'cvKg'), o = src === 'lb' ? 'cvKg' : 'cvLb'; $(o).value = a === null ? '' : YC.r1(YC.fromKg(YC.toKg(a, src), src === 'lb' ? 'kg' : 'lb')); }

/* ============ BOOT ============ */

document.addEventListener('visibilitychange', () => { if(loadProblem) return; if(document.visibilityState === 'hidden') flushPending(); else if(pass && !offlineMode) refreshFromServer(); });
window.addEventListener('pagehide', flushPending);
window.addEventListener('online', () => { if(pass && !offlineMode) refreshFromServer(); });
/* Coming back to the app picks up anything another device saved. */
function refreshFromServer(){ const r = REV; syncNow().then(() => { if(REV !== r && view === 'home') render(); }); }

function renderLoadProblem(){
  paint(`<div class="gate"><div class="gate-title">Your data is safe, but it did not open</div><div class="gate-sub">Nothing has been changed or uploaded. Download the copy on this phone, then send it to whoever is fixing the app.<br><br>${esc(loadProblem.msg)}</div>
    <button class="btn-primary" onclick="saveFile('YouVsYou-rescue-' + today() + '.json', loadProblem.raw, 'application/json')">Download my data</button><button class="mini-link" onclick="location.reload()">Try again</button></div>`);
}
function bootApp(){
  initState();
  if(loadProblem){ offlineMode = true; view = 'stop'; renderLoadProblem(); return; }
  localSave();
  if(!pass){ view = 'gate'; render(); return; }
  render();
  syncNow().then(r => { if(r.reason === 'unauthorized'){ pass = ''; try{ localStorage.removeItem(PASS_KEY); }catch(e){} view = 'gate'; } if(view === 'home' || view === 'gate') render(); });
}
