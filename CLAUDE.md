# Projekt-Hinweise für Claude

D&D-5e-Web-App für eine private Spielrunde. Die Entwickler sind **Programmier-Anfänger**:
Antworten und Erklärungen auf **Deutsch**, einfach und Schritt für Schritt. Sie installieren nichts lokal –
Claude baut, testet und pusht; die Seite wird automatisch aus `main` veröffentlicht.

## Stack
- React 19 + Vite, Routing mit `react-router`
- Tailwind CSS v4 (`@tailwindcss/vite`); wiederverwendbare Klassen in `src/index.css`
  (`card`, `title`, `input`, `label`, `btn-primary`, `btn-secondary`, `btn-ghost`, `btn-danger`, `badge-gm`, `badge-player`, `alert-error`, `alert-info`)
- Supabase (Auth, Postgres mit RLS, Realtime, später Storage) – Client in `src/lib/supabase.js`
- Öffentliche Supabase-Werte stehen bewusst in `.env` (Publishable Key). Nie einen secret/service_role Key committen.

## Struktur
- Sicherheitsfragen **nie** mit `confirm()`, sondern `await ask('… löschen?')` aus `src/lib/confirm.jsx` (eigenes Fenster, rot bei löschen/entfernen).
- `src/lib/` – Supabase-Client, Auth-Kontext (`useAuth()` → `session`, `profile`, `signOut`, `updateUsername`), Fehlerübersetzung
- `src/pages/` – eine Datei pro Seite; `src/components/` – wiederverwendbare Bausteine (`character/` für den Erschaffungs-Assistenten, `party/` für die Gruppenansicht, `library/` für die Bibliothek,
  `Modal.jsx` für Pop-ups (per Portal in `<body>`), `ImageZoom.jsx` = Bild groß anzeigen (z. B. Avatar in der Gruppenkarte), `AreaTile.jsx` = Kachel zu einem Bereich (Lobby + Startseite), `NameDialog.jsx` = kleines Namens-Pop-up, `PageHeader.jsx` = einheitlicher, schlichter Seitenkopf, `ListRow.jsx` (+ `List`, `RowIcon`) = schmale Listenzeilen
  (ruhiger Stil: Listen statt großer Kacheln – Startseite, Lobby), `Skeleton.jsx` = Lade-Platzhalter,
  `GameNav.jsx` = obere Navigation einer Runde (nur PC), `BottomNav.jsx` = feste Leiste unten am Handy auf **jeder** Seite
  (in einer Runde deren Bereiche, sonst Start/Letzte Runde/Kompendium/Werkstatt; Tabs aus `src/lib/roundTabs.js`;
  schwebende Elemente mit Klasse `above-bottom-nav`), `Collapsible.jsx` = aufklappbarer Bereich (Bibliothek: standardmäßig zu),
  `GiftNotifier.jsx` = globale Einblendung bei neuen Zuteilungen, `AppTour.jsx` = App-Rundgang (Texte in `src/data/tour.js`,
  Bilder in `public/tour/*.jpg`; öffnet beim ersten Besuch, sonst über das Profil-Menü, `openTour()`))
- `src/data/srd.js` – Regeldaten (Völker, Klassen, Fertigkeiten, Rüstungen …); `src/lib/character.js` – alle Berechnungen
  (`deriveCharacter(row)`, TP-Aufschlüsselung `hpBreakdown` → `character/HpBreakdown.jsx`, RK über `armorClassParts` mit
  `data.defenseStyle` (Kampfstil Verteidigung), `data.draconic` (Drachenblut-Zauberer), `data.acBonus` (Sonstiges)). Abgeleitete Werte (TP-Maximum, RK, Boni) werden **nie** gespeichert, sondern immer berechnet.
- `src/data/catalog.js` – Vorschlagskatalog für die Bibliothek (`searchCatalog(type, text)`); Einträge mit `stat`
  (Kurzinfo, landet in `library_items.data.stat` und auf der Kachel)
- `src/data/spells.js` – Zauber (Grad 0–3) + `spellRules(class, level, mods)` (Plätze, Zähler, Modus known/prepared/spellbook).
  Auswahl/Plätze gespeichert in `characters.data.spells` `{ cantrips, known, prepared, slotsUsed }`; Zähler sind nur Hinweise.
  Komponenten in `src/components/spells/`. Grade 4–9 fehlen noch.
- `src/data/compendium/` – Kompendium: `rules.js` (Regeln/Glossar/SL-Tipps als kompakte Arrays), `monsters.js` (SRD-Werte),
  `index.js` (führt alles zusammen: Regeln, Zustände, Fertigkeiten, Zauber, Katalog, Völker, Klassen, Monster + `searchCompendium`).
  IDs `kategorie:schlüssel`; ⓘ-Symbole über `<InfoTip id="…" />`. `src/lib/compendium.jsx` = Provider (Pop-up + Hausregeln).
  Tabelle `house_rules` (Migration 007): lesen alle Mitglieder, schreiben nur Spielleiter. Seite `HouseRulesPage.jsx`
  (`/runde/:id/hausregeln`, mit `?start=1` direkt nach „Runde erstellen“: Vorlagen aus `src/data/houseRuleTemplates.js`,
  Auswahl `compendium/TemplatePicker.jsx`). Migration 013: Trigger meldet Änderungen an alle Spieler (`game_log` kind `house_rule`).
- Werkstatt (Migration 008): Tabellen `adventures` (Besitzer, `share_code`) und `adventure_items` (type inkl. `npc`), nur für den
  Besitzer sichtbar. RPCs `load_adventure_into_game` (kopiert versteckt in die Bibliothek, Ordner = Abenteuername,
  `data.source.item_id` verhindert Doppelte, NSC → handout mit `data.npc`) und `import_shared_adventure(code)`.
  Bilder im Bucket `workshop` (Ordner = User-ID; werden beim Löschen bewusst nicht entfernt, da Runden sie nutzen).
  Seiten `WorkshopPage.jsx`, `AdventurePage.jsx`, Editor in `src/components/workshop/`.
- Feedback (Migration 009): Tabellen `feedback`, `app_admins` (Betreiber; erster `claim_app_admin()` gewinnt), `app_settings`
  (`ntfy_topic`, nur Betreiber). Trigger `notify_new_feedback` → `send_push` → `pg_net` POST an ntfy.sh (Fehler werden geschluckt).
  Bilder im Bucket `feedback`. Komponenten `src/components/feedback/`, Seite `FeedbackPage.jsx`.
- Nebelkarte (Migration 010): Tabelle `battle_maps` (game_id, image_url, `fog` = Liste von Aufdeck-/Verdeck-Schritten,
  `rooms` = vorbereitete Räume, `view` = Blick des Tisch-Bildschirms, `active` = wird gezeigt, max. eine je Runde).
  Spieler lesen nur die aktive Karte. RPC `show_battle_map`. Aufdecken landet im `MapEditor` zuerst als **Entwurf** (`pending`,
  grün, nur lokal) und wird erst mit „Freigeben“ + Sicherheitsfrage gespeichert; Verdecken wirkt sofort. Offener Entwurf:
  Links in der App und Kartenwechsel fragen nach (Klick-Abfangen in `MapEditor`, da `BrowserRouter` keinen Blocker kann).
  📏 Messen: Knopf bei den Zoom-Knöpfen jeder Karte (`MapCanvas`, nichts wird gespeichert; Felder nach Spielregel, dazu Luftlinie). Formen relativ zum Bild (0…1), Logik in `src/lib/fog.js`,
  Anlegen/Löschen in `src/lib/maps.js` (Bild aus der Bibliothek wird kopiert), Komponenten in `src/components/map/`
  (`MapCanvas` = Anzeige + Zoom + Zeichnen; Nebelrand bewusst **ohne** Weichzeichnung, sonst sieht man mehr als aufgedeckt; Spieler/Tisch (`fogStyle` opaque): **endloser Nebel**
  rund ums Bild (`EndlessFog`/`FogDrift`, Wolken-Kacheln exakt wie im Canvas ausgerichtet) und Start-Blick/⤢ auf den aufgedeckten Bereich
  (`revealedBounds` in `fog.js`) – Kartengröße und Lage bleiben geheim; Nebel = Wolken-Textur `cloudTexture()` + ziehende Schwaden `.fog-drift`), Seite `MapPage.jsx` (`/runde/:id/karte`). Werkstatt-Karten speichern Räume in
  `data.rooms` (werden beim Anlegen übernommen). Kanal `map-<gameId>` (Broadcast `changed`).
- Raster (Migration 014): `battle_maps.grid` jsonb `{ type, size, ox, oy, meters, show }` (Anteile der Bildbreite), Logik in
  `src/lib/grid.js` (`normalizeGrid`, `gridFromCell`, `playerGrid`, `roomSizeLabel`, Ausblenden beim Herauszoomen `gridOpacity`).
  Einstellen in `map/GridEditor.jsx` (Reiter „📐 Raster“, Werkstatt über `GridOverlay`, gespeichert in `data.grid`). Hauptweg:
  blauer Ausricht-Rahmen über n×n Felder (`MapCanvas` Props `gridFrame`/`onGridFrame`: im Rahmen ziehen = verschieben, Griff = Größe).
  Neu hochgeladene Karte öffnet direkt den Raster-Reiter.
- Spielfiguren + Kampf (Migration 015, nur neue Tabellen): `map_tokens` (kind hero/monster/npc, x/y relativ, size, hp, ac,
  `hidden` = nur SL, `initiative`), `combat_state` (je Runde: active, round, current_token_id). Spieler bewegen nur den eigenen
  Helden (RPC `move_token`) und tragen ihre Initiative ein (`set_initiative`); alles andere nur SL. Hook `src/lib/useTokens.js`
  (Daten + Aktionen, live), Logik `src/lib/tokens.js` (Größen, Einrasten `snapToGrid`, `initiativeOrder`, `monsterStats`),
  Komponenten `map/TokenLayer.jsx` (in MapCanvas, Figuren im Nebel sind für Spieler unsichtbar), `map/CombatTracker.jsx`,
  `map/FiguresPanel.jsx` (Reiter „⚔️ Figuren & Kampf“). Würfeln weiterhin am Tisch – nur Ergebnisse eintragen.
- Begegnungen (Migration 016, nur neue Spalte `battle_maps.encounters` `[{ id, name, notes, monsters: [{ key, count }] }]`):
  Werkstatt speichert sie in `data.encounters` der Karte (wird beim Anlegen übernommen). Schwierigkeit `src/lib/encounters.js`
  (EP-Schwellen je Stufe, Gruppen-Aufschlag), Editor `map/EncounterEditor.jsx`, im Spiel `map/EncounterList.jsx` („▶ Aufstellen“).
- Tisch-Bildschirm: `/tisch/:code` (`TablePage.jsx`, **ohne Anmeldung**, außerhalb von Layout). Tabelle `game_displays`
  (Code je Runde), RPCs `get_display_code`, `renew_display_code`, `get_display_state(code)` (auch für `anon`, liefert nie Räume),
  `get_display_version(code)` (Migration 013: winziger Stand, der Bildschirm lädt nur bei Änderung neu). Pinselstriche werden
  mit `simplifyStroke` vereinfacht, Koordinaten auf 3 Nachkommastellen.
- App/PWA: `public/manifest.webmanifest`, Symbole in `public/icons/`, `public/sw.js` (Service Worker cacht bewusst **nur** die
  Offline-Seite `public/offline.html` – keine alten Versionen), Registrierung in `src/main.jsx` (nur im Build).
  `src/lib/install.js` + `src/components/InstallApp.jsx` = „📱 Als App installieren“ im Profil-Menü (iPhone: Anleitung).
- Charakterbogen (`CharacterSheetPage.jsx`): Kopf + Reiter Kampf/Werte/Zauber/Inventar/Merkmale/Notizen (`?tab=…` in der Adresse).
- Zahlenfelder (Anzahl, Stufe …) mit `src/components/NumberField.jsx` (frei tippen/löschen, korrigiert erst beim Verlassen).
- Spielleiter-Schalter „🔍 Fund-Meldungen“ im Profil-Menü (`src/lib/notifyPrefs.js`, nur dieses Gerät); Bibliothek: „✅ Alle annehmen“ für offene Funde.
- Volk „Elf (Waldelf)“ (`wood_elf`) ist **nicht** aus dem SRD (Wunsch der Runde, eigene Kurzfassung). „Fee (Waldfee)“ (`fairy`) ist `retired`:
  nicht mehr wählbar, bleibt nur für evtl. bestehende Charaktere (`flexibleBonus` = +2/+1 frei, `raceChoices.plus2/plus1`).
- `src/data/levels.js` – Klassenfähigkeiten Stufe 2–20 und Stufen mit Attributserhöhung
- `src/lib/avatars.js` – Bild verkleinern + in Storage-Bucket `avatars` hochladen (Pfad beginnt mit der User-ID)
- `wrangler.jsonc` – Veröffentlichung über **Cloudflare** (Workers Builds: `npm run build` → `npx wrangler deploy`, Ordner `dist`).
  `netlify.toml` ist nur noch ein Überbleibsel (Netlify-Kontingent war aufgebraucht).
- Pro fertigem Feature **einmal** nach `main` pushen (jeder Push = ein Build), Kleinkram sammeln.
- `supabase/migrations/NNN_name.sql` – nummerierte, **idempotente** SQL-Skripte, die der Nutzer selbst im Supabase SQL Editor ausführt.
  Neue Änderungen = neue Datei, alte nie umschreiben. Nach dem Pushen dem Nutzer sagen, welche Datei er ausführen muss.

## Datenmodell & Regeln
- Tabelle `characters`: ein Charakter pro Spieler und Runde; Kernfelder als Spalten, alles Weitere in `data` (jsonb).
  Lesbar **nur für Besitzer und Spielleiter**. „Meine Helden“ (Migration 012): `game_id` darf null sein (Held ohne Runde,
  Routen `/helden/neu`, `/helden/:id`, `/helden/:id/bearbeiten|aufstieg`). In eine Runde nur per RPC `bring_character`;
  Runde verlassen/gelöscht → `game_id` wird null (Held bleibt). Zurücklegen = Besitzer setzt `game_id` auf null. `hp_max` ist ein Cache (App schreibt den berechneten Wert) für den Lebensbalken.
- Tabelle `party_cards`: öffentliche Gruppenkarte je Charakter (Name, Bild, Stufe, `hp_percent`, `conditions`, `public_notes`),
  lesbar für alle Mitglieder, wird **nur per Trigger** aus `characters` befüllt – nie direkt schreiben.
- Erfahrungspunkte (Migration 011): `characters.xp`; Tabelle in `src/data/levels.js` (`xpForLevel`, `xpProgress`) und SQL `xp_for_level`.
  Trigger `guard_character_xp`: nur Spielleiter ändert EP, Spieler steigen nur mit genug EP auf (SL-Stufe setzen hebt EP an).
  RPC `award_xp(game, user_ids, amount, split, reason)` → Protokoll `xp_awarded` an jeden Spieler. Dialog `party/XpDialog.jsx` (Lobby).
- `data.levelUps` = Liste der Aufstiege `{ level, hpRoll (null = Durchschnitt), asi?: { dex: 1, … }, date }`;
  fließt in `deriveCharacter` ein (TP, Attribute). Spieler steigen nur über den Assistenten auf;
  der Spielleiter darf die Stufe im Bearbeiten-Dialog direkt setzen (spätere `levelUps` werden dann verworfen).
- `data.notes` = öffentliche Notizen (landen in der Gruppenkarte), `data.privateNotes` = nur Besitzer + Spielleiter.
- Tabellen `library_items` (type: item/map/handout/effect, `visibility` hidden/all, `folder`, `data`) und
  `library_assignments` (Eintrag ↔ Spieler). Nur der Spielleiter schreibt. Bilder im Bucket `library`, Ordner = game_id.
  Die Bibliotheksseite sendet nach Änderungen ein Broadcast `changed` auf Kanal `library-<gameId>`, damit Spieler neu laden.
- Tabelle `game_log` (Protokoll, z. B. `item_used`), lesbar für Spielleiter + eigene Einträge, geschrieben nur per RPC.
  RPC `use_library_item(item_id)`: Spieler verbraucht einen eigenen Gegenstand (Zuteilung weg + Protokolleintrag).
  `GameLogNotifier.jsx` zeigt dem Spielleiter neue Einträge an.
- Gegenstände teilen (Migration 017): `library_assignments.used` = Stück „gebraucht“ (bleibt im Inventar), Art je Gegenstand
  aus `src/lib/itemUsage.js` (`consume`/`use`/`none`, SL kann `data.usage` setzen). Knöpfe in `library/ItemActions.jsx`.
  Rastplatz: Tabellen `camps` (open) + `camp_items`, RPCs `set_camp_open`, `camp_contents`, `drop_at_camp`, `take_from_camp`
  (`library/CampPanel.jsx`, Hook `src/lib/useCamp.js`, in Lobby + Inventar). Weitergeben: Tabelle `item_offers`, RPCs `offer_item`,
  `answer_item_offer`, `cancel_item_offer` (`library/OffersPanel.jsx`). Selbst bewegte Gegenstände werden mit `created_at` 2000-01-01
  eingetragen → keine Geschenk-Einblendung. Laden mit `selectAssignments` (klappt auch ohne Spalte `used`).
- Gruppeninventar (Migration 018): Gegenstände „für alle freigeschaltet“ = Gruppeninventar, `library_items.group_quantity`
  (leer = 1). RPC `take_group_item` (Spieler nimmt ohne SL; leer → Eintrag wird wieder versteckt). Anzeige `GroupTake` in `LibraryViewer`.
- Preise: `library_items.data.price` (und Werkstatt `data.price`) **in Kupfer** (1 GM = 100, 1 SM = 10); `src/lib/money.js`
  (`formatPrice`, `toCopper`), Eingabe `library/PriceInput.jsx`, SRD-Preise im Katalog (`PRICES`, magische Gegenstände ohne Preis).
- Inventar (Migration 006): `library_assignments.quantity`, Gewicht in `library_items.data.weight` (kg pro Stück),
  `characters.carry_capacity` (Cache, App schreibt Stärke × 7,5 – siehe `src/lib/inventory.js`).
  Tabelle `item_requests` (Fundstücke, status pending/approved/rejected). RPCs: `request_found_item` (prüft Überladung
  serverseitig), `decide_item_request` (nur Spielleiter, legt Eintrag im Ordner „Fundstücke“ an), `give_library_item`
  (erhöht Anzahl), `use_library_item` (zieht 1 ab). `game_log.target_user_id` = Meldung an genau diesen Spieler.
- Benachrichtigungen (Geschenk, Protokoll) nutzen Realtime **und** regelmäßiges Nachschauen als Absicherung;
  Anzeige über `src/lib/useTimedQueue.js` (10 s, feste Ablaufzeit, Ablaufbalken). `GameLogNotifier` sendet
  zusätzlich das Fenster-Ereignis `dnd:game-log`, auf das z. B. die Bibliothek mit Neuladen reagiert.
  Einblendungen sind antippbar: Ziele in `src/lib/notifyTargets.js` (Geschenk → Inventar-Reiter, EP → Bogen, Funde → Bibliothek).
- `src/lib/images.js` – generisches Verkleinern/Hochladen/Löschen von Bildern (Avatare und Bibliothek nutzen es).
- Würfeln passiert bewusst am echten Tisch – keine Würfelfunktion einbauen, außer der Nutzer wünscht es.
- Rollen gelten **pro Runde**: `game_members.role` ist `'gm'` (Spielleiter, Ersteller) oder `'player'`.
- Zugriff über RLS; Hilfsfunktionen `is_game_member(game_id)` und `is_game_master(game_id)` (security definer) nutzen,
  um Rekursion in Policies zu vermeiden. Schreibvorgänge mit Logik (z. B. Code erzeugen) als `security definer`-RPC.
- Live-Updates: Tabelle zur Publikation `supabase_realtime` hinzufügen; im Client bei Änderungen neu laden.
- Spielinhalte nur aus dem frei lizenzierten **SRD 5.1 (CC-BY-4.0)**, keine geschützten Texte aus Büchern.

## Prüfen vor dem Commit
- `npm run build` und `npm run lint` müssen durchlaufen.
- UI-Texte auf Deutsch, dunkles Fantasy-Design beibehalten, mobil nutzbar (ab 360 px Breite).
