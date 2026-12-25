# You vs You v4.0

Personal training system: PPL-8 rotation, progression calls, records, recovery, food and body tracking.

**Stack:** static HTML/CSS/JS in `public/`, three Netlify Functions backed by Netlify Blobs, a service worker for offline use. No framework, no build step.

## Deploy

1. In the live app, tap the sync badge and download a backup file.
2. Replace the repo contents with this folder and push. Netlify deploys by itself.
3. `YVY_PASSCODE` must still be set in Netlify, with the Functions scope ticked.
4. Close and reopen the app on each phone.

The publish directory is `public`. Functions stay in `netlify/functions`, outside it. When you change any app file, bump `CACHE` at the top of `public/sw.js`.

## Where things live

| File | Job |
|---|---|
| `public/calc.js` | All arithmetic. Nothing else calculates volume or records |
| `public/ex-db.js`, `programs.js` | Exercise ids, loading conventions, muscles, programs |
| `public/store.js` | Saved data, the v3 upgrade, merging, syncing |
| `public/engine.js` | Records, progression, pain, fatigue, points, goals |
| `public/legacy-v3.js` | The old points formula, frozen. Do not edit |
| `public/app*.js` | Screens |

## Tests

`cd tests && npm install && npm test`
