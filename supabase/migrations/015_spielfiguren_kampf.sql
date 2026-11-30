-- =====================================================================
--  015 – SPIELFIGUREN + KAMPF
--  Figuren (Helden, Monster, NSCs) auf der Nebelkarte, Initiative,
--  Züge und Runden. Legt NUR NEUE Tabellen an – bestehende Daten
--  (Bibliothek, Charaktere, Karten …) werden nicht verändert.
--
--  So benutzt du diese Datei:
--  Supabase → SQL Editor → New query → kompletten Inhalt einfügen → Run.
--  Voraussetzung: 001 bis 014 wurden bereits ausgeführt.
--  Das Skript kann gefahrlos mehrfach ausgeführt werden.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) FIGUREN auf einer Karte
--    x/y = Mittelpunkt relativ zum Bild (0 … 1)
--    hidden = nur der Spielleiter sieht die Figur (z. B. Monster im Hinterhalt)
-- ---------------------------------------------------------------------
create table if not exists public.map_tokens (
  id           uuid primary key default gen_random_uuid(),
  game_id      uuid not null references public.games (id) on delete cascade,
  map_id       uuid not null references public.battle_maps (id) on delete cascade,
  kind         text not null check (kind in ('hero', 'monster', 'npc')),
  character_id uuid references public.characters (id) on delete cascade,
  monster_key  text,
  name         text not null check (char_length(name) between 1 and 60),
  image_url    text,
  size         text not null default 'medium' check (size in ('tiny', 'small', 'medium', 'large', 'huge', 'gargantuan')),
  x            real not null default 0.5,
  y            real not null default 0.5,
  hp_current   int,
  hp_max       int,
  ac           int,
  hidden       boolean not null default false,
  conditions   text[] not null default '{}',
  initiative   int,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists map_tokens_map_idx on public.map_tokens (map_id);
create index if not exists map_tokens_game_idx on public.map_tokens (game_id);

drop trigger if exists map_tokens_updated_at on public.map_tokens;
create trigger map_tokens_updated_at
  before update on public.map_tokens
  for each row execute function public.set_updated_at();

alter table public.map_tokens enable row level security;

-- Spielleiter sieht alles, Spieler nur sichtbare Figuren ihrer Runde
drop policy if exists "Figuren lesen" on public.map_tokens;
create policy "Figuren lesen"
  on public.map_tokens for select to authenticated
  using (public.is_game_master(game_id) or (not hidden and public.is_game_member(game_id)));

drop policy if exists "Figuren: Spielleiter legt an" on public.map_tokens;
create policy "Figuren: Spielleiter legt an"
  on public.map_tokens for insert to authenticated
  with check (public.is_game_master(game_id));

drop policy if exists "Figuren: Spielleiter bearbeitet" on public.map_tokens;
create policy "Figuren: Spielleiter bearbeitet"
  on public.map_tokens for update to authenticated
  using (public.is_game_master(game_id))
  with check (public.is_game_master(game_id));

drop policy if exists "Figuren: Spielleiter entfernt" on public.map_tokens;
create policy "Figuren: Spielleiter entfernt"
  on public.map_tokens for delete to authenticated
  using (public.is_game_master(game_id));

-- Darf ich diese Figur bewegen / ihre Initiative eintragen? (Spielleiter oder Besitzer des Helden)
create or replace function public.can_control_token(p_token_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.map_tokens t
      left join public.characters c on c.id = t.character_id
     where t.id = p_token_id
       and (public.is_game_master(t.game_id) or (t.kind = 'hero' and c.user_id = auth.uid()))
  );
$$;

-- Figur verschieben (Spieler nur den eigenen Helden)
create or replace function public.move_token(p_token_id uuid, p_x real, p_y real)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_control_token(p_token_id) then
    raise exception 'Diese Figur darfst du nicht bewegen.';
  end if;
  update public.map_tokens
     set x = least(1, greatest(0, p_x)), y = least(1, greatest(0, p_y))
   where id = p_token_id;
end;
$$;

-- Initiative eintragen (Spieler nur für den eigenen Helden; gewürfelt wird am Tisch)
create or replace function public.set_initiative(p_token_id uuid, p_value int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_control_token(p_token_id) then
    raise exception 'Hier darfst du keine Initiative eintragen.';
  end if;
  if p_value is not null and (p_value < -10 or p_value > 60) then
    raise exception 'Die Initiative muss zwischen -10 und 60 liegen.';
  end if;
  update public.map_tokens set initiative = p_value where id = p_token_id;
end;
$$;

grant execute on function public.can_control_token(uuid) to authenticated;
grant execute on function public.move_token(uuid, real, real) to authenticated;
grant execute on function public.set_initiative(uuid, int) to authenticated;

-- ---------------------------------------------------------------------
-- 2) KAMPF: ein Kampf pro Runde (Spielrunde)
-- ---------------------------------------------------------------------
create table if not exists public.combat_state (
  game_id          uuid primary key references public.games (id) on delete cascade,
  active           boolean not null default false,
  round            int not null default 1,
  current_token_id uuid references public.map_tokens (id) on delete set null,
  updated_at       timestamptz not null default now()
);

drop trigger if exists combat_state_updated_at on public.combat_state;
create trigger combat_state_updated_at
  before update on public.combat_state
  for each row execute function public.set_updated_at();

alter table public.combat_state enable row level security;

drop policy if exists "Kampf lesen" on public.combat_state;
create policy "Kampf lesen"
  on public.combat_state for select to authenticated
  using (public.is_game_member(game_id));

drop policy if exists "Kampf: Spielleiter legt an" on public.combat_state;
create policy "Kampf: Spielleiter legt an"
  on public.combat_state for insert to authenticated
  with check (public.is_game_master(game_id));

drop policy if exists "Kampf: Spielleiter bearbeitet" on public.combat_state;
create policy "Kampf: Spielleiter bearbeitet"
  on public.combat_state for update to authenticated
  using (public.is_game_master(game_id))
  with check (public.is_game_master(game_id));

-- ---------------------------------------------------------------------
-- 3) TISCH-BILDSCHIRM: Figuren + Kampf mitliefern (nur sichtbare Figuren)
-- ---------------------------------------------------------------------
create or replace function public.get_display_state(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_game_id uuid;
  v_result  jsonb;
begin
  select game_id into v_game_id from public.game_displays where code = upper(trim(p_code));
  if v_game_id is null then
    return null;
  end if;
  select jsonb_build_object(
           'game_id', g.id,
           'game_name', g.name,
           'map', (
             select jsonb_build_object('id', m.id, 'name', m.name, 'image_url', m.image_url,
                                       'fog', m.fog, 'view', m.view, 'grid', m.grid, 'updated_at', m.updated_at)
             from public.battle_maps m
             where m.game_id = g.id and m.active
           ),
           'tokens', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'id', t.id, 'kind', t.kind, 'name', t.name, 'size', t.size, 'x', t.x, 'y', t.y,
                      'image_url', coalesce(t.image_url, pc.avatar_url), 'class', pc.class,
                      'hp_percent', case when t.kind = 'hero' then pc.hp_percent
                                         when coalesce(t.hp_max, 0) > 0 then round(100.0 * greatest(0, t.hp_current) / t.hp_max)::int end,
                      'conditions', case when t.kind = 'hero' then pc.conditions else t.conditions end,
                      'initiative', t.initiative))
               from public.map_tokens t
               join public.battle_maps m on m.id = t.map_id and m.active
               left join public.party_cards pc on pc.character_id = t.character_id
              where t.game_id = g.id and not t.hidden
           ), '[]'::jsonb),
           'combat', (
             select jsonb_build_object('active', c.active, 'round', c.round, 'current_token_id', c.current_token_id)
               from public.combat_state c where c.game_id = g.id
           )
         )
    into v_result
    from public.games g
   where g.id = v_game_id;
  return v_result;
end;
$$;

-- Stand für den Tisch-Bildschirm: Karte + Figuren + Kampf + Lebenspunkte der Helden
create or replace function public.get_display_version(p_code text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
           (select m.id::text || '@' || m.updated_at::text
              from public.battle_maps m
             where m.game_id = d.game_id and m.active),
           'none')
         || '|' || coalesce((select max(t.updated_at)::text || count(*)::text from public.map_tokens t where t.game_id = d.game_id), '-')
         || '|' || coalesce((select c.updated_at::text from public.combat_state c where c.game_id = d.game_id), '-')
         || '|' || coalesce((select max(p.updated_at)::text from public.party_cards p where p.game_id = d.game_id), '-')
    from public.game_displays d
   where d.code = upper(trim(p_code));
$$;

grant execute on function public.get_display_state(text) to anon, authenticated;
grant execute on function public.get_display_version(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4) LIVE-UPDATES
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'map_tokens') then
    alter publication supabase_realtime add table public.map_tokens;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'combat_state') then
    alter publication supabase_realtime add table public.combat_state;
  end if;
end;
$$;

-- Fertig! ⚔️
