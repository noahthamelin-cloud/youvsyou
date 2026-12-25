const { JSDOM } = require('jsdom'), fs = require('fs'), path = require('path');
const NEW = path.join(__dirname, '../public/');
let pass = 0, fail = 0; const bad = [];
const LOG = [];
function ok(name, cond, got){ LOG.push([name, !!cond]); if(cond) pass++; else { fail++; bad.push(name); console.log('  FAIL', name, got === undefined ? '' : '→ ' + (typeof got === 'string' ? got : JSON.stringify(got))); } }
function eq(name, a, b){ ok(name, typeof a === 'number' && typeof b === 'number' ? Math.abs(a-b) < 1e-6 : JSON.stringify(a) === JSON.stringify(b), { got:a, want:b }); }
function done(label){ if(process.env.YVY_LOG) fs.appendFileSync(process.env.YVY_LOG, LOG.map(l => JSON.stringify([label, l[0], l[1]])).join('\n') + '\n'); console.log(label + ': ' + pass + ' passed, ' + fail + ' failed'); if(fail) process.exitCode = 1; return { pass, fail }; }
function files(dir){ return [...fs.readFileSync(dir + 'index.html','utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]); }
/* Boots the real app in a fake phone. opt: ls (localStorage), fetch, now */
function boot(opt = {}){
  const dir = opt.dir || NEW, dom = new JSDOM('<!DOCTYPE html><html><body><div id="app"></div><div id="toast"></div></body></html>', { runScripts:'dangerously', url:'https://x.test/', pretendToBeVisual:true });
  const w = dom.window; w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {}; w.HTMLCanvasElement.prototype.getContext = () => null;
  w.fetch = opt.fetch || (() => Promise.reject(new Error('offline'))); w.console.error = e => { w.__err = (w.__err || []).concat(String(e && e.stack || e)); };
  if(opt.now){ const RD = w.Date; let base = opt.now; w.__setNow = t => base = t; w.eval(`(()=>{const R=Date;const F=function(...a){return a.length?new R(...a):new R(window.__now)};F.now=()=>window.__now;F.UTC=R.UTC;F.parse=R.parse;F.prototype=R.prototype;window.Date=F;Date=F;})()`); w.__now = opt.now; }
  Object.entries(opt.ls || {}).forEach(([k,v]) => w.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
  // One <script> per file, in page order, exactly like a phone. Do not join them: that hides load-order bugs.
  const run = t => { const e = w.document.createElement('script'); e.textContent = t; w.document.body.appendChild(e); };
  files(dir).forEach(f => run(fs.readFileSync(dir + f, 'utf8')));
  if(dir === NEW) run('bootApp();'); run('window.X=c=>eval(c);');
  return { w, X:w.X, d:w.document, txt:() => w.document.getElementById('app').textContent.replace(/\s+/g,' '), type:(sel, v) => { const e = typeof sel === 'string' ? w.document.querySelector(sel) : sel; e.value = v; e.dispatchEvent(new w.Event('input',{bubbles:true})); e.oninput && 0; } };
}
module.exports = { boot, ok, eq, done, NEW, sleep:ms => new Promise(r => setTimeout(r, ms)) };
