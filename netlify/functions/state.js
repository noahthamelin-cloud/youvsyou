import { getStore } from "@netlify/blobs";

/*
  You vs You v4 - state endpoint. Needs the x-yvy-pass header.

  GET  /api/state               current state + etag
  GET  /api/state?backups=1     list of server backups
  GET  /api/state?backup=KEY    one backup
  PUT  /api/state               save. Send x-yvy-etag with the etag you last
                                read ("new" if there was none).

  A save only succeeds if nobody else saved in between. If they did, the
  answer is 409 with the newer copy, the app merges the two and tries again.
  That is what stops an old open tab wiping a workout logged on the phone.
*/

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status, headers: { "content-type": "application/json", "cache-control": "no-store" }
  });
const msg = (err) => String((err && err.message) || err).slice(0, 300);

/* Strong consistency: a read straight after a save sees that save. */
function openStore() {
  try { return { store: getStore({ name: "youvsyou", consistency: "strong" }), error: null }; }
  catch (err) { return { store: null, error: msg(err) }; }
}
/* If this site cannot do strong reads, fall back to normal ones. Saves are still
   protected, because every save is conditional on the etag it was based on. */
async function readState(store) {
  let r;
  try { r = await store.getWithMetadata("state", { type: "json" }); }
  catch (err) {
    if (!/consisten/i.test(String(err && (err.name + " " + err.message)))) throw err;
    r = await store.getWithMetadata("state", { type: "json", consistency: "eventual" });
  }
  return r ? { state: r.data, etag: r.etag || null } : { state: null, etag: null };
}

export default async (req) => {
  if (req.method === "OPTIONS") return json({ ok: true });
  const expected = process.env.YVY_PASSCODE;
  if (!expected) return json({ error: "server_not_configured",
    detail: "YVY_PASSCODE is not set. Add it in Netlify under Site configuration, Environment variables, then trigger a new deploy so the function picks it up." }, 500);
  if (req.headers.get("x-yvy-pass") !== expected) return json({ error: "unauthorized" }, 401);

  const { store, error } = openStore();
  if (!store) return json({ error: "blobs_unavailable", detail: error }, 500);
  const url = new URL(req.url);

  if (req.method === "GET") {
    try {
      if (url.searchParams.get("backups")) {
        const { blobs } = await store.list();
        return json({ ok: true, backups: blobs.map(b => b.key).filter(k => /^(backup|pre-v4)-/.test(k)).sort().reverse() });
      }
      const key = url.searchParams.get("backup");
      if (key) {
        if (!/^(backup|pre-v4)-[\w.:-]+$/.test(key)) return json({ error: "bad_key" }, 400);
        return json({ ok: true, state: (await store.get(key, { type: "json", consistency: "eventual" })) || null });
      }
      const cur = await readState(store);
      return json({ ok: true, state: cur.state, etag: cur.etag });
    } catch (err) { return json({ error: "read_failed", detail: msg(err) }, 500); }
  }

  if (req.method === "PUT" || req.method === "POST") {
    let body;
    try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
    if (!body || typeof body !== "object" || !body.sessions) return json({ error: "bad_body" }, 400);
    try {
      const cur = await readState(store);
      const curV = (cur.state && cur.state.v) || 0;
      // A phone still running the old app must not write its old format over the new one.
      if (curV >= 5 && (body.v || 0) < 5)
        return json({ error: "old_app", detail: "This device is running an old version. Close and reopen the app to update it." }, 409);
      const sent = req.headers.get("x-yvy-etag");
      if ((body.v || 0) >= 5 && (sent || "new") !== (cur.etag || "new"))
        return json({ error: "conflict", state: cur.state, etag: cur.etag }, 409);

      const savedAt = new Date().toISOString();
      // The untouched v3 data is copied before the first v4 save. If that copy fails, nothing is overwritten.
      if (cur.state && curV < 5 && (body.v || 0) >= 5) {
        try { await store.setJSON("pre-v4-" + savedAt.replace(/[:.]/g, "-"), cur.state); }
        catch (err) { return json({ error: "backup_failed", detail: "Refused to save because the safety copy could not be written. " + msg(err) }, 500); }
      }
      body.savedAt = savedAt;
      const cond = cur.etag ? { onlyIfMatch: cur.etag } : (cur.state ? {} : { onlyIfNew: true });
      const res = await store.setJSON("state", body, cond);
      if (res && res.modified === false) {
        const now = await readState(store);
        return json({ error: "conflict", state: now.state, etag: now.etag }, 409);
      }
      let etag = (res && res.etag) || null;
      if (!etag) etag = (await readState(store)).etag;
      const day = "backup-" + savedAt.slice(0, 10);
      try {
        // First copy of the day is what yesterday ended on, latest copy is the newest save.
        if (cur.state) await store.setJSON(day + "-first", cur.state, { onlyIfNew: true });
        await store.setJSON(day, body);
      } catch (err) { return json({ ok: true, savedAt, etag, backupWarning: msg(err) }); }
      return json({ ok: true, savedAt, etag });
    } catch (err) { return json({ error: "write_failed", detail: msg(err) }, 500); }
  }
  return json({ error: "method_not_allowed" }, 405);
};
export const config = { path: "/api/state" };
