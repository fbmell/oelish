-- Ølish: synkode mellem enheder (Supabase / Postgres). Køres én gang i Supabase → SQL Editor.
-- Klienten (js/sync.js) har INGEN adgang til tabellen – kun til de to funktioner nedenfor, som kører med ejerens rettigheder.
-- Koden gemmes aldrig i klartekst, kun som SHA-256. Den, der kender en kode, kan læse og skrive netop dén række.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.oelish_sync (
  code_hash text primary key,
  data      jsonb       not null,
  rev       bigint      not null default 1,
  created   timestamptz not null default now(),
  updated   timestamptz not null default now()
);
alter table public.oelish_sync enable row level security;   -- ingen politikker = ingen direkte adgang for anon/authenticated
revoke all on public.oelish_sync from anon, authenticated;

-- Hent data for en kode: {rev, data} eller {rev: 0, data: null}, hvis koden ikke findes endnu.
create or replace function public.oel_pull(p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.oelish_sync;
begin
  if p_code is null or length(p_code) < 20 or length(p_code) > 64 then raise exception 'ugyldig kode'; end if;
  select * into r from public.oelish_sync where code_hash = encode(digest(p_code, 'sha256'), 'hex');
  if not found then return jsonb_build_object('rev', 0, 'data', null); end if;
  return jsonb_build_object('rev', r.rev, 'data', r.data);
end $$;

-- Gem data for en kode, men kun hvis p_rev er den nuværende udgave (ellers {ok: false, rev, data}, så klienten fletter og prøver igen).
create or replace function public.oel_push(p_code text, p_data jsonb, p_rev bigint)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare h text; r public.oelish_sync;
begin
  if p_code is null or length(p_code) < 20 or length(p_code) > 64 then raise exception 'ugyldig kode'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'ugyldige data'; end if;
  if octet_length(p_data::text) > 1000000 then raise exception 'for store data (over 1 MB)'; end if;
  h := encode(digest(p_code, 'sha256'), 'hex');
  select * into r from public.oelish_sync where code_hash = h for update;
  if not found then
    if p_rev <> 0 then return jsonb_build_object('ok', false, 'rev', 0, 'data', null); end if;
    insert into public.oelish_sync (code_hash, data) values (h, p_data);
    return jsonb_build_object('ok', true, 'rev', 1);
  end if;
  if r.rev <> p_rev then return jsonb_build_object('ok', false, 'rev', r.rev, 'data', r.data); end if;
  update public.oelish_sync set data = p_data, rev = r.rev + 1, updated = now() where code_hash = h;
  return jsonb_build_object('ok', true, 'rev', r.rev + 1);
end $$;

-- Slet data for en kode ("Slet mine data i skyen").
create or replace function public.oel_forget(p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_code is null or length(p_code) < 20 or length(p_code) > 64 then raise exception 'ugyldig kode'; end if;
  delete from public.oelish_sync where code_hash = encode(digest(p_code, 'sha256'), 'hex');
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.oel_pull(text), public.oel_push(text, jsonb, bigint), public.oel_forget(text) from public;
grant execute on function public.oel_pull(text), public.oel_push(text, jsonb, bigint), public.oel_forget(text) to anon;
