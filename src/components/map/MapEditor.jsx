import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { BRUSH_SIZES, roomShape } from '../../lib/fog'
import MapCanvas from './MapCanvas'
import MapToolbar from './MapToolbar'
import RoomList from './RoomList'
import RoomsEditor from './RoomsEditor'
import GridEditor from './GridEditor'
import FiguresPanel from './FiguresPanel'
import CombatTracker from './CombatTracker'
import EncounterList from './EncounterList'
import { hasGrid, normalizeGrid } from '../../lib/grid'
import NameDialog from '../NameDialog'
import { ask } from '../../lib/confirm'

/**
 * Spielleiter: Nebel aufdecken/verdecken, Räume vorbereiten, Tisch-Bildschirm lenken.
 * onUpdate(patch) speichert Änderungen an der Karte (fog, rooms, view, name).
 */
export default function MapEditor({ map, onUpdate, onShow, onDelete, tokenApi, myUserId, onPendingChange, startTab }) {
  const navigate = useNavigate()
  const [tab, setTab] = useState(startTab ?? 'fog') // 'fog' | 'rooms' | 'grid' | 'figures'
  const [tool, setTool] = useState('rect')
  const [brush, setBrush] = useState(BRUSH_SIZES[1].r)
  const [mode, setMode] = useState('reveal') // aufdecken oder verdecken
  const [playerView, setPlayerView] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const viewRef = useRef(null)

  const fog = map.fog ?? []
  const gridOrNull = hasGrid(map.grid) ? normalizeGrid(map.grid) : null
  const [selectedTokenId, setSelectedTokenId] = useState(null)
  const mapTokens = (tokenApi?.tokens ?? []).filter((t) => t.map_id === map.id)
  const selectedToken = mapTokens.find((t) => t.id === selectedTokenId) ?? null
  const figuresViewRef = useRef(null)
  // Neue Figuren: Mitte der aktuellen Ansicht, Feldbreite als Bildanteil
  const place = () => {
    const v = (tab === 'figures' ? figuresViewRef : viewRef).current?.() ?? { cx: 0.5, cy: 0.5, aspect: 1 }
    return { cx: v.cx, cy: v.cy, aspect: v.aspect ?? 1, grid: gridOrNull, cell: gridOrNull ? gridOrNull.size : 1 / 24 }
  }
  const tokenProps = tokenApi
    ? {
        tokens: mapTokens,
        tokenGrid: gridOrNull,
        canMoveToken: () => true,
        onTokenMove: (token, x, y) => tokenApi.move(token, x, y),
        onTokenSelect: (token) => {
          setSelectedTokenId(token.id)
          setTab('figures')
        },
        selectedTokenId,
        currentTokenId: tokenApi.combat?.active ? tokenApi.combat.current_token_id : null,
      }
    : {}
  const rooms = map.rooms ?? []
  const addOp = (op) => onUpdate({ fog: [...fog, op] })

  // Aufdecken landet zuerst im Entwurf – die Spieler sehen es erst nach „Freigeben“.
  // Verdecken wirkt sofort (ist ungefährlich und muss im Notfall schnell gehen).
  const [pending, setPending] = useState([])
  const draw = (op) => (op.mode === 'reveal' ? setPending((list) => [...list, op]) : addOp(op))
  const pendingRoomIds = pending.filter((op) => op.room).map((op) => op.room)

  async function release() {
    const n = pending.length
    const ok = await ask(
      `${n === 1 ? 'Der eingezeichnete Bereich wird' : `Die ${n} eingezeichneten Bereiche werden`} jetzt für alle Spieler und den Tisch-Bildschirm aufgedeckt.`,
      { title: 'Für die Spieler freigeben?', confirmLabel: '☀️ Freigeben' }
    )
    if (!ok) return
    onUpdate({ fog: [...fog, ...pending] })
    setPending([])
  }

  function undo() {
    if (pending.length) setPending((list) => list.slice(0, -1))
    else onUpdate({ fog: fog.slice(0, -1) })
  }

  // Seite verlassen mit unveröffentlichtem Entwurf → Browser fragt nach
  useEffect(() => {
    if (!pending.length) return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending.length])

  // Andere Seite der App antippen (Lobby, Leiste unten …) mit offenem Entwurf → nachfragen
  const pendingCount = pending.length
  useEffect(() => {
    onPendingChange?.(pendingCount)
    if (!pendingCount) return
    const onClick = async (e) => {
      const link = e.target.closest?.('a[href]')
      if (!link || link.target === '_blank') return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return
      e.preventDefault()
      e.stopPropagation()
      const ok = await ask(
        `Du hast ${pendingCount === 1 ? '1 Bereich' : `${pendingCount} Bereiche`} im Entwurf, die noch nicht freigegeben sind. Beim Verlassen geht der Entwurf verloren.`,
        { title: 'Entwurf verwerfen?', confirmLabel: 'Verwerfen & weiter', danger: true }
      )
      if (!ok) return
      setPending([])
      navigate(url.pathname + url.search)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [pendingCount, onPendingChange, navigate])

  return (
    <section className="card space-y-4">
      {/* Kopf: Name + Zeigen */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <button type="button" onClick={() => setRenaming(true)} className="title truncate text-left text-2xl hover:text-amber-100" title="Umbenennen">
            {map.name} <span className="text-base text-stone-600">✏️</span>
          </button>
          <p className={`text-sm ${map.active ? 'text-green-300' : 'text-stone-500'}`}>
            {map.active ? '👁️ Die Spieler sehen diese Karte gerade.' : '🔒 Die Spieler sehen diese Karte noch nicht.'}
          </p>
        </div>
        <button type="button" className={map.active ? 'btn-secondary' : 'btn-primary'} onClick={() => onShow(!map.active)}>
          {map.active ? '🙈 Nicht mehr zeigen' : '👁️ Den Spielern zeigen'}
        </button>
      </div>

      {/* Reiter: am Handy 4 gleich breite Kacheln (Symbol über Text), ab Tablet eine Zeile */}
      <div className="grid grid-cols-4 border-b border-stone-800 sm:flex sm:gap-2">
        {[
          ['fog', '🌫️', 'Nebel'],
          ['rooms', '🏠', `Räume (${rooms.length})`],
          ['grid', '📐', 'Raster'],
          ...(tokenApi ? [['figures', '⚔️', <><span className="hidden sm:inline">Figuren & </span>Kampf ({mapTokens.length})</>]] : []),
        ].map(([key, icon, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`-mb-px flex min-w-0 flex-col items-center gap-0.5 border-b-2 px-1 py-2 text-xs font-medium sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${tab === key ? 'border-amber-500 text-amber-200' : 'border-transparent text-stone-400 hover:text-stone-200'}`}
          >
            <span aria-hidden className="text-base sm:text-sm">{icon}</span>
            <span className="whitespace-nowrap">{label}</span>
          </button>
        ))}
      </div>

      {tab === 'figures' && tokenApi ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_25rem]">
          {tokenApi.error && <p className="alert-error lg:col-span-2">{tokenApi.error}</p>}
          <MapCanvas
            imageUrl={map.image_url}
            grid={gridOrNull}
            ops={fog}
            fogStyle="gm"
            tool="move"
            viewRef={figuresViewRef}
            className="h-[60vh] min-h-80 rounded-xl border border-stone-800 lg:sticky lg:top-4 lg:h-[calc(100vh-8rem)]"
            {...tokenProps}
          />
          <div className="space-y-4">
            <CombatTracker
              tokens={mapTokens}
              combat={tokenApi.combat}
              isGM
              myUserId={myUserId}
              actions={tokenApi}
              mapId={map.id}
              selectedId={selectedTokenId}
              onSelect={(t) => setSelectedTokenId(t.id)}
            />
            <FiguresPanel
              map={map}
              tokens={tokenApi.tokens}
              heroes={tokenApi.heroes}
              actions={tokenApi}
              place={place}
              selected={selectedToken}
              onDeselect={() => setSelectedTokenId(null)}
            />
            {!selectedToken && (
              <EncounterList
                map={map}
                tokens={tokenApi.tokens}
                partyLevels={tokenApi.heroes.map((h) => h.level ?? 1)}
                actions={tokenApi}
                place={place}
                combat={tokenApi.combat}
                onUpdate={onUpdate}
              />
            )}
          </div>
        </div>
      ) : tab === 'grid' ? (
        <GridEditor imageUrl={map.image_url} rooms={rooms} grid={map.grid} onSave={(grid) => onUpdate({ grid })} />
      ) : tab === 'rooms' ? (
        <RoomsEditor imageUrl={map.image_url} rooms={rooms} grid={gridOrNull} onChange={(next) => onUpdate({ rooms: next })} />
      ) : (
        <>
          <MapToolbar tool={tool} setTool={setTool} brush={brush} setBrush={setBrush}>
            <div className="flex overflow-hidden rounded-lg border border-stone-700">
              {[
                ['reveal', '☀️ Aufdecken'],
                ['hide', '🌫️ Verdecken'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMode(key)}
                  className={`px-3 py-2 text-sm ${mode === key ? (key === 'reveal' ? 'bg-amber-500/20 text-amber-200' : 'bg-sky-500/20 text-sky-200') : 'text-stone-400 hover:bg-stone-800'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" className="btn-ghost px-3 py-2 text-sm" disabled={!fog.length && !pending.length} onClick={undo}>
              ↶ Rückgängig
            </button>
          </MapToolbar>

          {/* Entwurf: erst einzeichnen, dann freigeben */}
          {pending.length > 0 ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-emerald-600/70 bg-emerald-950/30 p-3">
              <p className="min-w-0 basis-full text-sm text-emerald-100 sm:basis-0 sm:flex-1">
                🟢 <b>{pending.length} {pending.length === 1 ? 'Bereich' : 'Bereiche'} im Entwurf</b> – die Spieler sehen {pending.length === 1 ? 'ihn' : 'sie'} noch nicht.
              </p>
              <div className="flex w-full gap-2 sm:w-auto">
                <button type="button" className="btn-ghost flex-1 whitespace-nowrap px-3 py-2 text-sm sm:flex-none" onClick={() => setPending([])}>✕ Verwerfen</button>
                <button type="button" className="btn-primary flex-1 whitespace-nowrap px-4 py-2 text-sm sm:flex-none" onClick={release}>☀️ Freigeben</button>
              </div>
            </div>
          ) : (
            mode === 'reveal' && !playerView && (
              <p className="text-xs text-stone-500">☀️ Was du aufdeckst, erscheint zuerst grün als Entwurf. Erst mit „Freigeben“ sehen es die Spieler.</p>
            )
          )}

          <MapCanvas
            imageUrl={map.image_url}
            grid={gridOrNull}
            ops={playerView ? fog : [...fog, ...pending]}
            previewShapes={playerView ? [] : pending}
            rooms={rooms}
            showRooms={!playerView}
            fogStyle={playerView ? 'opaque' : 'gm'}
            tool={playerView ? 'move' : tool}
            brushR={brush}
            onShape={(shape) => draw({ ...shape, mode })}
            viewRef={viewRef}
            {...tokenProps}
            className="h-[65vh] min-h-80 rounded-xl border border-stone-800"
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-700 px-3 py-2 text-sm text-stone-300">
              <input type="checkbox" checked={playerView} onChange={(e) => setPlayerView(e.target.checked)} className="accent-amber-500" />
              👁️ So sehen es die Spieler
            </label>
            <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={async () => (await ask('Wirklich die ganze Karte aufdecken? Die Spieler sehen dann sofort alles.', { confirmLabel: '☀️ Aufdecken' })) && addOp({ t: 'all', mode: 'reveal' })}>☀️ Alles aufdecken</button>
            <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={async () => (await ask('Die ganze Karte wieder in Nebel hüllen?', { confirmLabel: '🌫️ Verdecken' })) && onUpdate({ fog: [] })}>
              🌫️ Alles verdecken
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-800 bg-stone-950/40 p-3">
            <span className="text-sm text-stone-400">📺 Tisch-Bildschirm:</span>
            <button type="button" className="btn-secondary px-3 py-1.5 text-sm" onClick={() => onUpdate({ view: viewRef.current?.() ?? null })}>
              Hierhin schauen
            </button>
            <button type="button" className="btn-ghost px-3 py-1.5 text-sm" disabled={!map.view} onClick={() => onUpdate({ view: null })}>
              Ganze Karte
            </button>
            <span className="text-xs text-stone-500">Zoome deine Ansicht auf den gewünschten Ausschnitt und tippe „Hierhin schauen“.</span>
          </div>

          <div>
            <h3 className="title mb-2 text-lg">🏠 Räume</h3>
            <RoomList
              rooms={rooms}
              ops={fog}
              pendingIds={pendingRoomIds}
              onToggle={(room, reveal) => draw({ ...roomShape(room), mode: reveal ? 'reveal' : 'hide', room: room.id })}
              emptyText="Tipp: Unter „Räume vorbereiten“ kannst du Räume einzeichnen – dann deckst du sie im Spiel mit einem Tipp auf."
            />
          </div>
        </>
      )}

      <div className="flex justify-end border-t border-stone-800 pt-4">
        <button type="button" className="btn-danger" onClick={onDelete}>Karte löschen</button>
      </div>

      {renaming && (
        <NameDialog
          title="Karte umbenennen"
          initial={map.name}
          onClose={() => setRenaming(false)}
          onSave={(name) => {
            onUpdate({ name })
            setRenaming(false)
          }}
        />
      )}
    </section>
  )
}
