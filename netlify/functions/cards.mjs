import { pool } from "../lib/db.mjs";

// Registered cards.
//   GET    /api/cards          board (x-api-key) or dashboard (x-dashboard-key): list
//   POST   /api/cards          dashboard: register {uid, name}
//   DELETE /api/cards?uid=XX   dashboard: unregister

function cleanName(n) {
  return String(n || "").replace(/["\\<>&\u0000-\u001f]/g, "").trim().slice(0, 16);
}

export default async (req) => {
  const isDevice = req.headers.get("x-api-key") === process.env.DEVICE_API_KEY;
  const isDash = req.headers.get("x-dashboard-key") === process.env.DASHBOARD_KEY;

  if (req.method === "GET") {
    if (!isDevice && !isDash) return new Response("Unauthorized", { status: 401 });
    const { rows } = await pool.query(
      "SELECT uid, name FROM cards ORDER BY registered_at"
    );
    return Response.json(
      rows.map((r) => ({ uid: r.uid, name: r.name || "" })),
      { headers: { "cache-control": "no-store" } }
    );
  }

  if (!isDash) return new Response("Unauthorized", { status: 401 });

  if (req.method === "POST") {
    let body;
    try {
      body = await req.json();
    } catch {
      return new Response("Bad JSON", { status: 400 });
    }
    const uid = String(body.uid || "").trim().toUpperCase();
    if (!/^[0-9A-F]{8,20}$/.test(uid)) {
      return new Response("Bad card ID (hex letters and numbers, 8 to 20 characters)", { status: 400 });
    }
    await pool.query(
      `INSERT INTO cards (uid, name) VALUES ($1, $2)
       ON CONFLICT (uid) DO UPDATE SET name = EXCLUDED.name`,
      [uid, cleanName(body.name)]
    );
    return Response.json({ ok: true }, { status: 201 });
  }

  if (req.method === "DELETE") {
    const uid = String(new URL(req.url).searchParams.get("uid") || "").toUpperCase();
    if (!/^[0-9A-F]{8,20}$/.test(uid)) {
      return new Response("Bad card ID", { status: 400 });
    }
    const r = await pool.query("DELETE FROM cards WHERE uid = $1", [uid]);
    return Response.json({ ok: true, removed: r.rowCount > 0 });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config = { path: "/api/cards" };
