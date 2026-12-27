import type { Client } from '@libsql/client';
export const attemptTables = [
  `CREATE TABLE IF NOT EXISTS studio_attempts (minute INTEGER PRIMARY KEY, attempts INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS studio_attempt_ip (
     ip TEXT PRIMARY KEY,
     window_start INTEGER NOT NULL,
     attempts INTEGER NOT NULL,
     strikes INTEGER NOT NULL,
     locked_until INTEGER NOT NULL
   )`,
];
const lockDelays = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000];

export async function retryAfter(db: Client, ip: string, now = Date.now()) {
  const minute = Math.floor(now / 60_000);
  const tx = await db.transaction('write');
  try {
    const [, , , previous] = await tx.batch([
      { sql: 'DELETE FROM studio_attempts WHERE minute<?', args: [minute] },
      { sql: 'DELETE FROM studio_sessions WHERE expires<=?', args: [now] },
      {
        sql: 'DELETE FROM studio_attempt_ip WHERE window_start<?',
        args: [now - 86_400_000],
      },
      { sql: 'SELECT * FROM studio_attempt_ip WHERE ip=?', args: [ip] },
    ]);
    const row = previous.rows[0];
    const lockedUntil = Number(row?.locked_until ?? 0);
    if (lockedUntil > now) {
      await tx.commit();
      return Math.ceil((lockedUntil - now) / 1000);
    }
    // Keep the existing global ceiling even when requests span many IPs.
    const global = await tx.execute({
      sql: `INSERT INTO studio_attempts VALUES(?,1)
        ON CONFLICT(minute) DO UPDATE SET attempts=attempts+1 RETURNING attempts`,
      args: [minute],
    });
    if (Number(global.rows[0].attempts) > 12) {
      await tx.commit();
      return Math.ceil(((minute + 1) * 60_000 - now) / 1000);
    }
    const fresh = !row || now - Number(row.window_start) >= 60_000;
    const attempts = fresh ? 1 : Number(row.attempts) + 1;
    const strikes = Number(row?.strikes ?? 0);
    const delay =
      attempts > 5 ? lockDelays[Math.min(strikes, lockDelays.length - 1)] : 0;
    await tx.execute({
      sql: `INSERT OR REPLACE INTO studio_attempt_ip
        (ip, window_start, attempts, strikes, locked_until) VALUES (?,?,?,?,?)`,
      args: [
        ip,
        fresh || delay ? now : Number(row.window_start),
        delay ? 0 : attempts,
        delay ? Math.min(strikes + 1, lockDelays.length) : strikes,
        delay ? now + delay : 0,
      ],
    });
    await tx.commit();
    return delay / 1000;
  } finally {
    tx.close();
  }
}
