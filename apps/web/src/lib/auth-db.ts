import type { AuthViewer } from "@arrakis/contracts";
import type { Pool, PoolClient } from "pg";
import { pool } from "./db";

type ViewerRow = { id: number; username: string; display_name: string | null; avatar_url: string | null };
const userFields = "u.id, u.username, u.display_name, u.avatar_url";

function toViewer(row: ViewerRow): AuthViewer {
  return {
    id: String(row.id), handle: row.username,
    displayName: row.display_name ?? row.username, avatarUrl: row.avatar_url ?? "/icon.svg",
  };
}

export async function findCredentials(email: string) {
  const { rows: [row] } = await pool().query<ViewerRow & { password_hash: string }>(`
    SELECT ${userFields}, c.password_hash
    FROM arrakis.auth_credentials c JOIN arrakis.users u ON u.id = c.user_id
    WHERE c.email = $1
  `, [email]);
  return row ? { viewer: toViewer(row), passwordHash: row.password_hash } : null;
}

export async function insertSession(id: string, hash: string, seconds: number, previousHash: string | null, db: Pool | PoolClient = pool()) {
  await db.query(`
    WITH revoked AS (
      UPDATE arrakis.auth_sessions SET revoked_at = now() WHERE token_hash = $4 AND revoked_at IS NULL
    )
    INSERT INTO arrakis.auth_sessions (user_id, token_hash, expires_at)
    VALUES ($1, $2, now() + $3 * interval '1 second')
  `, [id, hash, seconds, previousHash]);
}

export async function insertAccount(
  username: string, email: string, passwordHash: string, sessionHash: string, seconds: number, previousHash: string | null,
) {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const { rows: [user] } = await client.query<ViewerRow>(`
      INSERT INTO arrakis.users (username) VALUES ($1)
      RETURNING id, username, display_name, avatar_url
    `, [username]);
    if (!user) throw new Error("account_insert_failed");
    await client.query(`
      INSERT INTO arrakis.auth_credentials (user_id, email, password_hash) VALUES ($1, $2, $3)
    `, [user.id, email, passwordHash]);
    await insertSession(String(user.id), sessionHash, seconds, previousHash, client);
    await client.query("COMMIT");
    return toViewer(user);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function findSession(hash: string): Promise<AuthViewer | null> {
  const { rows: [row] } = await pool().query<ViewerRow>(`
    SELECT ${userFields} FROM arrakis.auth_sessions s JOIN arrakis.users u ON u.id = s.user_id
    WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()
  `, [hash]);
  return row ? toViewer(row) : null;
}

export async function revokeSession(hash: string) {
  await pool().query(`
    UPDATE arrakis.auth_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL
  `, [hash]);
}
