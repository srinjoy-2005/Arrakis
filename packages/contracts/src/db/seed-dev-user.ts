import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  loadEnvFile(fileURLToPath(new URL("../../../../apps/web/.env.local", import.meta.url)));
}

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before creating the development user.");

const username = process.argv[2] ?? "arrakis_dev";
if (!/^[a-z0-9_]{3,32}$/.test(username)) {
  throw new Error("Use a development username with 3–32 lowercase letters, numbers, or underscores.");
}

let client: pg.Client | undefined;
try {
  client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  await client.connect();
  await client.query(
    "INSERT INTO arrakis.users (username) VALUES ($1) ON CONFLICT (username) DO NOTHING",
    [username],
  );
  const { rows: [user] } = await client.query<{ id: number; username: string }>(
    "SELECT id, username FROM arrakis.users WHERE username = $1",
    [username],
  );
  if (!user) throw new Error("Development user was not found after seeding.");
  console.log(`Development user: ${user.username} (ID ${user.id})`);
} catch (error) {
  // URL parse errors can include the connection string.
  console.error(error instanceof Error && "code" in error
    ? `Development user setup failed (${error.code}).`
    : "Development user setup failed.");
  process.exitCode = 1;
} finally {
  await client?.end();
}
