export const SCHEMA = `
create table if not exists users (
  id serial primary key, email text unique not null, password_hash text not null);
create table if not exists sessions (
  token_hash text primary key, user_id int not null references users(id) on delete cascade,
  expires_at timestamptz not null);
create table if not exists login_attempts (email text not null, at timestamptz not null default now());
create table if not exists contacts (
  id serial primary key, name text not null default '', phone text unique not null,
  opted_out boolean not null default false, source text not null default 'added',
  created_at timestamptz not null default now());
create table if not exists messages (
  id serial primary key, kind text not null check (kind in ('call','text')), title text not null,
  body text, audio bytea, media_name text, send_at timestamptz not null,
  status text not null default 'scheduled', created_at timestamptz not null default now());
create table if not exists deliveries (
  id serial primary key, message_id int not null references messages(id) on delete cascade,
  contact_id int references contacts(id) on delete set null, name text not null, phone text not null,
  status text not null default 'queued', attempts int not null default 0, detail text,
  provider_id text, flow jsonb, next_attempt_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), unique (message_id, phone));
create table if not exists inbound (
  id serial primary key, provider_id text unique, phone text not null, body text not null,
  at timestamptz not null default now(), answered boolean not null default false);
`;
