/* ============================================================
   You vs You v4 - cardio, food, body, history, calendar, trends
   ============================================================ */

function spdUnit(){ return unit() === 'kg' ? 'km/h' : 'mph'; }
function distUnit(){ return unit() === 'kg' ? 'km' : 'mi'; }
function mi2(v){ return v === null || v === undefined ? null : unit() === 'kg' ? v * YC.KM_PER_MI : v; }
const CARDIO_TYPES = ['Treadmill','Walk','Bike','Elliptical'], ON_FOOT = ['Treadmill','Walk'];

/* ============ CARDIO ============ */
let cd = { type:'Treadmill' };
function cardioList(){ return Object.values(S.cardio).sort((a,b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at||0) - (b.at||0))); }
function mins(l){ return l.reduce((a,c) => a + (c.mins || 0), 0); }
function renderCardio(){
  const l = cardioList(), wk = l.filter(c => c.date > dayStr(7)), rot = rotations()[0], inR = rot ? l.filter(c => c.date >= rot.start && c.date <= rot.end) : [], by = {};
  l.forEach(c => { const t = by[c.type || 'Cardio'] = by[c.type || 'Cardio'] || { n:0, m:0, d:0, dn:0 }; t.n++; t.m += c.mins || 0; if(c.dist){ t.d += c.dist; t.dn++; } });
  const rest = Object.keys(S.daily).filter(d => S.daily[d].rest).sort(), rec = Object.values(S.circ).filter(x => x.cid === 'mobility' || x.cid === 'endurance');
  const foot = ON_FOOT.indexOf(cd.type) !== -1, F = (id,lab,k,x) => `<label class="field"><span>${lab}</span><input class="modal-inp sm" id="${id}" type="number" step="any" inputmode="decimal" value="${cd[k]===undefined||cd[k]===null?'':cd[k]}" oninput="cdIn()" ${x||''}></label>`;
  paint(`${head('Cardio and Recovery')}<div class="stitle">Cardio</div>
    <div class="sum-stats"><div class="sum-stat"><div class="sum-num">${mins(wk)}</div><div class="sum-lbl">Min, 7 days</div></div><div class="sum-stat"><div class="sum-num">${wk.length}</div><div class="sum-lbl">Sessions, 7 days</div></div><div class="sum-stat"><div class="sum-num">${rot ? mins(inR) : '—'}</div><div class="sum-lbl">Min, this rotation</div></div></div>
    ${sect('Log a session')}<div class="set-card"><div class="chip-row">${CARDIO_TYPES.map(t => `<button class="chip ${cd.type===t?'sel':''}" onclick="cdRead();cd.type='${t}';render()">${t}</button>`).join('')}</div>
      <div class="field-row">${F('cdMins','Minutes','mins')}${F('cdSpeed','Speed (' + spdUnit() + ')','speed')}</div>
      <div class="field-row">${cd.type === 'Treadmill' ? F('cdInc','Incline %','inc') : ''}${F('cdDist','Distance (' + distUnit() + ')','dist')}</div>
      <details class="plan-list"><summary>Heart rate, effort, note</summary><div class="field-row">${F('cdHr','Avg heart rate','hr')}${F('cdRpe','Effort 1 to 10','rpe')}</div><label class="field"><span>Note</span><input class="modal-inp sm" id="cdNotes" type="text" maxlength="120" value="${esc(cd.notes||'')}" oninput="cdIn()"></label></details>
      <div class="set-note" id="cdHint">${cdHint()}</div><button class="btn-primary" style="margin-top:12px" onclick="saveCardio()">Log it</button></div>
    ${Object.keys(by).length ? sect('By activity') + `<div class="hist-card plain">${Object.keys(by).map(t => `<div class="macro-row"><div><div class="mr-day">${esc(t)}</div><div class="mr-sub">${by[t].n} session${by[t].n===1?'':'s'}${by[t].dn ? ` · ${YC.r1(mi2(by[t].d))} ${distUnit()}${by[t].dn < by[t].n ? ' from ' + by[t].dn + ' with a distance' : ''}` : ' · no distance recorded'}</div></div><div class="mr-kcal">${by[t].m}<small>min</small></div></div>`).join('')}</div>` : ''}
    ${rotations().length ? sect('Minutes per rotation') + `<div class="hist-card plain">${rotations().slice(0,6).map(r => { const x = l.filter(c => c.date >= r.start && c.date <= r.end); return `<div class="macro-row"><div><div class="mr-day">${r.id}</div><div class="mr-sub">${shortDate(r.start)} to ${shortDate(r.end)} · ${x.length} session${x.length===1?'':'s'}</div></div><div class="mr-kcal">${mins(x)}<small>min</small></div></div>`; }).join('')}</div>` : ''}
    ${sect('Recovery')}<div class="hist-card plain"><div class="macro-row"><div><div class="mr-day">Recovery routines</div><div class="mr-sub">${rec.length ? 'Last ' + shortDate(rec.map(x => x.date).sort().pop()) : 'None yet'}</div></div><div class="mr-kcal">${rec.length}</div></div><div class="macro-row"><div><div class="mr-day">Full rest days</div><div class="mr-sub">${rest.length ? rest.slice(-4).reverse().map(shortDate).join(', ') : 'None yet'}</div></div><div class="mr-kcal">${rest.length}</div></div><details class="plan-list" style="margin:0"><summary>Full recovery history</summary>${rec.map(x => [x.date, x.title]).concat(rest.map(d => [d, 'Full rest'])).sort((a,b) => a[0] < b[0] ? 1 : -1).slice(0,120).map(x => `<div><span>${esc(x[1])}</span><b>${shortDate(x[0])}</b></div>`).join('') || '<div><span>Nothing yet</span></div>'}</details></div>
    ${sect('History')}${l.length ? `<div class="hist-card plain">${l.slice().reverse().slice(0,60).map(c => { const b = []; if(c.speed) b.push(YC.r1(mi2(c.speed)) + ' ' + spdUnit()); if(c.incline !== null && c.incline !== undefined && c.incline !== '') b.push(c.incline + '% incline'); if(c.dist) b.push(Math.round(mi2(c.dist)*100)/100 + ' ' + distUnit() + (c.calc ? ' (from speed)' : '')); if(c.hr) b.push(c.hr + ' bpm'); if(c.rpe) b.push('effort ' + c.rpe); if(c.notes) b.push(c.notes); return `<div class="cardio-row"><div class="cr-left"><div class="cr-type">${esc(c.type||'Cardio')}<span class="cr-date">${shortDate(c.date)}</span></div><div class="cr-detail">${esc(b.join(' · ')) || '&nbsp;'}</div></div><div class="cr-mins">${c.mins}<small>min</small></div><button class="cr-del" aria-label="Delete" onclick="delCardio('${c.id}')">×</button></div>`; }).join('')}</div>` : '<div class="hist-empty">Nothing logged yet.</div>'}<div style="height:40px"></div>`);
}
function cdRead(){ cd.mins = numVal('cdMins'); cd.speed = numVal('cdSpeed'); if($('cdInc')) cd.inc = numVal('cdInc'); cd.dist = numVal('cdDist'); cd.hr = numVal('cdHr'); cd.rpe = numVal('cdRpe'); cd.notes = val('cdNotes'); }
function cdIn(){ cdRead(); $('cdHint').innerHTML = cdHint(); }
function cdHint(){
  if(ON_FOOT.indexOf(cd.type) === -1) return 'Only minutes are needed. Add a distance if the machine shows one. The app will not make one up.';
  if(!(cd.speed > 0) || !(cd.mins > 0)) return 'Only minutes are needed. Distance fills itself in from speed and time.';
  const p = 60/cd.speed; return `About <b>${Math.round(cd.speed*cd.mins/60*100)/100} ${distUnit()}</b> at ${Math.floor(p)}:${String(Math.floor((p%1)*60)).padStart(2,'0')} per ${distUnit()}`;
}
function saveCardio(){
  cdRead(); if(!(cd.mins > 0)) return toast('Add the minutes','that is the one required field','peak');
  const mph = v => v === null || v === undefined ? null : unit() === 'kg' ? v / YC.KM_PER_MI : v, id = newId('c'), c = { id, date:today(), at:Date.now(), type:cd.type, mins:Math.round(cd.mins*10)/10, speed:mph(cd.speed), incline:cd.type === 'Treadmill' && cd.inc !== undefined ? cd.inc : null, dist:mph(cd.dist) };
  if(c.dist === null && c.speed && ON_FOOT.indexOf(cd.type) !== -1){ c.dist = c.speed * c.mins / 60; c.calc = true; }
  if(cd.hr > 0) c.hr = Math.round(cd.hr); if(cd.rpe > 0) c.rpe = Math.min(10, cd.rpe); if(cd.notes) c.notes = cd.notes;
  S.cardio[id] = c; dayObj().cardio = true; S.ledger['cardio:' + id] = { d:c.date, l:c.type + ' ' + c.mins + ' min', p:pts('cardio'), v:2, k:'cardio' };
  cd = { type:cd.type }; save(); render(); toast('Cardio logged', c.mins + ' minutes in the book','green');
}
function delCardio(id){ const c = S.cardio[id]; if(!c) return; delete S.cardio[id]; delete S.ledger['cardio:' + id]; if(!Object.values(S.cardio).some(x => x.date === c.date) && S.daily[c.date]) delete S.daily[c.date].cardio; save(); render(); toast('Entry removed','','peak'); }

/* ============ FOOD ============ */
const PHASES = ['Strength focus / recomposition','Recomposition','Strength focus','Maintenance','Cut','Lean bulk','Custom'];
function bar(v, t, col){ return `<div class="nb"><i style="width:${t ? Math.min(100, (v||0)/t*100) : 0}%;background:${col}"></i></div>`; }
function leftTxt(v, t, u){ if(!t) return ''; const d = t - (v || 0); return d >= 0 ? fmt(d) + u + ' left' : fmt(-d) + u + ' over'; }
function nutritionCard(){
  const m = S.macros[today()] || {}, t = targetOn(today());
  return `<button class="nut" onclick="go('macros')"><div class="pg-top"><span>Food today</span><span class="pg-go">${m.est ? 'estimate · ' : ''}Log →</span></div>
    <div class="nut-row"><span>Calories</span><b>${m.kcal ? fmt(m.kcal) : '—'}</b><small>${t.kcal ? 'of ' + fmt(t.kcal) + (m.kcal ? ' · ' + leftTxt(m.kcal, t.kcal, '') : '') : ''}</small></div>${bar(m.kcal, t.kcal, 'var(--win)')}
    <div class="nut-row"><span>Protein</span><b>${m.protein ? m.protein + 'g' : '—'}</b><small>${t.protein ? 'of ' + t.protein + 'g' + (m.protein ? ' · ' + leftTxt(m.protein, t.protein, 'g') : '') : ''}</small></div>${bar(m.protein, t.protein, 'var(--hold)')}</button>`;
}
function renderMacros(){
  const d = VP.date || today(), m = S.macros[d] || {}, t = targetOn(d), a = macroAvg(7), F = (id,l,v) => `<label class="field"><span>${l}</span><input class="modal-inp sm" id="${id}" inputmode="numeric" type="number" min="0" value="${v === null || v === undefined ? '' : v}"></label>`;
  const av = (x, tg, u) => x.avg === null ? '—' : fmt(x.avg) + u, days = Object.keys(S.macros).sort().reverse(), wk = []; for(let i = 6; i >= 0; i--) wk.push(dayStr(i));
  const cmp = (x, tg, u) => x.avg === null || !tg ? '' : (Math.abs(x.avg - tg) < 0.5 ? 'on target' : fmt(Math.abs(x.avg - tg)) + u + (x.avg > tg ? ' above' : ' below') + ' target');
  paint(`${head('Food')}<div class="stitle">Food</div>
    <div class="set-card"><div class="ci-label">${d === today() ? 'Today' : longDate(d)}</div>
      <div class="field-row">${F('mcKcal','Calories',m.kcal)}${F('mcPro','Protein (g)',m.protein)}</div><div class="field-row">${F('mcCarb','Carbs (g)',m.carbs)}${F('mcFat','Fat (g)',m.fat)}</div>
      <button class="sw-row" onclick="this.querySelector('.sw').classList.toggle('on')"><span>This is an estimate</span><i class="sw ${m.est?'on':''}" id="mcEst"></i></button>
      <button class="btn-primary" style="margin-top:10px" onclick="saveMacros('${d}')">Save</button><div class="set-note">Leave anything you do not know blank. Blank stays blank, it never becomes zero.</div></div>
    <button class="sub-btn" onclick="openMacroImport()">Paste an export from your food chat →</button>
    ${sect('Last 7 days')}<div class="set-card"><div class="wk">${wk.map(x => { const k = (S.macros[x]||{}).kcal, tg = targetOn(x).kcal || 2500; return `<button onclick="VP={date:'${x}'};render()"><div class="wk-b"><i style="height:${k ? Math.min(100, k/(tg*1.3)*100) : 0}%"></i></div><small>${new Date(x+'T12:00:00').toLocaleDateString('en-US',{weekday:'narrow'})}</small></button>`; }).join('')}</div>
      <button class="macro-row as-row" onclick="inspectFood('kcal')"><div><div class="mr-day">Average calories</div><div class="mr-sub">${a.kcal.n} of 7 days recorded${cmp(a.kcal,t.kcal,'') ? ' · ' + cmp(a.kcal,t.kcal,'') : ''}</div></div><div class="mr-kcal"><span class="num-link">${av(a.kcal,t.kcal,'')}</span></div></button>
      <button class="macro-row as-row" onclick="inspectFood('protein')"><div><div class="mr-day">Average protein</div><div class="mr-sub">${a.protein.n} of 7 days recorded${cmp(a.protein,t.protein,'g') ? ' · ' + cmp(a.protein,t.protein,'g') : ''}</div></div><div class="mr-kcal"><span class="num-link">${av(a.protein,t.protein,'g')}</span></div></button></div>
    ${sect('Targets and phase')}<div class="set-card"><select class="sel" id="tgPh">${PHASES.map(p => `<option ${p===t.phase?'selected':''}>${p}</option>`).join('')}</select>
      <div class="field-row">${F('tgK','Calories',t.kcal)}${F('tgP','Protein (g)',t.protein)}</div><div class="field-row">${F('tgC','Carbs (optional)',t.carbs)}${F('tgF','Fat (optional)',t.fat)}</div>
      <button class="modal-btn cancel wide" onclick="saveTargets()">Save targets from today</button><div class="set-note">Coaching targets, not a measurement of what you burn. The phase is only a label: it never changes the numbers. Older days keep the target they had then.${Object.keys(S.targets).length > 1 ? '<br>Earlier: ' + Object.keys(S.targets).sort().slice(0,-1).slice(-4).map(k => shortDate(k) + ' ' + (S.targets[k].kcal||'—') + ' kcal, ' + (S.targets[k].protein||'—') + 'g').join(' · ') : ''}</div></div>
    ${days.length ? sect('Log') + `<div class="hist-card plain">${days.slice(0,30).map(x => { const e = S.macros[x], b = [e.protein && e.protein+'g P', e.carbs && e.carbs+'g C', e.fat && e.fat+'g F', e.est && 'estimate'].filter(Boolean); return `<button class="macro-row as-row ${x===today()?'today':''}" onclick="VP={date:'${x}'};render();window.scrollTo(0,0)"><div><div class="mr-day">${x===today()?'Today':longDate(x).replace(/, \d{4}/,'')}</div><div class="mr-sub">${b.join(' · ') || 'calories only'}</div></div><div class="mr-kcal">${e.kcal ? fmt(e.kcal) : '—'}<small>kcal</small></div></button>`; }).join('')}</div>` : ''}<div style="height:40px"></div>`);
}
function inspectFood(k){ const u = k === 'kcal' ? ' kcal' : ' g', a = macroAvg(7)[k], r = []; for(let i = 0; i < 7; i++){ const d = dayStr(i), v = (S.macros[d] || {})[k]; r.push(`<div class="in-row ${v ? '' : 'off'}"><span>${longDate(d).replace(/, \d{4}/,'')}</span><b>${v ? fmt(v) + u : 'not recorded, left out'}</b></div>`); }
  modal(`<div class="modal-title">7-day average</div><div class="modal-sub">Recorded days added up, divided by the number of recorded days. A blank day is never counted as zero.</div>${r.join('')}<div class="in-row tot"><span>Average of ${a.n} day${a.n===1?'':'s'}</span><b>${a.avg === null ? '—' : fmt(a.avg) + u}</b></div>${closeBtn()}`); }
function inspectBW(date){ const l = bwList().filter(x => x.date <= date && x.date > addDays(date,-7)), a = bwAvg(date); modal(`<div class="modal-title">7-day average</div><div class="modal-sub">Every weigh-in from ${shortDate(addDays(date,-6))} to ${shortDate(date)}, added up and divided by how many there were.</div>${l.map(x => `<div class="in-row"><span>${longDate(x.date)}${x.u !== unit() ? `<small>typed as ${x.w} ${x.u}</small>` : ''}</span><b>${YC.showSetW(x, unit())} ${unit()}</b></div>`).join('')}<div class="in-row tot"><span>Average of ${a.n}</span><b>${wTxt(a.avg)}</b></div>${closeBtn()}`); }
function saveMacros(d){
  const f = id => { const v = numVal(id); return v !== null && v > 0 ? Math.round(v) : null; }, e = { kcal:f('mcKcal'), protein:f('mcPro'), carbs:f('mcCarb'), fat:f('mcFat') };
  if($('mcEst').classList.contains('on')) e.est = true;
  if(e.kcal === null && e.protein === null && e.carbs === null && e.fat === null) delete S.macros[d]; else S.macros[d] = e; save(); render(); toast('Saved','','green');
}
function saveTargets(){ const f = id => { const v = numVal(id); return v !== null && v > 0 ? Math.round(v) : null; }; S.targets[today()] = { kcal:f('tgK'), protein:f('tgP'), carbs:f('tgC'), fat:f('tgF'), phase:val('tgPh') }; S.set.phase = val('tgPh'); save(); render(); toast('Targets saved','from today on','green'); }

/* ---------- paste import ---------- */
let mp = { text:'', out:null };
function realDate(y,m,d){ const x = new Date(Date.UTC(y, m-1, d)); return x.getUTCFullYear() === y && x.getUTCMonth() === m-1 && x.getUTCDate() === d; }
/* Labels win over position. Without labels: calories | protein, or calories | protein | carbs | fat. */
function parseMacroPaste(text){
  const rows = [], skipped = [];
  String(text || '').split(/\r?\n/).forEach(line => {
    const raw = line.trim(); if(!raw || /^```/.test(raw) || /^yvy[-\s]?macros/i.test(raw) || /^[|\s:+\-=_]+$/.test(raw)) return;
    const dm = raw.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if(!dm || !realDate(+dm[1],+dm[2],+dm[3])){ skipped.push(raw); return; }
    const date = dm[1] + '-' + dm[2].padStart(2,'0') + '-' + dm[3].padStart(2,'0'), rest = raw.slice(dm.index + dm[0].length).replace(/(\d),(\d{3})\b/g,'$1$2'), g = re => { const m = rest.match(re); return m ? Math.round(parseFloat(m[1])) : null; };
    let kcal = g(/(?:kcal|cal(?:ories)?)\s*[:=]\s*([\d.]+)/i) ?? g(/([\d.]+)\s*(?:kcal|cal(?:ories)?)\b/i), protein = g(/protein\s*[:=]\s*([\d.]+)/i) ?? g(/([\d.]+)\s*g?\s*(?:p\b|protein)/i), carbs = g(/carb\w*\s*[:=]\s*([\d.]+)/i) ?? g(/([\d.]+)\s*g?\s*(?:c\b|carb\w*)/i), fat = g(/fat\s*[:=]\s*([\d.]+)/i) ?? g(/([\d.]+)\s*g?\s*(?:f\b|fat)/i);
    if(kcal === null && protein === null && carbs === null && fat === null){ const n = (rest.match(/\d[\d.]*/g) || []).map(x => Math.round(parseFloat(x))); if(n.length === 2 || n.length === 4){ kcal = n[0]; protein = n[1]; if(n.length === 4){ carbs = n[2]; fat = n[3]; } } else { skipped.push(raw); return; } }
    const z = v => v === null || isNaN(v) || v <= 0 ? null : v, r = { date, kcal:z(kcal), protein:z(protein), carbs:z(carbs), fat:z(fat) };
    if(r.kcal === null && r.protein === null && r.carbs === null && r.fat === null){ skipped.push(raw); return; }
    if(r.kcal > 15000 || r.protein > 1000){ skipped.push(raw + '   (numbers look wrong)'); return; }
    if(/\best/i.test(rest)) r.est = true; rows.push(r);
  });
  const by = {}, dupes = []; rows.forEach(r => { if(by[r.date]) dupes.push(r.date); by[r.date] = r; });
  const out = Object.keys(by).sort().map(d => by[d]); out.forEach(r => { const c = S.macros[r.date]; r.replaces = c ? (c.kcal || 0) : null; r.future = r.date > today(); });
  return { rows:out, skipped, dupes:[...new Set(dupes)] };
}
function openMacroImport(){ mp = { text:'', out:null }; go('macroImport'); }
function renderMacroImport(){
  const p = mp.out;
  paint(`${head('Import Food')}<div class="stitle">Paste from your food chat</div>${!p ? `<div class="set-card"><div class="set-note" style="margin:0 0 11px">One line per day. You see exactly what it read before anything saves.</div>
      <textarea class="modal-inp paste-box" id="mpBox" spellcheck="false" placeholder="YVY-MACROS v1&#10;YYYY-MM-DD | kcal | P">${esc(mp.text)}</textarea><button class="btn-primary" onclick="mp.text=val('mpBox');mp.out=parseMacroPaste(mp.text);render()">Read it</button></div>
      ${sect('Both of these work')}<div class="set-card"><div class="fmt-sample">2026-12-25 | 2500 | 200\n2026-12-25 | 2500 kcal | 200 P | 250 C | 70 F</div><div class="set-note">Anything missing stays missing. Lines it cannot read are shown back to you.</div></div>`
    : `<div class="sum-stats"><div class="sum-stat"><div class="sum-num">${p.rows.length}</div><div class="sum-lbl">Days read</div></div><div class="sum-stat"><div class="sum-num">${p.rows.filter(r => r.replaces !== null).length}</div><div class="sum-lbl">Overwrites</div></div><div class="sum-stat"><div class="sum-num">${p.skipped.length}</div><div class="sum-lbl">Skipped</div></div></div>
      ${p.rows.length ? `<div class="hist-card plain">${p.rows.map(r => `<div class="macro-row"><div><div class="mr-day">${longDate(r.date).replace(/, \d{4}/,'')} ${r.replaces !== null ? `<span class="imp-tag replace">replaces ${r.replaces ? fmt(r.replaces) : 'entry'}</span>` : '<span class="imp-tag new">new</span>'}${r.future?'<span class="imp-tag future">future</span>':''}</div><div class="mr-sub">${[r.protein && r.protein+'g P', r.carbs && r.carbs+'g C', r.fat && r.fat+'g F'].filter(Boolean).join(' · ') || 'calories only'}</div></div><div class="mr-kcal">${r.kcal === null ? '—' : fmt(r.kcal)}<small>kcal</small></div></div>`).join('')}</div>` : '<div class="hist-empty">Nothing readable in that paste.</div>'}
      ${p.dupes.length ? `<div class="diag-warn">Listed more than once: ${p.dupes.map(shortDate).join(', ')}. The last line for each day is the one kept.</div>` : ''}${p.skipped.length ? sect('Lines it skipped') + `<div class="set-card"><div class="skip-list">${p.skipped.slice(0,20).map(s => `<div>${esc(s)}</div>`).join('')}</div></div>` : ''}
      ${p.rows.length ? `<button class="btn-primary" style="margin-top:14px" onclick="commitMacros()">Import ${p.rows.length} day${p.rows.length===1?'':'s'}</button>` : ''}<button class="mini-link" onclick="mp.out=null;render()">Paste something else</button>`}<div style="height:40px"></div>`);
}
function commitMacros(){ const n = mp.out.rows.length; mp.out.rows.forEach(r => { S.macros[r.date] = { kcal:r.kcal, protein:r.protein, carbs:r.carbs, fat:r.fat }; if(r.est) S.macros[r.date].est = true; }); save(); mp = { text:'', out:null }; goBack(); toast('Imported ' + n + ' day' + (n===1?'':'s'),'','green'); }

/* ============ BODY ============ */
function bwStrip(){
  const l = bwList(), last = l[l.length-1], a = last ? bwAvg(last.date) : null, first = l[0], d = last && l.length > 1 ? last.kg - first.kg : 0;
  return `<div class="bw-strip"><div onclick="go('body')" style="flex:1"><div class="bw-label">Bodyweight${last ? ' · ' + shortDate(last.date) : ''}</div><div class="bw-val">${last ? YC.showSetW(last, unit()) : '—'} <small>${unit()}</small></div></div>
    <div style="text-align:right" onclick="go('body')"><div class="bw-trend ${d < -.05 ? 'down' : d > .05 ? 'up' : 'flat'}">${l.length > 1 ? (d < 0 ? '▼ ' : '▲ ') + YC.showW(Math.abs(d), unit()) + ' ' + unit() + ' since ' + shortDate(first.date) : 'Tap for the graph'}</div>${a && a.n > 1 ? `<div class="bw-label" style="margin-top:4px">7-day avg ${YC.showW(a.avg, unit())}</div>` : ''}</div>
    <button class="modal-btn save" style="flex:0;margin-left:14px;padding:11px 16px;font-size:14px" onclick="event.stopPropagation();logBW()">Log +</button></div>`;
}
function logBW(d){
  modal(`<div class="modal-title">Log bodyweight</div><input class="modal-inp" id="bwInput" inputmode="decimal" type="number" step="any" placeholder="${unit()}"><label class="field"><span>Date</span><input class="modal-inp sm" id="bwDate" type="date" max="${today()}" value="${d || today()}"></label><div class="modal-row"><button class="modal-btn cancel" onclick="closeModal()">Cancel</button><button class="modal-btn save" onclick="saveBW()">Save</button></div>`);
  setTimeout(() => { const i = $('bwInput'); if(i) i.focus(); }, 50);
}
function saveBW(){ const v = numVal('bwInput'), d = val('bwDate') || today(), kg = YC.toKg(v, unit()); if(v === null || kg < 25 || kg > 400){ toast('That does not look right','check the number','peak'); return; } S.bw[d] = { w:v, u:unit() }; save(); closeModal(); render(); }

const MEAS = { waist:'Waist', chest:'Chest', shoulders:'Shoulders', arm:'Arm', thigh:'Thigh', hips:'Hips', calf:'Calf', neck:'Neck' };
function renderBody(){
  const tab = VP.tab || 'bw';
  paint(`${head('Body')}<div class="stitle">Body</div><div class="tabs">${[['bw','Weight'],['meas','Measures'],['comp','Composition'],['ph','Photos']].map(t => `<button class="${tab===t[0]?'on':''}" onclick="VP={tab:'${t[0]}'};render()">${t[1]}</button>`).join('')}</div>${{ bw:bodyWeight, meas:bodyMeas, comp:bodyComp, ph:bodyPhotos }[tab]()}<div style="height:40px"></div>`);
  if(tab === 'ph') loadPhotos();
}
function bodyWeight(){
  const l = bwList(); if(!l.length) return `<div class="hist-empty">No weigh-ins yet.</div><button class="btn-primary" onclick="logBW()">Log today +</button>`;
  const last = l[l.length-1], a = bwAvg(last.date), mo = bwAvg(addDays(last.date,-28)), conv = kg => YC.fromKg(kg, unit()), avg = l.map(x => ({ x:x.date, y:conv(bwAvg(x.date).avg) }));
  return `<div class="graph-card"><div class="graph-stats"><div class="gstat"><div class="gstat-num">${YC.showSetW(last, unit())}</div><div class="gstat-lbl">${shortDate(last.date)}, ${unit()}</div></div><div class="gstat" onclick="inspectBW('${last.date}')"><div class="gstat-num num-link" style="display:inline-block">${YC.showW(a.avg, unit())}</div><div class="gstat-lbl">7-day avg (${a.n} reading${a.n===1?'':'s'})</div></div><div class="gstat"><div class="gstat-num">${mo.avg === null ? '—' : (a.avg - mo.avg > 0 ? '+' : '') + YC.r1(conv(a.avg) - conv(mo.avg))}</div><div class="gstat-lbl">Avg vs 4 weeks ago</div></div></div>${chart(l.map(x => ({ x:x.date, y:conv(x.kg) })), { over:avg, h:170 })}<div class="set-note">Faint: each weigh-in. Bold: average of the readings in the 7 days before it.</div></div>
    <button class="btn-primary" onclick="logBW()">Log weight +</button>${sect('All entries')}<div class="graph-card" style="padding:6px 16px">${l.slice().reverse().slice(0,90).map(e => `<div class="glog-row"><span class="glog-date">${longDate(e.date)}</span><span><span class="glog-val">${YC.showSetW(e, unit())} ${unit()}</span> <button class="cr-del" aria-label="Delete" onclick="delete S.bw['${e.date}'];save();render()">×</button></span></div>`).join('')}</div>`;
}
function bodyMeas(){
  const l = Object.values(S.meas).sort((a,b) => a.date < b.date ? 1 : -1), u = unit() === 'kg' ? 'cm' : 'in', show = (v,vu) => v === undefined ? '' : YC.r1(vu === u ? v : u === 'cm' ? v*2.54 : v/2.54), w = l.filter(x => x.waist !== undefined).reverse();
  return `<div class="set-card"><div class="pt-grid">${Object.keys(MEAS).map(k => `<label class="field"><span>${MEAS[k]} (${u})</span><input class="modal-inp sm" id="ms_${k}" type="number" step="any" inputmode="decimal"></label>`).join('')}</div><button class="btn-primary" onclick="saveMeas('${u}')">Save what you filled in</button></div>
    ${w.length > 1 ? `<div class="graph-card" style="margin-top:14px"><div class="gstat-lbl" style="margin:0 0 10px">Waist, ${u}</div>${chart(w.map(x => ({ x:x.date, y:+show(x.waist,x.u) })))}</div>` : ''}
    ${l.length ? sect('Log') + `<div class="hist-card plain">${l.map(x => `<div class="macro-row"><div><div class="mr-day">${longDate(x.date)}</div><div class="mr-sub">${Object.keys(MEAS).filter(k => x[k] !== undefined).map(k => MEAS[k] + ' ' + show(x[k],x.u)).join(' · ')}</div></div><button class="cr-del" aria-label="Delete" onclick="delete S.meas['${x.id}'];save();render()">×</button></div>`).join('')}</div>` : ''}`;
}
function saveMeas(u){ const o = { id:newId('m'), date:today(), u }; let n = 0; Object.keys(MEAS).forEach(k => { const v = numVal('ms_' + k); if(v > 0){ o[k] = v; n++; } }); if(!n) return toast('Nothing filled in','','peak'); S.meas[o.id] = o; save(); render(); toast('Saved','','green'); }
const COMPF = [['w','Bodyweight',1],['bf','Body fat %'],['smm','Skeletal muscle',1],['fat','Fat mass',1],['ffm','Fat-free mass',1]];
function bodyComp(){
  const l = Object.values(S.comp).sort((a,b) => a.date < b.date ? 1 : -1), K = { m:'measured', e:'device estimate', c:'calculated' };
  return `<div class="set-card"><label class="field"><span>Date</span><input class="modal-inp sm" id="cp_date" type="date" max="${today()}" value="${today()}"></label><div class="pt-grid">${COMPF.map(f => `<label class="field"><span>${f[1]}${f[2] ? ' (' + unit() + ')' : ''}</span><input class="modal-inp sm" id="cp_${f[0]}" type="number" step="any" inputmode="decimal"></label>`).join('')}</div>
      <label class="field"><span>How it was measured</span><select class="sel" id="cp_m"><option>Smart scale</option><option>InBody or similar</option><option>DEXA</option><option>Calipers</option><option>Visual estimate</option><option>Other</option></select></label><label class="field"><span>Note</span><input class="modal-inp sm" id="cp_n" type="text" maxlength="140"></label>
      <button class="btn-primary" onclick="saveComp()">Save</button><div class="set-note">Scales and handheld scanners estimate body fat. Hydration and food move the number, so compare the same device under the same conditions. Strength going up does not prove muscle gain by itself.</div></div>
    ${l.length ? sect('History') + l.map(x => `<div class="hist-card"><div class="hist-head"><div class="hist-day">${longDate(x.date)}</div><button class="cr-del" aria-label="Delete" onclick="delete S.comp['${x.id}'];save();render()">×</button></div>${COMPF.filter(f => x[f[0]] !== undefined).map(f => `<div class="hist-ex"><span class="hist-ex-name">${f[1]} <small style="color:var(--dim)">${K[(x.kind||{})[f[0]]]||''}</small></span><span class="hist-ex-sets">${f[2] ? wTxt(YC.toKg(x[f[0]], x.u)) : x[f[0]] + '%'}</span></div>`).join('')}<div class="set-note">${esc(x.method)}${x.note ? ' · ' + esc(x.note) : ''}</div></div>`).join('') : ''}`;
}
function saveComp(){
  const o = { id:newId('b'), date:val('cp_date') || today(), u:unit(), method:val('cp_m'), kind:{} }; let n = 0; COMPF.forEach(f => { const v = numVal('cp_' + f[0]); if(v > 0){ o[f[0]] = v; o.kind[f[0]] = f[0] === 'w' ? 'm' : 'e'; n++; } }); if(!n) return toast('Nothing filled in','','peak');
  if(o.bf >= 75) return toast('Check body fat','','peak');
  if(o.w && o.bf && !o.fat){ o.fat = Math.round(o.w*o.bf)/100; o.kind.fat = 'c'; } if(o.w && o.fat && !o.ffm){ o.ffm = Math.round((o.w-o.fat)*100)/100; o.kind.ffm = 'c'; }
  if(val('cp_n').trim()) o.note = val('cp_n').trim(); S.comp[o.id] = o; save(); render(); toast('Saved','','green');
}

/* ---------- photos: this phone first, then your own server ---------- */
let pdb = null;
function photoDB(){ return pdb || (pdb = new Promise((ok, no) => { const r = indexedDB.open('yvy_photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => { pdb = null; no(r.error); }; })); }
function pdo(mode, f){ return photoDB().then(db => new Promise((ok, no) => { const t = db.transaction('p', mode), q = f(t.objectStore('p')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); })); }
function bodyPhotos(){
  const l = Object.values(S.photos).sort((a,b) => a.date < b.date ? 1 : -1);
  return `<div class="set-card"><button class="btn-primary" onclick="pickPhoto()">Add a photo +</button><div class="set-note">Private. Kept on this phone and behind your passcode on your own server. Never in an export, a backup file or a share card.</div></div><div class="ph-grid">${l.map(p => `<div class="ph" id="ph-${p.id}"><div class="ph-img"></div><small>${shortDate(p.date)}${p.up ? '' : ' · on phone'}</small><button class="cr-del" aria-label="Delete" onclick="delPhoto('${p.id}')">×</button></div>`).join('')}</div>`;
}
function pickPhoto(){ const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => { if(i.files[0]) addPhoto(i.files[0]); }; i.click(); }
async function addPhoto(file){
  try{
    const bm = await createImageBitmap(file, { imageOrientation:'from-image' }), k = Math.min(1, 1400/Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.round(bm.width*k); c.height = Math.round(bm.height*k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)), id = newId('ph'); await pdo('readwrite', s => s.put(b, id)); S.photos[id] = { id, date:today() }; save(); render(); toast('Photo saved','','green'); upPhotos();
  }catch(e){ toast('Could not save that photo','','peak'); }
}
async function upPhotos(){ if(!pass || offlineMode) return; for(const p of Object.values(S.photos).filter(p => !p.up)){ try{ const b = await pdo('readonly', s => s.get(p.id)); if(!b) continue; const r = await fetch(PHOTO_API + '?id=' + p.id, { method:'PUT', headers:{ 'x-yvy-pass':pass }, body:b }); if(r.ok && S.photos[p.id]){ S.photos[p.id] = Object.assign({}, S.photos[p.id], { up:true }); save(); } }catch(e){ return; } } }
async function loadPhotos(){ upPhotos(); for(const p of Object.values(S.photos)){ try{ let b = await pdo('readonly', s => s.get(p.id)); if(!b && pass){ const r = await fetch(PHOTO_API + '?id=' + p.id, { headers:{ 'x-yvy-pass':pass } }); if(r.ok){ b = await r.blob(); await pdo('readwrite', s => s.put(b, p.id)); } } const el = document.querySelector('#ph-' + p.id + ' .ph-img'); if(el && b) el.style.backgroundImage = 'url(' + URL.createObjectURL(b) + ')'; }catch(e){} } }
function delPhoto(id){ modal(`<div class="modal-title">Delete this photo?</div><div class="modal-sub">It is removed from this phone and your server for good.</div><button class="modal-btn cancel wide" onclick="delete S.photos['${id}'];save();closeModal();render();pdo('readwrite',s=>s.delete('${id}')).catch(()=>{});if(pass)fetch(PHOTO_API+'?id=${id}',{method:'DELETE',headers:{'x-yvy-pass':pass}}).catch(()=>{})">Delete</button>${closeBtn('Keep it')}`); }

/* ============ TRENDS ============ */
function renderCompare(){
  const n = VP.n || 90, from = n === 9999 ? null : dayStr(n), lifts = VP.lifts || ['BB_FLAT_BENCH','BB_BACK_SQUAT'], cut = l => from ? l.filter(p => p.x >= from) : l, u = unit();
  const L = id => perfs(id).filter(p => !p.seed && p.date).map(p => { const v = Math.max(0, ...p.sets.filter(YC.isClean).map(s => YC.e1rm(YC.setKg(s), YC.reps(s)) || 0)); return v ? { x:p.date, y:YC.fromKg(v,u), sid:p.sid } : null; }).filter(Boolean);
  const series = [['Bodyweight, 7-day average (' + u + ')', bwList().map(x => ({ x:x.date, y:YC.fromKg(bwAvg(x.date).avg,u) })), 'var(--win)']].concat(lifts.map((id,i) => [exName(id) + ', estimated 1RM (' + u + ')', L(id), i ? 'var(--hold)' : 'var(--peak)']));
  const f = k => Object.keys(S.macros).sort().filter(d => S.macros[d][k]).map(d => ({ x:d, y:S.macros[d][k], t:targetOn(d)[k] })), wk = {}; sessList().filter(s => s.date && s.done).forEach(s => { const m = addDays(s.date, -((new Date(s.date+'T12:00:00').getDay()+6)%7)); wk[m] = (wk[m] || 0) + 1; });
  const wl = []; const ks = Object.keys(wk).sort(); if(ks.length) for(let d = ks[0]; d <= today(); d = addDays(d,7)) wl.push({ x:d, y:wk[d] || 0 });
  series.push(['Protein logged per day (g)', f('protein'), '#5ac8fa', targetOn(today()).protein], ['Calories logged per day', f('kcal'), '#5ac8fa', targetOn(today()).kcal], ['Lifting sessions per calendar week', wl, 'var(--win)']);
  const on = Object.values(S.macros).length, all = series.map(s => cut(s[1])).filter(l => l.length), lo = from || (all.length ? all.map(l => l[0].x).sort()[0] : today());
  paint(`${head('Trends')}<div class="stitle">Trends</div><div class="chip-row">${[[30,'30 days'],[90,'90 days'],[180,'6 months'],[9999,'All']].map(x => `<button class="chip ${n===x[0]?'sel':''}" onclick="VP.n=${x[0]};render()">${x[1]}</button>`).join('')}</div>
    <div class="field-row">${lifts.map((id,i) => `<select class="sel" onchange="VP.lifts=['${lifts[0]}','${lifts[1]}'];VP.lifts[${i}]=this.value;render()">${allExercises().map(ex).filter(e => YC.hasTonnage(e) && (e.id===id || perfs(e.id).some(p => !p.seed))).map(e => `<option value="${e.id}" ${e.id===id?'selected':''}>${esc(e.name)}</option>`).join('')}</select>`).join('')}</div>
    ${series.map(s => { const d = cut(s[1]); return `<div class="graph-card"><div class="gstat-lbl" style="margin:0 0 10px">${esc(s[0])}</div>${chart(d, { from:lo, to:today(), color:s[2], h:92, line:d.length ? s[3] : null })}</div>`; }).join('')}
    <div class="set-note">Every chart shares the same dates, so you can read straight down. Dashed lines are today's targets. Two lines moving together does not mean one caused the other.${on ? '' : ' No food logged yet.'}</div><div style="height:40px"></div>`);
}

/* ============ HISTORY ============ */
function renderHistory(){
  const l = sessList().slice().reverse(), n = VP.show || 30;
  paint(`${head('Workout Log')}<div class="stitle">History</div><button class="sub-btn" style="margin-bottom:16px" onclick="openExport()">Export for your coach →</button>
    ${l.length ? l.slice(0,n).map(s => { const ids = orderOf(s).filter(id => (s.logged[id]||[]).length); let v = 0, any = false; ids.forEach(id => { const x = YC.exVol(s.logged[id], ex(id)); if(x.vol !== null){ v += x.vol; any = true; } }); const p = new Set(prsIn(s.id).filter(r => !r.moreSets).map(r => r.ex)).size;
      return `<button class="hist-card as-btn" onclick="go('workout',{sid:'${s.id}'})"><div class="hist-head"><div class="hist-day">${esc(sessTitle(s))}${s.done ? '' : ' <span style="color:var(--warn)">unfinished</span>'}</div><div class="hist-when">${s.date ? longDate(s.date) : 'no date'}</div></div><div class="hist-sub">${[any ? volTxt(v) : '', s.startedAt && s.finishedAt ? fmtMinutes(s.finishedAt-s.startedAt) : '', p ? p + ' lift' + (p===1?'':'s') + ' with a record' : '', s.deload ? 'deload' : '', ...contextFlags(s)].filter(Boolean).join(' · ')}</div>
      ${ids.slice(0,4).map(id => `<div class="hist-ex"><span class="hist-ex-name">${esc(exName(id))}</span><span class="hist-ex-sets">${s.logged[id].filter(YC.isWorking).map(x => miniSet(x, ex(id))).join(', ')}</span></div>`).join('')}${ids.length > 4 ? `<div class="hist-sub" style="margin:8px 0 0">and ${ids.length-4} more</div>` : ''}</button>`; }).join('') + (l.length > n ? `<button class="sub-btn" onclick="VP.show=${n+30};render()">Show more</button>` : '') : '<div class="hist-empty">No sessions logged yet.<br>Finish a workout and it shows up here.</div>'}<div style="height:40px"></div>`);
}
const CI_TXT = { difficulty:{ easy:'Easy', moderate:'Moderate', hard:'Hard', max:'Maximum' }, performance:{ stronger:'Stronger than expected', expected:'As expected', weaker:'Weaker than expected' }, feeling:{ good:'Good', exhausted:'Exhausted', pain:'Unusual pain or discomfort' } };
function renderWorkout(){
  const s = S.sessions[VP.sid]; if(!s) return goBack(); const L = S.ledger['sess:' + s.id], pr = prsIn(s.id), c = s.checkin || {}, ids = orderOf(s).filter(id => (s.logged[id]||[]).length), pain = Object.values(S.pain).filter(p => p.sid === s.id);
  const ci = [c.energy && 'Energy ' + c.energy + '/5', c.difficulty && CI_TXT.difficulty[c.difficulty], c.performance && CI_TXT.performance[c.performance], c.feeling && 'Felt: ' + CI_TXT.feeling[c.feeling].toLowerCase(), s.pump && 'Pump ' + s.pump + '/10', ...contextFlags(s)].filter(Boolean);
  paint(`${head(longDate(s.date))}<div class="stitle">${esc(sessTitle(s))}</div>
    <div class="set-note" style="margin:-8px 2px 12px">${[PROGRAMS[s.prog] ? PROGRAMS[s.prog].short.replace(' v1','') + ' ' + s.pv : s.prog, s.startedAt ? 'started ' + fmtTimeOfDay(s.startedAt) : '', s.startedAt && s.finishedAt ? fmtMinutes(s.finishedAt-s.startedAt) : '', s.deload ? 'deload' : ''].filter(Boolean).join(' · ')}${ci.length ? '<br>' + esc(ci.join(' · ')) : ''}</div>
    ${pain.map(p => `<div class="diag-warn">Pain${p.ex ? ' on ' + esc(exName(p.ex)) : ''}: ${[p.area, p.sev && p.sev + '/10', p.when, p.act, p.note].filter(Boolean).map(esc).join(' · ') || 'no detail'}</div>`).join('')}
    ${ids.map(id => { const e = ex(id), rx = (s.rx||{})[id], r = pr.filter(p => p.ex === rid(id) && !p.moreSets), v = YC.exVol(s.logged[id], e); return `<div class="hist-card"><div class="hist-head"><button class="hist-day lk" onclick="go('lift',{id:'${id}'})">${esc(e.name)}</button><div class="hist-when">${rx ? rx.sets + ' × ' + esc(rx.reps||'—') : 'extra'}</div></div>
      ${s.logged[id].map((x,i) => `<div class="hist-ex"><span class="hist-ex-name">${i+1}. ${YC.typeOf(x)==='work' ? '' : YC.TYPES[YC.typeOf(x)] + ' '}${x.rir !== undefined ? 'RIR ' + (x.rir===4?'4+':x.rir) + ' ' : ''}${x.tech ? YC.TECH[x.tech] : ''}</span><span class="hist-ex-sets">${esc(setTxt(x,e))}${x.r2 !== undefined ? ' / ' + x.r2 : ''}</span></div>`).join('')}
      <div class="hist-foot"><span>${s.rir && s.rir[id] !== undefined ? 'Last set RIR ' + (s.rir[id]===4?'4+':s.rir[id]) : ''}</span>${v.vol !== null ? `<button class="num-link" onclick="inspectVol('${s.id}','${id}')">${volTxt(v.vol)}</button>` : ''}</div>${r.length ? `<button class="hist-pr" onclick="shareCard('${s.id}','${id}')">★ ${[...new Set(r.map(p => p.label))].join(' · ')} <span>share →</span></button>` : ''}</div>`; }).join('')}
    ${L ? sect('Points: ' + fmt(L.p)) + `<div class="set-card">${L.parts ? L.parts.map(p => `<div class="in-row"><span>${esc(p[0])}</span><b>+${p[1]}</b></div>`).join('') : '<div class="set-note" style="margin:0">Earned under the old v1 rules and kept as they were.</div>'}</div>` : ''}
    <button class="sub-btn" onclick="editSaved['${s.id}']=false;go('session',{sid:'${s.id}'})">${s.done ? 'Edit this workout' : 'Carry on with it'}</button><button class="sub-btn" onclick="openExport('one','${s.id}')">Export this session</button><button class="mini-link" onclick="delWorkout('${s.id}')">Delete this workout</button><div style="height:40px"></div>`);
}
function delWorkout(id){ modal(`<div class="modal-title">Delete this workout?</div><div class="modal-sub">It comes out of your records and charts. You can get it back from the data menu under "Recently replaced or deleted".</div><button class="modal-btn cancel wide" onclick="reallyDel('${id}')">Delete</button>${closeBtn('Keep it')}`); }
function reallyDel(id){ const s = S.sessions[id]; toTrash(s, 'Deleted by you'); delete S.sessions[id]; delete S.ledger['sess:' + id]; if(s.date && !Object.values(S.sessions).some(x => x.date === s.date && x.done) && S.daily[s.date]) delete S.daily[s.date].workout; save(); closeModal(); goBack(); }

/* ============ CALENDAR ============ */
let calMonth = null;
function renderCalendar(){
  if(!calMonth){ const n = new Date(); calMonth = { y:n.getFullYear(), m:n.getMonth() }; } const { y, m } = calMonth, first = new Date(y,m,1), dim = new Date(y,m+1,0).getDate(); let g = 0, c = 0, r = 0, cells = ['S','M','T','W','T','F','S'].map(d => `<div class="cal-dow">${d}</div>`).join('') + '<div class="cal-cell empty"></div>'.repeat(first.getDay());
  for(let d = 1; d <= dim; d++){ const ds = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`, a = S.daily[ds] || {}; let cl = a.workout ? 'gym' : a.core ? 'core' : a.cardio ? 'cardioday' : a.travel ? 'travel' : a.rest ? 'rest' : ''; if(a.workout) g++; if(a.cardio) c++; if(a.rest && !a.workout) r++; cells += `<div class="cal-cell ${cl} ${ds===today()?'today':''}"><span>${d}</span><span class="cal-dot"></span></div>`; }
  paint(`${head('Activity Calendar')}<div class="stitle">🔥 ${liveStreak()} day streak</div><div class="cal-card"><div class="cal-head"><button class="cal-nav" onclick="calShift(-1)">‹</button><div class="cal-month">${first.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</div><button class="cal-nav" onclick="calShift(1)">›</button></div><div class="cal-grid">${cells}</div>
    <div class="cal-legend">${[['var(--win)','Lift'],['var(--peak)','Core'],['#5ac8fa','Cardio'],['var(--hold)','Rest']].map(x => `<div class="cal-leg"><span class="cal-leg-dot" style="background:${x[0]}"></span>${x[1]}</div>`).join('')}</div></div>
    <div class="sum-stats"><div class="sum-stat"><div class="sum-num">${g}</div><div class="sum-lbl">Lift days</div></div><div class="sum-stat"><div class="sum-num">${c}</div><div class="sum-lbl">Cardio days</div></div><div class="sum-stat"><div class="sum-num">${r}</div><div class="sum-lbl">Rest days</div></div></div><div class="set-note">Lifting, core, cardio and logged rest all keep the streak.</div>`);
}
function calShift(d){ let m = calMonth.m + d, y = calMonth.y; if(m < 0){ m = 11; y--; } if(m > 11){ m = 0; y++; } calMonth = { y, m }; render(); }
