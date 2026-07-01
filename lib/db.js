import { Pool } from "pg";

// Один пул на процесс. В dev-режиме Next.js перезагружает модули, поэтому
// кэшируем пул в globalThis, чтобы не плодить соединения.
const globalForPool = globalThis;

export const pool =
  globalForPool.__pgPool ||
  new Pool({
    connectionString: process.env.DATABASE_URL,
  });

if (!globalForPool.__pgPool) {
  globalForPool.__pgPool = pool;
}

export function query(text, params) {
  return pool.query(text, params);
}
