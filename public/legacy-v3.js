/* ============================================================
   You vs You - the v3.5 points formula, frozen.
   Used once, during the v4 upgrade, to write down the points you
   had already earned. Do not edit: changing this changes history.
   Works on the old v3 data shape, where lifts are keyed by name.
   ============================================================ */
(function(root){
const LB = 2.2046226218;
const P = { hardSet:12, heavySet:3, beatLast:25, beatAllTime:40, sessionBase:40, checkin:5, rotation:250, cardioSession:30, circuit:40, restDay:10 };
const W = { 0:1, 1:1, 2:1, 3:0.85, 4:0.65 };
const COMPOUND = /bench|squat|deadlift|rdl|romanian|row|pulldown|pull up|pull-up|chin|shoulder press|overhead press|hip thrust|leg press|dip|lunge|step up/i;
const addDays = (iso, n) => { const [y,m,d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m-1, d) + n*86400000).toISOString().slice(0,10); };

root.legacyLedger = function(S, REP_ONLY, today){
  const repOnly = n => Object.prototype.hasOwnProperty.call(S.repOnly || {}, n) ? !!S.repOnly[n] : REP_ONLY.indexOf(n) !== -1;
  const work = (n, s) => {
    const r = (!s || s.r == null || isNaN(s.r) || s.r <= 0) ? 0 : Number(s.r);
    if(repOnly(n)) return r;
    const lb = (s.w == null || isNaN(s.w)) ? 0 : (s.u === 'kg' ? Number(s.w)*LB : Number(s.w));
    return lb <= 0 ? r : lb * (r || 1);
  };
  const list = [];
  Object.keys(S.sessions || {}).forEach(key => {
    if(key.indexOf('ppl:') !== 0) return;
    const p = key.split(':'), sess = S.sessions[key];
    if(!sess || (!sess.done && !Object.keys(sess.logged || {}).length)) return;
    list.push({ key, d:parseInt(p[1],10), date:p[2], sess });
  });
  list.sort((a,b) => a.date === b.date ? (a.sess.startedAt||0) - (b.sess.startedAt||0) : (a.date < b.date ? -1 : 1));

  const out = {}, best = {}, last = {};
  list.forEach(e => {
    let hard = 0, heavy = 0, beaten = 0, peaks = 0;
    const lg = e.sess.logged || {};
    Object.keys(lg).forEach(n => {
      const rir = e.sess.rir ? e.sess.rir[n] : undefined;
      hard += lg[n].length * ((rir === undefined || rir === null) ? 0.85 : (W[rir] !== undefined ? W[rir] : 0.65));
      if(COMPOUND.test(n)) lg[n].forEach(s => { const r = Number(s.r); if(r > 0 && r <= 6 && s.w != null && Number(s.w) > 0) heavy++; });
      let top = 0; lg[n].forEach(s => { const x = work(n, s); if(x > top) top = x; });
      if(top > 0){
        if(last[n] !== undefined && top > last[n]) beaten++;
        if(best[n] !== undefined && top > best[n]) peaks++;
        last[n] = top; if(best[n] === undefined || top > best[n]) best[n] = top;
      }
    });
    let t = P.sessionBase + Math.round(hard*P.hardSet) + heavy*P.heavySet + beaten*P.beatLast + peaks*P.beatAllTime;
    const c = e.sess.checkin || {};
    if(c.energy && c.difficulty && c.performance && c.feeling) t += P.checkin;
    out['sess:' + e.key] = { d:e.date, l:'Session', p:t, v:1, k:'lift' };
  });

  if(list.length){
    // rotations, split wherever the day number stops moving forward
    const cycles = []; let prev = -1, cur = null;
    list.forEach(e => { if(!cur || e.d <= prev){ cur = []; cycles.push(cur); } cur.push(e); prev = e.d; });
    cycles.forEach(c => { if([0,1,2,4,5,6].every(d => c.some(e => e.d === d))) out['rot:' + c[0].key] = { d:c[c.length-1].date, l:'Full rotation, all 6 lifts', p:P.rotation, v:1, k:'rotation' }; });
    const start = list[0].date;
    Object.keys(S.circuits || {}).forEach(d => { if(d >= start) (S.circuits[d] || []).forEach((x,i) => { out['circ:' + root.circId(d,x,i)] = { d, l:x.title, p:P.circuit, v:1, k:'circuit' }; }); });
    (S.cardio || []).forEach((x,i) => { if(x.date >= start) out['cardio:' + root.cardioId(x,i)] = { d:x.date, l:(x.type||'Cardio') + ' ' + x.mins + ' min', p:P.cardioSession, v:1, k:'cardio' }; });
    Object.keys(S.daily || {}).forEach(d => { const y = S.daily[d] || {}; if(d >= start && y.rest && !y.workout) out['rest:' + d] = { d, l:'Rest day', p:P.restDay, v:1, k:'rest' }; });
  }
  return out;
};
root.circId = (d,x,i) => 'k-' + (x.at || d + '-' + i);
root.cardioId = (x,i) => 'c-' + (x.at || x.date + '-' + i);
root.addDaysISO = addDays;
})(typeof window !== 'undefined' ? window : globalThis);
