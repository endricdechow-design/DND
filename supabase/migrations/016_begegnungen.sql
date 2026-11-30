-- =====================================================================
--  016 – BEGEGNUNGEN
--  Vorbereitete Begegnungen (z. B. „4 Goblins im Wachraum“) gehören zu
--  einer Nebelkarte. Fügt NUR EINE NEUE SPALTE hinzu – bestehende Daten
--  bleiben unverändert.
--
--  So benutzt du diese Datei:
--  Supabase → SQL Editor → New query → kompletten Inhalt einfügen → Run.
--  Voraussetzung: 001 bis 015 wurden bereits ausgeführt.
--  Das Skript kann gefahrlos mehrfach ausgeführt werden.
-- =====================================================================

-- [{ id, name, notes, monsters: [{ key, count }] }]
alter table public.battle_maps add column if not exists encounters jsonb not null default '[]'::jsonb;

-- Fertig! 📋
