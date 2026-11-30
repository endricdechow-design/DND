import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { translateError } from '../lib/errors'
import { hpStatus } from '../lib/party'
import { lastGameId } from '../lib/roundTabs'
import { CLASSES, byKey } from '../data/srd'
import Avatar from '../components/Avatar'
import Modal from '../components/Modal'

/**
 * Startseite – bewusst ruhig:
 *  1. kleine Begrüßung
 *  2. „Weiterspielen“: eine große Karte für die zuletzt besuchte Runde
 *  3. Umschalter Runden | Helden als schmale Listen
 *  4. zwei Knöpfe „Runde erstellen“ / „Beitreten“ (Formular als Pop-up)
 */
export default function DashboardPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const notice = location.state?.notice

  const [games, setGames] = useState(null) // null = lädt noch
  const [listError, setListError] = useState('')
  const [hour] = useState(() => new Date().getHours()) // für die Begrüßung
  const [heroes, setHeroes] = useState(null) // alle meine Charaktere (mit und ohne Runde)
  const [activeMaps, setActiveMaps] = useState({}) // game_id → Name der gezeigten Karte
  const [tab, setTab] = useState('games') // 'games' | 'heroes'
  const [dialog, setDialog] = useState(null) // 'create' | 'join'

  // Alle Runden, in denen ich Mitglied bin – inkl. meiner Rolle, meinem Helden und der Spielerzahl
  const loadGames = useCallback(async () => {
    const { data, error } = await supabase
      .from('game_members')
      .select('role, games(id, name, invite_code, created_at)')
      .eq('user_id', profile.id)

    if (error) {
      setListError(translateError(error.message))
      return
    }
    const list = data
      .filter((row) => row.games)
      .map((row) => ({ ...row.games, role: row.role }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
    const ids = list.map((g) => g.id)
    const [{ data: cards }, { data: members }, { data: maps }] = ids.length
      ? await Promise.all([
          supabase.from('party_cards').select('game_id, character_id, name, avatar_url, level, race, class, hp_percent').eq('user_id', profile.id).in('game_id', ids),
          supabase.from('game_members').select('game_id, role').in('game_id', ids),
          supabase.from('battle_maps').select('game_id, name').eq('active', true).in('game_id', ids),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }]
    setActiveMaps(Object.fromEntries((maps ?? []).map((m) => [m.game_id, m.name])))
    setGames(
      list.map((g) => ({
        ...g,
        hero: cards?.find((h) => h.game_id === g.id) ?? null,
        playerCount: members?.filter((m) => m.game_id === g.id && m.role !== 'gm').length ?? 0,
      }))
    )
  }, [profile.id])

  useEffect(() => {
    loadGames()
    supabase
      .from('characters')
      .select('id, name, level, race, class, avatar_url, game_id, games(name)')
      .eq('user_id', profile.id)
      .order('name')
      .then(({ data }) => setHeroes(data ?? []))
  }, [loadGames, profile.id])

  const greeting = hour < 5 ? 'Gute Nacht' : hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hallo' : 'Guten Abend'
  // „Weiterspielen“: zuletzt besuchte Runde, sonst die neueste
  const last = lastGameId()
  const current = games?.find((g) => g.id === last) ?? games?.[0] ?? null
  const others = games?.filter((g) => g.id !== current?.id) ?? []
  // Noch keine Runden, aber Helden? Dann gleich die Helden zeigen
  const shownTab = tab === 'games' && games?.length === 0 && heroes?.length ? 'heroes' : tab

  return (
    <div className="space-y-6">
      {notice && <p className="alert-info">{notice}</p>}
      {listError && <p className="alert-error">{listError}</p>}

      {/* 1. Begrüßung */}
      <p className="font-display text-2xl text-stone-200">
        {greeting}, <span className="text-amber-200">{profile.username}</span>
      </p>

      {/* 2. Weiterspielen */}
      {games === null ? (
        <div className="skeleton h-48 rounded-2xl" />
      ) : current ? (
        <ContinueCard game={current} mapName={activeMaps[current.id]} onOpen={() => navigate(`/runde/${current.id}`)} />
      ) : (
        <section className="rounded-2xl border border-amber-900/40 bg-gradient-to-br from-amber-950/40 via-stone-900/80 to-violet-950/30 p-6 text-center">
          <p className="text-5xl" aria-hidden>🐉</p>
          <h1 className="title mt-2 text-2xl">Dein Abenteuer beginnt hier</h1>
          <p className="mx-auto mt-1 max-w-sm text-stone-400">Tritt der Runde deiner Freunde bei oder leite eine eigene.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-primary" onClick={() => setDialog('join')}>🔑 Runde beitreten</button>
            <button type="button" className="btn-ghost" onClick={() => setDialog('create')}>＋ Runde erstellen</button>
          </div>
        </section>
      )}

      {/* 3. Runden | Helden */}
      {games !== null && (games.length > 0 || heroes?.length > 0) && (
        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-900/80 p-1">
            {[
              ['games', `Runden`, games.length],
              ['heroes', `Helden`, heroes?.length ?? 0],
            ].map(([key, label, n]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-lg py-2 text-sm font-semibold transition ${shownTab === key ? 'bg-stone-700 text-amber-200' : 'text-stone-400 hover:text-stone-200'}`}
              >
                {label} <span className="font-normal text-stone-500">{n}</span>
              </button>
            ))}
          </div>

          {shownTab === 'games' ? (
            <ul className="divide-y divide-stone-800 overflow-hidden rounded-xl border border-stone-800 bg-stone-900/60">
              {(current ? [current, ...others] : others).map((g) => (
                <li key={g.id}>
                  <GameRow game={g} onOpen={() => navigate(`/runde/${g.id}`)} />
                </li>
              ))}
              {games.length === 0 && <li className="p-4 text-center text-sm text-stone-500">Noch keine Runden.</li>}
            </ul>
          ) : (
            <ul className="divide-y divide-stone-800 overflow-hidden rounded-xl border border-stone-800 bg-stone-900/60">
              {(heroes ?? []).map((h) => (
                <li key={h.id}>
                  <HeroRow hero={h} onOpen={() => navigate(h.game_id ? `/runde/${h.game_id}/charakter/${h.id}` : `/helden/${h.id}`)} />
                </li>
              ))}
              <li>
                <button type="button" onClick={() => navigate('/helden/neu')} className="flex w-full items-center gap-3 px-4 py-3 text-left text-violet-200 transition hover:bg-stone-800/60">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-violet-700 text-lg" aria-hidden>＋</span>
                  <span className="flex-1">
                    <span className="block font-semibold">Neuer Held</span>
                    <span className="block text-xs text-stone-500">auch ohne Runde – mitbringen kannst du ihn später</span>
                  </span>
                </button>
              </li>
            </ul>
          )}
        </section>
      )}

      {/* 4. Neue Runde */}
      {games?.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost justify-center py-3" onClick={() => setDialog('create')}>＋ Runde erstellen</button>
          <button type="button" className="btn-ghost justify-center py-3" onClick={() => setDialog('join')}>🔑 Beitreten</button>
        </div>
      )}

      {dialog && (
        <Modal onClose={() => setDialog(null)}>
          {dialog === 'create' ? (
            <CreateGameCard onCreated={(game) => navigate(`/runde/${game.id}/hausregeln?start=1`)} />
          ) : (
            <JoinGameCard onJoined={(game) => navigate(`/runde/${game.id}`)} />
          )}
        </Modal>
      )}
    </div>
  )
}

// Große Karte „Weiterspielen“
function ContinueCard({ game, mapName, onOpen }) {
  const isGM = game.role === 'gm'
  const hero = game.hero
  const hp = hero ? hpStatus(hero.hp_percent) : null
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative block w-full overflow-hidden rounded-2xl border border-amber-800/50 bg-gradient-to-br from-amber-950/50 via-stone-900/90 to-violet-950/40 p-5 text-left shadow-2xl shadow-black/50 transition hover:border-amber-500"
    >
      <span className="pointer-events-none absolute -bottom-6 -right-4 select-none text-[8rem] leading-none opacity-[0.06]" aria-hidden>🐉</span>
      <p className="relative text-xs font-semibold uppercase tracking-[0.25em] text-amber-500/90">▶ Weiterspielen</p>
      <h1 className="title relative mt-1 break-words text-2xl sm:text-3xl">{game.name}</h1>

      <div className="relative mt-4 flex items-center gap-3">
        {isGM ? (
          <>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-900/50 text-2xl" aria-hidden>📜</span>
            <p className="text-sm text-stone-300">Du leitest diese Runde · {game.playerCount} Spieler</p>
          </>
        ) : hero ? (
          <>
            <Avatar name={hero.name} src={hero.avatar_url} cls={hero.class} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-stone-100">{hero.name}</p>
              <p className="text-xs text-violet-300">{byKey(CLASSES, hero.class)?.name} · Stufe {hero.level}</p>
              <div className="mt-1.5 h-1.5 max-w-48 overflow-hidden rounded-full bg-stone-800" title={hp.label}>
                <div className={`h-full ${hp.bar}`} style={{ width: `${hero.hp_percent ?? 100}%` }} />
              </div>
            </div>
          </>
        ) : (
          <>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-dashed border-violet-700 text-2xl" aria-hidden>🧝</span>
            <p className="text-sm text-violet-200">Noch kein Held – jetzt erschaffen oder mitbringen</p>
          </>
        )}
      </div>

      <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-400">{mapName ? <span className="text-emerald-300">🗺️ Gezeigt: {mapName}</span> : ' '}</p>
        <span className="btn-primary px-4 py-2 text-sm">Zur Runde →</span>
      </div>
    </button>
  )
}

// Schmale Zeile einer Runde
function GameRow({ game, onOpen }) {
  const isGM = game.role === 'gm'
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-stone-800/60">
      {game.hero ? (
        <Avatar name={game.hero.name} src={game.hero.avatar_url} cls={game.hero.class} />
      ) : (
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg ${isGM ? 'bg-amber-900/50' : 'bg-stone-800'}`} aria-hidden>
          {isGM ? '📜' : '🏰'}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-stone-100">{game.name}</span>
        <span className="block truncate text-xs text-stone-500">
          {isGM ? `Spielleiter · ${game.playerCount} Spieler` : game.hero ? `${game.hero.name} · Stufe ${game.hero.level}` : 'Spieler · noch kein Held'}
        </span>
      </span>
      <span className="text-stone-600" aria-hidden>›</span>
    </button>
  )
}

// Schmale Zeile eines Helden
function HeroRow({ hero, onOpen }) {
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-stone-800/60">
      <Avatar name={hero.name} src={hero.avatar_url} cls={hero.class} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-stone-100">{hero.name}</span>
        <span className="block truncate text-xs text-stone-500">
          {byKey(CLASSES, hero.class)?.name} · Stufe {hero.level} ·{' '}
          {hero.game_id ? <span className="text-emerald-400">📍 {hero.games?.name ?? 'in einer Runde'}</span> : 'frei'}
        </span>
      </span>
      <span className="text-stone-600" aria-hidden>›</span>
    </button>
  )
}

function CreateGameCard({ onCreated }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const { data, error } = await supabase.rpc('create_game', { p_name: name })
    setBusy(false)
    if (error) return setError(translateError(error.message))
    onCreated(data)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <h2 className="title pr-8 text-2xl">📜 Runde leiten</h2>
        <p className="mt-1 text-sm text-stone-400">
          Du wirst Spielleiter und bekommst einen 6-stelligen Einladungscode für deine Gruppe.
        </p>
      </div>
      <div>
        <label className="label" htmlFor="gameName">Name der Kampagne</label>
        <input
          id="gameName"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="z. B. Der Fluch von Schwarzstein"
          maxLength={80}
          autoFocus
          required
        />
      </div>
      {error && <p className="alert-error">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary mt-auto">
        {busy ? 'Wird erschaffen …' : '✨ Runde erstellen'}
      </button>
    </form>
  )
}

function JoinGameCard({ onJoined }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const { data, error } = await supabase.rpc('join_game', { p_code: code })
    setBusy(false)
    if (error) return setError(translateError(error.message))
    onJoined(data)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <h2 className="title pr-8 text-2xl">🔑 Runde beitreten</h2>
        <p className="mt-1 text-sm text-stone-400">Gib den Code ein, den dir dein Spielleiter gegeben hat.</p>
      </div>
      <div>
        <label className="label" htmlFor="code">Einladungscode</label>
        <input
          id="code"
          className="input text-center font-display text-2xl uppercase tracking-[0.5em]"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          placeholder="ABC123"
          maxLength={6}
          autoComplete="off"
          autoFocus
          required
        />
      </div>
      {error && <p className="alert-error">{error}</p>}
      <button type="submit" disabled={busy || code.length !== 6} className="btn-secondary mt-auto">
        {busy ? 'Reise beginnt …' : 'Beitreten'}
      </button>
    </form>
  )
}
