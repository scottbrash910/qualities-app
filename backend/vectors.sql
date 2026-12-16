-- Meaning-based search for the AI assistant: each document passage is stored with its Gemini embedding (768 numbers).
-- Only the "ai" edge function (service role) reads or writes this table. Students, supervisors and the public have no access.
create extension if not exists vector with schema extensions;
create table if not exists q_ai_chunks (
  id bigserial primary key,
  doc text not null,          -- document title
  url text,
  pos int not null default 0, -- passage number inside the document
  h text not null,            -- hash of title + text: unchanged passages are not embedded again
  body text not null,
  emb extensions.vector(768) not null
);
create index if not exists q_ai_chunks_h on q_ai_chunks(h);
create index if not exists q_ai_chunks_emb on q_ai_chunks using hnsw (emb extensions.vector_cosine_ops);
alter table q_ai_chunks enable row level security;
revoke all on q_ai_chunks from anon, authenticated;

-- the passages closest in meaning to a question
create or replace function q_ai_match(q extensions.vector(768), k int default 12)
returns table(doc text, url text, pos int, body text, score float) language sql stable security definer set search_path = public, extensions as $$
  select c.doc, c.url, c.pos, c.body, 1 - (c.emb <=> q) as score from q_ai_chunks c order by c.emb <=> q limit greatest(1, least(k, 40)); $$;
revoke all on function q_ai_match(extensions.vector, int) from public, anon, authenticated;
grant execute on function q_ai_match(extensions.vector, int) to service_role;
grant all on q_ai_chunks to service_role; grant usage, select on sequence q_ai_chunks_id_seq to service_role;

-- the edge function keeps the table in step with the documents: drop passages that are gone, add new ones
create or replace function q_ai_chunks_sync(keep text[], add_rows jsonb) returns int language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from q_ai_chunks where not (h = any(keep));
  insert into q_ai_chunks(doc, url, pos, h, body, emb)
    select r->>'doc', r->>'url', coalesce((r->>'pos')::int, 0), r->>'h', r->>'body', (r->>'emb')::extensions.vector(768)
    from jsonb_array_elements(coalesce(add_rows, '[]'::jsonb)) r;
  return (select count(*) from q_ai_chunks); end $$;
create or replace function q_ai_chunks_hashes() returns text[] language sql stable security definer set search_path = public as $$ select coalesce(array_agg(h), '{}') from q_ai_chunks; $$;
revoke all on function q_ai_chunks_sync(text[], jsonb), q_ai_chunks_hashes() from public, anon, authenticated;
grant execute on function q_ai_chunks_sync(text[], jsonb), q_ai_chunks_hashes() to service_role;
