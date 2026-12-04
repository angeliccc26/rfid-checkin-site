import { pool } from "../lib/db.mjs";

// The ESP32 posts here:  POST /api/checkin
// When a card is RETURNED it is automatically unregistered, unless you set the
// Netlify environment variable AUTO_UNREGISTER_ON_RETURN to "false".
export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  if (req.headers.get("x-api-key") !== process.env.DEVICE_API_KEY) {
    return new Response("Unauthorized", { status: 401 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  const uid = String(body.uid || "").toUpperCase();
  const event = String(body.event || "");
  const device = String(body.device || "esp32-1").slice(0, 40);
  const name = String(body.name || "").slice(0, 40) || null;

  if (!/^[0-9A-F]{8,20}$/.test(uid)) {
    return new Response("Bad uid", { status: 400 });
  }
  if (!["check_in", "return", "denied"].includes(event)) {
    return new Response("Bad event", { status: 400 });
  }

  // Use the device's clock when it was synced and looks sane,
  // otherwise fall back to the server's own (accurate) time.
  const epoch = Number(body.epoch) || 0;
  const nowSec = Date.now() / 1000;
  const deviceTimeOk = epoch > 1700000000 && epoch < nowSec + 86400;

  await pool.query(
    `INSERT INTO checkins (device, uid, name, event, occurred_at)
     VALUES ($1, $2, $3, $4, COALESCE(to_timestamp($5::double precision), now()))`,
    [device, uid, name, event, deviceTimeOk ? epoch : null]
  );

  let unregistered = false;
  if (event === "return" && process.env.AUTO_UNREGISTER_ON_RETURN !== "false") {
    const r = await pool.query("DELETE FROM cards WHERE uid = $1", [uid]);
    unregistered = r.rowCount > 0;
  }

  return Response.json({ ok: true, unregistered }, { status: 201 });
};

export const config = { path: "/api/checkin" };
