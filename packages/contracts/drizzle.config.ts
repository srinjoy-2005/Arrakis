import { defineConfig } from "drizzle-kit";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

const envFile = fileURLToPath(new URL("../../apps/web/.env.local", import.meta.url));
if (existsSync(envFile)) loadEnvFile(envFile);

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Set DATABASE_URL in apps/web/.env.local before running database commands.");

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./migrations",
  dialect: "postgresql",
  migrations: { table: "arrakis_schema_migrations", schema: "drizzle" },
  dbCredentials: {
    url: databaseUrl,
  },
});
