-- =====================================================================
--  017 – GEGENSTÄNDE TEILEN: Rastplatz, Weitergeben, „gebraucht“
--  * Gebraucht vs. verbraucht: library_assignments.used = wie viele Stück
--    gerade „gebraucht“ (nicht mehr einsetzbar, aber noch im Inventar) sind.
--  * Rastplatz: Spielleiter öffnet ihn, Spieler legen dort Gegenstände ab
--    und nehmen sich welche – ohne Bestätigung durch den Spielleiter.
--  * Weitergeben: Spieler bietet einem anderen etwas an, der bestätigt.
--
--  Legt nur NEUE Tabellen/Spalten an – bestehende Daten (Bibliothek,
--  Inventar, Charaktere …) bleiben unverändert, es wird nichts gelöscht.
--
--  So benutzt du diese Datei:
--  Supabase → SQL Editor → New query → kompletten Inhalt einfügen → Run.
--  Voraussetzung: 001 bis 016 wurden bereits ausgeführt.
--  Das Skript kann gefahrlos mehrfach ausgeführt werden.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) „Gebraucht“-Zähler im Inventar
-- ---------------------------------------------------------------------
alter table public.library_assignments add column if not exists used int not null default 0;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'library_assignments_used_check') then
    alter table public.library_assignments add constraint library_assignments_used_check check (used >= 0);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2) Neue Tabellen
-- ---------------------------------------------------------------------
-- Rastplatz je Runde (offen = Spieler können ablegen/nehmen)
create table if not exists public.camps (
  game_id    uuid primary key references public.games (id) on delete cascade,
  open       boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Was am Rastplatz liegt
create table if not exists public.camp_items (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games (id) on delete cascade,
  item_id    uuid not null references public.library_items (id) on delete cascade,
  quantity   int not null check (quantity > 0),
  used       int not null default 0 check (used >= 0),
  dropped_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game_id, item_id)
);
create index if not exists camp_items_game_idx on public.camp_items (game_id);

-- Angebote zwischen Spielern (der Gegenstand ist „unterwegs“, bis der Empfänger entscheidet)
create table if not exists public.item_offers (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games (id) on delete cascade,
  item_id    uuid not null references public.library_items (id) on delete cascade,
  item_name  text not null,
  from_user  uuid not null references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  quantity   int not null check (quantity > 0),
  used       int not null default 0 check (used >= 0),
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists item_offers_to_idx on public.item_offers (to_user, status);
create index if not exists item_offers_from_idx on public.item_offers (from_user, status);

alter table public.camps       enable row level security;
alter table public.camp_items  enable row level security;
alter table public.item_offers enable row level security;

-- Lesen: Mitglieder der Runde (Inhalt mit Namen liefert camp_contents); geschrieben wird nur per Funktion
drop policy if exists "Rastplatz lesen" on public.camps;
create policy "Rastplatz lesen" on public.camps for select to authenticated using (public.is_game_member(game_id));

drop policy if exists "Rastplatz-Gegenstände lesen" on public.camp_items;
create policy "Rastplatz-Gegenstände lesen" on public.camp_items for select to authenticated using (public.is_game_member(game_id));

drop policy if exists "Angebote lesen" on public.item_offers;
create policy "Angebote lesen" on public.item_offers for select to authenticated
  using (from_user = (select auth.uid()) or to_user = (select auth.uid()) or public.is_game_master(game_id));

-- ---------------------------------------------------------------------
-- 3) Hilfsfunktionen (nur intern)
-- ---------------------------------------------------------------------
-- Anzeigename: Charaktername in der Runde, sonst Benutzername
create or replace function public.member_display_name(p_game_id uuid, p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select c.name from public.characters c where c.game_id = p_game_id and c.user_id = p_user_id limit 1),
    (select p.username from public.profiles p where p.id = p_user_id),
    'Jemand'
  );
$$;

-- Ins Inventar legen. quiet = keine „Neu für dich“-Einblendung (created_at in der Vergangenheit)
create or replace function public.inventory_add(p_item_id uuid, p_game_id uuid, p_user_id uuid, p_quantity int, p_used int, p_quiet boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.library_assignments (item_id, game_id, user_id, quantity, used, created_at)
  values (p_item_id, p_game_id, p_user_id, p_quantity, greatest(0, p_used),
          case when p_quiet then timestamptz '2000-01-01 00:00:00+00' else now() end)
  on conflict (item_id, user_id) do update
    set quantity = public.library_assignments.quantity + excluded.quantity,
        used = least(public.library_assignments.used, public.library_assignments.quantity) + excluded.used;
end;
$$;

-- Aus dem Inventar nehmen. Gibt zurück, wie viele der genommenen Stück „gebraucht“ waren
-- (einsatzbereite Stück gehen zuerst).
create or replace function public.inventory_take(p_item_id uuid, p_user_id uuid, p_quantity int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qty int;
  v_used int;
  v_move_used int;
begin
  select quantity, least(used, quantity) into v_qty, v_used
  from public.library_assignments where item_id = p_item_id and user_id = p_user_id
  for update;
  if v_qty is null then
    raise exception 'Dieser Gegenstand ist nicht in deinem Inventar.';
  end if;
  if p_quantity < 1 or p_quantity > v_qty then
    raise exception 'So viele hast du nicht (du hast %).', v_qty;
  end if;
  v_move_used := greatest(0, p_quantity - (v_qty - v_used));
  if p_quantity = v_qty then
    delete from public.library_assignments where item_id = p_item_id and user_id = p_user_id;
  else
    update public.library_assignments
       set quantity = quantity - p_quantity, used = v_used - v_move_used
     where item_id = p_item_id and user_id = p_user_id;
  end if;
  return v_move_used;
end;
$$;

-- Passt das noch in die Traglast?
create or replace function public.check_capacity(p_game_id uuid, p_user_id uuid, p_item_id uuid, p_quantity int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_capacity numeric;
  v_weight numeric;
begin
  select c.carry_capacity into v_capacity from public.characters c where c.game_id = p_game_id and c.user_id = p_user_id limit 1;
  select coalesce(nullif(i.data ->> 'weight', '')::numeric, 0) * p_quantity into v_weight from public.library_items i where i.id = p_item_id;
  if v_capacity is not null and coalesce(v_weight, 0) > 0
     and public.inventory_weight(p_game_id, p_user_id) + v_weight > v_capacity then
    raise exception 'Das ist zu schwer – du wärst überladen.';
  end if;
end;
$$;

revoke execute on function public.inventory_add(uuid, uuid, uuid, int, int, boolean) from public, anon, authenticated;
revoke execute on function public.inventory_take(uuid, uuid, int) from public, anon, authenticated;
revoke execute on function public.check_capacity(uuid, uuid, uuid, int) from public, anon, authenticated;
revoke execute on function public.member_display_name(uuid, uuid) from public, anon;
grant execute on function public.member_display_name(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 4) Gebraucht / wieder bereit / verbrauchen
-- ---------------------------------------------------------------------
-- p_delta = +1: ein Stück als „gebraucht“ markieren; -1: ein Stück wieder bereit
create or replace function public.set_item_used(p_item_id uuid, p_delta int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.library_items;
  v_qty int;
  v_used int;
begin
  if auth.uid() is null then raise exception 'Du bist nicht angemeldet.'; end if;
  select * into v_item from public.library_items where id = p_item_id;
  if not found then raise exception 'Diesen Gegenstand gibt es nicht mehr.'; end if;

  select quantity, least(used, quantity) into v_qty, v_used
  from public.library_assignments where item_id = p_item_id and user_id = auth.uid() for update;
  if v_qty is null then raise exception 'Dieser Gegenstand ist nicht in deinem Inventar.'; end if;

  if p_delta > 0 then
    if v_used >= v_qty then raise exception 'Alle Stück sind schon gebraucht.'; end if;
    update public.library_assignments set used = v_used + 1 where item_id = p_item_id and user_id = auth.uid();
    insert into public.game_log (game_id, user_id, kind, item_id, text)
    values (v_item.game_id, auth.uid(), 'item_used', v_item.id,
            public.member_display_name(v_item.game_id, auth.uid()) || ' hat „' || v_item.name || '“ gebraucht'
            || case when v_qty > 1 then ' (noch ' || (v_qty - v_used - 1) || ' bereit)' else '' end);
  else
    update public.library_assignments set used = greatest(0, v_used - 1) where item_id = p_item_id and user_id = auth.uid();
  end if;
end;
$$;

-- Verbrauchen (ersetzt die Fassung aus 006): zieht 1 ab, ein einsatzbereites Stück zuerst
create or replace function public.use_library_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.library_items;
  v_qty  int;
begin
  if auth.uid() is null then raise exception 'Du bist nicht angemeldet.'; end if;
  select * into v_item from public.library_items where id = p_item_id;
  if not found then raise exception 'Diesen Gegenstand gibt es nicht mehr.'; end if;
  if v_item.type <> 'item' then raise exception 'Nur Gegenstände können benutzt werden.'; end if;

  select quantity into v_qty from public.library_assignments where item_id = p_item_id and user_id = auth.uid();
  if v_qty is null then raise exception 'Dieser Gegenstand ist nicht in deinem Inventar.'; end if;

  perform public.inventory_take(p_item_id, auth.uid(), 1);

  insert into public.game_log (game_id, user_id, kind, item_id, text)
  values (v_item.game_id, auth.uid(), 'item_used', v_item.id,
          public.member_display_name(v_item.game_id, auth.uid()) || ' hat „' || v_item.name || '“ verbraucht'
          || case when v_qty > 1 then ' (noch ' || (v_qty - 1) || ')' else '' end);
end;
$$;

-- ---------------------------------------------------------------------
-- 5) Rastplatz
-- ---------------------------------------------------------------------
create or replace function public.set_camp_open(p_game_id uuid, p_open boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_game_master(p_game_id) then
    raise exception 'Nur der Spielleiter kann den Rastplatz öffnen oder schließen.';
  end if;
  insert into public.camps (game_id, open, updated_at) values (p_game_id, p_open, now())
  on conflict (game_id) do update set open = excluded.open, updated_at = now();

  if p_open then
    insert into public.game_log (game_id, user_id, kind, target_user_id, text)
    select p_game_id, auth.uid(), 'camp_open', m.user_id,
           '🏕️ Ihr habt einen Rastplatz erreicht – hier könnt ihr Gegenstände ablegen und tauschen.'
    from public.game_members m where m.game_id = p_game_id and m.role = 'player';
  end if;
end;
$$;

-- Inhalt mit Namen (auch versteckte Bibliothekseinträge). Spieler nur, solange offen.
create or replace function public.camp_contents(p_game_id uuid)
returns table (id uuid, item_id uuid, name text, description text, image_url text, data jsonb, quantity int, used int, dropped_by_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select ci.id, ci.item_id, i.name, i.description, i.image_url, i.data, ci.quantity, least(ci.used, ci.quantity),
         public.member_display_name(ci.game_id, ci.dropped_by)
  from public.camp_items ci
  join public.library_items i on i.id = ci.item_id
  where ci.game_id = p_game_id
    and (public.is_game_master(p_game_id)
         or (public.is_game_member(p_game_id)
             and exists (select 1 from public.camps c where c.game_id = p_game_id and c.open)))
  order by i.name;
$$;

create or replace function public.drop_at_camp(p_item_id uuid, p_quantity int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game uuid;
  v_used int;
begin
  if auth.uid() is null then raise exception 'Du bist nicht angemeldet.'; end if;
  select game_id into v_game from public.library_items where id = p_item_id and type = 'item';
  if v_game is null then raise exception 'Diesen Gegenstand gibt es nicht mehr.'; end if;
  if not exists (select 1 from public.camps where game_id = v_game and open) then
    raise exception 'Der Rastplatz ist gerade nicht offen.';
  end if;

  v_used := public.inventory_take(p_item_id, auth.uid(), p_quantity);

  insert into public.camp_items (game_id, item_id, quantity, used, dropped_by)
  values (v_game, p_item_id, p_quantity, v_used, auth.uid())
  on conflict (game_id, item_id) do update
    set quantity = public.camp_items.quantity + excluded.quantity,
        used = least(public.camp_items.used, public.camp_items.quantity) + excluded.used,
        dropped_by = excluded.dropped_by,
        updated_at = now();
end;
$$;

create or replace function public.take_from_camp(p_camp_item_id uuid, p_quantity int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ci public.camp_items;
  v_ready int;
  v_move_used int;
begin
  if auth.uid() is null then raise exception 'Du bist nicht angemeldet.'; end if;
  select * into v_ci from public.camp_items where id = p_camp_item_id for update;
  if not found then raise exception 'Das liegt nicht mehr am Rastplatz.'; end if;
  if not exists (select 1 from public.camps where game_id = v_ci.game_id and open) then
    raise exception 'Der Rastplatz ist gerade nicht offen.';
  end if;
  if not exists (select 1 from public.game_members where game_id = v_ci.game_id and user_id = auth.uid() and role = 'player') then
    raise exception 'Nur Spieler dieser Runde können etwas vom Rastplatz nehmen.';
  end if;
  if p_quantity < 1 or p_quantity > v_ci.quantity then
    raise exception 'Dort liegen nur noch %.', v_ci.quantity;
  end if;

  perform public.check_capacity(v_ci.game_id, auth.uid(), v_ci.item_id, p_quantity);

  v_ready := v_ci.quantity - least(v_ci.used, v_ci.quantity);
  v_move_used := greatest(0, p_quantity - v_ready);
  if p_quantity = v_ci.quantity then
    delete from public.camp_items where id = v_ci.id;
  else
    update public.camp_items set quantity = quantity - p_quantity, used = least(used, quantity) - v_move_used, updated_at = now()
    where id = v_ci.id;
  end if;

  perform public.inventory_add(v_ci.item_id, v_ci.game_id, auth.uid(), p_quantity, v_move_used, true);
end;
$$;

-- ---------------------------------------------------------------------
-- 6) Weitergeben zwischen Spielern
-- ---------------------------------------------------------------------
create or replace function public.offer_item(p_item_id uuid, p_to_user uuid, p_quantity int)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.library_items;
  v_used int;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Du bist nicht angemeldet.'; end if;
  select * into v_item from public.library_items where id = p_item_id;
  if not found or v_item.type <> 'item' then raise exception 'Diesen Gegenstand gibt es nicht mehr.'; end if;
  if p_to_user = auth.uid() then raise exception 'Du kannst dir nicht selbst etwas geben.'; end if;
  if not exists (select 1 from public.game_members where game_id = v_item.game_id and user_id = p_to_user) then
    raise exception 'Diese Person ist nicht in der Runde.';
  end if;

  v_used := public.inventory_take(p_item_id, auth.uid(), p_quantity);

  insert into public.item_offers (game_id, item_id, item_name, from_user, to_user, quantity, used)
  values (v_item.game_id, p_item_id, v_item.name, auth.uid(), p_to_user, p_quantity, v_used)
  returning id into v_id;

  insert into public.game_log (game_id, user_id, kind, item_id, target_user_id, text)
  values (v_item.game_id, auth.uid(), 'item_offer', p_item_id, p_to_user,
          public.member_display_name(v_item.game_id, auth.uid()) || ' möchte dir „' || v_item.name || '“'
          || case when p_quantity > 1 then ' ×' || p_quantity else '' end || ' geben – bitte annehmen oder ablehnen.');
  return v_id;
end;
$$;

-- Empfänger: annehmen (true) oder ablehnen (false)
create or replace function public.answer_item_offer(p_offer_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_offer public.item_offers;
begin
  if auth.uid() is null then raise exception 'Du bist nicht angemeldet.'; end if;
  select * into v_offer from public.item_offers where id = p_offer_id for update;
  if not found then raise exception 'Dieses Angebot gibt es nicht mehr.'; end if;
  if v_offer.to_user <> auth.uid() then raise exception 'Dieses Angebot ist nicht für dich.'; end if;
  if v_offer.status <> 'pending' then raise exception 'Dieses Angebot wurde schon entschieden.'; end if;

  if p_accept then
    perform public.check_capacity(v_offer.game_id, auth.uid(), v_offer.item_id, v_offer.quantity);
    perform public.inventory_add(v_offer.item_id, v_offer.game_id, auth.uid(), v_offer.quantity, v_offer.used, true);
  else
    perform public.inventory_add(v_offer.item_id, v_offer.game_id, v_offer.from_user, v_offer.quantity, v_offer.used, true);
  end if;
  update public.item_offers set status = case when p_accept then 'accepted' else 'declined' end, decided_at = now()
  where id = v_offer.id;

  insert into public.game_log (game_id, user_id, kind, item_id, target_user_id, text)
  values (v_offer.game_id, auth.uid(), 'item_offer_answer', v_offer.item_id, v_offer.from_user,
          public.member_display_name(v_offer.game_id, auth.uid())
          || case when p_accept then ' hat „' || v_offer.item_name || '“ angenommen.'
                  else ' hat „' || v_offer.item_name || '“ abgelehnt – es liegt wieder in deinem Inventar.' end);
end;
$$;

-- Absender: Angebot zurückziehen (Gegenstand kommt zurück)
create or replace function public.cancel_item_offer(p_offer_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_offer public.item_offers;
begin
  if auth.uid() is null then raise exception 'Du bist nicht angemeldet.'; end if;
  select * into v_offer from public.item_offers where id = p_offer_id for update;
  if not found then raise exception 'Dieses Angebot gibt es nicht mehr.'; end if;
  if v_offer.from_user <> auth.uid() then raise exception 'Das ist nicht dein Angebot.'; end if;
  if v_offer.status <> 'pending' then raise exception 'Dieses Angebot wurde schon entschieden.'; end if;
  perform public.inventory_add(v_offer.item_id, v_offer.game_id, v_offer.from_user, v_offer.quantity, v_offer.used, true);
  update public.item_offers set status = 'cancelled', decided_at = now() where id = v_offer.id;
end;
$$;

-- Rechte
revoke execute on function public.set_item_used(uuid, int) from public, anon;
revoke execute on function public.set_camp_open(uuid, boolean) from public, anon;
revoke execute on function public.camp_contents(uuid) from public, anon;
revoke execute on function public.drop_at_camp(uuid, int) from public, anon;
revoke execute on function public.take_from_camp(uuid, int) from public, anon;
revoke execute on function public.offer_item(uuid, uuid, int) from public, anon;
revoke execute on function public.answer_item_offer(uuid, boolean) from public, anon;
revoke execute on function public.cancel_item_offer(uuid) from public, anon;
grant execute on function public.set_item_used(uuid, int) to authenticated;
grant execute on function public.set_camp_open(uuid, boolean) to authenticated;
grant execute on function public.camp_contents(uuid) to authenticated;
grant execute on function public.drop_at_camp(uuid, int) to authenticated;
grant execute on function public.take_from_camp(uuid, int) to authenticated;
grant execute on function public.offer_item(uuid, uuid, int) to authenticated;
grant execute on function public.answer_item_offer(uuid, boolean) to authenticated;
grant execute on function public.cancel_item_offer(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 7) Live-Updates
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['camps', 'camp_items', 'item_offers'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
