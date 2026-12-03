/**
 * Builds the BizGuard database on your Supabase project in one go:
 * runs every file in supabase/migrations in name order, then supabase/seed.sql, each once.
 *
 *   npm run db:setup              apply anything not yet applied
 *   npm run db:setup -- --status  list what is applied and what is pending
 *   npm run db:setup -- --baseline  mark every file as applied without running it
 *                                    (only if you already ran them by hand in the SQL editor)
 *
 * Needs SUPABASE_DB_URL in server/.env: Supabase dashboard -> Connect -> Session pooler.
 * Applied files are recorded in bizguard_meta.applied_sql, a schema the public API does not expose.
 * Each file runs in its own transaction, so a failure leaves nothing half-applied.
 */
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'supabase');
const args = new Set(process.argv.slice(2));

const url = process.env.SUPABASE_DB_URL;
if (!url || url.includes('YOUR-')) {
  console.error('Set SUPABASE_DB_URL in server/.env first (Supabase dashboard -> Connect -> Session pooler, with your database password).');
  process.exit(1);
}

// Supabase serves a certificate signed by its own CA. Download it from
// Project Settings -> Database -> SSL configuration and point SUPABASE_DB_CA at it to verify the server.
// A local database (Supabase CLI, tests) has no TLS.
const caPath = process.env.SUPABASE_DB_CA;
const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
const ssl = local ? false : caPath ? { ca: readFileSync(caPath, 'utf8') } : { rejectUnauthorized: false };
if (!caPath && !local) console.warn('Note: SUPABASE_DB_CA is not set, so the connection is encrypted but the server certificate is not verified.\n');

const files = [
  ...readdirSync(join(root, 'migrations')).filter((f) => f.endsWith('.sql')).sort().map((f) => ({ name: f, path: join(root, 'migrations', f) })),
  { name: 'seed.sql', path: join(root, 'seed.sql') },
];

const client = new pg.Client({ connectionString: url.replace(/[?&]sslmode=[^&]*/, ''), ssl });
await client.connect();

try {
  await client.query(`create schema if not exists bizguard_meta;
    create table if not exists bizguard_meta.applied_sql (
      name text primary key, checksum text not null, applied_at timestamptz not null default now());
    revoke all on schema bizguard_meta from anon, authenticated;`);

  const { rows } = await client.query<{ name: string; checksum: string }>('select name, checksum from bizguard_meta.applied_sql');
  const applied = new Map(rows.map((r) => [r.name, r.checksum]));
  const sum = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

  if (args.has('--status')) {
    for (const f of files) {
      const text = readFileSync(f.path, 'utf8');
      const state = !applied.has(f.name) ? 'pending' : applied.get(f.name) === sum(text) ? 'applied' : 'applied (file changed since)';
      console.log(`${state.padEnd(28)} ${f.name}`);
    }
    process.exit(0);
  }

  // Guard: tables exist but nothing is recorded -> the files were run by hand before.
  if (applied.size === 0 && !args.has('--baseline')) {
    const { rows: hit } = await client.query("select to_regclass('public.organization') as t");
    if (hit[0]?.t) {
      console.error('The BizGuard tables already exist but no applied files are recorded.\n'
        + 'If you ran the SQL files by hand, run:  npm run db:setup -- --baseline\nthen run  npm run db:setup  again for any newer files.');
      process.exit(1);
    }
  }

  let ran = 0;
  for (const f of files) {
    const text = readFileSync(f.path, 'utf8');
    if (applied.has(f.name)) {
      if (applied.get(f.name) !== sum(text)) console.warn(`Skipping ${f.name}: already applied, but the file has changed since. Write a new migration instead of editing an applied one.`);
      continue;
    }
    if (args.has('--baseline')) {
      await client.query('insert into bizguard_meta.applied_sql (name, checksum) values ($1, $2)', [f.name, sum(text)]);
      console.log(`marked     ${f.name}`);
      continue;
    }
    process.stdout.write(`applying   ${f.name} ... `);
    try {
      await client.query('begin');
      await client.query(text);
      await client.query('insert into bizguard_meta.applied_sql (name, checksum) values ($1, $2)', [f.name, sum(text)]);
      await client.query('commit');
      console.log('done');
      ran++;
    } catch (e) {
      await client.query('rollback');
      console.log('FAILED');
      console.error(`\n${f.name} was rolled back: ${(e as Error).message}`);
      process.exit(1);
    }
  }
  if (!args.has('--baseline')) console.log(ran ? `\n${ran} file(s) applied. Next: npm run db:check` : 'Database is up to date.');
} finally {
  await client.end();
}
