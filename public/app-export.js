/* ============================================================
   You vs You v4 - coaching export, YVY-WORKOUT v2
   Plain text. Nothing is invented: a line that is missing means it
   was not recorded, never that it was zero.
   ============================================================ */
let EX = { scope:'rot', i:0, sid:null, from:'', to:'' };
function openExport(scope, sid){ EX = { scope:scope || 'rot', i:0, sid:sid || null, from:dayStr(13), to:today() }; go('exportWorkouts'); }

function xSetLine(x, e, s, id, isLast){
  const p = [setTxt(x, e)]; if(e.load === 'db' && x.w > 0) p[0] = p[0].replace(' DBs',' per dumbbell');
  if(e.uni) p[0] += x.r2 !== undefined ? ' / ' + x.r2 + ' other side' : ' each side';
  if(YC.typeOf(x) !== 'work') p.push(YC.TYPES[YC.typeOf(x)]);
  if(x.rir !== undefined && x.rir !== null) p.push('RIR ' + (x.rir === 4 ? '4+' : x.rir));
  else if(isLast && s.rir && s.rir[id] !== undefined) p.push('RIR ' + (s.rir[id] === 4 ? '4+' : s.rir[id]) + ' (final set)');
  if(x.tech) p.push(YC.TECH[x.tech]); return p.join(' | ');
}
function xSession(s){
  const L = [], c = s.checkin || {}, em = emphOf(s), day = PROGRAMS[s.prog] && PROGRAMS[s.prog].days ? s.dayIdx + 1 : null, pain = Object.values(S.pain).filter(p => p.sid === s.id);
  L.push('--- ' + (day ? 'DAY ' + day + ' | ' : '') + sessTitle(s).toUpperCase() + ' ---');
  if(day) L.push('Training emphasis: ' + em.charAt(0).toUpperCase() + em.slice(1)); L.push('Program: ' + (PROGRAMS[s.prog] ? PROGRAMS[s.prog].short.replace(' v1','') : s.prog) + ' ' + s.pv + (s.deload ? ' (deload)' : ''));
  L.push('Session date: ' + (s.date ? longDate(s.date) : 'not recorded')); if(s.startedAt && s.finishedAt) L.push('Duration: ' + Math.round((s.finishedAt - s.startedAt)/60000) + ' min, started ' + fmtTimeOfDay(s.startedAt)); if(!s.done) L.push('Status: not finished');
  L.push('Session ID: ' + s.id);
  const ci = [c.energy && 'Energy ' + c.energy + '/5', c.difficulty && 'Difficulty ' + CI_TXT.difficulty[c.difficulty], c.performance && 'Performance ' + CI_TXT.performance[c.performance], c.feeling && 'Feeling after ' + CI_TXT.feeling[c.feeling], s.pump && 'Pump ' + s.pump + '/10'].filter(Boolean);
  if(ci.length) L.push('Check-in: ' + ci.join(' | ')); if(contextFlags(s).length) L.push('Context: ' + contextFlags(s).join(', ').toUpperCase()); L.push('');
  orderOf(s).forEach(id => {
    const sets = s.logged[id] || []; if(!sets.length) return; const e = ex(id), rx = (s.rx || {})[id], work = sets.filter(YC.isWorking), v = YC.exVol(sets, e), rec = recordsFor(id, s.id), warm = sets.filter(x => YC.typeOf(x) === 'warm');
    L.push(e.name.toUpperCase()); L.push('Exercise ID: ' + rid(id) + ' | weight means: ' + LOADS[e.load]); if(s.names && s.names[id] && s.names[id] !== e.name) L.push('Logged at the time as: ' + s.names[id]); if(s.subs && s.subs[id]) L.push('Substituted for: ' + exName(s.subs[id])); if(variOf(s, id)) L.push('Variation: ' + variOf(s, id));
    L.push(rx ? 'Prescription: ' + rx.sets + ' x ' + (rx.reps || 'not set') + (rx.rir ? ' | target RIR ' + rx.rir : '') + (rx.ver ? ' | prescription ' + rx.ver : '') : 'Not in the plan');
    const h = rx ? slotHistory(id, s.dayId, rx.reps, s.id) : [], pv = h[h.length-1];
    if(pv) L.push('Previous comparable (' + shortDate(pv.date) + (pv.flags.length ? ', ' + pv.flags.join(' and ') : '') + '): ' + pv.sets.filter(YC.isWorking).map(x => setTxt(x, e)).join(', ')); else L.push('Previous comparable: none');
    if(warm.length) L.push('Warm-up: ' + warm.map(x => setTxt(x, e)).join(', ')); L.push('Working sets:');
    const other = sets.filter(x => YC.typeOf(x) !== 'warm'), lastW = work[work.length-1]; other.forEach((x,i) => L.push('  ' + (i+1) + '. ' + xSetLine(x, e, s, id, x === lastW)));
    if(pv && rx){ const cm = YC.compare(sets, pv.sets, rx, e); if(cm.v !== null) L.push('Versus previous: ' + (cm.v > 0 ? 'better, ' : cm.v < 0 ? 'lower, ' : '') + cm.why); }
    const now = perfStats(sets, rx, e), was = pv && now ? perfStats(pv.sets, pv.rx, e, now.kg) : null;
    if(was && was.best && now.best) L.push('Best comparable set: ' + setTxt(was.best, e) + ' previous, ' + setTxt(now.best, e) + ' now');
    if(now && now.kg) L.push('Total reps at ' + wTxt(now.kg) + ': ' + (was ? was.atKg + ' previous, ' : '') + now.atKg + ' now');
    if(now && now.inRange !== null) L.push('Sets in range: ' + now.inRange + ' of ' + now.n + ', at the top of it: ' + now.atTop + ' | average ' + YC.r1(now.avg) + ' reps');
    L.push(v.vol !== null ? 'Exercise volume: ' + volTxt(v.vol) : 'Total reps: ' + YC.sum(work) + ' (no external load volume)');
    const lt = recordsFor(id); if(lt.maxW && e.load !== 'assist') L.push('Lifetime max weight: ' + setTxt(lt.maxW.s, e) + (lt.maxW.est ? ' (old log, reps estimated)' : '') + (lt.e1 ? ' | estimated 1RM ' + wTxt(lt.e1.val) + ' (Epley)' : ''));
    const pr = prsIn(s.id).filter(p => p.ex === rid(id)); if(pr.length) L.push('Records: ' + [...new Set(pr.map(p => p.label + (p.moreSets ? ' (from more sets)' : '')))].join(', '));
    if(rx && s.prog === prog() && isPPL()){ const later = slotHistory(id, s.dayId, rx.reps).pop(); if(later && later.sid === s.id){ const day0 = dayPlan(prog(), s.dayIdx, true), now = day0.ex.find(x => x.id === rid(id) && x.reps === rx.reps); if(now){ const r = recommend(id, now, s.dayId, em); L.push('Next time: ' + r.label + '. ' + r.text); } } }
    const g = setGaps(s, id); if(g.length) L.push('Time between logged sets: ' + g.map(x => fmtClock(x*1000)).join(', ')); 
    pain.filter(p => p.ex && rid(p.ex) === rid(id)).forEach(p => L.push('PAIN REPORTED: ' + xPain(p))); L.push('');
  });
  pain.filter(p => !p.ex).forEach(p => L.push('PAIN REPORTED: ' + xPain(p))); if(c.feeling === 'pain' && !pain.length) L.push('PAIN REPORTED: no detail given'); if(!pain.length && c.feeling !== 'pain') L.push('Pain: ' + (c.feeling ? 'none reported' : 'not asked, check-in left blank'));
  const sk = Object.keys(s.rx || {}).filter(id => !(s.logged[id] || []).length).concat((s.skipped || []).filter(id => !(s.logged[id]||[]).length)); if(s.done && sk.length) L.push('Skipped: ' + [...new Set(sk)].map(exName).join(', '));
  if(L[L.length-1] !== '') L.push(''); return L;
}
function xPain(p){ return [p.area, p.sev && 'severity ' + p.sev + '/10', p.when && p.when + ' training', p.act && ({stopped:'stopped the exercise',modified:'modified it',continued:'carried on'})[p.act], p.note].filter(Boolean).join(' | ') || 'no detail given'; }

function xSummary(ss, from, to, c){
  const L = ['--- ' + (c ? 'ROTATION' : 'PERIOD') + ' SUMMARY ---'], inW = d => d && (!from || d >= from) && (!to || d <= to), mu = doneMuscles(ss), done = ss.reduce((a,s) => a + Object.values(s.logged).reduce((b,l) => b + l.filter(YC.isWorking).length, 0), 0), plan = ss.reduce((a,s) => a + Object.values(Object.assign({}, s.rxOff, s.rx)).reduce((b,r) => b + r.sets, 0), 0);
  L.push('Sessions: ' + ss.filter(s => s.done).length + (c ? ' of 6 lifting days' + (c.complete ? ' (full rotation)' : '') : '')); L.push('Working sets: ' + done + ' done, ' + plan + ' planned in those sessions');
  const names = Object.keys(MUSCLES).filter(m => mu[m]).sort((a,b) => frac(mu[b]) - frac(mu[a]));
  if(names.length){ L.push('', 'Sets by muscle: direct + indirect = combined (indirect counted at ' + cfg('indirect') + ')'); names.forEach(m => L.push('  ' + MUSCLES[m] + ': ' + mu[m].d + ' + ' + mu[m].i + ' = ' + YC.r1(frac(mu[m])) + (c && c.complete ? ' | weekly equivalent ' + YC.r1(YC.weekly(frac(mu[m]))) : ''))); if(mu._uchest) L.push('  Of the direct chest sets, ' + mu._uchest.d + ' were upper-chest focused (already included)');
    if(c && c.complete) L.push('Weekly equivalent = rotation x 7 / 8.' + (c.days > 8 ? ' This rotation actually took ' + c.days + ' days, so the real weekly rate was lower.' : '')); else if(c) L.push('Rotation not complete, so no weekly equivalent is shown.');
    const end = to && to < today() ? to : today(), wk = doneMuscles(sessList().filter(s => s.date && s.date > addDays(end,-7) && s.date <= end)), wn = Object.keys(MUSCLES).filter(m => wk[m]); L.push('Actual 7 days to ' + shortDate(end) + ' (combined): ' + (wn.length ? wn.map(m => MUSCLES[m] + ' ' + YC.r1(frac(wk[m]))).join(', ') : 'no sessions')); }
  const dir = { up:[], level:[], down:[] }; ss.filter(s => !s.deload).forEach(s => Object.keys(s.logged).forEach(id => { const rx = (s.rx||{})[id]; if(!rx || !s.logged[id].length) return; const h = slotHistory(id, s.dayId, rx.reps, s.id), p = h[h.length-1]; if(!p) return; const v = YC.compare(s.logged[id], p.sets, rx, ex(id)).v; if(v !== null) dir[v > 0 ? 'up' : v < 0 ? 'down' : 'level'].push(exName(id) + ' (' + sessTitle(s) + ')'); }));
  if(dir.up.length + dir.level.length + dir.down.length){ L.push('', 'Strength progression against the same slot last time: ' + dir.up.length + ' up, ' + dir.level.length + ' level, ' + dir.down.length + ' down'); if(dir.up.length) L.push('  Up: ' + dir.up.join(', ')); if(dir.down.length) L.push('  Down: ' + dir.down.join(', ')); }
  const itf = rdlInterference(); if(itf.n >= 3) L.push('Romanian deadlift after back extensions: ' + itf.withB.up + ' up, ' + itf.withB.level + ' level, ' + itf.withB.down + ' down');
  const r = rirSpread(ss); if(r.total) L.push('', 'RIR recorded on ' + (r.total - r.none) + ' of ' + r.total + ' working sets' + (r.total > r.none ? ': ' + [0,1,2,3,4].filter(k => r[k]).map(k => r[k] + ' at ' + (k===4?'4+':k)).join(', ') : ''));
  const pr = ss.flatMap(s => prsIn(s.id).filter(p => p.type === 'weight' || p.type === 'reps').map(p => exName(p.ex) + ': ' + p.label.toLowerCase() + ', ' + (p.hit.s ? setTxt(p.hit.s, ex(p.ex)) : '') + (p.old && p.old.s ? ' (was ' + setTxt(p.old.s, ex(p.ex)) + ')' : ''))); if(pr.length){ L.push('', 'Personal records:'); pr.forEach(x => L.push('  ' + x)); }
  const g = Object.values(S.goals).filter(g => !g.archived); if(g.length && cfg('xpGoals')){ L.push('', 'Boss fights:'); g.forEach(x => { const st = goalStatus(x); L.push('  ' + x.title + ' | target ' + goalTarget(x) + ' | ' + (st.done ? 'ACHIEVED ' + shortDate(st.done.date) : 'closest so far ' + (st.best || 'nothing logged'))); }); }
  const sub = ss.flatMap(s => Object.keys(s.subs || {}).filter(k => (s.logged[k]||[]).length).map(k => sessTitle(s) + ': ' + exName(k) + ' for ' + exName(s.subs[k]))), sk = ss.filter(s => s.done).flatMap(s => [...new Set(Object.keys(s.rx||{}).filter(k => !(s.logged[k]||[]).length).concat(s.skipped||[]))].map(k => sessTitle(s) + ': ' + exName(k))); if(sub.length) L.push('', 'Substituted: ' + sub.join('; ')); if(sk.length) L.push('Skipped: ' + sk.join('; '));
  const fl = ss.filter(s => contextFlags(s).length).map(s => sessTitle(s) + ' (' + shortDate(s.date) + ') ' + contextFlags(s).join(' and ')), pn = Object.values(S.pain).filter(p => inW(p.date)); if(fl.length) L.push('', 'Context: ' + fl.join('; ')); if(pn.length){ L.push('Pain reports:'); pn.forEach(p => L.push('  ' + shortDate(p.date) + ' ' + (p.ex ? exName(p.ex) : 'no exercise given') + ': ' + xPain(p))); const rp = [...new Set(pn.filter(p => p.ex && painStatus(p.ex).repeated).map(p => exName(p.ex)))]; if(rp.length) L.push('  Repeated on: ' + rp.join(', ') + '. Weight increases are paused there.'); }
  if(fatigueCheck().flag) L.push('Fatigue flag: ' + fatigueCheck().lifts.map(x => exName(x.id)).join(', ') + ' each down two comparable sessions running');
  if(cfg('xpCardio')){ const k = Object.values(S.circ).filter(x => inW(x.date)), cdd = cardioList().filter(x => inW(x.date)), rest = Object.keys(S.daily).filter(d => inW(d) && S.daily[d].rest); L.push(''); if(k.length) L.push('Recovery and core routines: ' + k.map(x => x.title + ' ' + shortDate(x.date)).join('; ')); if(rest.length) L.push('Full rest days: ' + rest.sort().map(shortDate).join(', '));
  L.push('Cardio: ' + (cdd.length ? mins(cdd) + ' min over ' + cdd.length + ' session' + (cdd.length===1?'':'s') : 'none logged')); cdd.forEach(x => L.push('  ' + shortDate(x.date) + ' ' + (x.type||'Cardio') + ' ' + x.mins + ' min' + (x.speed ? ' | ' + YC.r1(mi2(x.speed)) + ' ' + spdUnit() : '') + (x.incline !== null && x.incline !== undefined && x.incline !== '' ? ' | ' + x.incline + '% incline' : '') + (x.dist ? ' | ' + Math.round(mi2(x.dist)*100)/100 + ' ' + distUnit() + (x.calc ? ' (calculated from speed)' : '') : '') + (x.hr ? ' | avg HR ' + x.hr : '') + (x.rpe ? ' | effort ' + x.rpe + '/10' : ''))); }
  const bw = bwList().filter(x => inW(x.date)); if(bw.length && cfg('xpBW')){ const a = bwAvg(bw[bw.length-1].date); L.push('', 'Bodyweight: ' + bw.map(x => shortDate(x.date) + ' ' + YC.showSetW(x, unit())).join(', ') + ' ' + unit()); L.push('  7-day average at the end: ' + wTxt(a.avg) + ' from ' + a.n + ' reading' + (a.n===1?'':'s')); }
  const f = from || (ss[0] && ss[0].date) || today(), t2 = to && to < today() ? to : today(), nd = dayDiff(f, t2) + 1, ma = macroAvg(nd, t2), tg = targetOn(t2);
  if(cfg('xpFood')){ L.push('', 'Nutrition: ' + (ma.days ? 'average ' + (ma.kcal.avg === null ? 'calories not recorded' : fmt(ma.kcal.avg) + ' kcal from ' + ma.kcal.n + ' of ' + nd + ' days') + ', ' + (ma.protein.avg === null ? 'protein not recorded' : fmt(ma.protein.avg) + 'g protein from ' + ma.protein.n + ' of ' + nd + ' days') : 'nothing logged')); if(tg.kcal || tg.protein) L.push('  Target: ' + [tg.kcal && fmt(tg.kcal) + ' kcal', tg.protein && tg.protein + 'g protein'].filter(Boolean).join(', ')); }
  if(c && cfg('xpPoints')){ const p = cyclePoints(c); L.push('', 'Motivation score: ' + fmt(p.total) + ' pts (scoring v' + [...new Set(p.lines.map(x => x.v))].join(' and v') + '). A game score, not a training metric.'); }
  return L;
}
function exportText(){
  let ss, from = null, to = null, c = null, title;
  if(EX.scope === 'one'){ const s = S.sessions[EX.sid]; ss = s ? [s] : []; title = 'Single session'; }
  else if(EX.scope === 'rot'){ c = rotations()[EX.i]; if(!c) return ''; ss = c.sessions; from = c.start; to = c.end; title = 'Cycle: ' + c.id; }
  else if(EX.scope === 'range'){ from = EX.from || '0'; to = EX.to || today(); ss = sessList().filter(s => s.date && s.date >= from && s.date <= to); title = 'Date range'; }
  else { ss = sessList(); title = 'Full training history'; const d = ss.map(s => s.date).filter(Boolean).sort(); from = d[0] || null; to = today(); }
  const L = ['YVY-WORKOUT v2', '', title, 'Program: ' + ([...new Set(ss.map(s => (PROGRAMS[s.prog] ? PROGRAMS[s.prog].short.replace(' v1','') : s.prog) + ' ' + s.pv))].join(', ') || 'none'), 'Application version: ' + APP_VERSION.replace(/\.0$/,''), 'Phase: ' + (targetOn(to || today()).phase || cfg('phase')), 'Weight units: ' + unit()];
  if(from) L.push('Dates: ' + longDate(from) + ' to ' + longDate(to)); if(c) L.push('Cycle status: ' + (c.current ? 'In progress' : c.complete ? 'Complete' : 'Ended with ' + c.done.length + ' of 6 lifting days'));
  L.push('Notes: volume is combined external load x reps. Final-set RIR describes the last working set only. A missing line was not recorded.', ''); ss.forEach(s => L.push(...xSession(s))); if(EX.scope !== 'one') L.push(...xSummary(ss, from, to, c)); L.push('', '--- END OF EXPORT ---'); return L.join('\n');
}
function renderExport(){
  const rs = rotations(), any = sessList().length; if(EX.scope === 'rot' && !rs.length && any) EX.scope = 'all';
  if(!any){ paint(`${head('Coach Export')}<div class="stitle">Export</div><div class="hist-empty">Nothing to export yet.<br>Finish a workout first.</div>`); return; }
  const txt = exportText(); EX.txt = txt;
  paint(`${head('Coach Export')}<div class="stitle">Export for your coach</div>
    <div class="tabs">${[['rot','Rotation'],['range','Dates'],['one','One session'],['all','Everything']].map(t => `<button class="${EX.scope===t[0]?'on':''}" onclick="EX.scope='${t[0]}';if('${t[0]}'==='one'&&!EX.sid)EX.sid=(sessList().slice(-1)[0]||{}).id;render()">${t[1]}</button>`).join('')}</div>
    ${EX.scope === 'rot' ? `<div class="cyc-row">${rs.map((c,i) => `<button class="cyc-tab ${i===EX.i?'sel':''}" onclick="EX.i=${i};render()"><span class="cyc-n">${c.id}${c.current?' · now':''}</span><span class="cyc-d">${shortDate(c.start)} to ${shortDate(c.end)}</span><span class="cyc-c">${c.done.length}/6 lifts</span></button>`).join('')}</div>` : ''}
    ${EX.scope === 'range' ? `<div class="field-row"><label class="field"><span>From</span><input class="modal-inp sm" type="date" value="${EX.from}" onchange="EX.from=this.value;render()"></label><label class="field"><span>To</span><input class="modal-inp sm" type="date" value="${EX.to}" onchange="EX.to=this.value;render()"></label></div>` : ''}
    ${EX.scope === 'one' ? `<select class="sel" onchange="EX.sid=this.value;render()">${sessList().slice().reverse().map(s => `<option value="${s.id}" ${s.id===EX.sid?'selected':''}>${s.date ? shortDate(s.date) : 'no date'} · ${esc(sessTitle(s))}</option>`).join('')}</select>` : ''}
    <button class="btn-primary" onclick="copyText(EX.txt)">Copy export</button><button class="sub-btn" onclick="saveFile('YVY-workout-${today()}.txt',EX.txt)&&toast('Downloaded','','green')">Download as .txt</button>${sect('Preview')}<div class="set-card" style="padding:12px"><pre class="export-pre">${esc(txt)}</pre></div><div style="height:40px"></div>`);
}
