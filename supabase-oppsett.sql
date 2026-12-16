-- Zeekr-oppfølging: kjør hele filen i Supabase → SQL Editor → New query → Run.
-- Bare brukeren seb@vcso.no (hovedpassordet) får lese og skrive.
-- Bruker du en annen e-post i config.js, bytt den ut i de to policy-linjene nederst.

create table if not exists public.cases (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.notes (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Nye Supabase-prosjekter gir ikke tabellrettigheter automatisk
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.cases, public.notes to authenticated;
revoke all on public.cases, public.notes from anon;

alter table public.cases enable row level security;
alter table public.notes enable row level security;

-- Slår sammen feltene i en sak (eller et notat) uten å overskrive andre felter.
create or replace function public.merge_doc(tbl text, doc_id text, patch jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare result jsonb;
begin
  if tbl = 'cases' then
    update public.cases set data = data || patch, updated_at = now() where id = doc_id returning data into result;
  elsif tbl = 'notes' then
    update public.notes set data = data || patch, updated_at = now() where id = doc_id returning data into result;
  else
    raise exception 'ukjent tabell';
  end if;
  if result is null then raise exception 'not_found'; end if;
  return result;
end $$;

revoke all on function public.merge_doc(text, text, jsonb) from public, anon;
grant execute on function public.merge_doc(text, text, jsonb) to authenticated;

-- Live-oppdatering mellom brukerne
alter publication supabase_realtime add table public.cases, public.notes;

-- Tilgang: kun team-brukeren
drop policy if exists "team" on public.cases;
drop policy if exists "team" on public.notes;
create policy "team" on public.cases for all to authenticated
  using ((auth.jwt() ->> 'email') = 'seb@vcso.no')
  with check ((auth.jwt() ->> 'email') = 'seb@vcso.no');
create policy "team" on public.notes for all to authenticated
  using ((auth.jwt() ->> 'email') = 'seb@vcso.no')
  with check ((auth.jwt() ->> 'email') = 'seb@vcso.no');
