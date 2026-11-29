import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Driver } from "./types";

export interface MigrationOptions {
  /** Apply supabase/local/* (auth shim). Never true for a Supabase project. */
  includeLocalShim: boolean;
  rootDir?: string;
  log?: (message: string) => void;
}

function sqlFiles(dir: string): { version: string; file: string }[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  return entries
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => ({ version: f.replace(/\.sql$/, ""), file: path.join(dir, f) }));
}

/**
 * Applies pending SQL migrations in filename order and records them in
 * public.schema_migrations. Each file runs as one script; if it fails the
 * error is raised and later files are not attempted.
 */
export async function runMigrations(driver: Driver, options: MigrationOptions): Promise<string[]> {
  const root = options.rootDir ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "supabase");
  const log = options.log ?? (() => undefined);

  await driver.exec(`
    create table if not exists public.schema_migrations (
      version text primary key,
      applied_at timestamptz not null default now()
    );
  `);

  const applied = new Set(
    (
      await driver.transaction((q) => q.query<{ version: string }>("select version from public.schema_migrations"))
    ).map((r) => r.version),
  );

  const files = [
    ...(options.includeLocalShim ? sqlFiles(path.join(root, "local")) : []),
    ...sqlFiles(path.join(root, "migrations")),
  ];

  const newlyApplied: string[] = [];
  for (const { version, file } of files) {
    if (applied.has(version)) continue;
    log(`Applying migration ${version}`);
    const sql = readFileSync(file, "utf8");
    await driver.exec(sql);
    await driver.transaction((q) =>
      q.query("insert into public.schema_migrations (version) values ($1) on conflict do nothing", [version]),
    );
    newlyApplied.push(version);
  }
  return newlyApplied;
}
