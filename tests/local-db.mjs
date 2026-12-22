// Postgres lokal (PGlite) + migrasi + data awal, dengan tiruan skema auth/storage milik Supabase.
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
export async function localDb() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema extensions; create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, created_at timestamptz default now());
  alter table storage.objects enable row level security;
  grant usage on schema auth, storage, public to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;`);
  const dir = new URL('../supabase/migrations/', import.meta.url);
  for (const f of fs.readdirSync(dir).sort()) await db.exec(fs.readFileSync(new URL(f, dir), 'utf8'));
  return db;
}
export const seedSql = () => fs.readFileSync(new URL('../supabase/seed.sql', import.meta.url), 'utf8');
