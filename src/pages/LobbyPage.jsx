import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { translateError } from '../lib/errors'
import { hpStatus, shortRaceName } from '../lib/party'
import { CLASSES, RACES, byKey } from '../data/srd'
import Avatar from '../components/Avatar'
import ListRow, { List, RowIcon } from '../components/ListRow'
import XpDialog from '../components/party/XpDialog'
import { formatXp, xpProgress } from '../data/levels'
import Modal from '../components/Modal'
import GameNav from '../components/GameNav'
import PartyCardDetails from '../components/party/PartyCardDetails'
import { ConditionIcons } from '../components/party/Conditions'
import { ask } from '../lib/confirm'
import PageSkeleton from '../components/Skeleton'
import CampPanel from '../components/library/CampPanel'

// "key" sorgt dafür, dass beim Wechsel in eine andere Runde alles frisch geladen wird
export default function LobbyPage() {
  const { gameId } = useParams()
  return <Lobby key={gameId} gameId={gameId} />
}

function Lobby({ gameId }) {
  const { profile } = useAuth()
  const navigate = useNavigate()

  const [game, setGame] = useState(null)
  const [members, setMembers] = useState(null) // null = lädt noch
  const [cards, setCards] = useState([]) // Gruppenkarten aller Charaktere
  const [openFinds, setOpenFinds] = useState(0) // offene Fundstücke (nur Spielleiter)
  const [selectedId, setSelectedId] = useState(null) // geöffnete Charakterkarte
  const [error, setError] = useState('')
  const [live, setLive] = useState(false)
  const [copied, setCopied] = useState(false)
  const [activeMap, setActiveMap] = useState(null) // gerade gezeigte Karte
  const [myXp, setMyXp] = useState(null) // { xp, level } meines Charakters
  const [awarding, setAwarding] = useState(false)
  const [notice, setNotice] = useState('')
  const [freeHeroes, setFreeHeroes] = useState([]) // meine Helden ohne Runde
  const [ruleCount, setRuleCount] = useState(null) // Anzahl Hausregeln

  const backToDashboard = useCallback(
    (notice) => navigate('/', { replace: true, state: notice ? { notice } : undefined }),
    [navigate]
  )

  // Runde laden (nur sichtbar, wenn ich Mitglied bin)
  useEffect(() => {
    let cancelled = false
    supabase
      .from('games')
      .select('id, name, invite_code, owner_id, created_at')
      .eq('id', gameId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        if (!data) backToDashboard('Diese Runde gibt es nicht oder du bist kein Mitglied.')
        else setGame(data)
      })
    return () => {
      cancelled = true
    }
  }, [gameId, backToDashboard])

  // Teilnehmer + Gruppenkarten laden
  const loadMembers = useCallback(async () => {
    const [{ data, error }, { data: partyCards }] = await Promise.all([
      supabase
        .from('game_members')
        .select('user_id, role, joined_at, profiles(username)')
        .eq('game_id', gameId)
        .order('joined_at', { ascending: true }),
      supabase.from('party_cards').select('*').eq('game_id', gameId).order('name'),
    ])

    if (error) {
      setError(translateError(error.message))
      return
    }
    // Wurde ich entfernt oder die Runde gelöscht? Dann zurück zur Übersicht.
    if (!data.some((m) => m.user_id === profile.id)) {
      backToDashboard('Du bist nicht mehr Teil dieser Runde.')
      return
    }
    setMembers(data)
    setCards(partyCards ?? [])
    // Offene Funde zählen (Spieler sehen nur ihre eigenen – angezeigt wird es nur dem Spielleiter)
    const { count } = await supabase
      .from('item_requests')
      .select('id', { count: 'exact', head: true })
      .eq('game_id', gameId)
      .eq('status', 'pending')
    setOpenFinds(count ?? 0)
    // Gerade gezeigte Karte (Fehler ignorieren, falls die Kartenfunktion noch nicht eingerichtet ist)
    const { data: map } = await supabase.from('battle_maps').select('id, name').eq('game_id', gameId).eq('active', true).maybeSingle()
    setActiveMap(map ?? null)
    // Meine EP (Fehler ignorieren, falls die EP-Funktion noch nicht eingerichtet ist)
    const { data: mine } = await supabase.from('characters').select('xp, level').eq('game_id', gameId).eq('user_id', profile.id).maybeSingle()
    setMyXp(mine?.xp != null ? mine : null)
    // Helden aus „Meine Helden“, die mitgebracht werden können
    const { data: free } = await supabase
      .from('characters')
      .select('id, name, level, class, avatar_url')
      .eq('user_id', profile.id)
      .is('game_id', null)
      .order('name')
    setFreeHeroes(free ?? [])
    const { count: rules } = await supabase.from('house_rules').select('id', { count: 'exact', head: true }).eq('game_id', gameId)
    setRuleCount(rules ?? 0)
  }, [gameId, profile.id, backToDashboard])

  // Realtime: bei Änderungen an Teilnehmern oder Charakteren neu laden
  useEffect(() => {
    loadMembers()

    const channel = supabase
      .channel(`lobby-${gameId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_members', filter: `game_id=eq.${gameId}` }, () => loadMembers())
      // DELETE-Events lassen sich nicht filtern – wir laden einfach neu
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'game_members' }, () => loadMembers())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'party_cards', filter: `game_id=eq.${gameId}` }, () => loadMembers())
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'party_cards' }, () => loadMembers())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'battle_maps', filter: `game_id=eq.${gameId}` }, () => loadMembers())
      .subscribe((status) => setLive(status === 'SUBSCRIBED'))

    // Neue Protokoll-Meldung (z. B. Fund gemeldet) → Zähler aktualisieren
    const onGameLog = (e) => e.detail?.game_id === gameId && loadMembers()
    window.addEventListener('dnd:game-log', onGameLog)

    return () => {
      window.removeEventListener('dnd:game-log', onGameLog)
      supabase.removeChannel(channel)
    }
  }, [gameId, loadMembers])

  if (!game || !members) {
    return <PageSkeleton text="Betrete die Lobby …" />
  }

  const me = members.find((m) => m.user_id === profile.id)
  const isGM = me?.role === 'gm'
  const gm = members.find((m) => m.role === 'gm')
  const players = members.filter((m) => m.role !== 'gm')
  const cardOf = (userId) => cards.find((c) => c.user_id === userId)
  const myCard = cardOf(profile.id)
  const selectedCard = cards.find((c) => c.character_id === selectedId)
  const playerNameOf = (userId) => members.find((m) => m.user_id === userId)?.profiles?.username

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(game.invite_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Zwischenablage nicht verfügbar – der Code steht ja groß da
    }
  }

  async function updateConditions(card, conditions) {
    setCards((prev) => prev.map((c) => (c.character_id === card.character_id ? { ...c, conditions } : c)))
    const { error } = await supabase.from('characters').update({ conditions }).eq('id', card.character_id)
    if (error) {
      setError(translateError(error.message))
      loadMembers()
    }
  }

  async function bringHero(hero) {
    if (!(await ask(`${hero.name} in „${game.name}“ mitbringen? Solange der Held hier ist, kann er in keiner anderen Runde mitspielen.`, { confirmLabel: '🧝 Mitbringen' }))) return
    const { error } = await supabase.rpc('bring_character', { p_character_id: hero.id, p_game_id: gameId })
    if (error) return setError(translateError(error.message))
    setNotice(`🧝 ${hero.name} ist jetzt in dieser Runde dabei!`)
    loadMembers()
  }

  async function removeMember(userId, name) {
    if (!(await ask(`${name} wirklich aus der Runde entfernen? Der Held kehrt in die Heldenliste des Spielers zurück.`))) return
    const { error } = await supabase.from('game_members').delete().eq('game_id', gameId).eq('user_id', userId)
    if (error) setError(translateError(error.message))
  }

  async function leaveGame() {
    if (!(await ask('Willst du diese Runde wirklich verlassen? Dein Held kehrt in „Meine Helden“ zurück.'))) return
    const { error } = await supabase.from('game_members').delete().eq('game_id', gameId).eq('user_id', profile.id)
    if (error) setError(translateError(error.message))
    else backToDashboard('Du hast die Runde verlassen.')
  }

  async function deleteGame() {
    if (!(await ask(`Runde „${game.name}“ endgültig löschen? Alle Spieler verlieren den Zugang – ihre Helden bleiben in „Meine Helden“ erhalten.`))) return
    const { error } = await supabase.from('games').delete().eq('id', gameId)
    if (error) setError(translateError(error.message))
    else backToDashboard('Die Runde wurde gelöscht.')
  }

  const raceClass = (card) =>
    [shortRaceName(byKey(RACES, card.race)?.name), byKey(CLASSES, card.class)?.name].filter(Boolean).join(' · ')
  // Gruppe: alle anderen Spieler (mein eigener Held steht schon oben)
  const others = players.filter((m) => m.user_id !== profile.id)

  return (
    <div className="space-y-6">
      <GameNav gameId={gameId} />

      {/* ---------- Kopf: Name der Runde (schlicht) ---------- */}
      <header>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={isGM ? 'badge-gm' : 'badge-player'}>{isGM ? '📜 Du leitest diese Runde' : '🗡️ Spieler'}</span>
          <span className="flex items-center gap-1.5 text-stone-500">
            <span className={`h-2 w-2 rounded-full ${live ? 'animate-pulse bg-emerald-400' : 'bg-stone-600'}`} />
            {live ? 'Live' : 'Verbinde …'}
          </span>
        </div>
        <h1 className="title mt-1 break-words text-3xl">{game.name}</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          {players.length === 0 ? 'Noch keine Gefährten' : `${players.length} ${players.length === 1 ? 'Gefährte' : 'Gefährten'}`}
          {gm && <> · Spielleiter: <span className="text-stone-300">{gm.profiles?.username ?? 'Unbekannt'}</span></>}
        </p>
      </header>

      {error && <p className="alert-error">{error}</p>}
      {notice && <p className="alert-info">{notice}</p>}

      {/* ---------- 1. Mein Held / Spielleiter ---------- */}
      {isGM ? (
        <button type="button" className="btn-primary w-full py-3 sm:w-auto sm:px-8" onClick={() => setAwarding(true)}>✨ EP verteilen</button>
      ) : myCard ? (
        <HeroCard card={myCard} xp={myXp} subtitle={raceClass(myCard)} gameId={gameId} onDetails={() => setSelectedId(myCard.character_id)} />
      ) : (
        <section className="rounded-2xl border border-violet-800/50 bg-gradient-to-br from-violet-950/50 to-stone-900/80 p-5 text-center">
          <p className="text-4xl" aria-hidden>🧝</p>
          <h2 className="title mt-1 text-2xl">Erschaffe deinen Helden</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-stone-400">Wähle Volk, Klasse und Werte – die App rechnet alles für dich aus.</p>
          <Link to={`/runde/${gameId}/charakter/neu`} className="btn-primary mt-4">✨ Charakter erstellen</Link>
          {freeHeroes.length > 0 && (
            <div className="mt-5 space-y-2 border-t border-stone-800 pt-4 text-left">
              <p className="text-center text-sm text-stone-400">… oder bring einen deiner Helden mit</p>
              <List>
                {freeHeroes.map((h) => (
                  <li key={h.id}>
                    <ListRow
                      icon={<Avatar name={h.name} src={h.avatar_url} cls={h.class} />}
                      title={h.name}
                      subtitle={`Stufe ${h.level}`}
                      right={<span className="text-sm text-amber-300">mitbringen →</span>}
                      onClick={() => bringHero(h)}
                    />
                  </li>
                ))}
              </List>
            </div>
          )}
        </section>
      )}

      {/* ---------- 2. Die Gruppe ---------- */}
      <section className="space-y-2">
        <h2 className="px-1 text-sm font-semibold uppercase tracking-wider text-stone-500">{isGM ? 'Deine Gruppe' : 'Deine Gefährten'}</h2>
        {others.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-700 p-5 text-center text-sm text-stone-400">
            {isGM ? 'Noch keine Spieler da.' : 'Du bist noch allein unterwegs.'} Teile den Einladungscode unten mit deiner Gruppe!
          </p>
        ) : (
          <List>
            {others.map((m) => {
              const card = cardOf(m.user_id)
              const name = m.profiles?.username ?? 'Unbekannt'
              const hp = card ? hpStatus(card.hp_percent) : null
              return (
                <li key={m.user_id} className="flex items-center">
                  <div className="min-w-0 flex-1">
                    <ListRow
                      icon={card ? <Avatar name={card.name} src={card.avatar_url} cls={card.class} /> : <RowIcon>⏳</RowIcon>}
                      title={card ? card.name : name}
                      subtitle={card ? `${raceClass(card)} · Stufe ${card.level} · ${name}` : `${name} · erschafft noch einen Helden`}
                      right={card ? <ConditionIcons conditions={card.conditions} /> : <span />}
                      onClick={card ? () => setSelectedId(card.character_id) : undefined}
                    >
                      {card && (
                        <span className="mt-1 block h-1 max-w-40 overflow-hidden rounded-full bg-stone-800" title={hp.label}>
                          <span className={`block h-full ${hp.bar}`} style={{ width: `${card.hp_percent ?? 100}%` }} />
                        </span>
                      )}
                    </ListRow>
                  </div>
                  {isGM && (
                    <button onClick={() => removeMember(m.user_id, name)} className="mr-2 rounded-md px-2 py-1 text-stone-600 hover:bg-red-950/60 hover:text-red-300" title={`${name} entfernen`} aria-label={`${name} entfernen`}>
                      ✕
                    </button>
                  )}
                </li>
              )
            })}
          </List>
        )}
      </section>

      {/* ---------- 3. Bereiche der Runde ---------- */}
      <section className="space-y-2">
        <h2 className="px-1 text-sm font-semibold uppercase tracking-wider text-stone-500">Bereiche</h2>
        <List>
          <li>
            <ListRow to={`/runde/${gameId}/karte`} icon={<RowIcon tone={activeMap ? 'emerald' : 'stone'}>🗺️</RowIcon>} title="Karte"
              subtitle={activeMap ? `👁️ Gezeigt: ${activeMap.name}` : isGM ? 'Nebelkarten & Tisch-Bildschirm' : 'Noch keine Karte gezeigt'} highlight={!!activeMap} />
          </li>
          <li>
            <ListRow to={`/runde/${gameId}/bibliothek`} icon={<RowIcon>{isGM ? '📚' : '🎒'}</RowIcon>} title={isGM ? 'Bibliothek' : 'Inventar & Bibliothek'}
              subtitle="Gegenstände, Handouts & Effekte"
              right={isGM && openFinds > 0 ? <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-stone-950">🔍 {openFinds}</span> : undefined} />
          </li>
          <li>
            <ListRow to={`/runde/${gameId}/hausregeln`} icon={<RowIcon>🏠</RowIcon>} title="Hausregeln"
              subtitle={ruleCount ? `${ruleCount} ${ruleCount === 1 ? 'Regel' : 'Regeln'} bei euch am Tisch` : isGM ? 'Noch keine – jetzt festlegen' : 'Es gelten die normalen Regeln'} />
          </li>
        </List>
      </section>

      {/* ---------- Rastplatz (Spieler sehen ihn nur, wenn er offen ist) ---------- */}
      <CampPanel gameId={gameId} isGM={isGM} />

      {/* ---------- Einladung + Verlassen ---------- */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-800 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-sm text-stone-500">🔑 Code</span>
          <span className="font-display text-xl font-bold tracking-[0.2em] text-amber-300">{game.invite_code}</span>
          <button onClick={copyCode} className="text-sm text-amber-500 hover:text-amber-300">{copied ? '✓ Kopiert' : 'Kopieren'}</button>
        </div>
        {isGM ? (
          <button onClick={deleteGame} className="text-sm text-stone-600 hover:text-red-300">Runde löschen</button>
        ) : (
          <button onClick={leaveGame} className="text-sm text-stone-600 hover:text-red-300">Runde verlassen</button>
        )}
      </section>

      {awarding && (
        <Modal onClose={() => setAwarding(false)}>
          <XpDialog
            gameId={gameId}
            onDone={(message) => {
              setAwarding(false)
              setNotice(message)
            }}
          />
        </Modal>
      )}

      {/* Charakterkarte als Pop-up */}
      {selectedCard && (
        <Modal onClose={() => setSelectedId(null)}>
          <PartyCardDetails
            card={selectedCard}
            playerName={playerNameOf(selectedCard.user_id)}
            canEditConditions={isGM || selectedCard.user_id === profile.id}
            onConditionsChange={(conditions) => updateConditions(selectedCard, conditions)}
            sheetLink={
              isGM || selectedCard.user_id === profile.id
                ? `/runde/${gameId}/charakter/${selectedCard.character_id}`
                : null
            }
          />
        </Modal>
      )}
    </div>
  )
}

// Großer Kasten „Dein Held“ ganz oben
function HeroCard({ card, xp, subtitle, gameId, onDetails }) {
  const status = hpStatus(card.hp_percent)
  const progress = xp ? xpProgress(xp.xp, xp.level) : null
  return (
    <section className="rounded-2xl border border-violet-800/50 bg-gradient-to-br from-violet-950/50 via-stone-900/80 to-stone-950 p-4 sm:p-5">
      <div className="flex items-center gap-4">
        <button type="button" onClick={onDetails} className="relative shrink-0 rounded-full" title="Details & Zustände">
          <Avatar name={card.name} src={card.avatar_url} cls={card.class} size="lg" />
          <span className="absolute -bottom-1 -right-1 rounded-full border border-amber-600 bg-stone-950 px-1.5 text-xs font-bold text-amber-300">{card.level}</span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-widest text-violet-300/80">Dein Held</p>
          <h2 className="title truncate text-2xl">{card.name}</h2>
          <p className="truncate text-sm text-stone-400">{subtitle}</p>
        </div>
        <ConditionIcons conditions={card.conditions} max={3} />
      </div>
      <div className="mt-3 space-y-1.5">
        <div className="flex items-center gap-2 text-xs">
          <span className={`w-28 shrink-0 ${status.text}`}>❤️ {status.label}</span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-800">
            <span className={`block h-full ${status.bar}`} style={{ width: `${card.hp_percent ?? 100}%` }} />
          </span>
        </div>
        {progress && (
          <div className="flex items-center gap-2 text-xs">
            <span className={`w-28 shrink-0 ${progress.canLevelUp ? 'font-semibold text-amber-300' : 'text-amber-400/80'}`}>
              {progress.canLevelUp ? '⬆️ Aufstieg bereit' : `✨ ${formatXp(progress.xp)} EP`}
            </span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-800" title={progress.next ? `noch ${formatXp(progress.missing)} bis Stufe ${progress.nextLevel}` : 'Höchste Stufe'}>
              <span className="block h-full bg-gradient-to-r from-amber-600 to-amber-300" style={{ width: `${progress.percent}%` }} />
            </span>
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to={`/runde/${gameId}/charakter/${card.character_id}`} className="btn-primary flex-1 px-4 py-2 text-sm">📜 Charakterbogen</Link>
        {progress?.canLevelUp && (
          <Link to={`/runde/${gameId}/charakter/${card.character_id}/aufstieg`} className="btn-primary levelup-ready px-4 py-2 text-sm">⬆️ Aufsteigen</Link>
        )}
        <Link to={`/runde/${gameId}/charakter/${card.character_id}?tab=inventar`} className="btn-ghost">🎒 Inventar</Link>
      </div>
    </section>
  )
}

