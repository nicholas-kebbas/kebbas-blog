-- Lost Atlas account progress. Apply once in the project's Supabase SQL editor.
-- Auth owns credentials. Only catalogue IDs and gameplay events live here.
begin;

create table public.atlas_destinations (
  id text primary key,
  playable boolean not null,
  unique (id, playable)
);
insert into public.atlas_destinations (id, playable) values
  ('narshe', true),
  ('figaro-castle', false),
  ('south-figaro', false),
  ('kohlingen', false),
  ('jidoor', false),
  ('zozo', false),
  ('mobliz', false),
  ('thamasa', false),
  ('tzen', false),
  ('albrook', false),
  ('maranda', false),
  ('vector', false),
  ('midgar', true),
  ('kalm', false),
  ('junon', false),
  ('costa-del-sol', false),
  ('north-corel', false),
  ('gongaga', false),
  ('cosmo-canyon', false),
  ('nibelheim', false),
  ('rocket-town', false),
  ('wutai', false),
  ('icicle-inn', false),
  ('mideel', false),
  ('bone-village', false),
  ('balamb', true),
  ('dollet', false),
  ('timber', false),
  ('deling-city', false),
  ('fishermans-horizon', false),
  ('esthar', false),
  ('winhill', false),
  ('shumi-village', false),
  ('alexandria', true),
  ('dali', true),
  ('lindblum', true),
  ('burmecia', true),
  ('treno', true),
  ('cleyra', true),
  ('conde-petie', true),
  ('black-mage-village', true),
  ('madain-sari', true),
  ('esto-gaza', true),
  ('daguerreo', true),
  ('bran-bal', true),
  ('besaid', false),
  ('kilika', false),
  ('luca', true),
  ('guadosalam', false),
  ('bevelle', false),
  ('zanarkand', false),
  ('al-bhed-home', false),
  ('bale', true),
  ('seles', false),
  ('hoax', false),
  ('lohan', false),
  ('kazas', false),
  ('fletz', false),
  ('donau', false),
  ('fueno', false),
  ('furni', false),
  ('deningrad', false),
  ('neet', false),
  ('rouge', false),
  ('ulara', false),
  ('truce', false),
  ('porre', false),
  ('dorino', false),
  ('medina', false),
  ('choras', false),
  ('ioka-village', false),
  ('laruba', false),
  ('zeal', true);

create table public.atlas_progress_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null check (event_id::text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  expedition_id uuid not null check (expedition_id::text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  round_index smallint not null check (round_index between 0 and 24),
  destination_id text not null,
  kind text not null check (kind in ('visit', 'guess')),
  guess_id text references public.atlas_destinations(id),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  destination_playable boolean not null default true check (destination_playable),
  required_visit_kind text generated always as (case when kind = 'guess' then 'visit' end) stored,
  primary key (user_id, expedition_id, round_index, kind),
  unique (user_id, event_id),
  unique (user_id, expedition_id, round_index, kind, destination_id),
  constraint atlas_destination_is_playable foreign key (destination_id, destination_playable)
    references public.atlas_destinations(id, playable),
  constraint atlas_guess_has_visit foreign key
    (user_id, expedition_id, round_index, required_visit_kind, destination_id)
    references public.atlas_progress_events(user_id, expedition_id, round_index, kind, destination_id),
  constraint atlas_guess_payload check
    ((kind = 'visit' and guess_id is null) or (kind = 'guess' and guess_id is not null)),
  constraint atlas_event_time_range check
    (occurred_at >= timestamptz '2000-01-01 00:00:00+00' and occurred_at <= now() + interval '5 minutes')
);
-- Each logical round records the initial successful load, never a retry or replacement city.
create index atlas_progress_timeline on public.atlas_progress_events (user_id, occurred_at, event_id);

alter table public.atlas_destinations enable row level security;
alter table public.atlas_progress_events enable row level security;
alter table public.atlas_progress_events force row level security;

revoke all on public.atlas_destinations from public, anon, authenticated;
revoke all on public.atlas_progress_events from public, anon, authenticated;
grant select on public.atlas_destinations to anon, authenticated;
grant select on public.atlas_progress_events to authenticated;
-- Clients cannot submit received_at, generated fields, or mutate any existing event.
grant insert (user_id, event_id, expedition_id, round_index, destination_id, kind, guess_id, occurred_at)
  on public.atlas_progress_events to authenticated;

create policy atlas_catalogue_read on public.atlas_destinations for select to anon, authenticated using (true);
create policy atlas_progress_read_own on public.atlas_progress_events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy atlas_progress_insert_own on public.atlas_progress_events for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- An invoker trigger performs the cross-row time check under the caller's own SELECT policy.
-- Keeping this lookup outside the INSERT policy avoids recursive RLS rewriting.
create function public.atlas_check_guess_visit_time() returns trigger
  language plpgsql security invoker set search_path = '' as $$
  begin
    if new.kind = 'guess' and not exists (
      select 1 from public.atlas_progress_events as visited
      where visited.user_id = new.user_id
        and visited.expedition_id = new.expedition_id
        and visited.round_index = new.round_index
        and visited.destination_id = new.destination_id
        and visited.kind = 'visit'
        and visited.occurred_at <= new.occurred_at
    ) then
      raise exception 'A guess must follow its matching visit' using errcode = '23514';
    end if;
    return new;
  end;
$$;
revoke all on function public.atlas_check_guess_visit_time() from public, anon, authenticated;
create trigger atlas_guess_visit_time before insert on public.atlas_progress_events
  for each row execute function public.atlas_check_guess_visit_time();

comment on table public.atlas_progress_events is
  'Private casual-game progress. Client event time is not proof of play; received_at is the server receipt. No leaderboard or anti-cheat claim.';
comment on column public.atlas_progress_events.received_at is 'Server receipt time; clients have no insert or update privilege on this column.';

commit;
