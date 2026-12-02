import pg from "pg";

const { Pool } = pg;

// One small pool, reused between calls while the function stays warm
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 1,
});
