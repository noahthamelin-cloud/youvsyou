import { getStore } from "@netlify/blobs";

/*
  You vs You v4 - private progress photos. Needs the x-yvy-pass header.
  Kept in their own store, never inside the workout data or any export.
  GET /api/photos?id=ID · PUT /api/photos?id=ID (image body) · DELETE /api/photos?id=ID
*/
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const MAX = 4 * 1024 * 1024;

export default async (req) => {
  const expected = process.env.YVY_PASSCODE;
  if (!expected) return json({ error: "server_not_configured" }, 500);
  if (req.headers.get("x-yvy-pass") !== expected) return json({ error: "unauthorized" }, 401);
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^ph-[\w-]{4,60}$/.test(id)) return json({ error: "bad_id" }, 400);
  try {
    const store = getStore("youvsyou-photos");
    if (req.method === "GET") {
      const buf = await store.get(id, { type: "arrayBuffer" });
      if (!buf) return json({ error: "not_found" }, 404);
      return new Response(buf, { headers: { "content-type": "image/jpeg", "cache-control": "private, no-store" } });
    }
    if (req.method === "PUT") {
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > MAX) return json({ error: "bad_size" }, 400);
      await store.set(id, buf);
      return json({ ok: true });
    }
    if (req.method === "DELETE") { await store.delete(id); return json({ ok: true }); }
  } catch (err) { return json({ error: "photo_failed", detail: String((err && err.message) || err).slice(0, 300) }, 500); }
  return json({ error: "method_not_allowed" }, 405);
};
export const config = { path: "/api/photos" };
