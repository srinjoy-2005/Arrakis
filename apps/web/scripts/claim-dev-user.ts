import { loadEnvFile } from "node:process";
import { Writable } from "node:stream";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { hashPassword, normalizeEmail, passwordIsValid } from "../src/lib/auth-crypto.ts";

async function main() {
  if (!process.env.DATABASE_URL) {
    loadEnvFile(fileURLToPath(new URL("../.env.local", import.meta.url)));
  }
  const databaseUrl = process.env.DATABASE_URL;
  const [, , userId, rawEmail] = process.argv;
  const email = normalizeEmail(rawEmail);
  if (!databaseUrl || !userId || !/^[1-9]\d*$/.test(userId) || Number(userId) > 2147483647 || !email) {
    throw new Error("Set DATABASE_URL and run npm run db:claim-dev -- <numeric-user-id> <email>.");
  }
  if (!process.stdin.isTTY) throw new Error("Run from a terminal to enter a password.");
  const silent = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: true });
  prompt.on("SIGINT", () => prompt.close());
  let password: string;
  try {
    process.stderr.write("Password (hidden): ");
    password = await prompt.question("");
    process.stderr.write("\nConfirm password (hidden): ");
    const confirm = await prompt.question("");
    if (password !== confirm || !passwordIsValid(password)) {
      throw new Error("Passwords must match and contain 15–128 characters.");
    }
  } finally {
    prompt.close();
    process.stderr.write("\n");
  }

  const client = new pg.Client({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    const { rowCount } = await client.query(`
      INSERT INTO arrakis.auth_credentials (user_id, email, password_hash)
      SELECT id, $2, $3 FROM arrakis.users WHERE id = $1
      ON CONFLICT DO NOTHING
    `, [userId, email, await hashPassword(password)]);
    if (!rowCount) {
      console.error("No credentials added. The user must exist and both the user and email must be unclaimed.");
      process.exitCode = 1;
      return;
    }
    console.log(`Credentials attached to Arrakis user ${userId}.`);
  } catch {
    console.error("Could not attach credentials. Check the database connection and migrations.");
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error && !("code" in error) ? error.message : "Account setup failed.");
  process.exitCode = 1;
});
