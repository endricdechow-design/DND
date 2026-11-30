import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { translateError } from '../lib/errors'
import { deleteMap } from '../lib/maps'
import { normalizeGrid, playerGrid } from '../lib/grid'
import { useTokens } from '../lib/useTokens'
import CombatTracker from '../components/map/CombatTracker'
import { useCompendium } from '../lib/compendium'
import GameNav from '../components/GameNav'
import GameMasterBanner from '../components/GameMasterBanner'
import Modal from '../components/Modal'
import MapCanvas from '../components/map/MapCanvas'
import MapEditor from '../components/map/MapEditor'
import NewMapDialog from '../components/map/NewMapDialog'
import DisplayDialog from '../components/map/DisplayDialog'
import { ask } from '../lib/confirm'
import PageHeader from '../components/PageHeader'
import PageSkeleton from '../components/Skeleton'

const GM_GUIDE = 'spielleiter:nebelkarte'

export default function MapPage() {
  const { gameId } = useParams()
  return <Maps key={gameId} gameId={gameId} />
}

function Maps({ gameId }) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState(null)
  const [maps, setMaps] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const pendingRef = useRef(0) // offener Nebel-Entwurf im Editor (Anzahl Bereiche)
  const [creating, setCreating] = useState(false)
  const [showDisplay, setShowDisplay] = useState(false)
  const [error, setError] = useState('')
  const channelRef = useRef(null)
  const roleRef = useRef(null)
  const { open: openCompendium } = useCompendium()
  const tokenApi = useTokens(gameId)

  const isGM = role === 'gm'

  const load = useCallback(async () => {
    const [{ data: membership }, { data: rows, error }] = await Promise.all([
      supabase.from('game_members').select('role').eq('game_id', gameId).eq('user_id', profile.id).maybeSingle(),
      supabase.from('battle_maps').select('*').eq('game_id', gameId).order('created_at'),
    ])
    if (!membership) {
      navigate('/', { replace: true })
      return
    }
    if (error) setError(translateError(error.message))
    setRole(membership.role)
    roleRef.current = membership.role
    setMaps(rows ?? [])
  }, [gameId, profile.id, navigate])

  // Laden + live aktualisieren
  useEffect(() => {
    load()
    // Der Spielleiter ist der Einzige, der ändert – live neu laden nur bei Spielern
    // (sonst würde ein Neuladen mitten im Zeichnen kurz alte Stände zeigen)
    const reload = () => roleRef.current !== 'gm' && load()
    const channel = supabase
      .channel(`map-${gameId}`)
      .on('broadcast', { event: 'changed' }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'battle_maps', filter: `game_id=eq.${gameId}` }, reload)
      .subscribe()
    channelRef.current = channel
    const interval = setInterval(reload, 15000)
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [gameId, load])

  // Spielleiter: Anleitung beim allerersten Besuch automatisch zeigen
  useEffect(() => {
    if (role !== 'gm') return
    try {
      if (localStorage.getItem('dnd:map-guide-seen')) return
      localStorage.setItem('dnd:map-guide-seen', '1')
    } catch {
      return // Speicher nicht verfügbar → lieber nicht jedes Mal öffnen
    }
    openCompendium(GM_GUIDE)
  }, [role, openCompendium])

  const notifyChanged = () => channelRef.current?.send({ type: 'broadcast', event: 'changed', payload: {} })

  if (!maps || !role) return <PageSkeleton text="Entrolle die Karte …" />

  // ---------------- Spieler ----------------
  if (!isGM) {
    const map = maps.find((m) => m.active)
    return (
      <div className="space-y-6">
        <GameNav gameId={gameId} />
        <PageHeader icon="🗺️" eyebrow="Karte" title={map ? map.name : 'Karte'}>
          <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => openCompendium('einstieg:karte')}>❓ Hilfe</button>
        </PageHeader>
        {error && <p className="alert-error">{error}</p>}
        {map ? (
          <>
            <MapCanvas
              key={map.id}
              imageUrl={map.image_url}
              ops={map.fog}
              grid={playerGrid(map.grid)}
              tokenGrid={normalizeGrid(map.grid).type === 'world' ? null : normalizeGrid(map.grid)}
              fogStyle="opaque"
              tokens={tokenApi.tokens.filter((t) => t.map_id === map.id)}
              canMoveToken={(t) => t.kind === 'hero' && t.ownerId === profile.id}
              onTokenMove={(t, x, y) => tokenApi.move(t, x, y)}
              currentTokenId={tokenApi.combat?.active ? tokenApi.combat.current_token_id : null}
              className="h-[70vh] min-h-80 rounded-2xl border border-stone-800"
            />
            {tokenApi.error && <p className="alert-error">{tokenApi.error}</p>}
            <CombatTracker
              tokens={tokenApi.tokens.filter((t) => t.map_id === map.id)}
              combat={tokenApi.combat}
              isGM={false}
              myUserId={profile.id}
              actions={tokenApi}
              mapId={map.id}
            />
          </>
        ) : (
          <p className="card text-center text-stone-400">🌫️ Der Spielleiter zeigt gerade keine Karte. Sobald er eine zeigt, erscheint sie hier von selbst.</p>
        )}
      </div>
    )
  }

  // ---------------- Spielleiter ----------------
  const selected = maps.find((m) => m.id === selectedId) ?? maps.find((m) => m.active) ?? maps[0]

  async function update(map, patch) {
    setMaps((list) => list.map((m) => (m.id === map.id ? { ...m, ...patch } : m)))
    const { error } = await supabase.from('battle_maps').update(patch).eq('id', map.id)
    if (error) {
      setError(translateError(error.message))
      await load()
    } else {
      setError('')
    }
    notifyChanged()
  }

  async function show(map, active) {
    if (active) {
      const other = maps.find((m) => m.active && m.id !== map.id)
      const ok = await ask(
        other
          ? `Die Spieler und der Tisch-Bildschirm wechseln sofort von „${other.name}“ zu „${map.name}“ (nur aufgedeckte Bereiche sind sichtbar).`
          : `Die Spieler und der Tisch-Bildschirm sehen „${map.name}“ sofort (nur aufgedeckte Bereiche sind sichtbar).`,
        { title: 'Karte den Spielern zeigen?', confirmLabel: '👁️ Zeigen' }
      )
      if (!ok) return
    }
    setMaps((list) => list.map((m) => ({ ...m, active: active ? m.id === map.id : false })))
    const { error } = await supabase.rpc('show_battle_map', { p_game_id: gameId, p_map_id: active ? map.id : null })
    if (error) setError(translateError(error.message))
    await load()
    notifyChanged()
  }

  async function remove(map) {
    if (!(await ask(`Karte „${map.name}“ löschen? Der aufgedeckte Nebel geht dabei verloren.`))) return
    try {
      await deleteMap(map)
      setSelectedId(null)
      await load()
      notifyChanged()
    } catch (err) {
      setError(translateError(err.message))
    }
  }

  return (
    <div className="space-y-6">
      <GameNav gameId={gameId} />

      <PageHeader icon="🗺️" eyebrow="Spielleiter" title="Karte" subtitle="Karten mit Nebel – du deckst auf, was die Gruppe sieht.">
        <button type="button" className="btn-ghost" onClick={() => openCompendium(GM_GUIDE)}>❓ So funktioniert's</button>
        <button type="button" className="btn-secondary" onClick={() => setShowDisplay(true)}>📺 Tisch-Bildschirm</button>
        <button type="button" className="btn-primary" onClick={() => setCreating(true)}>＋ Neue Karte</button>
      </PageHeader>

      <GameMasterBanner>
        Du siehst die ganze Karte, der Nebel ist für dich nur abgedunkelt. Die Spieler (und der Tisch-Bildschirm) sehen nur, was du aufdeckst –
        und nur die Karte, die du gerade <b>zeigst</b>.
      </GameMasterBanner>

      {error && <p className="alert-error">{error}</p>}

      {maps.length === 0 ? (
        <p className="card text-center text-stone-400">Noch keine Karten. Leg mit „＋ Neue Karte“ deine erste an – oder nimm eine Karte aus der Bibliothek.</p>
      ) : (
        <>
          {maps.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {maps.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={async () => {
                    if (m.id === selected.id) return
                    if (pendingRef.current) {
                      const ok = await ask(
                        `Du hast ${pendingRef.current === 1 ? '1 Bereich' : `${pendingRef.current} Bereiche`} im Entwurf, die noch nicht freigegeben sind. Beim Kartenwechsel geht der Entwurf verloren.`,
                        { title: 'Entwurf verwerfen?', confirmLabel: 'Verwerfen & wechseln', danger: true }
                      )
                      if (!ok) return
                    }
                    setSelectedId(m.id)
                  }}
                  className={`rounded-full border px-4 py-2 text-sm transition ${
                    m.id === selected.id ? 'border-amber-500 bg-amber-500/15 text-amber-200' : 'border-stone-700 text-stone-300 hover:border-amber-600'
                  }`}
                >
                  {m.active && <span title="Wird gezeigt">👁️ </span>}
                  {m.name}
                </button>
              ))}
            </div>
          )}
          <MapEditor
            key={selected.id}
            map={selected}
            onUpdate={(patch) => update(selected, patch)}
            onShow={(active) => show(selected, active)}
            onDelete={() => remove(selected)}
            tokenApi={tokenApi}
            myUserId={profile.id}
            onPendingChange={(n) => (pendingRef.current = n)}
          />
        </>
      )}

      {creating && (
        <Modal onClose={() => setCreating(false)}>
          <NewMapDialog
            gameId={gameId}
            onCreated={async (map) => {
              setCreating(false)
              setSelectedId(map.id)
              await load()
            }}
          />
        </Modal>
      )}
      {showDisplay && (
        <Modal onClose={() => setShowDisplay(false)}>
          <DisplayDialog gameId={gameId} />
        </Modal>
      )}
    </div>
  )
}
