import { pool } from "../lib/db.mjs";

// The dashboard reads from here:  GET /api/checkins
export default async (req) => {
  if (req.headers.get("x-dashboard-key") !== process.env.DASHBOARD_KEY) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { rows } = await pool.query(
    `SELECT id, device, uid, name, event, occurred_at
     FROM checkins ORDER BY occurred_at DESC LIMIT 100`
  );

  return Response.json(rows, { headers: { "cache-control": "no-store" } });
};

export const config = { path: "/api/checkins" };
