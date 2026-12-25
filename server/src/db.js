// Connection pool to PostgreSQL and a helper for transactions.
import pg from 'pg';

const { Pool, types } = pg;

// Return NUMERIC (salaries) as JS numbers instead of strings.
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));
// Return COUNT(*) (bigint) as JS numbers.
types.setTypeParser(20, (value) => (value === null ? null : Number(value)));

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/job_portal',
});

// Shortcut for a single query: const { rows } = await query('SELECT ...', [params])
export const query = (text, params) => pool.query(text, params);

// Runs `work(client)` inside BEGIN ... COMMIT.
// If anything throws, the whole transaction is rolled back, so the
// database never keeps half of an operation.
export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
