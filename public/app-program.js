/* ============================================================
   You vs You v4 - program menu, editor, deload, sets by muscle
   ============================================================ */

function openProgramMenu(){
  modal(`<div class="modal-title">Program</div><div class="modal-sub">Lift history is shared between all of them.</div>
    ${Object.values(PROGRAMS).map(P => `<button class="prog-card ${P.id===prog()?'on':''}" onclick="switchProgram('${P.id}')"><div class="pc-top"><div class="pc-title">${esc(P.title)}</div>${P.id===prog()?'<span class="pc-on">Active</span>':''}</div><div class="pc-sub">${esc(P.blurb)}</div></button>`).join('')}
    ${isPPL() ? `<button class="modal-btn cancel wide" onclick="closeModal();go('program')">Edit this program</button>` : `<button class="modal-btn cancel wide" onclick="openPosPicker()">Change month, week or day</button>`}
    <button class="modal-btn cancel wide" onclick="deloadForm()">${deloadOn() ? 'Deload is on. Change or end it' : 'Start a deload'}</button>${closeBtn()}`);
}
function switchProgram(id){ S.set.program = id; save(); closeModal(); render(); toast(PROGRAMS[id].title, 'active', 'green'); }
function openPosPicker(){
  const p = S.pos.foundation;
  modal(`<div class="modal-title">Where are you?</div><div class="modal-sub">Nothing already logged is affected.</div>
    <select class="sel" id="posM" onchange="posMonth()">${D.program.map((m,i) => `<option value="${i}" ${i===p.m?'selected':''}>Month ${m.index} · ${m.phase}</option>`).join('')}</select>
    <select class="sel" id="posW">${D.program[p.m].weeks.map((w,i) => `<option value="${i}" ${i===p.w?'selected':''}>Week ${w.week}</option>`).join('')}</select>
    <select class="sel" id="posD">${D.program[p.m].weeks[p.w].days.map((d,i) => `<option value="${i}" ${i===p.d?'selected':''}>Day ${d.day}</option>`).join('')}</select>
    <button class="modal-btn save wide" onclick="savePos()">Set</button>${closeBtn('Cancel')}`);
}
function posMonth(){ const m = D.program[+val('posM')]; $('posW').innerHTML = m.weeks.map((w,i) => `<option value="${i}">Week ${w.week}</option>`).join(''); $('posD').innerHTML = m.weeks[0].days.map((d,i) => `<option value="${i}">Day ${d.day}</option>`).join(''); }
function savePos(){ S.pos.foundation = { m:+val('posM'), w:+val('posW'), d:+val('posD') }; S.set.program = 'foundation'; save(); closeModal(); render(); }

function deloadForm(){
  const d = deloadCfg();
  modal(`<div class="modal-title">Deload</div><div class="modal-sub">A lighter stretch when you need one. Your base program and targets stay untouched, and deload sessions never lower the bar you have to beat.</div>
    <div class="ci-label">Cut sets by</div><div class="chip-row">${[30,40,50].map(v => `<button class="chip ${d.cut===v?'sel':''}" onclick="dl('cut',${v})">${v}%</button>`).join('')}</div>
    <div class="ci-label">Lower the weight by</div><div class="chip-row">${[0,5,10,15].map(v => `<button class="chip ${d.load===v?'sel':''}" onclick="dl('load',${v})">${v}%</button>`).join('')}</div>
    <div class="ci-label">Leave in reserve</div><div class="chip-row">${['2-3','3-4','4+'].map(v => `<button class="chip ${d.rir===v?'sel':''}" onclick="dl('rir','${v}')">${v} reps</button>`).join('')}</div>
    <button class="sw-row" onclick="dl('accessories',${!d.accessories})"><span>Cut accessories too<small>Off keeps isolation sets at full count</small></span><i class="sw ${d.accessories?'on':''}"></i></button>
    <button class="modal-btn save wide" style="margin-top:12px" onclick="dlOn(${!d.on})">${d.on ? 'End the deload' : 'Start the deload'}</button>${d.on && d.since ? `<div class="set-note">On since ${shortDate(d.since)}.</div>` : ''}${closeBtn()}`);
}
function dl(k, v){ S.set.deload = Object.assign(deloadCfg(), { [k]:v }); save(); deloadForm(); }
function dlOn(on){ S.set.deload = Object.assign(deloadCfg(), { on, since:on ? today() : null }); save(); closeModal(); render(); toast(on ? 'Deload on' : 'Back to full training', on ? 'fewer sets, more in reserve' : 'normal targets are back', 'green'); }

/* ---------- editor ---------- */
function edKey(){ return prog() + ':' + PROGRAMS[prog()].days[VP.day].dayId; }
function edList(){ return dayPlan(prog(), VP.day, true).ex.map(e => { const o = { id:e.id, sets:e.sets, reps:e.reps }; if(e.rir) o.rir = e.rir; if(e.top) o.top = true; if(e.method) o.method = e.method; return o; }); }
function edSave(list){ S.progEdits[edKey()] = { ex:list }; bumpProg(); save(); render(); }
function bumpProg(){ const k = 'progRev_' + prog(); S.set[k] = (S.set[k] || 0) + 1; }
function renderProgram(){
  if(!isPPL()){ paint(`${head('Program')}<div class="hist-empty">The Foundation program is fixed.<br>Switch to PPL-8 to edit.</div>`); return; }
  if(VP.day === undefined) VP.day = curPlan().circuit ? 0 : S.pos.ppl.d;
  const P = PROGRAMS[prog()], p = dayPlan(prog(), VP.day, true), tot = LIFT_DAYS.reduce((a,i) => a + dayPlan(prog(), i, true).ex.reduce((b,e) => b + e.sets, 0), 0), edited = !!S.progEdits[edKey()];
  paint(`${head(P.title + ' · ' + progVersion(prog()))}<div class="stitle">Program editor</div>
    <div class="day-pills grid three" style="margin:0 0 14px">${LIFT_DAYS.map(i => `<button class="day-pill ${i===VP.day?'cur':''}" onclick="VP.day=${i};render()"><span class="dp-day">Day ${i+1}</span>${P.days[i].name}</button>`).join('')}</div>
    <div class="set-note" style="margin:0 2px 12px">${esc(p.name)}: <b>${p.ex.reduce((a,e) => a + e.sets, 0)} sets</b>. Whole rotation: <b>${tot}</b>. Changes start with your next session. Past workouts keep the plan they were done under.</div>
    ${p.ex.map((e,i) => `<div class="ed-row"><div class="ed-top"><b>${esc(exName(e.id))}</b><span><button class="mini-btn ${e.top?'on':''}" onclick="edSet(${i},'top',${!e.top});toast('${e.top?'All sets the same':'First set is a top set'}','${e.top?'':'the rest are judged as back-off sets'}','green')">Top</button><button class="mini-btn" ${i?'':'disabled'} onclick="edMove(${i},-1)">↑</button><button class="mini-btn" ${i<p.ex.length-1?'':'disabled'} onclick="edMove(${i},1)">↓</button><button class="mini-btn" onclick="edDrop(${i})">✕</button></span></div>
      <div class="field-row"><label class="field"><span>Sets</span><input class="modal-inp sm" type="number" inputmode="numeric" min="1" max="12" value="${e.sets}" onchange="edSet(${i},'sets',this.value)"></label><label class="field"><span>Reps</span><input class="modal-inp sm" type="text" value="${esc(e.reps)}" onchange="edSet(${i},'reps',this.value)"></label><label class="field"><span>RIR</span><input class="modal-inp sm" type="text" placeholder="${esc(rirTarget({}, ex(e.id), p.emphasis) || '—')}" value="${esc(e.rir || '')}" onchange="edSet(${i},'rir',this.value)"></label></div><button class="num-link ed-m" onclick="edSet(${i},'method',${e.method ? 'false' : `'manual'`})">Weight increases: ${e.method === 'manual' ? 'I decide' : 'double progression'}</button></div>`).join('')}
    <button class="addset" onclick="picking={mode:'edit'};pickExercise('edit')">+ Add an exercise</button>${edited ? `<button class="mini-link" onclick="delete S.progEdits[edKey()];bumpProg();save();render()">Put ${esc(p.name)} back to the original</button>` : ''}
    ${prog() === 'ppl2' ? sect('Waiting for you and your coach') + `<div class="set-card"><div class="set-note" style="margin:0 0 10px">Your coach left these off until you have both looked at the real set counts.</div>${VOLUME_ADJUST.map(a => { const on = (S.set.adjust || {})[a.id]; return `<button class="sw-row" onclick="adjust('${a.id}')"><span>${a.label}<small>${a.note}</small></span><i class="sw ${on?'on':''}"></i></button>`; }).join('')}<button class="modal-btn cancel wide" style="margin-top:10px" onclick="go('volume')">See sets by muscle</button></div>` : ''}<div style="height:40px"></div>`);
}
function edSet(i, k, v){
  const l = edList();
  if(k === 'sets'){ v = Math.round(+v); if(!(v >= 1 && v <= 12)){ render(); return; } }
  if(k === 'reps' || k === 'rir'){ v = String(v).trim().replace(/[–—]/g,'-'); if(!v && k === 'rir') v = undefined; else if(!/^\d{1,3}(\s*-\s*\d{1,3})?$/.test(v)){ toast('Use a number or a range','like 8-12','peak'); render(); return; } else v = v.replace(/\s/g,''); }
  if(v === undefined || v === false) delete l[i][k]; else l[i][k] = v; edSave(l);
}
function edMove(i, d){ const l = edList(), x = l.splice(i,1)[0]; l.splice(i+d, 0, x); edSave(l); }
function edDrop(i){ const l = edList(); if(l.length < 2) return; l.splice(i,1); edSave(l); }
function editPicked(id){ const l = edList(); if(l.some(e => e.id === id)){ toast('Already on this day','','peak'); return; } l.push({ id, sets:3, reps:'8-12' }); edSave(l); }
/* Undoing takes off exactly what turning it on added. */
function adjust(id){
  const a = VOLUME_ADJUST.find(x => x.id === id), on = !(S.set.adjust || {})[id];
  a.apply.forEach(([dayId, exId, n, reps]) => {
    const i = DAY_IDS.indexOf(dayId), k = 'ppl2:' + dayId, l = dayPlan('ppl2', i, true).ex.map(e => { const o = { id:e.id, sets:e.sets, reps:e.reps }; if(e.rir) o.rir = e.rir; if(e.top) o.top = true; if(e.method) o.method = e.method; return o; }), row = l.find(e => e.id === rid(exId));
    if(on){ if(row) row.sets += n; else l.push({ id:exId, sets:n, reps }); } else if(row){ row.sets -= n; if(row.sets < 1) l.splice(l.indexOf(row),1); }
    S.progEdits[k] = { ex:l };
  });
  S.set.adjust = Object.assign({}, S.set.adjust, { [id]:on }); bumpProg(); save(); render(); toast(on ? 'Added to the program' : 'Taken back out','','green');
}

/* ---------- sets by muscle ---------- */
const GROUPS = [['Chest',['chest']],['Shoulders',['fdelt','sdelt','rdelt']],['Back',['lats','uback','erectors']],['Arms',['biceps','brach','triceps']],['Legs',['quads','hams','glutes','adductors','abductors','calves']],['Core',['core']]];
function guide(m){ const g = (S.set.muscleGuide || {})[m]; return g || [cfg('volLo'), cfg('volHi')]; }
function renderVolume(){
  const tab = VP.tab || 'plan', c = rotations()[0], wk = sessList().filter(s => s.date && s.date > dayStr(7)), plan = isPPL() ? plannedMuscles(prog()) : {}, rot = c ? c.sessions : [];
  const src = tab === 'plan' ? plan : doneMuscles(tab === 'rot' ? rot : wk), rs = rirSpread(tab === 'week' ? wk : rot), f1 = v => YC.r1(v);
  const max = Math.max(10, ...Object.keys(src).filter(k => k[0] !== '_').map(k => tab === 'plan' ? YC.weekly(frac(src[k])) : frac(src[k])));
  const row = m => { const x = src[m] || { d:0, i:0 }, tot = frac(x), show = tab === 'plan' ? YC.weekly(tot) : tot, g = guide(m), pl = plan[m];
    return `<button class="mv" onclick="muscleSheet('${m}','${tab}')"><div class="mv-top"><span>${MUSCLES[m]}</span><b>${f1(show)}</b></div><div class="mv-bar">${tab !== 'rot' ? `<i class="mv-guide" style="left:${Math.min(100,g[0]/max*100)}%;width:${Math.max(0,Math.min(100,g[1]/max*100) - Math.min(100,g[0]/max*100))}%"></i>` : ''}<i class="mv-d" style="width:${(tab==='plan'?YC.weekly(x.d):x.d)/max*100}%"></i><i class="mv-i" style="width:${(tab==='plan'?YC.weekly(x.i*cfg('indirect')):x.i*cfg('indirect'))/max*100}%"></i></div>
      <div class="mv-sub">${x.d} direct + ${x.i} indirect${tab === 'plan' ? ` per rotation = ${f1(tot)}` : pl && tab === 'rot' ? ` · planned ${pl.d} + ${pl.i}` : ''}</div></button>`; };
  const gl = tab === 'plan' ? (isPPL() ? planList(prog()) : []) : doneList(tab === 'rot' ? rot : wk), gsum = ms => { const v = groupSets(gl, ms); return f1(tab === 'plan' ? YC.weekly(v) : v); };
  const low = tab === 'plan' && isPPL() ? Object.keys(MUSCLES).filter(m => m !== 'core' && m !== 'erectors' && YC.weekly(frac(plan[m])) < guide(m)[0]) : [];
  paint(`${head('Sets by Muscle')}<div class="stitle">Sets by muscle</div>
    <div class="tabs">${[['plan','Planned week'],['rot','This rotation'],['week','Last 7 days']].map(t => `<button class="${tab===t[0]?'on':''}" onclick="VP.tab='${t[0]}';render()">${t[1]}</button>`).join('')}</div>
    <div class="travel-intro">${tab === 'plan' ? `What ${esc(PROGRAMS[prog()].title)} gives you per week: rotation sets × 7 ÷ 8, if you finish a rotation in 8 days.` : tab === 'rot' ? (c ? `Actually done in rotation ${c.n}, ${shortDate(c.start)} to ${shortDate(c.end)}${c.days > 8 ? `. It has run ${c.days} days, so your real weekly rate is about ${f1(rot.length/c.days*7)} sessions, not 5.25.` : '.'}` : 'No rotation started yet.') : `Actually done since ${shortDate(dayStr(6))}.`}</div>
    <div class="mv-key"><span><i class="mv-d"></i>direct</span><span><i class="mv-i"></i>indirect, counted at ${cfg('indirect')}</span>${tab !== 'rot' ? '<span><i class="mv-guide"></i>guide</span>' : ''}</div>
    ${low.length ? `<div class="set-card" style="margin-top:14px"><div class="ci-label">Worth a look, not a problem</div>${low.map(m => { const b = progressionBoard().filter(x => ex(x.id).p.indexOf(m) !== -1), bad = b.filter(x => ['recover','review'].indexOf(x.r.state) !== -1), has = b.filter(x => x.r.last); return `<div class="set-note"><b>${MUSCLES[m]}</b>, about ${f1(YC.weekly(frac(plan[m])))} a week. ${!b.length ? 'No lift trains it directly.' : !has.length ? 'No history yet to judge it by.' : bad.length ? esc(exName(bad[0].id)) + ' has stalled, so this is worth raising with your coach.' : 'Its lifts are not stalling, so nothing needs to change.'}</div>`; }).join('')}</div>` : ''}
    ${GROUPS.map(([l,ms]) => sect(l + (ms.length > 1 ? ` · ${gsum(ms)} sets, each counted once` : '')) + `<div class="set-card">${ms.map(row).join('')}${l === 'Chest' ? `<div class="mv-sub" style="margin-top:8px">Of the direct chest sets, ${(src._uchest||{d:0}).d} are upper-chest focused. Already included, not extra.</div>` : ''}</div>`).join('')}
    ${tab !== 'plan' ? sect('How hard the sets were') + `<div class="set-card">${rs.total ? `<div class="rir-dist">${[0,1,2,3,4].map(k => `<div><b>${rs[k]}</b><small>${k===4?'4+':k} RIR</small></div>`).join('')}<div><b>${rs.none}</b><small>not recorded</small></div></div><div class="set-note">${rs.total - rs.none} of ${rs.total} sets have a recorded RIR. This never changes the set counts above.</div>` : '<div class="set-note" style="margin:0">No sets yet.</div>'}</div>` : ''}
    <div class="set-note" style="padding:12px 2px 0">The shaded guide is context, not a pass mark. Under it is not "undertrained" and over it is not "overtrained". If a lift is still progressing, it is getting enough. Muscle shares are estimates.</div><div style="height:40px"></div>`);
}
function muscleSheet(m){
  const c = rotations()[0], wk = sessList().filter(s => s.date && s.date > dayStr(7)), P = (isPPL() ? plannedMuscles(prog()) : {})[m] || { d:0, i:0 }, C = (c ? doneMuscles(c.sessions) : {})[m] || { d:0, i:0 }, W = doneMuscles(wk)[m] || { d:0, i:0 }, rs = rirSpread(c ? c.sessions : [], m), T = (a,x) => `<div class="cmp3"><span>${a}</span><b>${x.d}</b><b>${x.i}</b><b>${YC.r1(frac(x))}</b></div>`;
  const l = isPPL() ? LIFT_DAYS.flatMap(i => { const p = dayPlan(prog(), i, true); return p.ex.filter(e => ex(e.id).p.concat(ex(e.id).s).indexOf(m) !== -1).map(e => ({ d:p.name, e, dir:ex(e.id).p.indexOf(m) !== -1 })); }) : [], g = guide(m);
  modal(`<div class="modal-title">${MUSCLES[m]}</div><div class="cmp3 hd"><span></span><b>direct</b><b>indirect</b><b>combined</b></div>${T('Planned per rotation',P)}${T('Done this rotation',C)}${T('Done in the last 7 days',W)}<div class="set-note">RIR on direct sets this rotation: ${rs.total ? [0,1,2,3,4].filter(k => rs[k]).map(k => rs[k] + ' at ' + (k===4?'4+':k)).concat(rs.none ? [rs.none + ' not recorded'] : []).join(', ') : 'no sets yet'}.</div><div class="ci-label" style="margin-top:14px">Where the planned sets come from</div>${l.sort((a,b) => b.dir - a.dir).map(x => `<div class="in-row ${x.dir?'':'off'}"><span>${esc(exName(x.e.id))}<small>${x.d}</small></span><b>${x.e.sets}${x.dir ? '' : ' × ' + cfg('indirect')}</b></div>`).join('') || '<div class="set-note">Nothing in the program trains this directly.</div>'}
    <div class="field-row" style="margin-top:14px"><label class="field"><span>Your guide, low</span><input class="modal-inp sm" id="mgL" type="number" value="${g[0]}"></label><label class="field"><span>High</span><input class="modal-inp sm" id="mgH" type="number" value="${g[1]}"></label></div>
    <button class="modal-btn save wide" onclick="saveGuide('${m}')">Save guide</button>${closeBtn()}`);
}
function saveGuide(m){ const a = numVal('mgL'), b = numVal('mgH'); if(a === null || b === null || a < 0 || b < a) return toast('Check the numbers','','peak'); S.set.muscleGuide = Object.assign({}, S.set.muscleGuide, { [m]:[a,b] }); save(); closeModal(); render(); }
