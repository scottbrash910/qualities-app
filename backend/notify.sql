-- Notifications: phone push subscriptions + an email outbox the Drive script sends from the project leader's Gmail.
create table if not exists q_push_subs (endpoint text primary key, uid text not null references q_users(id) on delete cascade, p256dh text not null, auth text not null, ua text, created timestamptz not null default now());
create table if not exists q_outbox (id bigserial primary key, to_email text not null, to_name text, subject text not null, html text not null, created timestamptz not null default now(), sent_at timestamptz, error text);
alter table q_push_subs enable row level security; alter table q_outbox enable row level security;
revoke all on q_push_subs, q_outbox from anon, authenticated;

-- any signed-in person saves the phone/browser that may receive their notifications
create or replace function q_push_sub(tok uuid, sub jsonb, ua text default null) returns boolean language plpgsql security definer set search_path = public as $$
declare me q_users; begin select * into me from q_who(tok); if me.id is null then return false; end if;
  if coalesce(sub->>'endpoint', '') !~ '^https://' or sub->'keys'->>'p256dh' is null or sub->'keys'->>'auth' is null then return false; end if;
  insert into q_push_subs(endpoint, uid, p256dh, auth, ua) values (sub->>'endpoint', me.id, sub->'keys'->>'p256dh', sub->'keys'->>'auth', left(ua, 200))
    on conflict (endpoint) do update set uid = excluded.uid, p256dh = excluded.p256dh, auth = excluded.auth, ua = excluded.ua, created = now();
  return true; end $$;
grant execute on function q_push_sub(uuid, jsonb, text) to anon, authenticated;

-- server side only (the "ai" edge function, service role): keys, targets, cleanup, outbox
create or replace function q_vapid() returns json language sql stable security definer set search_path = public as $$
  select json_build_object('pub', (select v from q_config where k = 'vapid_public'), 'priv', (select v from q_config where k = 'vapid_private')) $$;
create or replace function q_vapid_set(pub text, priv text) returns void language sql security definer set search_path = public as $$
  insert into q_config(k, v) values ('vapid_public', pub), ('vapid_private', priv) on conflict (k) do nothing $$;
create or replace function q_push_targets(ids text[]) returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('endpoint', endpoint, 'uid', uid, 'p256dh', p256dh, 'auth', auth)), '[]') from q_push_subs where uid = any(ids) $$;
create or replace function q_push_drop(eps text[]) returns void language sql security definer set search_path = public as $$ delete from q_push_subs where endpoint = any(eps) $$;
create or replace function q_outbox_add(rows jsonb) returns int language sql security definer set search_path = public as $$
  with i as (insert into q_outbox(to_email, to_name, subject, html) select r->>'to', r->>'name', left(r->>'subject', 200), r->>'html' from jsonb_array_elements(rows) r where coalesce(r->>'to', '') like '%@%' returning 1) select count(*)::int from i $$;
create or replace function q_push_people(ids text[]) returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'devices', (select count(*) from q_push_subs s where s.uid = u.id))), '[]') from q_users u where u.id = any(ids) $$;
revoke all on function q_vapid(), q_vapid_set(text, text), q_push_targets(text[]), q_push_drop(text[]), q_outbox_add(jsonb), q_push_people(text[]) from public, anon, authenticated;
grant execute on function q_vapid(), q_vapid_set(text, text), q_push_targets(text[]), q_push_drop(text[]), q_outbox_add(jsonb), q_push_people(text[]) to service_role;

-- the Drive script picks up waiting emails every few minutes (same secret as the Drive roster)
create or replace function q_outbox_take(secret text) returns json language plpgsql security definer set search_path = public as $$
declare out json; begin if secret is distinct from (select v from q_config where k = 'drive_secret') then return null; end if;
  with t as (update q_outbox set sent_at = now() where id in (select id from q_outbox where sent_at is null order by id limit 80 for update skip locked) returning id, to_email, to_name, subject, html)
  select coalesce(json_agg(t), '[]') into out from t; return out; end $$;
create or replace function q_outbox_fail(secret text, fid bigint, err text) returns void language plpgsql security definer set search_path = public as $$
begin if secret is distinct from (select v from q_config where k = 'drive_secret') then return; end if; update q_outbox set error = left(err, 500) where id = fid; end $$;
grant execute on function q_outbox_take(text), q_outbox_fail(text, bigint, text) to anon, authenticated;
