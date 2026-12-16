-- Qualities · Supabase database (run once in Supabase → SQL Editor → New query → Run)
-- Everything is locked: the app can only reach data through the functions below, which check each person's session.

create extension if not exists pgcrypto;

create table if not exists q_users (
  id text primary key, username text unique not null, email text, password text not null,
  role text not null check (role in ('student','sup','principal','owner')),
  name text not null, team text, sup text, grade text, active boolean not null default true,
  created timestamptz not null default now());
create table if not exists q_sessions (token uuid primary key default gen_random_uuid(), uid text not null references q_users(id) on delete cascade, created timestamptz not null default now());
create table if not exists q_state (k text primary key, d jsonb not null default '{}'::jsonb, updated timestamptz not null default now(), by text);
create table if not exists q_audit (id bigserial primary key, at timestamptz not null default now(), who text, what text);
create table if not exists q_rec (id uuid primary key default gen_random_uuid(), sid text not null, name text, mime text, data text not null, at timestamptz not null default now());
create table if not exists q_config (k text primary key, v text not null);

alter table q_users enable row level security; alter table q_sessions enable row level security; alter table q_state enable row level security;
alter table q_audit enable row level security; alter table q_rec enable row level security; alter table q_config enable row level security;
revoke all on q_users, q_sessions, q_state, q_audit, q_rec, q_config from anon, authenticated;

-- secret shared with the school's Drive script (Code.gs → SUPABASE_SECRET)
insert into q_config(k, v) values ('drive_secret', 'PASTE-A-LONG-RANDOM-SECRET') on conflict (k) do update set v = excluded.v;

-- ===== helpers =====
create or replace function q_who(tok uuid) returns q_users language sql security definer set search_path = public as $$
  select u.* from q_sessions s join q_users u on u.id = s.uid where s.token = tok and u.active and s.created > now() - interval '180 days' $$;

-- ===== sign in / out =====
create or replace function q_login(u text, p text) returns json language plpgsql security definer set search_path = public as $$
declare usr q_users; tok uuid;
begin
  select * into usr from q_users where (lower(username) = lower(trim(u)) or lower(email) = lower(trim(u))) and password = p and active limit 1;
  if usr.id is null then perform pg_sleep(0.6); return null; end if;
  insert into q_sessions(uid) values (usr.id) returning token into tok;
  insert into q_audit(who, what) values (usr.name, 'Signed in');
  return json_build_object('token', tok, 'id', usr.id, 'role', usr.role, 'name', usr.name);
end $$;
create or replace function q_logout(tok uuid) returns void language sql security definer set search_path = public as $$ delete from q_sessions where token = tok $$;

-- ===== everything the signed-in person is allowed to see =====
create or replace function q_pull(tok uuid) returns json language plpgsql security definer set search_path = public as $$
declare me q_users; mine text[];
begin
  select * into me from q_who(tok); if me.id is null then return null; end if;
  select coalesce(array_agg(id), '{}') into mine from q_users where role = 'student' and (me.role in ('owner','principal') or (me.role = 'sup' and (sup = me.id or (me.team is not null and team = me.team))) or id = me.id);
  return json_build_object(
    'me', json_build_object('id', me.id, 'role', me.role, 'name', me.name, 'email', me.email),
    'users', (select coalesce(json_agg(json_build_object('id', id, 'username', username, 'email', case when me.role = 'student' and id <> me.id then null else email end,
        'password', case when me.role = 'owner' then password end, 'role', role, 'name', name, 'team', team, 'sup', sup, 'grade', grade) order by role, name), '[]') from q_users where active),
    'states', (select coalesce(json_agg(json_build_object('k', k, 'd',
        case when k = 'content' or split_part(k, ':', 2) = any(mine) then d
             when k like 'stu:%' then jsonb_build_object('subs', (select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'st', x->>'st')), '[]') from jsonb_array_elements(coalesce(d->'subs', '[]')) x),
                                     'listens', d->'listens', 'recites', d->'recites', 'prof', d->'prof')
             when k like 'grd:%' then (select coalesce(jsonb_object_agg(e.key, jsonb_build_object('status', e.value->'status', 'grade', e.value->'grade')), '{}'::jsonb) from jsonb_each(d) e)
             else '{}'::jsonb end)), '[]')
      from q_state where k = 'content' or k like 'stu:%' or k like 'grd:%' or k like 'fil:%'),
    'audit', case when me.role = 'owner' then (select coalesce(json_agg(a order by a.id desc), '[]') from (select id, to_char(at at time zone 'Africa/Cairo', 'YYYY-MM-DD HH24:MI') as at, who, what from q_audit order by id desc limit 300) a) end);
end $$;

-- ===== save one part of the data (checked by role) =====
create or replace function q_push(tok uuid, key text, data jsonb) returns boolean language plpgsql security definer set search_path = public as $$
declare me q_users; target text := split_part(key, ':', 2); kind text := split_part(key, ':', 1); ok boolean := false;
begin
  select * into me from q_who(tok); if me.id is null then return false; end if;
  if key = 'content' then ok := me.role = 'owner';
  elsif kind = 'stu' then ok := me.id = target or me.role = 'owner';
  elsif kind = 'grd' then ok := me.role = 'owner' or (me.role = 'sup' and exists (select 1 from q_users where id = target and role = 'student' and (sup = me.id or (me.team is not null and team = me.team))));
  end if;
  if not ok then return false; end if;
  insert into q_state(k, d, updated, by) values (key, data, now(), me.id) on conflict (k) do update set d = excluded.d, updated = now(), by = me.id;
  return true;
end $$;

create or replace function q_log(tok uuid, what text) returns void language plpgsql security definer set search_path = public as $$
declare me q_users; begin select * into me from q_who(tok); if me.id is not null then insert into q_audit(who, what) values (me.name, left(what, 500)); end if; end $$;

create or replace function q_password(tok uuid, old text, new text) returns boolean language plpgsql security definer set search_path = public as $$
declare me q_users; begin
  select * into me from q_who(tok); if me.id is null or me.password <> old or length(new) < 6 then return false; end if;
  update q_users set password = new where id = me.id; insert into q_audit(who, what) values (me.name, 'Changed own password'); return true; end $$;

-- forgotten password: tells the project lead (shows in the audit log and the control panel)
create or replace function q_forgot(u text) returns void language plpgsql security definer set search_path = public as $$
declare usr q_users; begin select * into usr from q_users where lower(username) = lower(trim(u)) or lower(email) = lower(trim(u)) limit 1;
  insert into q_audit(who, what) values (coalesce(usr.name, trim(u)), 'PASSWORD RESET REQUESTED' || case when usr.id is null then ' (unknown user)' else '' end); end $$;

-- owner: add / edit / deactivate people
create or replace function q_admin_user(tok uuid, u jsonb) returns boolean language plpgsql security definer set search_path = public as $$
declare me q_users; begin
  select * into me from q_who(tok); if me.role is distinct from 'owner' then return false; end if;
  insert into q_users(id, username, email, password, role, name, team, sup, grade, active)
  values (u->>'id', coalesce(u->>'username', u->>'id'), u->>'email', coalesce(nullif(u->>'password', ''), 'Change-' || (floor(random() * 9000) + 1000)::text), u->>'role', u->>'name', u->>'team', u->>'sup', u->>'grade', coalesce((u->>'active')::boolean, true))
  on conflict (id) do update set username = coalesce(excluded.username, q_users.username), email = excluded.email, password = coalesce(nullif(u->>'password', ''), q_users.password),
    name = excluded.name, team = excluded.team, sup = excluded.sup, grade = excluded.grade, active = excluded.active;
  insert into q_audit(who, what) values (me.name, 'Updated account ' || (u->>'id')); return true; end $$;

-- recitation recordings (small audio files)
create or replace function q_rec_add(tok uuid, name text, mime text, data text) returns uuid language plpgsql security definer set search_path = public as $$
declare me q_users; rid uuid; begin
  select * into me from q_who(tok); if me.role is distinct from 'student' or length(data) > 4000000 then return null; end if;
  insert into q_rec(sid, name, mime, data) values (me.id, name, mime, data) returning id into rid; return rid; end $$;
create or replace function q_rec_get(tok uuid, rid uuid) returns json language plpgsql security definer set search_path = public as $$
declare me q_users; r q_rec; begin
  select * into me from q_who(tok); select * into r from q_rec where id = rid;
  if me.id is null or r.id is null then return null; end if;
  if not (me.role in ('owner','principal') or me.id = r.sid or (me.role = 'sup' and exists (select 1 from q_users where id = r.sid and (sup = me.id or (me.team is not null and team = me.team))))) then return null; end if;
  return json_build_object('name', r.name, 'mime', r.mime, 'data', r.data); end $$;

-- ===== called only by the school's Drive script =====
create or replace function q_drive_file(secret text, email text, station text, name text, mime text, size bigint, url text) returns boolean language plpgsql security definer set search_path = public as $$
declare usr q_users; skey text; begin
  if secret is distinct from (select v from q_config where k = 'drive_secret') then return false; end if;
  select * into usr from q_users where lower(q_users.email) = lower(q_drive_file.email) and role = 'student'; if usr.id is null then return false; end if;
  skey := 'fil:' || usr.id;
  insert into q_state(k, d, by) values (skey, jsonb_build_object('files', '[]'::jsonb), 'drive') on conflict (k) do nothing;
  update q_state set d = jsonb_set(d, '{files}', coalesce(d->'files', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'st', station, 'name', name, 'type', mime, 'size', size, 'url', url,
    'at', to_char(now() at time zone 'Africa/Cairo', 'YYYY-MM-DD')))), updated = now(), by = 'drive' where q_state.k = skey;
  return true; end $$;
create or replace function q_drive_roster(secret text) returns json language plpgsql security definer set search_path = public as $$
declare tm jsonb := (select d->'teams' from q_state where k = 'content');
begin if secret is distinct from (select v from q_config where k = 'drive_secret') then return null; end if;
  if tm is null or jsonb_typeof(tm) <> 'array' then tm := '[]'::jsonb; end if;
  return (select json_agg(json_build_object('id', id, 'username', username, 'email', email, 'password', password, 'role', role, 'name', name, 'team', team, 'sup', sup,
    'teamName', (select t->>'ar' from jsonb_array_elements(tm) t where t->>'id' = q_users.team limit 1)) order by role, name) from q_users where active); end $$;

grant execute on function q_login(text, text), q_logout(uuid), q_pull(uuid), q_push(uuid, text, jsonb), q_log(uuid, text), q_password(uuid, text, text), q_forgot(text),
  q_admin_user(uuid, jsonb), q_rec_add(uuid, text, text, text), q_rec_get(uuid, uuid), q_drive_file(text, text, text, text, text, bigint, text), q_drive_roster(text) to anon;
revoke execute on function q_who(uuid) from anon, authenticated, public;

-- ===== the roster (MYP4) — starting passwords; everyone can change theirs in the app =====
-- (the roster with passwords is kept privately, not in this public repository)

-- AI assistant: only the project leader may use it (checked by the "ai" edge function)
create or replace function q_ai_ok(tok uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare me q_users; begin select * into me from q_who(tok); return me.role = 'owner'; end $$;
grant execute on function q_ai_ok(uuid) to anon;

-- AI assistant knowledge: project documents extracted by the Drive script (private: never sent to students)
create or replace function q_ai_kb_set(secret text, docs jsonb) returns boolean language plpgsql security definer set search_path = public as $$
begin if secret is distinct from (select v from q_config where k = 'drive_secret') then return false; end if;
  insert into q_state(k, d, updated, by) values ('aikb', jsonb_build_object('docs', coalesce(docs, '[]'::jsonb), 'at', now()), now(), 'drive') on conflict (k) do update set d = excluded.d, updated = now(), by = 'drive';
  return true; end $$;
-- everything the assistant reads before answering: app content + base documents + Drive documents (project leader only)
create or replace function q_ai_kb(tok uuid) returns json language plpgsql security definer set search_path = public as $$
declare me q_users; begin select * into me from q_who(tok); if me.role is distinct from 'owner' then return null; end if;
  return json_build_object('content', (select d from q_state where k = 'content'),
    'docs', coalesce((select d->'docs' from q_state where k = 'aikb_base'), '[]'::jsonb) || coalesce((select d->'docs' from q_state where k = 'aikb'), '[]'::jsonb)); end $$;
grant execute on function q_ai_kb_set(text, jsonb), q_ai_kb(uuid) to anon;

create or replace function q_drive_library(secret text) returns json language plpgsql security definer set search_path = public as $$
begin if secret is distinct from (select v from q_config where k = 'drive_secret') then return null; end if;
  return (select d->'library' from q_state where k = 'content'); end $$;
grant execute on function q_drive_library(text) to anon;
