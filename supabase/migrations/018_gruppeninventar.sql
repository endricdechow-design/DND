-- =====================================================================
--  018 – GRUPPENINVENTAR: Spieler nehmen sich selbst etwas
--  Gegenstände, die der Spielleiter „für alle freigeschaltet“ hat, liegen
--  im Gruppeninventar. Jeder Spieler kann sich davon etwas nehmen – ohne
--  dass der Spielleiter es einzeln geben muss.
--  library_items.group_quantity = wie viele Stück noch im Gruppeninventar
--  liegen (leer = 1 Stück). Ist alles genommen, wird der Eintrag wieder
--  versteckt (wer ihn genommen hat, sieht ihn weiter in seinem Inventar).
--
--  Legt nur eine NEUE Spalte und eine neue Funktion an – nichts wird
--  gelöscht, die Bibliothek bleibt unverändert.
--
--  So benutzt du diese Datei:
--  Supabase → SQL Editor → New query → kompletten Inhalt einfügen → Run.
--  Voraussetzung: 001 bis 017 wurden bereits ausgeführt.
--  Das Skript kann gefahrlos mehrfach ausgeführt werden.
-- =====================================================================

alter table public.library_items add column if not exists group_quantity int;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'library_items_group_quantity_check') then
    alter table public.library_items add constraint library_items_group_quantity_check
      check (group_quantity is null or group_quantity >= 0);
  end if;
end $$;

create or replace function public.take_group_item(p_item_id uuid, p_quantity int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.library_items;
  v_stock int;
begin
  if auth.uid() is null then raise exception 'Du bist nicht angemeldet.'; end if;
  select * into v_item from public.library_items where id = p_item_id for update;
  if not found or v_item.type <> 'item' then raise exception 'Diesen Gegenstand gibt es nicht mehr.'; end if;
  if v_item.visibility <> 'all' then raise exception 'Das liegt nicht mehr im Gruppeninventar.'; end if;
  if not exists (select 1 from public.game_members where game_id = v_item.game_id and user_id = auth.uid() and role = 'player') then
    raise exception 'Nur Spieler dieser Runde können sich etwas nehmen.';
  end if;

  v_stock := coalesce(v_item.group_quantity, 1);
  if v_stock < 1 then raise exception 'Das Gruppeninventar ist davon leer.'; end if;
  if p_quantity < 1 or p_quantity > v_stock then
    raise exception 'Im Gruppeninventar liegen nur noch %.', v_stock;
  end if;

  perform public.check_capacity(v_item.game_id, auth.uid(), v_item.id, p_quantity);
  perform public.inventory_add(v_item.id, v_item.game_id, auth.uid(), p_quantity, 0, true);

  if v_stock - p_quantity <= 0 then
    update public.library_items set visibility = 'hidden', group_quantity = null where id = v_item.id;
  else
    update public.library_items set group_quantity = v_stock - p_quantity where id = v_item.id;
  end if;

  insert into public.game_log (game_id, user_id, kind, item_id, text)
  values (v_item.game_id, auth.uid(), 'item_taken', v_item.id,
          public.member_display_name(v_item.game_id, auth.uid()) || ' hat „' || v_item.name || '“'
          || case when p_quantity > 1 then ' ×' || p_quantity else '' end
          || ' aus dem Gruppeninventar genommen'
          || case when v_stock - p_quantity > 0 then ' (noch ' || (v_stock - p_quantity) || ')' else '' end);
end;
$$;

revoke execute on function public.take_group_item(uuid, int) from public, anon;
grant execute on function public.take_group_item(uuid, int) to authenticated;
