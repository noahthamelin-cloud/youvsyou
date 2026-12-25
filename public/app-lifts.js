/* ============================================================
   You vs You v4 - lifts, records, charts, inspectors, goals
   ============================================================ */

/* ---------- list ---------- */
function renderLifts(){
  const plan = new Set(isPPL() ? LIFT_DAYS.flatMap(i => dayPlan(prog(), i, true).ex.map(e => e.id)) : curPlan().ex.map(e => e.id));
  const row = id => { const e = ex(id), r = recordsFor(id), t = lifeTxt(r, e); return `<button class="lift-row" onclick="go('lift',{id:'${id}'})"><span>${esc(e.name)}<small>${t || 'Nothing logged yet'}</small></span><span class="row-go">→</span></button>`; };
  const rest = allExercises().filter(id => !plan.has(id) && perfs(id).length).sort((a,b) => exName(a) < exName(b) ? -1 : 1);
  paint(`${head('Lifts and Records')}<div class="stitle">Lifts</div>${sect('In your program')}<div class="hist-card plain">${[...plan].map(row).join('')}</div>${rest.length ? sect('Everything else you have done') + `<div class="hist-card plain">${rest.map(row).join('')}</div>` : ''}`);
}
function renderBoard(){
  const b = progressionBoard(), G = [['up','Increase weight'],['upif','Ready if it felt controlled'],['recover','Recovery review'],['review','Review the load'],['paused','Paused'],['repeat','Repeat'],['build','Build reps'],['none','Needs a baseline']];
  paint(`${head('Progression')}<div class="stitle">Next time you train</div><div class="travel-intro">Each call compares a lift with the same slot last rotation. Push A bench is only ever compared with Push A bench.</div>
    ${G.map(([k,l]) => { const x = b.filter(y => y.r.state === k); return x.length ? sect(l) + `<div class="hist-card plain">${x.map(y => `<button class="lift-row" onclick="go('lift',{id:'${y.id}'})"><span>${esc(exName(y.id))} <em>${esc(y.day.name)}</em><small>${esc(y.r.text)}</small></span>${y.r.target && y.r.target.w ? `<b class="rw ${k}">${y.r.target.w} ${y.r.target.u}</b>` : ''}</button>`).join('')}</div>` : ''; }).join('')}`);
}

/* ---------- one lift ---------- */
const METRICS = { w:'Heaviest weight', e1:'Estimated 1RM', set:'Best single set', vol:'Session volume', reps:'Total reps', avg:'Average reps', at:'Reps at one weight', hit:'Sets in range', top:'Sets at top of range', rir:'Last-set RIR', freq:'How often' };
const SPANS = { all:'All time', '30':'30 days', '90':'90 days', prog:'This program', custom:'Dates' };
function renderLift(){
  const id = rid(VP.id), e = ex(id), r = recordsFor(id), tab = VP.tab || 'rec';
  paint(`${head(LOADS[e.load])}<div class="stitle">${esc(e.name)}</div>
    <div class="tabs">${[['rec','Records'],['chart','Charts'],['hist','History'],['set','Settings']].map(t => `<button class="${tab===t[0]?'on':''}" onclick="VP.tab='${t[0]}';render()">${t[1]}</button>`).join('')}</div>
    ${tab === 'rec' ? liftRecords(id, e, r) : tab === 'chart' ? liftCharts(id, e) : tab === 'hist' ? liftHistory(id, e) : liftSettings(id, e)}<div style="height:40px"></div>`);
}
function recRow(label, v, hit, note, fn){ return `<button class="rec-row" ${fn ? `onclick="${fn}"` : 'disabled'}><span>${label}${note ? `<small>${note}</small>` : ''}</span><span class="rec-v">${v}<small>${hit ? (hit.seed ? 'old log' : shortDate(hit.date)) : ''}</small></span></button>`; }
/* How the whole set of working sets compared with the last time in the same slot. */
function slotPanel(id, e){
  const seen = {}; perfs(id).filter(p => p.sess && p.rx && !p.deload).forEach(p => { seen[p.sess.dayId + '|' + p.rx.reps + '|' + p.vari] = p; });
  return Object.values(seen).slice(-4).reverse().map(p => { const h = slotHistory(id, p.sess.dayId, p.rx.reps, p.sid), pv = h[h.length-1], a = perfStats(p.sets, p.rx, e); if(!a) return ''; const b = pv && perfStats(pv.sets, pv.rx, e, a.kg), v = pv && YC.compare(p.sets, pv.sets, p.rx, e), R = (l,x,y) => `<div class="cmp-row"><span>${l}</span><i>${y === undefined || y === null ? '—' : y}</i><b>${x}</b></div>`;
    return `<div class="set-card" style="margin-bottom:9px"><div class="cmp-row hd"><span>${esc(dayName(p.sess.dayId))} · ${esc(p.rx.reps)}${p.vari ? ' · ' + esc(p.vari) : ''}</span><i>${pv ? shortDate(pv.date) : 'none'}</i><b>${shortDate(p.date)}</b></div>${a.kg ? R('Total reps at ' + wTxt(a.kg), a.atKg, b && b.atKg) : ''}${R('Average reps per set', YC.r1(a.avg), b && YC.r1(b.avg))}${R('Sets in range', a.inRange + '/' + a.n, b && b.inRange + '/' + b.n)}${R('Sets at the top of the range', a.atTop + '/' + a.n, b && b.atTop + '/' + b.n)}${v && v.v !== null ? `<div class="set-note" style="color:${v.v > 0 ? 'var(--win)' : 'var(--muted)'}">${v.v > 0 ? 'Up: ' : v.v < 0 ? 'Lower: ' : ''}${esc(v.why)}</div>` : ''}</div>`; }).join('');
}
function liftRecords(id, e, r0){
  const lines = [], sc = VP.scope || '', days = [...new Set(perfs(id).filter(p => p.sess).map(p => p.sess.dayId))], r = sc ? scopedRecords(id, sc) : r0, it = rid(id) === 'BB_RDL' ? rdlInterference() : null;
  if(r.maxW && e.load !== 'assist') lines.push(recRow('Maximum weight', esc(setTxt(r.maxW.s, e)), r.maxW, (r.maxW.est ? 'reps estimated in the old log' : techNote(r.maxW.s)) + (r.maxW.label && !r.maxW.seed ? ' · ' + r.maxW.label : ''), `inspectRec('${id}','maxW','${sc}')`));
  if(r.maxReps) lines.push(recRow('Most reps in a set', r.maxReps.r, r.maxReps, YC.hasTonnage(e) ? 'bodyweight or any load' : '', `inspectRec('${id}','maxReps','${sc}')`));
  if(r.e1) lines.push(recRow('Estimated 1RM', wTxt(r.e1.val), r.e1, 'an estimate, not a lift you have done', `inspectRec('${id}','e1','${sc}')`));
  if(r.bestSet) lines.push(recRow('Best single-set volume', volTxt(r.bestSet.vol), r.bestSet, esc(setTxt(r.bestSet.s, e)), `inspectRec('${id}','bestSet','${sc}')`));
  if(r.bestSession) lines.push(recRow('Best session volume', volTxt(r.bestSession.vol), r.bestSession, r.bestSession.n + ' sets', `inspectVol('${r.bestSession.sid}','${id}')`));
  const last = perfs(id).filter(p => !p.seed).pop(), sl = isPPL() ? progressionBoard().filter(b => rid(b.id) === id) : [], pn = painFor(id);
  const tabs = [['','Lifetime'],['prog','This program']].concat(days.map(d => [d, dayName(d)])), sp = slotPanel(id, e);
  return `${days.length ? `<div class="chip-row">${tabs.map(t => `<button class="chip ${sc===t[0]?'sel':''}" onclick="VP.scope='${t[0]}';render()">${esc(t[1])}</button>`).join('')}</div>` : ''}${lines.length ? `<div class="hist-card plain">${lines.join('')}</div>` : '<div class="hist-empty">Nothing logged yet.</div>'}
    ${r.reps.length ? sect('Best reps at each weight') + `<div class="hist-card plain rep-tab">${r.reps.slice(0, VP.allReps ? 99 : 8).map(x => `<div class="rep-row"><span>${esc(setTxt({ w:x.s.w, u:x.s.u, r:0 }, e))}</span><b>× ${x.r}</b><small>${x.seed ? 'old log' : shortDate(x.date)}</small></div>`).join('')}${r.reps.length > 8 && !VP.allReps ? '<button class="mini-link" style="margin:8px 0" onclick="VP.allReps=1;render()">Show all</button>' : ''}</div>` : ''}
    ${sp ? sect('Working sets, last time against now') + sp : ''}
    ${it && it.n >= 3 ? sect('Back extensions the day before') + `<div class="set-card"><div class="set-note" style="margin:0">RDL sessions after back extensions: ${it.withB.up} up, ${it.withB.level} level, ${it.withB.down} down. Without them: ${it.without.up} up, ${it.without.level} level, ${it.without.down} down. A count to discuss with your coach, not proof.</div></div>` : ''}
    ${sl.length ? sect('Next time') + sl.map(b => `<div class="rcm ${b.r.state}"><div class="rec-top"><span>${esc(b.day.name)} · ${b.r.label}</span>${b.r.target ? `<span class="rec-w">${b.r.target.w} ${b.r.target.u}</span>` : ''}</div><div class="rec-txt">${esc(b.r.text)}</div></div>`).join('') : ''}
    ${last ? sect('Last time') + `<div class="set-card"><b>${esc(last.label)}, ${longDate(last.date)}</b><div class="set-note">${last.sets.map(s => esc(setTxt(s, e)) + (YC.isWorking(s) ? '' : ' (' + YC.TYPES[YC.typeOf(s)].toLowerCase() + ')')).join('<br>')}</div></div>` : ''}
    ${pn.length ? sect('Pain reports') + `<div class="hist-card plain">${pn.slice().reverse().map(p => `<div class="macro-row"><div><div class="mr-day">${shortDate(p.date)}${p.area ? ' · ' + esc(p.area) : ''}</div><div class="mr-sub">${[p.sev ? p.sev + '/10' : '', p.when, p.act, p.note].filter(Boolean).map(esc).join(' · ') || 'no detail'}</div></div></div>`).join('')}</div>` : ''}`;
}
function techNote(s){ return s.tech ? YC.TECH[s.tech].toLowerCase() + ' technique' : 'technique not recorded'; }

function liftCharts(id, e){
  const m = VP.m || (YC.hasTonnage(e) ? 'w' : 'reps'), sp = VP.sp || 'all', pts0 = perfs(id).filter(p => !p.seed && p.date), w = VP.w === undefined ? null : VP.w, day = VP.day || '';
  const from = sp === '30' || sp === '90' ? dayStr(+sp) : sp === 'custom' ? (VP.from || '0') : '0', to = sp === 'custom' && VP.to ? VP.to : '9999';
  const list = pts0.filter(p => p.date >= from && p.date <= to && (sp !== 'prog' || (p.sess.prog === prog())) && (!day || p.sess.dayId === day));
  const weights = recordsFor(id).reps, wk = w === null ? (weights[0] ? weights[0].kg : 0) : w;
  const f = { w:s => Math.max(0,...s.filter(YC.isClean).map(x => YC.setKg(x) || 0)) || null, e1:s => Math.max(0,...s.filter(YC.isClean).map(x => YC.e1rm(YC.setKg(x), YC.reps(x)) || 0)) || null, set:s => Math.max(0,...s.filter(YC.isWorking).map(x => YC.setVol(x,e) || 0)) || null,
    vol:s => YC.exVol(s,e).vol, reps:s => YC.sum(s.filter(YC.isWorking)) || null, at:s => YC.sum(s.filter(x => YC.isClean(x) && YC.same(YC.setKg(x) || 0, wk))) || null,
    hit:(s,p) => { const g = p.rx && YC.range(p.rx.reps); return g ? s.filter(x => YC.isWorking(x) && YC.reps(x) >= g.min).length : null; }, top:(s,p) => { const x = perfStats(s, p.rx, e); return x ? x.atTop : null; }, avg:s => { const x = perfStats(s, null, e); return x ? x.avg : null; }, freq:() => null, rir:(s,p) => { const l = s.filter(YC.isWorking).pop(); if(!l) return null; if(l.rir !== undefined && l.rir !== null) return l.rir; const k = Object.keys(p.sess.rir || {}).find(k => rid(k) === id); return k ? p.sess.rir[k] : null; } };
  const conv = ['w','e1','set','vol'].indexOf(m) !== -1, un = { w:unit(), e1:unit() + ' (estimate)', set:unit() + '-reps', vol:unit() + '-reps', reps:'reps', at:'reps at ' + wTxt(wk), hit:'sets', top:'sets', avg:'reps per working set', freq:'sessions in the 28 days up to each date', rir:'reps in reserve' }[m];
  const data = m === 'freq' ? list.map(p => ({ x:p.date, y:pts0.filter(q => q.date <= p.date && q.date > addDays(p.date,-28)).length, sid:p.sid })) : list.map(p => { const v = f[m](p.sets, p); return v === null || v === undefined ? null : { x:p.date, y:conv ? YC.fromKg(v, unit()) : v, sid:p.sid }; }).filter(Boolean);
  const days = [...new Set(pts0.map(p => p.sess.dayId))];
  const span = list.length > 1 ? Math.max(1, dayDiff(list[0].date, list[list.length-1].date)) : 0;
  return `<div class="chip-row">${Object.entries(METRICS).filter(([k]) => YC.hasTonnage(e) || ['reps','avg','hit','top','rir','freq'].indexOf(k) !== -1).map(([k,l]) => `<button class="chip ${m===k?'sel':''}" onclick="VP.m='${k}';render()">${l}</button>`).join('')}</div>
    <div class="chip-row slim">${Object.entries(SPANS).map(([k,l]) => `<button class="chip ${sp===k?'sel2':''}" onclick="VP.sp='${k}';render()">${l}</button>`).join('')}${days.length > 1 ? days.map(d => `<button class="chip ${day===d?'sel2':''}" onclick="VP.day=VP.day==='${d}'?'':'${d}';render()">${esc(dayName(d))}</button>`).join('') : ''}</div>
    ${sp === 'custom' ? `<div class="field-row"><label class="field"><span>From</span><input class="modal-inp sm" type="date" value="${VP.from||''}" onchange="VP.from=this.value;render()"></label><label class="field"><span>To</span><input class="modal-inp sm" type="date" value="${VP.to||''}" onchange="VP.to=this.value;render()"></label></div>` : ''}
    ${m === 'at' && weights.length ? `<select class="sel" onchange="VP.w=+this.value;render()">${weights.map(x => `<option value="${x.kg}" ${YC.same(x.kg,wk)?'selected':''}>${esc(setTxt({ w:x.s.w, u:x.s.u, r:0 }, e))}</option>`).join('')}</select>` : ''}
    <div class="graph-card"><div class="gstat-lbl" style="margin:0 0 10px">${METRICS[m]}, ${un}</div>${chart(data)}</div>
    <div class="set-note">${data.length} logged session${data.length===1?'':'s'}${span ? ', about every ' + YC.r1(span / Math.max(1,list.length-1)) + ' days' : ''}. ${data.length ? 'Tap a dot to open that workout. ' : ''}Every dot is a real session. The line only joins them.</div>`;
}
function dayName(d){ const i = DAY_IDS.indexOf(d); return i === -1 ? 'Foundation ' + d.replace('F','day ') : PROGRAMS.ppl2.days[i].name; }

/* Plain line chart. x is a real date axis, so gaps look like gaps. */
function chart(data, o){
  o = o || {}; if(!data.length) return '<div class="hist-empty" style="padding:26px 0">No data in this range.</div>';
  const W = 320, H = o.h || 150, L = 38, ys = data.map(d => d.y), t = d => Date.parse(d + 'T00:00:00Z'), x0 = o.from ? t(o.from) : t(data[0].x), x1 = o.to ? t(o.to) : t(data[data.length-1].x);
  let lo = Math.min(...ys), hi = Math.max(...ys); if(o.line !== undefined && o.line !== null){ lo = Math.min(lo, o.line); hi = Math.max(hi, o.line); } if(hi === lo){ hi += Math.max(1, hi*.05); lo -= Math.max(1, lo*.05); } const pad = (hi-lo)*.12; lo -= pad; hi += pad; if(Math.min(...ys) >= 0 && lo < 0) lo = 0;
  const X = d => x1 === x0 ? (L+W)/2 : L + (t(d)-x0)/(x1-x0)*(W-L-6), Y = v => H - (v-lo)/(hi-lo)*H, f = v => Math.abs(v) >= 1000 ? fmt(v) : YC.r1(v), col = o.color || 'var(--win)';
  const path = a => a.map((d,i) => (i ? 'L' : 'M') + X(d.x).toFixed(1) + ' ' + Y(d.y).toFixed(1)).join(' '), last = data[data.length-1];
  return `<svg width="100%" viewBox="0 -12 ${W} ${H+34}" style="overflow:visible;display:block">
    ${[0,.5,1].map(k => { const v = lo+(hi-lo)*k; return `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${Y(v)+3.5}" fill="var(--muted)" font-size="10" text-anchor="end">${f(v)}</text>`; }).join('')}
    ${o.line !== undefined && o.line !== null ? `<line x1="${L}" x2="${W}" y1="${Y(o.line)}" y2="${Y(o.line)}" stroke="var(--warn)" stroke-dasharray="4 4"/>` : ''}
    <path d="${path(data)}" fill="none" stroke="${col}" stroke-width="${o.over ? 1 : 2}" opacity="${o.over ? .35 : 1}" stroke-linejoin="round"/>
    ${data.map(d => `<g ${d.sid ? `onclick="go('workout',{sid:'${d.sid}'})" style="cursor:pointer"` : ''}><circle cx="${X(d.x).toFixed(1)}" cy="${Y(d.y).toFixed(1)}" r="13" fill="transparent"/><circle cx="${X(d.x).toFixed(1)}" cy="${Y(d.y).toFixed(1)}" r="${o.over ? 2 : data.length > 40 ? 2.4 : 3.6}" fill="${col}" opacity="${o.over ? .5 : 1}"/></g>`).join('')}
    ${o.over && o.over.length ? `<path d="${path(o.over)}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>` : ''}
    <text x="${Math.min(W, X(last.x)+4).toFixed(1)}" y="${(Y(last.y)-9).toFixed(1)}" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="end">${f(last.y)}</text>
    <text x="${L}" y="${H+17}" fill="var(--muted)" font-size="10">${shortDate(o.from || data[0].x)}</text><text x="${W}" y="${H+17}" fill="var(--muted)" font-size="10" text-anchor="end">${shortDate(o.to || last.x)}</text></svg>`;
}
function liftHistory(id, e){
  const l = perfs(id).slice().reverse(); if(!l.length) return '<div class="hist-empty">Nothing logged yet.</div>';
  return l.slice(0, 60).map(p => `<${p.seed ? 'div' : `button onclick="go('workout',{sid:'${p.sid}'})"`} class="hist-card as-btn"><div class="hist-head"><div class="hist-day">${p.seed ? 'Old spreadsheet' : esc(p.label)}</div><div class="hist-when">${p.seed ? 'no dates, "?" means reps were estimated' : longDate(p.date)}</div></div>
    <div class="set-note" style="margin:0">${p.sets.map(s => esc(setTxt(s,e)) + (s.est ? '?' : '') + (YC.isWorking(s) ? '' : ' (' + YC.TYPES[YC.typeOf(s)].toLowerCase() + ')')).join(' · ')}${p.deload ? '<br>Deload' : ''}</div></${p.seed ? 'div' : 'button'}>`).join('');
}
function liftSettings(id, e){
  const lab = { bar:'Whole bar, bar included', db:'One dumbbell', dbpair:'Both dumbbells added', stack:'Machine or cable stack', side:'Plates on one side', plates:'All plates, both sides', bwplus:'Weight added to bodyweight', assist:'Assistance weight', bw:'Bodyweight only', reps:'Reps only', time:'Seconds' };
  const mult = YC.multiplier(e), all = Object.keys(MUSCLES);
  return `<div class="set-card"><label class="field"><span>Name</span><input class="modal-inp sm" id="lsN" type="text" maxlength="60" value="${esc(e.name)}" onchange="cfgEx('${id}','name',this.value.trim()||undefined)"></label><div class="set-note" style="margin-top:0">Renaming never breaks history. Permanent id: ${id}</div></div>
    ${sect('What the weight means')}<div class="set-card"><select class="sel" onchange="cfgEx('${id}','load',this.value)">${Object.keys(lab).map(k => `<option value="${k}" ${e.load===k?'selected':''}>${lab[k]}</option>`).join('')}</select>
      ${e.load === 'db' ? `<div class="chip-row"><button class="chip ${e.dbs===1?'sel':''}" onclick="cfgEx('${id}','dbs',1)">One dumbbell held</button><button class="chip ${e.dbs===2?'sel':''}" onclick="cfgEx('${id}','dbs',2)">Two held</button></div>` : ''}
      <button class="sw-row" onclick="cfgEx('${id}','uni',${!e.uni})"><span>One side at a time<small>Reps you type are for each side</small></span><i class="sw ${e.uni?'on':''}"></i></button>
      <div class="set-note">${YC.hasTonnage(e) ? `Volume = weight × ${mult} × reps. 20 ${unit()} for 10 reps counts as ${20*mult*10} ${unit()}-reps.` : 'Kept out of loaded volume.'}${e.load === 'plates' || e.load === 'side' ? ' The sled or lever itself is not included, because its weight is not known.' : ''} Changing this re-reads your history with the new meaning. The numbers you typed stay the same.</div></div>
    ${sect('Smallest weight step')}<div class="set-card"><div class="field-row"><label class="field"><span>Step</span><input class="modal-inp sm" id="lsI" type="number" step="any" inputmode="decimal" value="${e.inc.v}" onchange="saveInc('${id}')"></label><label class="field"><span>Unit</span><select class="sel" id="lsU" onchange="saveInc('${id}')"><option ${e.inc.u==='kg'?'selected':''}>kg</option><option ${e.inc.u==='lb'?'selected':''}>lb</option></select></label></div><div class="set-note">${e.incSet ? 'Set by you.' : 'A guess until you change it. Set it to what your gym really has and the "go to" weights will always be loadable.'}</div></div>
    <div class="set-card"><label class="field"><span>Or list the exact weights your gym has (${e.rack ? e.rack.u : unit()})</span><input class="modal-inp sm" id="lsR" type="text" placeholder="20, 22.5, 25, 30, 35" value="${e.rack ? e.rack.w.join(', ') : ''}" onchange="saveRack('${id}')"></label><div class="set-note">Optional. If filled in, the next weight is always one from this list. Same convention as above: ${LOADS[e.load]}.</div></div>
    ${sect('Rest timer')}<div class="set-card"><div class="chip-row" style="margin:0">${[60,90,120,150,180,240,300].map(s => `<button class="chip ${(S.exCfg[id]||{}).rest===s?'sel':''}" onclick="cfgEx('${id}','rest',${(S.exCfg[id]||{}).rest===s?'undefined':s})">${fmtClock(s*1000)}</button>`).join('')}</div><div class="set-note">${(S.exCfg[id]||{}).rest ? 'Always ' + fmtClock(e.rest*1000) + ' for this lift.' : 'Automatic, from the kind of lift and the day.'}</div></div>
    ${sect('Variations')}<div class="set-card">${((S.exCfg[id]||{}).vars||[]).map((v,i) => `<div class="amb">${esc(v.name)}${v.m ? ' · extra direct work for ' + MUSCLES[v.m].toLowerCase() : ''}<button class="mini-btn" onclick="delVari('${id}',${i})">Remove</button></div>`).join('')}<div class="field-row" style="margin-top:8px"><label class="field"><span>Name</span><input class="modal-inp sm" id="vrN" type="text" maxlength="24" placeholder="close grip"></label><label class="field"><span>Shifts work to</span><select class="sel" id="vrM"><option value="">no change</option>${all.map(m => `<option value="${m}">${MUSCLES[m]}</option>`).join('')}</select></label></div><button class="modal-btn cancel wide" onclick="addVari('${id}')">Add variation</button><div class="set-note">For the same lift done a different way. Pick it from the ••• menu during a workout. Records stay shared, session-to-session comparisons do not.</div></div>
    ${sect('Muscles')}<div class="set-card"><div class="set-note" style="margin:0 0 10px">Tap to cycle: not used, main muscle, helper. A practical estimate, not a measurement.</div><div class="chip-row" style="margin:0">${all.map(m => { const a = e.p.indexOf(m) !== -1 ? 'sel' : e.s.indexOf(m) !== -1 ? 'sel2' : ''; return `<button class="chip ${a}" onclick="cycleMuscle('${id}','${m}')">${MUSCLES[m]}</button>`; }).join('')}</div></div>
    ${S.exCfg[id] && !S.exCfg[id].custom ? `<button class="mini-link" onclick="delete S.exCfg['${id}'];save();render()">Put this lift back to its defaults</button>` : ''}`;
}
function cfgEx(id, k, v){ const c = Object.assign({}, S.exCfg[id]); if(v === undefined) delete c[k]; else c[k] = v; S.exCfg[id] = c; save(); render(); }
function saveInc(id){ const v = numVal('lsI'); if(v === null || v <= 0 || v > 100){ render(); return; } cfgEx(id, 'inc', { v, u:val('lsU') }); }
function addVari(id){ const n = val('vrN').trim().replace(/[<>"'`]/g,''); if(!n) return toast('Give it a name','','peak'); const l = ((S.exCfg[id]||{}).vars||[]).filter(v => v.name !== n), v = { name:n }; if(val('vrM')) v.m = val('vrM'); cfgEx(id, 'vars', l.concat([v])); }
function delVari(id, i){ const l = S.exCfg[id].vars.slice(); l.splice(i,1); cfgEx(id, 'vars', l.length ? l : undefined); }
function saveRack(id){ const w = [...new Set((val('lsR').match(/\d+(\.\d+)?/g) || []).map(Number))].filter(x => x > 0).sort((a,b) => a-b), c = ex(id).rack; cfgEx(id, 'rack', w.length ? { w, u:c ? c.u : unit() } : undefined); }
function cycleMuscle(id, m){ const e = ex(id), p = e.p.slice(), s = e.s.slice(), ip = p.indexOf(m), is = s.indexOf(m); if(ip !== -1){ p.splice(ip,1); s.push(m); } else if(is !== -1) s.splice(is,1); else p.push(m); S.exCfg[id] = Object.assign({}, S.exCfg[id], { p, s }); save(); render(); }

/* ---------- calculation inspector ---------- */
function inspectLine(s, e){
  const why = YC.whyExcluded(s, e), kg = YC.setKg(s), u = unit(), typed = s.u === 'kg' ? 'kg' : 'lb', m = YC.implements_(e);
  if(why) return `<div class="in-row off"><span>${esc(setTxt(s, e))}</span><span>left out: ${why}</span></div>`;
  const w = YC.showSetW(s, u), sides = e.uni ? ` × ${YC.sideReps(s,e)} reps (both sides)` : ` × ${YC.reps(s)}`;
  return `<div class="in-row"><span>${w}${m > 1 ? ' × ' + m : ''}${sides}${typed !== u ? `<small>typed as ${s.w} ${typed}</small>` : ''}${s.est ? '<small>reps estimated</small>' : ''}</span><b>${fmt(volNum(YC.setVol(s,e)))}</b></div>`;
}
function inspectVol(sid, id){
  const s = S.sessions[sid], e = ex(id), key = Object.keys(s.logged).filter(k => rid(k) === rid(id)), sets = key.flatMap(k => s.logged[k]), v = YC.exVol(sets, e), top = YC.records([{ sets, sid }], e);
  modal(`<div class="modal-title">${esc(e.name)}</div><div class="modal-sub">Session volume: weight × reps for every working set, added up. Weight here is ${LOADS[e.load]}${YC.multiplier(e) > 1 ? `, so each rep counts ${YC.multiplier(e)} times` : ''}.</div>
    ${sets.map(x => inspectLine(x, e)).join('')}<div class="in-row tot"><span>Total</span><b>${volTxt(v.vol)}</b></div>
    ${top.maxW ? `<div class="in-row"><span>Heaviest weight</span><b>${esc(setTxt({ w:top.maxW.s.w, u:top.maxW.s.u, r:0 }, e))}</b></div>` : ''}${top.bestSet ? `<div class="in-row"><span>Best single set</span><b>${volTxt(top.bestSet.vol)}</b></div>` : ''}${closeBtn()}`);
}
function inspectSession(sid){
  const s = S.sessions[sid]; let t = 0;
  modal(`<div class="modal-title">Session volume</div><div class="modal-sub">Every loaded lift added together. Reps-only and bodyweight sets are kept out, because reps are not weight. Machine loads are plates or stack numbers, so compare them with themselves, not with a barbell.</div>
    ${orderOf(s).filter(id => (s.logged[id] || []).length).map(id => { const v = YC.exVol(s.logged[id], ex(id)); if(v.vol !== null) t += v.vol; return `<button class="in-row ${v.vol===null?'off':''}" onclick="inspectVol('${sid}','${id}')"><span>${esc(exName(id))}</span><b>${v.vol === null ? 'no load' : fmt(volNum(v.vol))}</b></button>`; }).join('')}
    <div class="in-row tot"><span>Total</span><b>${volTxt(t)}</b></div>${closeBtn()}`);
}
function inspectRec(id, k, sc){
  const e = ex(id), h = (sc ? scopedRecords(id, sc) : recordsFor(id))[k], s = h.s; let def, calc;
  if(k === 'maxW'){ def = 'The heaviest weight you have completed for at least one clean rep. Warm-ups, assisted, failed and compromised sets do not count.'; calc = `${esc(setTxt(s,e))}. The weight is ${LOADS[e.load]}.`; }
  if(k === 'maxReps'){ def = 'The most reps in one clean set.'; calc = h.r + ' reps'; }
  if(k === 'e1'){ def = 'Epley estimate from sets of 10 reps or fewer: weight × (1 + reps ÷ 30). A true single counts as itself. This is an estimate, not a lift you have done.'; const w = YC.showSetW(s, unit()); calc = h.r === 1 ? `${w} ${unit()} × 1, a real single` : `${w} × (1 + ${h.r} ÷ 30) = ${wTxt(h.val)}`; }
  if(k === 'bestSet'){ def = 'Weight × reps for a single set. It rewards higher reps, so it is not a measure of pure strength.'; calc = inspectLine(s, e); }
  modal(`<div class="modal-title">${esc(e.name)}</div><div class="modal-sub">${def}</div><div class="in-calc">${calc}</div><div class="set-note">${h.seed ? 'From the old spreadsheet, no date.' : longDate(h.date) + ' · ' + esc(h.label || '')}${h.est ? ' Reps were estimated in that log.' : ''}<br>Typed as: ${s.w === undefined ? 'no weight' : s.w + ' ' + (s.u === 'kg' ? 'kg' : 'lb')} · ${techNote(s)}</div>
    ${h.sid ? `<button class="modal-btn cancel wide" onclick="closeModal();go('workout',{sid:'${h.sid}'})">Open that workout</button>` : ''}${k === 'maxW' && h.sid ? `<button class="modal-btn cancel wide" onclick="shareCard('${h.sid}','${id}')">Make a share card</button>` : ''}${closeBtn()}`);
}

/* ---------- share card ---------- */
let cardBlob = null;
function shareCard(sid, id){
  const s = S.sessions[sid], e = ex(id), all = prsIn(sid).filter(p => p.ex === rid(id) && !p.moreSets), order = ['weight','reps','e1rm','set','session'];
  const p = all.sort((a,b) => order.indexOf(a.type) - order.indexOf(b.type))[0], rec = recordsFor(id).maxW, st = p && p.hit.s ? p.hit.s : rec && rec.s;
  const big = p && p.type === 'e1rm' ? wTxt(p.hit.val) : p && p.type === 'session' ? volTxt(p.hit.vol) : setTxt(st, e), tag = p ? p.label : 'Maximum weight';
  modal(`<div class="modal-title">Share card</div><canvas id="cardC" width="1080" height="1350" style="width:100%;border-radius:12px;display:block;margin:10px 0 14px"></canvas><button class="modal-btn save wide" onclick="sendCard()">Share or save</button>${closeBtn()}<div class="set-note">Only what you see here. No bodyweight, food or health data.</div>`);
  const draw = () => {
    const c = $('cardC'); if(!c || !c.getContext) return; const x = c.getContext('2d'); if(!x) return; const F = "'Barlow Condensed', sans-serif";
    x.fillStyle = '#0c0d10'; x.fillRect(0,0,1080,1350); x.fillStyle = '#ffd23a'; x.fillRect(0,0,16,1350);
    x.textBaseline = 'alphabetic'; x.fillStyle = '#f3f5f8'; x.font = `800 64px ${F}`; x.fillText('YOU', 90, 150); const w1 = x.measureText('YOU ').width; x.fillStyle = '#16f08a'; x.font = `800 44px ${F}`; x.fillText('vs', 90+w1, 150); const w2 = x.measureText('vs ').width; x.fillStyle = '#f3f5f8'; x.font = `800 64px ${F}`; x.fillText('YOU', 90+w1+w2, 150);
    x.fillStyle = '#ffd23a'; x.font = `700 46px ${F}`; x.fillText(('New record: ' + tag).toUpperCase(), 90, 520);
    const fit = (t, size, max) => { do { x.font = `800 ${size}px ${F}`; size -= 4; } while(x.measureText(t).width > max && size > 30); };
    x.fillStyle = '#f3f5f8'; fit(e.name.toUpperCase(), 104, 900); x.fillText(e.name.toUpperCase(), 90, 650); x.fillStyle = '#16f08a'; fit(big, 230, 900); x.fillText(big, 90, 900);
    x.fillStyle = '#8a91a0'; x.font = `600 44px ${F}`; x.fillText(longDate(s.date) + (cfg('athlete') ? '  ·  ' + cfg('athlete') : ''), 90, 1230);
    c.toBlob(b => cardBlob = b, 'image/png');
  };
  (document.fonts && document.fonts.load ? Promise.all([document.fonts.load("800 60px 'Barlow Condensed'"), document.fonts.load("700 40px 'Barlow Condensed'")]) : Promise.resolve()).then(draw, draw);
}
function sendCard(){
  if(!cardBlob) return; const f = new File([cardBlob], 'you-vs-you-record.png', { type:'image/png' });
  if(navigator.canShare && navigator.canShare({ files:[f] })) navigator.share({ files:[f] }).catch(() => {}); else saveFile('you-vs-you-record.png', cardBlob);
}

/* ---------- goals ---------- */
const GOAL_TYPES = { lift:'Weight for reps', maxw:'Heaviest weight', e1rm:'Estimated 1RM', bwreps:'Reps in one set', streak:'Day streak', rotations:'Full rotations', cardio:'Cardio minutes', bw:'Bodyweight', meas:'Body measurement' };
function renderGoals(){
  const l = Object.values(S.goals), live = l.filter(g => !g.archived && !goalStatus(g).done), won = l.filter(g => goalStatus(g).done);
  const card = g => { const st = goalStatus(g), main = cfg('primaryGoal') === g.id;
    return `<div class="boss ${st.done?'won':''}"><div class="boss-tag">${st.done ? '★ Beaten ' + shortDate(st.done.date) : main ? 'On your home screen' : 'Active'}</div><div class="boss-name">${esc(g.title)}</div>
      <div class="boss-row"><div><small>Target${g.ex ? ' · ' + esc(exName(g.ex)) : ''}</small>${esc(goalTarget(g))}</div><div><small>Closest so far${st.bestDate ? ' · ' + shortDate(st.bestDate) : ''}</small>${st.best ? esc(st.best) : 'Nothing logged yet'}</div></div>
      ${g.type === 'lift' && g.u === 'lb' ? `<div class="set-note">${g.w} lb is ${YC.toKg(g.w,'lb').toFixed(2)} kg.${g.id === 'g-225' ? ' 100 kg is 220.5 lb, so it does not count as 225.' : ''}</div>` : ''}
      ${st.steps.length ? `<details class="plan-list"><summary>Milestones on the way (${st.steps.length})</summary>${st.steps.slice().reverse().slice(0,20).map(x => `<div><span>${esc(x.text)}</span><b>${x.date ? shortDate(x.date) : 'old log'}</b></div>`).join('')}</details>` : ''}
      <div class="draft-btns">${!main && !st.done ? `<button class="mini-btn" onclick="setCfg('primaryGoal','${g.id}')">Show on home</button>` : ''}${g.id === 'g-225' && g.u === 'lb' && !st.done ? `<button class="mini-btn" onclick="metric225()">Use 102.5 kg plates</button>` : ''}<button class="mini-btn" onclick="delGoal('${g.id}')">Remove</button></div><div class="set-note">Set ${longDate(g.created)}</div></div>`; };
  const q = [['100 kg bench × 2','BB_FLAT_BENCH',100,'kg',2],['100 kg bench × 3','BB_FLAT_BENCH',100,'kg',3],['100 kg bench × 4','BB_FLAT_BENCH',100,'kg',4],['120 kg squat','BB_BACK_SQUAT',120,'kg',1],['315 lb bench','BB_FLAT_BENCH',315,'lb',1]].filter(x => !l.some(g => g.title === x[0]));
  paint(`${head('Boss Fights')}<div class="stitle">Goals</div>${live.map(card).join('') || '<div class="hist-empty">No active goals.</div>'}
    <button class="btn-primary" onclick="goalForm()">Add a goal</button>${q.length ? `<div class="chip-row" style="margin-top:12px">${q.map(x => `<button class="chip" onclick="quickGoal('${x[0]}','${x[1]}',${x[2]},'${x[3]}',${x[4]})">+ ${x[0]}</button>`).join('')}</div>` : ''}
    ${won.length ? sect('Beaten') + won.map(card).join('') : ''}<div style="height:40px"></div>`);
}
function addGoal(g){ g.id = newId('g'); g.created = today(); S.goals[g.id] = g; save(); closeModal(); render(); toast('Goal set',g.title,'green'); }
function quickGoal(title, exId, w, u, r){ addGoal(r === 1 ? { type:'maxw', title, ex:exId, w, u } : { type:'lift', title, ex:exId, w, u, r }); }
function metric225(){ S.goals['g-225'] = Object.assign({}, S.goals['g-225'], { w:102.5, u:'kg' }); save(); render(); toast('Target is now 102.5 kg × 5','that is just over 225 lb','green'); }
function delGoal(id){ delete S.goals[id]; if(cfg('primaryGoal') === id){ const n = Object.keys(S.goals)[0]; S.set.primaryGoal = n || ''; } save(); render(); }
let gT = 'lift';
function goalForm(){
  const lift = ['lift','maxw','e1rm','bwreps'].indexOf(gT) !== -1, w = ['lift','maxw','e1rm','bw'].indexOf(gT) !== -1, n = ['lift','bwreps','streak','rotations','cardio'].indexOf(gT) !== -1;
  modal(`<div class="modal-title">New goal</div><div class="chip-row">${Object.entries(GOAL_TYPES).map(([k,l]) => `<button class="chip ${gT===k?'sel':''}" onclick="gT='${k}';goalForm()">${l}</button>`).join('')}</div>
    <label class="field"><span>Call it</span><input class="modal-inp sm" id="gN" type="text" maxlength="40" placeholder="optional"></label>
    ${lift ? `<label class="field"><span>Exercise</span><select class="sel" id="gE">${allExercises().map(ex).filter(e => gT === 'bwreps' ? !YC.hasTonnage(e) || e.load === 'bwplus' : YC.hasTonnage(e)).sort((a,b) => perfs(b.id).length - perfs(a.id).length || (a.name < b.name ? -1 : 1)).map(e => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select></label>` : ''}
    ${gT === 'meas' ? `<label class="field"><span>Measurement (${unit() === 'kg' ? 'cm' : 'in'})</span><select class="sel" id="gK">${Object.keys(MEAS).map(k => `<option value="${k}">${MEAS[k]}</option>`).join('')}</select></label><label class="field"><span>Target</span><input class="modal-inp sm" id="gW" type="number" step="any" inputmode="decimal"></label>` : ''}
    <div class="field-row">${w ? `<label class="field"><span>Weight (${unit()})</span><input class="modal-inp sm" id="gW" type="number" step="any" inputmode="decimal"></label>` : ''}${n ? `<label class="field"><span>${{lift:'Reps',bwreps:'Reps',streak:'Days',rotations:'Rotations',cardio:'Minutes'}[gT]}</span><input class="modal-inp sm" id="gR" type="number" inputmode="numeric"></label>` : ''}</div>
    <button class="modal-btn save wide" onclick="saveGoal(${w},${n})">Set it</button>${closeBtn('Cancel')}`);
}
function saveGoal(w, n){
  const g = { type:gT }, W = numVal('gW'), R = numVal('gR'); if(((w || gT === 'meas') && !(W > 0)) || (n && !(R > 0))){ toast('Fill in the numbers','','peak'); return; }
  if($('gE')) g.ex = val('gE'); if(w){ g.w = W; g.u = unit(); } if(gT === 'meas'){ g.k = val('gK'); g.w = W; g.u = unit() === 'kg' ? 'cm' : 'in'; } if(n) g.r = Math.round(R); g.title = val('gN').trim() || (g.ex ? exName(g.ex) + ' ' + goalTarget(g) : goalTarget(g)); addGoal(g);
}
