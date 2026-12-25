/* ============================================================
   You vs You v4 - logging a workout
   Weight and reps are all that is ever required. Every keystroke
   is saved on the phone before anything else happens.
   ============================================================ */

let sessionClock = null, liveHit = {}, editSaved = {};

function orderOf(s){ const o = (s.order || []).filter(id => (s.rx || {})[id] || (s.logged || {})[id] || (s.extra || {})[id]); Object.keys(s.logged || {}).forEach(id => { if(o.indexOf(id) === -1) o.push(id); }); return o; }
function curSess(){ return S.sessions[VP.sid]; }

function enterSession(){
  const p = curPlan(); let s = draftFor(p);
  if(!s){
    s = { id:'s-' + today().replace(/-/g,'') + '-' + Math.random().toString(36).slice(2,8), prog:p.pid, pv:p.pv, dayIdx:p.idx, dayId:p.dayId, date:today(), startedAt:Date.now(), sv:2, done:false, logged:{}, order:[], rx:{} };
    if(p.fpos) s.fpos = p.fpos;
    if(p.ex.some(e => e.deload)) s.deload = true;
    p.ex.forEach(e => { s.order.push(e.id); s.rx[e.id] = rxOf(e, p.emphasis); });
    S.sessions[s.id] = s; save();
  }
  wakeAudio(); go('session', { sid:s.id });
}
/* The prescription is copied into the session, so later program edits never rewrite the past. */
function rxOf(e, emphasis){
  const o = { sets:e.sets, reps:e.reps }, r = rirTarget(e, ex(e.id), emphasis);
  if(r) o.rir = r; if(e.method) o.method = e.method; if(e.group) o.group = e.group; if(e.top) o.top = true; if(e.deload) o.deload = true; o.ver = rxVer(o); return o;
}
/* Names one exact prescription, so any set can be traced to what was asked for. */
function rxVer(o){ return o.sets + 'x' + (o.reps || '-') + (o.rir ? '@' + o.rir : '') + (o.top ? '+top' : '') + (o.deload ? '+deload' : ''); }
function emphOf(s){ const d = s.prog !== 'foundation' && PROGRAMS[s.prog] ? PROGRAMS[s.prog].days[s.dayIdx] : null; return d ? d.emphasis : 'program'; }

function startSessionClock(){
  stopSessionClock();
  sessionClock = setInterval(() => { const el = $('sessClock'), s = curSess(); if(el && s && s.startedAt && !s.done) el.textContent = fmtClock(Date.now() - s.startedAt); paintRest(); }, 500);
}
function stopSessionClock(){ if(sessionClock){ clearInterval(sessionClock); sessionClock = null; } }

function renderSession(){
  const s = curSess(); if(!s) return backHome();
  const em = emphOf(s), day = s.prog !== 'foundation' && PROGRAMS[s.prog] ? PROGRAMS[s.prog].days[s.dayIdx] : null;
  const tag = em === 'strength' ? 'Strength emphasis' : em === 'hypertrophy' ? 'Growth emphasis' : '';
  const ids = orderOf(s);
  paint(`
    <div class="shead"><button class="back" onclick="${s.done ? 'doneEditing()' : 'backHome()'}">← ${s.done ? 'Done editing' : 'Exit'}</button><div class="shead-meta">${s.done ? 'Editing ' + shortDate(s.date) : 'Saved as you type'}</div></div>
    <div class="stitle">${esc(sessTitle(s))}${s.deload ? ' <span style="color:var(--hold)">· Deload</span>' : ''}</div>
    ${tag ? `<div class="emph ${em}">${tag} · ${esc(day.priority)}</div>` : ''}
    <div class="meter"><div class="meter-row">
        <div class="meter-label">Sets done</div>
        <div class="clock-wrap"><span class="clock-start">Started ${fmtTimeOfDay(s.startedAt)}</span><span class="clock" id="sessClock">${s.done ? (s.finishedAt ? fmtMinutes(s.finishedAt - s.startedAt) : '—') : fmtClock(Date.now() - s.startedAt)}</span></div>
        <button class="unit-chip" onclick="toggleUnits()">${unit().toUpperCase()}</button><div class="meter-pct" id="pct"></div>
      </div><div class="meter-bar"><div class="meter-fill" id="fill"></div></div></div>
    ${ids.map((id,i) => exCard(s, id, i, ids.length, em)).join('')}
    ${s.done ? '' : curPlanFor().filter(x => ids.indexOf(x) === -1).map(x => `<button class="addset" onclick="picking={mode:'add'};picked('${x}')">+ Optional extra: ${esc(exName(x))}</button>`).join('')}
    <button class="addset" onclick="pickExercise('add')">+ Add an exercise</button>
    <div style="height:170px"></div>
    <div class="finish-bar"><div id="restBar"></div><button class="btn-primary" id="finishBtn" onclick="${s.done ? 'doneEditing()' : 'finishSession()'}">Finish session</button></div>`);
  ids.forEach(updateEx); refreshMeter(); startSessionClock(); paintRest();
}
function toggleUnits(){ S.set.units = other(); save(); render(); toast('Now showing ' + unit().toUpperCase(),'what you typed is untouched','green'); }

function exCard(s, id, i, n, em){
  const e = ex(id), rx = s.rx[id] || { sets:3, reps:'' }, free = !s.rx[id];
  const r = !free && cfg('showRec') ? recommend(id, rx, s.dayId, em, s.id) : null, rec = recordsFor(id, s.id), cue = cueFor(id), pain = painStatus(id);
  const hist = free ? [] : slotHistory(id, s.dayId, rx.reps, s.id), last = (r && r.last) || hist[hist.length-1] || null;
  const any = perfs(id).filter(p => p.sid !== s.id && p.t < sessTime(s)).pop();
  const lastTxt = last ? `<b>Last ${esc(last.label)}, ${shortDate(last.date)}</b> ${last.sets.filter(YC.isWorking).map(x => miniSet(x,e)).join(', ')}${last.flags.length ? ` <i>(${last.flags.join(', ')})</i>` : ''}`
    : any ? `<b>Last on ${esc(any.label)}, ${shortDate(any.date)}</b> ${any.sets.filter(YC.isWorking).map(x => miniSet(x,e)).join(', ')}` : seedTxt(id, e);
  const life = lifeTxt(rec, e);
  const warm = r && r.target && !s.done ? warmPlan(id, r.target, i === 0, em) : [], fresh = !free && !any && !rec.maxW && !rec.maxReps && !s.done;
  return `<div class="ex" id="ex-${id}" data-ex="${id}">
    <div class="ex-head"><div>
        <div class="ex-letter">${s.subs && s.subs[id] ? 'Swapped for ' + esc(exName(s.subs[id])) : rx.group ? esc(rx.group) : i+1 + ' of ' + n}</div>
        <button class="ex-name lk" onclick="go('lift',{id:'${id}'})">${esc(e.name)}</button>
        <div class="ex-reps">${free ? 'Extra, not in the plan' : `${rx.sets} set${rx.sets===1?'':'s'} · <b>${esc(rx.reps || '—')}</b> reps${e.uni ? ' each side' : ''}${rx.rir ? ` · RIR <b>${esc(rx.rir)}</b>` : ''}${e.cat === 'iso' && !rx.deload && rx.rir === '0-2' ? '<small class="opt-note">Last set can go to 0-1 if it is safe. Optional.</small>' : ''}`}${variOf(s, id) ? `<small class="opt-note">Variation: ${esc(variOf(s, id))}</small>` : ''}</div></div>
      <button class="mode-toggle" onclick="exMenu('${id}')" aria-label="Options">•••</button></div>
    ${pain.last && !pain.acked && pain.paused ? `<div class="diag-warn">You reported pain here${pain.repeated ? ' ' + pain.n + ' times in 60 days' : ' on ' + shortDate(pain.last.date)}${pain.last.area ? ' (' + esc(pain.last.area) + ')' : ''}. Stop or modify it if it comes back.${pain.last.sev >= 7 ? ' Severe, sudden or worsening pain should be looked at by a medical professional.' : ''} <button class="mini-btn" onclick="ackPain('${id}')">Got it</button></div>` : ''}
    ${r ? `<div class="rcm ${r.state}"><div class="rec-top"><span>${r.label}</span>${r.target ? `<button class="rec-w" onclick="fillWeight('${id}')">${r.target.w === 0 ? 'Bodyweight' : r.target.w + ' ' + r.target.u}<small>tap to use</small></button>` : ''}</div><div class="rec-txt">${esc(r.text)}</div></div>` : ''}
    ${fresh && e.cat !== 'core' ? '<div class="set-note" style="margin:0 0 8px">New movement. Do one or two light practice sets first. Log them as warm-ups or not at all.</div>' : ''}<div class="last-line">${lastTxt}</div>
    ${life ? `<button class="life-line" onclick="go('lift',{id:'${id}'})">★ ${life}</button>` : ''}
    <div class="cue-row">${cue ? `<button class="cue-btn" onclick="togglePanel('cue-${id}')">Form cue</button>` : ''}${warm.length ? `<button class="cue-btn" onclick="togglePanel('warm-${id}')">Warm-up</button>` : ''}</div>
    ${cue ? `<div class="cue-panel hidden" id="cue-${id}"><div class="cue-muscle">Feel it in: <b>${esc(cue[0])}</b></div><div class="cue-text">${esc(cue[1])}</div></div>` : ''}
    ${warm.length ? `<div class="cue-panel hidden" id="warm-${id}"><div class="cue-muscle">Suggested, optional</div><div class="cue-text">${warm.map(w => w.w + ' ' + w.u + ' × ' + w.r).join('<br>')}</div><button class="mini-btn" style="margin-top:9px" onclick="addWarm('${id}')">Add these rows</button></div>` : ''}
    <div class="set-row head ${noWeight(e)?'reps-only':''}"><div></div>${noWeight(e)?'':`<div class="set-h">${weightHead(e)}</div>`}<div class="set-h">${e.load==='time'?'Seconds':e.uni?'Reps each side':'Reps'}</div><div></div></div>
    <div id="rows-${id}">${rowsHTML(s, id, r)}</div>
    <button class="addset" onclick="addSet('${id}')">+ Add set</button>
    ${cfg('showRir') && em !== 'recovery' ? rirRow(s, id) : ''}
    <div class="ex-result under" id="res-${id}"></div></div>`;
}
function noWeight(e){ return e.load === 'reps' || e.load === 'time' || e.load === 'bw'; }
function weightHead(e){ return (e.load === 'assist' ? 'Assist' : e.load === 'bwplus' ? 'Added' : 'Weight') + ' (' + unit() + ')' + ({ bar:' with bar', stack:' on stack', db:' each DB', side:' per side', plates:' total', dbpair:' both DBs' }[e.load] || ''); }
function miniSet(s, e){ const w = YC.showSetW(s, unit()); return noWeight(e) || w === null ? String(YC.reps(s)) : (w === 0 ? 'BW' : w) + '×' + YC.reps(s); }
function seedTxt(id, e){ const p = perfs(id).find(x => x.seed); return p ? `<b>Old log</b> ${p.sets.slice(0,4).map(x => miniSet(x,e) + (x.est ? '?' : '')).join(', ')}` : '<b>First time.</b> Today sets the baseline.'; }
function lifeTxt(r, e){
  const b = []; if(r.maxW && e.load !== 'assist') b.push('Max ' + setTxt(r.maxW.s, e) + (r.maxW.est ? '?' : ''));
  if(r.maxReps) b.push('Most reps ' + r.maxReps.r); if(r.e1) b.push('Est. 1RM ' + wTxt(r.e1.val)); return b.join(' · ');
}

/* ---------- set rows ---------- */
function rowsHTML(s, id, r){
  const e = ex(id), rx = s.rx[id] || { sets:1 }, sets = s.logged[id] || [], work = sets.filter(x => YC.typeOf(x) !== 'warm').length, blank = Math.max(0, (VP['n-' + id] || rx.sets || 3) - work);
  const list = sets.concat(Array.from({ length:blank }, () => null)); let n = 0;
  const rg = YC.range(rx.reps), ph = r && r.target ? r.target.w : null;
  return list.map(x => { const warm = x && YC.typeOf(x) === 'warm'; if(!warm) n++; return rowHTML(id, e, x, warm ? 'W' : n, ph, rg); }).join('');
}
function rowHTML(id, e, x, n, ph, rg){
  const nw = noWeight(e), w = x ? YC.showSetW(x, unit()) : null, shown = w === null ? '' : String(w);
  return `<div class="set-row ${nw?'reps-only':''} ${n==='W'?'warmrow':''}" data-id="${x ? esc(x.id) : ''}">
    <button class="set-n" onclick="copyWeight(this)" aria-label="Copy weight from the set before">${n}</button>
    ${nw ? '' : `<input class="inp w" inputmode="decimal" type="number" step="any" min="0" placeholder="${ph === null || ph === undefined ? '—' : ph}" value="${shown}" data-shown="${shown}" oninput="typed(this)" onchange="committed(this)">`}
    <input class="inp r" inputmode="numeric" type="number" min="0" placeholder="${rg ? (rg.min === rg.max ? rg.min : rg.min + '-' + rg.max) : '—'}" value="${x && x.r !== undefined && x.r !== null ? x.r : ''}" oninput="typed(this)" onchange="committed(this)">
    <button class="set-mark" onclick="setSheet(this)" aria-label="Set details"><span class="dot"></span></button></div>`;
}
function exOf(el){ return el.closest('.ex').dataset.ex; }

/* Reads the rows back into the session. A weight you did not touch keeps the exact
   number and unit you first typed, even after switching between kg and lb. */
function collect(id){
  const s = curSess(), box = $('rows-' + id); if(!s || !box) return;
  const prev = {}; (s.logged[id] || []).forEach(x => prev[x.id] = x);
  const out = [];
  box.querySelectorAll('.set-row').forEach(row => {
    const wi = row.querySelector('.inp.w'), ri = row.querySelector('.inp.r'), o = prev[row.dataset.id];
    const x = o ? Object.assign({}, o) : {}, r = YC.num(ri.value);
    if(wi){ if(!(o && wi.value === wi.dataset.shown)){ const w = YC.num(wi.value); if(w === null || w < 0){ delete x.w; delete x.u; } else { x.w = w; x.u = unit(); } } }
    if(r === null || r < 0) delete x.r; else x.r = r;
    if(x.w === undefined && x.r === undefined) return;
    if(!x.id){ x.id = newId('x'); row.dataset.id = x.id; }
    if(row.classList.contains('warmrow')) x.type = 'warm';
    out.push(x);
  });
  snapshot(s);
  if(out.length) s.logged[id] = out; else delete s.logged[id];
}
/* First change to a finished workout keeps a copy of how it was. */
function snapshot(s){ if(s.done && !editSaved[s.id]){ editSaved[s.id] = true; toTrash(s, 'Before you edited it'); } }

function typed(inp){ const id = exOf(inp); collect(id); save(); updateEx(id); refreshMeter(); }
function committed(inp){
  const id = exOf(inp), row = inp.closest('.set-row'), s = curSess(); typed(inp);
  const wi = row.querySelector('.inp.w'); if(wi && inp === wi) wi.dataset.shown = wi.value;
  const x = (s.logged[id] || []).find(y => y.id === row.dataset.id);
  if(!x || s.done || x.at || YC.reps(x) === 0 || !inp.classList.contains('r')) return;
  x.at = Date.now(); save();
  if(YC.typeOf(x) !== 'warm') startRest(id);
}
function copyWeight(btn){
  const row = btn.closest('.set-row'), id = exOf(btn), wi = row.querySelector('.inp.w'); if(!wi) return;
  let p = row.previousElementSibling; while(p && (!p.querySelector('.inp.w') || p.querySelector('.inp.w').value === '')) p = p.previousElementSibling;
  const v = p ? p.querySelector('.inp.w').value : (wi.placeholder !== '—' ? wi.placeholder : ''); if(v === '') return;
  wi.value = v; collect(id);
  if(p){ const L = curSess().logged[id], a = L.find(x => x.id === p.dataset.id), b = L.find(x => x.id === row.dataset.id); if(a && b){ b.w = a.w; b.u = a.u; } }
  wi.dataset.shown = v; save(); updateEx(id); refreshMeter(); const ri = row.querySelector('.inp.r'); if(ri && !ri.value) ri.focus();
}
function fillWeight(id){
  const s = curSess(), r = recommend(id, s.rx[id], s.dayId, emphOf(s), s.id); if(!r.target) return;
  $('rows-' + id).querySelectorAll('.set-row:not(.warmrow) .inp.w').forEach(i => { if(i.value === '') i.value = r.target.w; });
  collect(id); save(); redrawEx(id);
}
function addSet(id){ const s = curSess(), n = $('rows-' + id).querySelectorAll('.set-row:not(.warmrow)').length; VP['n-' + id] = n + 1; redrawEx(id); }
function addWarm(id){
  const s = curSess(), r = recommend(id, s.rx[id], s.dayId, emphOf(s), s.id), first = orderOf(s)[0] === id, l = warmPlan(id, r.target, first, emphOf(s)).map(w => ({ id:newId('x'), type:'warm', w:w.w, u:w.u }));
  s.logged[id] = l.concat(s.logged[id] || []); save(); redrawEx(id); toast('Warm-up rows added','they never count as working sets','green');
}
function redrawEx(id){
  const s = curSess(), box = $('rows-' + id), rx = s.rx[id]; if(!box) return;
  box.innerHTML = rowsHTML(s, id, rx && cfg('showRec') ? recommend(id, rx, s.dayId, emphOf(s), s.id) : null); updateEx(id); refreshMeter();
}
function togglePanel(id){ const p = $(id); if(p) p.classList.toggle('hidden'); }

/* ---------- live feedback ---------- */
function updateEx(id){
  const s = curSess(), card = $('ex-' + id), res = $('res-' + id); if(!card || !res) return;
  const e = ex(id), sets = s.logged[id] || [], rx = s.rx[id], rec = recordsFor(id, s.id), hist = rx ? slotHistory(id, s.dayId, rx.reps, s.id) : [], last = hist[hist.length-1];
  const prev = last ? last.sets.filter(YC.isWorking) : [], fresh = !rec.sessions && !rec.maxW && !rec.maxReps; let n = 0;
  card.querySelectorAll('.set-row:not(.head)').forEach(row => {
    const x = sets.find(y => y.id === row.dataset.id), mk = row.querySelector('.set-mark'); row.classList.remove('won','held','under','peakset','noted');
    if(!x || YC.reps(x) === 0){ mk.innerHTML = '<span class="dot"></span>'; if(!row.classList.contains('warmrow')) n++; return; }
    if(x.rir !== undefined || x.tech || (x.type && x.type !== 'warm') || x.r2 !== undefined) row.classList.add('noted');
    const t = YC.typeOf(x);
    if(t === 'warm'){ mk.textContent = 'w'; return; }
    const p = prev[n++];
    if(t === 'fail'){ mk.textContent = '✕'; return; }
    const one = fresh ? [] : YC.newRecords([x], e, rec).filter(r => r.type === 'weight' || r.type === 'reps');
    if(one.length){ row.classList.add('peakset'); mk.textContent = '★'; return; }
    if(!p){ mk.textContent = '✓'; row.classList.add('won'); return; }
    const a = YC.setKg(x) || 0, b = YC.setKg(p) || 0, d = YC.same(a,b) ? YC.reps(x) - YC.reps(p) : (e.load === 'assist' ? b - a : a - b);
    row.classList.add(d > 0 ? 'won' : d === 0 ? 'held' : 'under'); mk.textContent = d > 0 ? '▲' : d === 0 ? '=' : '·';
  });
  card.classList.remove('beaten','peaked'); res.className = 'ex-result under';
  const work = sets.filter(YC.isWorking); if(!work.length){ res.innerHTML = ''; return; }
  const v = YC.exVol(sets, e), prs = fresh ? [] : YC.newRecords(sets, e, rec), show = prs.filter(p => !p.moreSets), cmp = last && rx ? YC.compare(sets, last.sets, rx, e) : null;
  const full = !rx || work.length >= Math.min(rx.sets, prev.length || rx.sets);
  const vol = v.vol !== null ? `<button class="num-link" onclick="inspectVol('${s.id}','${id}')">${volTxt(v.vol)}</button>` : `${YC.sum(work)} reps`;
  let line = '';
  if(show.length){ card.classList.add('peaked'); res.classList.add('peak'); line = '★ New: ' + [...new Set(show.map(p => p.label.toLowerCase()))].join(', ');
    const key = s.id + id + show.map(p => p.type).join(); if(!liveHit[key] && !s.done && show.some(p => p.type === 'weight' || p.type === 'reps')){ liveHit[key] = 1; toast('★ New record', e.name, 'peak'); buzz([120,60,120]); } }
  else if(fresh) line = 'Baseline set';
  else if(cmp && cmp.v === 1){ card.classList.add('beaten'); res.classList.add('win'); line = '▲ Up on last time: ' + cmp.why; }
  else if(cmp && cmp.v === 0 && full){ res.classList.add('hold'); line = '= Matched last time'; }
  else if(cmp && cmp.v === -1 && full) line = 'Logged. ' + cmp.why;
  res.innerHTML = `<div>${esc(line)}</div><div class="ex-vol">${vol}</div>`;
}
function refreshMeter(){
  const s = curSess(), ids = orderOf(s); let plan = 0, done = 0;
  ids.forEach(id => { const rx = s.rx[id], w = (s.logged[id] || []).filter(YC.isWorking).length; plan += rx ? rx.sets : w; done += rx ? Math.min(rx.sets, w) : w; });
  const pct = plan ? Math.round(done/plan*100) : 0; if($('pct')) $('pct').textContent = done + '/' + plan; if($('fill')) $('fill').style.width = pct + '%';
  if($('finishBtn')) $('finishBtn').textContent = s.done ? 'Done editing' : done >= plan && plan ? 'Finish session ✓' : 'Finish session';
}

/* ---------- final-set RIR ---------- */
function rirRow(s, id){
  const cur = s.rir ? s.rir[id] : undefined;
  return `<div class="rir-row"><span class="rir-label">RIR<small>last hard set</small></span><div class="rir-chips">${[0,1,2,3,4].map(v => `<button class="rir-chip ${cur===v?'sel':''}" data-rx="${id}" data-v="${v}" onclick="setRIR('${id}',${v})">${v===4?'4+':v}</button>`).join('')}</div></div>`;
}
function setRIR(id, v){
  const s = curSess(); snapshot(s); s.rir = s.rir || {};
  if(s.rir[id] === v) delete s.rir[id]; else s.rir[id] = v;
  save(); document.querySelectorAll('.rir-chip[data-rx="' + id + '"]').forEach(el => el.classList.toggle('sel', Number(el.dataset.v) === s.rir[id]));
}

/* ---------- one set's details ---------- */
let sheet = null;
function setSheet(btn){
  const row = btn.closest('.set-row'), id = exOf(btn), s = curSess(), x = (s.logged[id] || []).find(y => y.id === row.dataset.id);
  if(!x){ toast('Type the reps first','then tap here for details','peak'); return; }
  sheet = { id, sid:x.id }; drawSheet();
}
function drawSheet(){
  const s = curSess(), x = (s.logged[sheet.id] || []).find(y => y.id === sheet.sid), e = ex(sheet.id); if(!x) return closeModal();
  const ch = (f, list) => `<div class="chip-row">${list.map(([v,l]) => `<button class="chip ${x[f]===v || (f==='type' && v==='work' && !x.type) ? 'sel' : ''}" onclick="sheetSet('${f}',${JSON.stringify(v).replace(/"/g,"'")})">${l}</button>`).join('')}</div>`;
  modal(`<div class="modal-title">${esc(setTxt(x, e))}</div><div class="modal-sub">All optional.</div>
    <div class="ci-label">Kind of set</div>${ch('type', Object.entries(YC.TYPES))}
    ${cfg('setQuality') ? `<div class="ci-label">Reps in reserve on this set</div>${ch('rir', [[0,'0'],[1,'1'],[2,'2'],[3,'3'],[4,'4+']])}<div class="ci-label">Technique</div>${ch('tech', Object.entries(YC.TECH))}` : ''}
    ${e.uni ? `<label class="field"><span>Other side did different reps?</span><input class="modal-inp sm" id="shR2" type="number" inputmode="numeric" placeholder="same" value="${x.r2 === undefined ? '' : x.r2}" onchange="sheetSet('r2',YC.num(this.value),1)"></label>` : ''}
    <button class="modal-btn cancel wide" onclick="sheetDelete()">Remove this set</button><button class="modal-btn save wide" onclick="closeModal()">Done</button>`);
}
function sheetSet(f, v, keep){
  const s = curSess(), L = s.logged[sheet.id], i = L.findIndex(y => y.id === sheet.sid); if(i < 0) return; snapshot(s);
  const x = L[i] = Object.assign({}, L[i]); if(v === null || (x[f] === v && !keep) || (f === 'type' && v === 'work')) delete x[f]; else x[f] = v;
  save(); redrawEx(sheet.id); drawSheet();
}
function sheetDelete(){ const s = curSess(); snapshot(s); s.logged[sheet.id] = s.logged[sheet.id].filter(y => y.id !== sheet.sid); if(!s.logged[sheet.id].length) delete s.logged[sheet.id]; save(); closeModal(); redrawEx(sheet.id); }

/* ---------- swap, move, skip ---------- */
function exMenu(id){
  const s = curSess(), o = orderOf(s), i = o.indexOf(id), b = (t,f) => `<button class="modal-btn cancel wide" onclick="${f}">${t}</button>`;
  modal(`<div class="modal-title">${esc(exName(id))}</div><div class="modal-sub">Only changes today. The program stays as it is.</div>
    ${b('Swap for another exercise',`pickExercise('swap','${id}')`)}${i > 0 ? b('Move up',`moveEx('${id}',-1)`) : ''}${i < o.length-1 ? b('Move down',`moveEx('${id}',1)`) : ''}
    ${!s.logged[id] ? b('Skip today',`skipEx('${id}')`) : ''}${((S.exCfg[rid(id)]||{}).vars||[]).length ? b('Variation: ' + esc(variOf(s,id) || 'standard'),`variPick('${id}')`) : ''}${b('Report pain on this lift',`painForm('${id}')`)}${b('Weight step, rest and what the weight means',`closeModal();go('lift',{id:'${id}',tab:'set'})`)}${closeBtn()}`);
}
function variPick(id){ const l = S.exCfg[rid(id)].vars, cur = variOf(curSess(), id); modal(`<div class="modal-title">Which way today?</div><div class="modal-sub">Each variation is compared with its own past sessions.</div>${[{ name:'' }].concat(l).map((v,i) => `<button class="modal-btn ${cur===v.name?'save':'cancel'} wide" onclick="setVari('${id}',${i-1})">${esc(v.name || 'Standard')}</button>`).join('')}${closeBtn('Cancel')}`); }
function setVari(id, i){ const s = curSess(); snapshot(s); s.vars = Object.assign({}, s.vars); if(i < 0) delete s.vars[id]; else s.vars[id] = S.exCfg[rid(id)].vars[i].name; save(); closeModal(); render(); }
function moveEx(id, d){ const s = curSess(), o = orderOf(s), i = o.indexOf(id); snapshot(s); o.splice(i,1); o.splice(i+d,0,id); s.order = o; save(); closeModal(); render(); const el = $('ex-' + id); if(el && el.scrollIntoView) el.scrollIntoView({ block:'center' }); }
function skipEx(id){ const s = curSess(); snapshot(s); s.order = orderOf(s).filter(x => x !== id); s.skipped = (s.skipped || []).concat([id]); s.rxOff = Object.assign({}, s.rxOff, { [id]:s.rx[id] }); delete s.rx[id]; save(); closeModal(); render(); toast('Skipped for today','','green'); }
let picking = null;
function pickExercise(mode, id){ picking = { mode, id }; modal(`<div class="modal-title">${mode==='swap'?'Swap ' + esc(exName(id)):'Add an exercise'}</div><input class="modal-inp sm" id="pkQ" placeholder="search" oninput="drawPick()"><div class="pick" id="pkL"></div>${closeBtn('Cancel')}`); drawPick(); }
function drawPick(){
  const q = val('pkQ').toLowerCase(), src = picking.id ? ex(picking.id) : null, day = curPlanFor(picking);
  let l = allExercises().filter(i => i !== picking.id).map(ex).filter(e => e.name.toLowerCase().indexOf(q) !== -1);
  const sc = e => (src ? e.p.filter(m => src.p.indexOf(m) !== -1).length * 3 + (e.cat === src.cat ? 1 : 0) : (day.indexOf(e.id) !== -1 ? 9 : 0)) + Math.min(2, perfs(e.id).length);
  l.sort((a,b) => sc(b) - sc(a) || (a.name < b.name ? -1 : 1));
  $('pkL').innerHTML = l.slice(0,40).map(e => `<button class="row-btn" onclick="picked('${e.id}')"><span>${esc(e.name)}</span><span class="row-go">${e.p.map(m => MUSCLES[m]).join(', ')}</span></button>`).join('') + (q.length > 2 ? `<button class="row-btn" onclick="newExercise()"><span>Create "${esc(val('pkQ'))}"</span><span class="row-go">new</span></button>` : '');
}
function curPlanFor(){ if(view !== 'session') return []; const s = curSess(), d = PROGRAMS[s.prog] && PROGRAMS[s.prog].days && PROGRAMS[s.prog].days[s.dayIdx]; return d && d.extra ? d.extra : []; }
function newExercise(){ const name = val('pkQ').trim().slice(0,50); if(!name) return; const id = newId('X').toUpperCase().replace(/-/g,'_'), src = picking.id ? ex(picking.id) : null; S.exCfg[id] = { custom:{ id, name, load:src ? src.load : 'stack', cat:src ? src.cat : 'iso', p:src ? src.p : [], s:src ? src.s : [], dbs:src ? src.dbs : 1, uni:src ? src.uni : false } }; save(); picked(id); }
function picked(nid){
  const p = picking; closeModal(); if(p.mode === 'edit'){ editPicked(nid); return; }
  const s = curSess(); snapshot(s); const o = orderOf(s);
  if(p.mode === 'add'){ if(o.indexOf(nid) === -1) o.push(nid); s.order = o; s.extra = Object.assign({}, s.extra, { [nid]:1 }); s.logged[nid] = s.logged[nid] || []; }
  else {
    if(o.indexOf(nid) !== -1){ toast('Already in this session','','peak'); return; }
    const i = o.indexOf(p.id), had = (s.logged[p.id] || []).length; s.rx[nid] = Object.assign({}, s.rx[p.id]); s.subs = Object.assign({}, s.subs, { [nid]:p.id });
    if(had) o.splice(i+1, 0, nid); else { o.splice(i, 1, nid); s.rxOff = Object.assign({}, s.rxOff, { [p.id]:s.rx[p.id] }); delete s.rx[p.id]; }
    s.order = o;
  }
  save(); render(); const el = $('ex-' + nid); if(el && el.scrollIntoView) el.scrollIntoView({ block:'center' });
}

/* ---------- rest timer ----------
   Runs off the clock on the wall, so locking the phone does not slow it down. */
let REST = null; try{ REST = JSON.parse(localStorage.getItem('yvy_rest') || 'null'); }catch(e){}
function keepRest(){ try{ REST ? localStorage.setItem('yvy_rest', JSON.stringify(REST)) : localStorage.removeItem('yvy_rest'); }catch(e){} }
function startRest(id){ if(!cfg('restTimer')) return; const s = curSess(), sec = restFor(ex(id), emphOf(s)); REST = { ends:Date.now() + sec*1000, total:sec, id, rang:false }; keepRest(); paintRest(); }
function restLeft(){ return !REST ? 0 : REST.left !== undefined ? REST.left : Math.ceil((REST.ends - Date.now())/1000); }
function paintRest(){
  const b = $('restBar'); if(!b) return;
  const s = curSess(); if(!REST || !cfg('restTimer') || (s && s.done)){ if(b.innerHTML) b.innerHTML = ''; return; }
  const l = restLeft();
  if(l <= 0 && !REST.rang){ REST.rang = true; keepRest(); if(l > -5){ buzz([200,90,200]); beep(); } }
  if(l < -90){ REST = null; keepRest(); b.innerHTML = ''; return; }
  const paused = REST.left !== undefined;
  if(!b.firstChild) b.innerHTML = `<div class="rest-in"><div class="rest-fill" id="rFill"></div><span id="rTxt"></span><button onclick="restAdd()">+30s</button><button id="rP" onclick="restPause()"></button><button onclick="restSkip()">Skip</button></div>`;
  $('rTxt').textContent = l > 0 ? 'Rest ' + fmtClock(l*1000) : 'Rest done'; $('rP').textContent = paused ? 'Resume' : 'Pause'; $('rFill').style.width = Math.max(0, Math.min(100, l/REST.total*100)) + '%'; b.firstChild.classList.toggle('over', l <= 0);
}
function restAdd(){ if(!REST) return; if(REST.left !== undefined) REST.left += 30; else REST.ends = Math.max(REST.ends, Date.now()) + 30000; REST.total = Math.max(REST.total, restLeft()); REST.rang = false; keepRest(); paintRest(); }
function restPause(){ if(!REST) return; if(REST.left !== undefined){ REST.ends = Date.now() + REST.left*1000; delete REST.left; } else REST.left = Math.max(0, restLeft()); keepRest(); paintRest(); }
function restSkip(){ REST = null; keepRest(); paintRest(); }
/* Time between logging one working set and the next. Not exactly rest, so it is labelled that way. */
function setGaps(s, id){ const l = (s.logged[id] || []).filter(x => YC.isWorking(x) && x.at), o = []; for(let i = 1; i < l.length; i++){ const g = Math.round((l[i].at - l[i-1].at)/1000); if(g > 15 && g < 1200) o.push(g); } return o; }

/* ---------- finishing ---------- */
let summaryData = null;
function finishSession(){
  const s = curSess(); orderOf(s).forEach(collect); save();
  if(!hasSets(s)){ modal(`<div class="modal-title">Nothing logged</div><div class="modal-sub">There are no sets in this session.</div><button class="modal-btn cancel wide" onclick="dropSession()">Delete it</button><button class="modal-btn save wide" onclick="closeModal()">Keep going</button>`); return; }
  summaryData = { sid:s.id, pump:s.pump || null, checkin:Object.assign({}, s.checkin || {}), pain:null };
  go('summary', { sid:s.id }, true);
}
function dropSession(){ const s = curSess(); delete S.sessions[s.id]; save(); closeModal(); backHome(); }
function endTime(s){ let l = 0; Object.values(s.logged).forEach(a => a.forEach(x => { if(x.at > l) l = x.at; })); return l && Date.now() - l > 3*3600000 ? l : (Date.now() - s.startedAt > 12*3600000 ? (l || s.startedAt) : Date.now()); }
/* Shared by the summary and by "finish as is" on an old draft. */
function finalize(s){
  s.done = true; if(!s.finishedAt) s.finishedAt = endTime(s);
  Object.keys(s.logged).forEach(k => { if(!s.logged[k].length) delete s.logged[k]; });
  if(s.date){ dayObj(s.date).workout = true; bankDay(s.date); }
  REV++; return bankSession(s);
}
function renderSummary(){
  const d = summaryData, s = d && S.sessions[d.sid]; if(!s) return backHome();
  const end = endTime(s); let vol = 0, any = false, n = 0, repsOnly = 0, up = 0; const em = emphOf(s);
  orderOf(s).forEach(id => { const e = ex(id), v = YC.exVol(s.logged[id], e); n += v.working; if(v.vol !== null){ vol += v.vol; any = true; } else repsOnly += YC.sum((s.logged[id] || []).filter(YC.isWorking)); const rx = s.rx[id]; if(rx && !s.deload){ const h = slotHistory(id, s.dayId, rx.reps, s.id), p = h[h.length-1]; if(p && s.logged[id] && YC.compare(s.logged[id], p.sets, rx, e).v === 1) up++; } });
  const prs = prsIn(s.id), main = prs.filter(p => !p.moreSets), more = prs.filter(p => p.moreSets), byEx = {}; main.forEach(p => (byEx[p.ex] = byEx[p.ex] || []).push(p));
  const goals = Object.values(S.goals).filter(g => { const st = goalStatus(g); return st.done && st.done.sid === s.id; });
  paint(`<div class="sum-wrap">${burst()}<div class="sum-title">Session complete</div><div class="sum-sub">${esc(sessTitle(s))}${s.deload?' · deload':''}</div>
    ${goals.map(g => `<div class="boss won s1" style="text-align:left"><div class="boss-tag">★ Boss beaten</div><div class="boss-name">${esc(g.title)}</div></div>`).join('')}
    <div class="sum-stats"><div class="sum-stat s1"><button class="sum-num num-link" onclick="inspectSession('${s.id}')">${any ? fmt(volNum(vol)) : '—'}</button><div class="sum-lbl">${unit()}-reps lifted</div></div>
      <div class="sum-stat s2"><div class="sum-num">${fmtMinutes(end - s.startedAt)}</div><div class="sum-lbl">Time</div></div><div class="sum-stat s3"><div class="sum-num">${Object.keys(byEx).length}</div><div class="sum-lbl">Lifts with a record</div></div></div>
    <div class="sum-line s4"><span>Working sets</span><span>${n} of ${Object.values(s.rx).reduce((a,r) => a + r.sets, 0)} planned</span></div>
    ${repsOnly ? `<div class="sum-line s4"><span>Reps without load (kept separate)</span><span>${repsOnly}</span></div>` : ''}
    <div class="sum-line s4"><span>Lifts up on last time</span><span style="color:var(--win)">${up}</span></div>
    <div class="sum-line s4 score"><span>Points this session</span><span id="sumScore">${fmt(previewScore())}</span></div>
    ${main.length ? `<div class="sect-label s5">★ New records</div><div class="pr-card s5">${Object.keys(byEx).map(id => `<button class="pr-row" onclick="shareCard('${s.id}','${id}')"><div class="pr-name">${esc(exName(id))}<small>${[...new Set(byEx[id].map(p => p.label))].join(' · ')}</small></div><div class="pr-val">${prVal(byEx[id][0], ex(id))}<span class="pr-old">share →</span></div></button>`).join('')}</div>` : ''}
    ${more.length ? `<div class="set-note s5">${more.map(p => esc(exName(p.ex))).join(', ')}: highest session volume so far, but from doing more sets rather than better ones.</div>` : ''}
    <div class="sect-label s5">Check-in <span class="opt">optional</span></div><div class="set-card s5" id="ciBox">${checkinHTML()}</div>
    <div class="sect-label s5">Rate the pump <span class="opt">optional</span></div><div class="pump-row s5">${[1,2,3,4,5,6,7,8,9,10].map(v => `<button class="pump ${d.pump===v?'sel':''}" data-v="${v}" onclick="setPump(${v})">${v}</button>`).join('')}</div>
    <button class="btn-primary s6" style="margin-top:22px" onclick="lockItIn()">Lock it in</button><button class="mini-link s6" onclick="go('session',{sid:'${s.id}'},true)">Back to the session</button><div style="height:40px"></div></div>`);
}
function burst(){ return `<div class="sum-burst"><svg width="120" height="120" viewBox="0 0 120 120"><circle class="burst-ring" cx="60" cy="60" r="52" fill="none" stroke="var(--win)" stroke-width="4" stroke-linecap="round" stroke-dasharray="327" stroke-dashoffset="327" transform="rotate(-90 60 60)"/><path class="burst-check" d="M38 61 L53 76 L83 46" fill="none" stroke="var(--win)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="70" stroke-dashoffset="70"/></svg></div>`; }
function prVal(p, e){ return p.type === 'session' || p.type === 'set' ? volTxt(p.hit.vol) : p.type === 'e1rm' ? 'est. ' + wTxt(p.hit.val) : esc(setTxt(p.hit.s, e)); }

function checkinHTML(){
  const c = summaryData.checkin, row = (l,f,o,h) => `<div class="ci-block"><div class="ci-label">${l}${h?`<small>${h}</small>`:''}</div><div class="chip-row tight">${o.map(([v,t]) => `<button class="chip ci ${c[f]===v?'sel':''}" data-f="${f}" data-v="${v}" onclick="setCheckin('${f}',${typeof v==='number'?v:`'${v}'`})">${t}</button>`).join('')}</div></div>`;
  return row('Energy','energy',[[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5']],'exhausted to excellent') + row('Difficulty','difficulty',[['easy','Easy'],['moderate','Moderate'],['hard','Hard'],['max','Maximum']])
    + row('Performance','performance',[['stronger','Stronger'],['expected','As expected'],['weaker','Weaker']])
    + `<div class="ci-block"><div class="ci-label">Anything that explains it?<small>so a rough day is not read as regression</small></div><div class="chip-row tight">${[['hungover','Hungover'],['sick','Sick'],['rundown','Run down']].map(x => `<button class="chip ci ${c[x[0]]?'sel':''}" data-f="${x[0]}" data-v="1" onclick="toggleCheckin('${x[0]}')">${x[1]}</button>`).join('')}</div></div>`
    + row('Feeling after','feeling',[['good','Good'],['exhausted','Exhausted'],['pain','Pain / discomfort']]) + `<div id="painBox">${c.feeling==='pain' ? painFields(null) : ''}</div>`;
}
function chips(sel, on){ document.querySelectorAll(sel).forEach(el => el.classList.toggle('sel', on(el))); }
function setCheckin(f, v){ const c = summaryData.checkin; if(c[f] === v) delete c[f]; else c[f] = v; chips('.chip.ci[data-f="' + f + '"]', el => String(el.dataset.v) === String(c[f])); if(f === 'feeling') $('painBox').innerHTML = c.feeling === 'pain' ? painFields(null) : ''; paintScore(); }
function toggleCheckin(f){ const c = summaryData.checkin; if(c[f]) delete c[f]; else c[f] = true; chips('.chip.ci[data-f="' + f + '"]', () => !!c[f]); }
function setPump(n){ summaryData.pump = summaryData.pump === n ? null : n; chips('.pump', el => Number(el.dataset.v) === summaryData.pump); }
function previewScore(){ const s = S.sessions[summaryData.sid], a = s.checkin; s.checkin = summaryData.checkin; const t = scoreSession(s).total; s.checkin = a; return t; }
function paintScore(){ const e = $('sumScore'); if(e) e.textContent = fmt(previewScore()); }
function lockItIn(){
  const d = summaryData, s = S.sessions[d.sid]; if(d.pump) s.pump = d.pump; else delete s.pump;
  if(Object.keys(d.checkin).length) s.checkin = d.checkin; else delete s.checkin;
  if(d.checkin.feeling === 'pain') savePain(s, true);
  finalize(s);
  const p = curPlan(); if(p.pid === s.prog && p.dayId === s.dayId && (!s.fpos || p.fpos === s.fpos)) advanceDay();
  save(); restSkip(); summaryData = null; buzz([200,80,200]); toast('Session locked in','the bar just moved','green'); setTimeout(backHome, 600);
}
function doneEditing(){ const s = curSess(); orderOf(s).forEach(collect); if(hasSets(s)) bankSession(s); editSaved[s.id] = false; save(); go('workout', { sid:s.id }, true); toast('Changes saved','the old version is kept','green'); }

/* ---------- pain ---------- */
function painFields(id){
  const s = curSess(), ids = s ? orderOf(s).filter(i => s.logged[i]) : [];
  return `<div class="pain-box"><div class="set-note" style="margin:0 0 10px">All optional. This is separate from normal soreness and never deletes anything.</div>
    <label class="field"><span>Which exercise</span><select class="sel" id="pnEx"><option value="">Not one exercise</option>${(id && ids.indexOf(id) === -1 ? [id].concat(ids) : ids).map(i => `<option value="${i}" ${i===id?'selected':''}>${esc(exName(i))}</option>`).join('')}</select></label>
    <label class="field"><span>Where</span><input class="modal-inp sm" id="pnArea" type="text" maxlength="40" placeholder="left shoulder"></label>
    <div class="field-row"><label class="field"><span>How bad, 1 to 10</span><input class="modal-inp sm" id="pnSev" type="number" inputmode="numeric" min="1" max="10"></label>
    <label class="field"><span>When</span><select class="sel" id="pnWhen"><option value="">—</option><option value="before">Before</option><option value="during">During</option><option value="after">After</option></select></label></div>
    <label class="field"><span>What you did</span><select class="sel" id="pnAct"><option value="">—</option><option value="stopped">Stopped the exercise</option><option value="modified">Changed it</option><option value="continued">Carried on</option></select></label>
    <label class="field"><span>Short note</span><input class="modal-inp sm" id="pnNote" type="text" maxlength="140"></label>
    <div class="set-note">Severe, sudden or worsening pain, numbness, or pain that does not settle should be checked by a medical professional. The app cannot judge an injury.</div></div>`;
}
function painForm(id){ modal(`<div class="modal-title">Report pain</div>${painFields(id)}<button class="modal-btn save wide" onclick="savePain(curSess());closeModal();render();toast('Logged','weight increases are paused on it','green')">Save</button>${closeBtn('Cancel')}`); }
function savePain(s){
  const sev = numVal('pnSev'), id = newId('p'), o = { id, sid:s.id, date:s.date || today(), at:Math.max(Date.now(), sessTime(s)) };
  if(val('pnEx')) o.ex = val('pnEx'); if(val('pnArea').trim()) o.area = val('pnArea').trim(); if(sev !== null) o.sev = Math.max(1, Math.min(10, Math.round(sev)));
  if(val('pnWhen')) o.when = val('pnWhen'); if(val('pnAct')) o.act = val('pnAct'); if(val('pnNote').trim()) o.note = val('pnNote').trim();
  S.pain[id] = o; save();
}
function ackPain(id){ painFor(id).forEach(p => { S.pain[p.id] = Object.assign({}, p, { ack:true }); }); save(); render(); }
