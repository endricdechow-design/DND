import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gridOpacity, normalizeGrid, roomSizeLabel } from '../../lib/grid'
import TokenLayer from './TokenLayer'
import { CLOUD_TILE, FOG_COLOR, cloudTexture, isRoomRevealed, renderFog, revealedBounds, roundPoint, shapeCenter, simplifyStroke } from '../../lib/fog'

const FOG_RES = 2400 // Auflösung des Nebels (Pixel Breite) – so fein wie die Karten (max. 2400 px), damit Kanten exakt sitzen
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/**
 * Zeigt eine Karte mit Nebel. Zoomen (2 Finger / Mausrad / Knöpfe), Verschieben,
 * und – wenn `tool` gesetzt ist – Formen zeichnen.
 *
 * fogStyle: 'opaque' (Spieler/Tisch: Nebel deckt alles) | 'gm' (Nebel halb durchsichtig) | 'none'
 * tool: 'move' | 'rect' | 'poly' | 'brush'
 * onShape(shape): fertig gezeichnete Form (siehe lib/fog.js)
 * followView: wenn gesetzt (auch null), steuert der Spielleiter den Blick (Tisch-Bildschirm)
 * viewRef: bekommt eine Funktion, die den aktuellen Blick { cx, cy, zoom } liefert
 */
export default function MapCanvas({
  imageUrl,
  ops = [],
  rooms = [],
  showRooms = false,
  fogStyle = 'opaque',
  tool = 'move',
  brushR = 0.025,
  onShape,
  followView,
  viewRef,
  grid = null, // Raster (siehe lib/grid.js) – null = keins anzeigen
  previewShapes = [], // Entwurf des Spielleiters: grün umrandet, noch nicht freigegeben
  tokens = [], // Figuren (siehe lib/useTokens.js)
  canMoveToken, // (token) => darf ich ziehen?
  onTokenMove, // (token, x, y)
  onTokenSelect, // (token)
  selectedTokenId,
  currentTokenId, // Kampf: wer ist am Zug
  tokenGrid, // Raster zum Einrasten (auch wenn es für Spieler nicht angezeigt wird)
  gridAlways = false, // beim Einstellen: Raster immer voll sichtbar, egal wie weit herausgezoomt
  gridFrame = null, // Raster ausrichten: { ax, ay, n } – Rahmen über n×n Felder, ax/ay = linke obere Ecke (Anteil der Bildbreite)
  onGridFrame, // ({ ax, ay, size }) – Rahmen verschoben (Raster wandert mit) oder an der Ecke größer/kleiner gezogen
  className = '',
}) {
  const controlled = followView !== undefined
  const boxRef = useRef(null)
  const fogA = useRef(null)
  const fogB = useRef(null)
  const [img, setImg] = useState(null) // { nw, nh }
  const [box, setBox] = useState(null) // { cw, ch }
  const [view, setView] = useState(null) // { s, tx, ty }
  const [ready, setReady] = useState(false)
  const [draft, setDraft] = useState(null) // Form, die gerade gezeichnet wird
  const [animate, setAnimate] = useState(false)
  const [fogMask, setFogMask] = useState(null) // Nebel als Maske für die ziehenden Schwaden
  const [measuring, setMeasuring] = useState(false) // 📏-Modus an?
  const [measure, setMeasure] = useState(null) // { start: [x,y], end: [x,y] } in Bildanteilen
  const gesture = useRef({ pointers: new Map() })

  // Größe des Kartenbereichs beobachten
  useLayoutEffect(() => {
    const el = boxRef.current
    const measure = () => setBox({ cw: el.clientWidth, ch: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const fitScale = img && box ? Math.min(box.cw / img.nw, box.ch / img.nh) : 1
  // Spieler/Tisch: Nebel geht endlos weiter, Blick richtet sich nach dem Aufgedeckten –
  // so verrät nichts, wie groß die Karte ist oder wo im Bild man sich befindet
  const hideBounds = fogStyle === 'opaque'
  const focus = hideBounds && img ? revealedBounds(ops, img.nh / img.nw) : null
  const focusKey = focus ? `${focus.x0},${focus.y0},${focus.x1},${focus.y1}` : ''

  const viewFor = useCallback(
    (target) => {
      if (!img || !box) return null
      if (!target && focus) {
        // Aufgedeckten Bereich mit etwas Rand einpassen
        const bw = Math.max(0.05, focus.x1 - focus.x0) * img.nw
        const bh = Math.max(0.05, focus.y1 - focus.y0) * img.nh
        const s = clamp(Math.min(box.cw / bw, box.ch / bh) * 0.8, fitScale * 0.5, fitScale * 4)
        const cx = ((focus.x0 + focus.x1) / 2) * img.nw
        const cy = ((focus.y0 + focus.y1) / 2) * img.nh
        return { s, tx: box.cw / 2 - cx * s, ty: box.ch / 2 - cy * s }
      }
      const s = fitScale * (target?.zoom ?? 1)
      const cx = target?.cx ?? 0.5
      const cy = target?.cy ?? 0.5
      return { s, tx: box.cw / 2 - cx * img.nw * s, ty: box.ch / 2 - cy * img.nh * s }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [img, box, fitScale, focusKey]
  )

  // Anfangsblick / Blick vom Spielleiter übernehmen / bei Größenänderung anpassen
  const followKey = controlled ? JSON.stringify(followView) : 'free'
  useEffect(() => {
    if (!img || !box) return
    if (controlled) {
      setAnimate(true)
      setView(viewFor(followView))
    } else {
      setView((v) => v ?? viewFor(null))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, box, followKey])

  // Aktuellen Blick nach außen geben (für „Tisch-Bildschirm hierhin“)
  useEffect(() => {
    if (!viewRef) return
    viewRef.current = () => {
      if (!view || !img || !box) return null
      const s = view.s
      return {
        cx: Math.round(((box.cw / 2 - view.tx) / (s * img.nw)) * 1000) / 1000,
        cy: Math.round(((box.ch / 2 - view.ty) / (s * img.nh)) * 1000) / 1000,
        zoom: Math.round((s / fitScale) * 100) / 100,
        aspect: img.nh / img.nw, // für das Aufstellen von Figuren (Raster in Bildanteilen)
      }
    }
  }, [viewRef, view, img, box, fitScale])

  // Nebel malen (bei Spielern mit sanftem Auflösen)
  const fogW = img ? Math.min(FOG_RES, img.nw) : 0
  const fogH = img ? Math.round((fogW * img.nh) / img.nw) : 0
  const margin = Math.round(fogW * 0.03)
  const opsKey = JSON.stringify(ops)
  useEffect(() => {
    const a = fogA.current
    if (!a || !img) return
    const b = fogB.current
    const fade = fogStyle === 'opaque' && ready && b
    if (fade) {
      const ctx = b.getContext('2d')
      ctx.clearRect(0, 0, b.width, b.height)
      ctx.drawImage(a, 0, 0)
      b.style.transition = 'none'
      b.style.opacity = '1'
    }
    renderFog(a, ops, { margin, color: FOG_COLOR })
    // Ziehende Schwaden nur dort, wo Nebel ist (nur Spieler / Tisch-Bildschirm)
    if (fogStyle === 'opaque') {
      try {
        setFogMask(a.toDataURL('image/png'))
      } catch {
        setFogMask(null)
      }
    }
    if (fade) {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          b.style.transition = 'opacity 1.2s ease'
          b.style.opacity = '0'
        })
      )
    }
    setReady(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opsKey, img, fogStyle, margin])

  // ---- Zeigen → Bildkoordinaten ----
  const toImage = (clientX, clientY) => {
    const rect = boxRef.current.getBoundingClientRect()
    return [clamp((clientX - rect.left - view.tx) / view.s / img.nw, 0, 1), clamp((clientY - rect.top - view.ty) / view.s / img.nh, 0, 1)]
  }

  const zoomAt = useCallback(
    (factor, px, py) => {
      setAnimate(false)
      setView((v) => {
        if (!v) return v
        const s = clamp(v.s * factor, fitScale * 0.5, fitScale * 10)
        const k = s / v.s
        return { s, tx: px - (px - v.tx) * k, ty: py - (py - v.ty) * k }
      })
    },
    [fitScale]
  )

  // Mausrad (muss „nicht passiv“ sein, damit die Seite nicht scrollt)
  useEffect(() => {
    const el = boxRef.current
    if (controlled) return
    const onWheel = (e) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [controlled, zoomAt])

  const drawing = !controlled && tool !== 'move' && onShape

  function onPointerDown(e) {
    if (controlled || !view || !img) return
    const g = gesture.current
    e.currentTarget.setPointerCapture(e.pointerId)
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    g.moved = false
    g.startX = e.clientX
    g.startY = e.clientY
    setAnimate(false)
    if (g.pointers.size === 2) {
      // Zwei Finger: Zoomen + Verschieben, angefangenes Rechteck/Pinsel verwerfen
      if (draft?.t !== 'poly') setDraft(null)
      g.mode = 'pinch'
      const [p1, p2] = [...g.pointers.values()]
      g.pinch = { dist: Math.hypot(p1.x - p2.x, p1.y - p2.y), mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2, view }
      return
    }
    if (g.pointers.size > 2) return
    if (gridFrame && onGridFrame && grid) {
      // Raster-Rahmen: an der Ecke ziehen = Größe, im Rahmen ziehen = verschieben
      const rect = boxRef.current.getBoundingClientRect()
      const ix = (e.clientX - rect.left - view.tx) / view.s
      const iy = (e.clientY - rect.top - view.ty) / view.s
      const size = normalizeGrid(grid).size
      const fx = gridFrame.ax * img.nw
      const fy = gridFrame.ay * img.nw
      const fs = size * img.nw * gridFrame.n
      const handleDist = Math.hypot(ix - (fx + fs), iy - (fy + fs)) * view.s
      const inside = ix >= fx && ix <= fx + fs && iy >= fy && iy <= fy + fs
      // Im Rahmen gewinnt „Verschieben“, nur ganz nah am Griff „Größe“ (wichtig bei kleinen Rahmen)
      const nearHandle = handleDist < (inside ? Math.min(30, fs * view.s * 0.3) : 30)
      if (nearHandle) {
        g.mode = 'gridSize'
        return
      }
      if (inside) {
        g.mode = 'gridMove'
        g.gridStart = { ix, iy, ax: gridFrame.ax, ay: gridFrame.ay, size }
        return
      }
    }
    if (measuring) {
      g.mode = 'measure'
      const p = toImage(e.clientX, e.clientY)
      setMeasure({ start: p, end: p })
      return
    }
    if (drawing && tool === 'rect') {
      g.mode = 'draw'
      const p = toImage(e.clientX, e.clientY)
      setDraft({ t: 'rect', start: p, end: p })
    } else if (drawing && tool === 'brush') {
      g.mode = 'draw'
      setDraft({ t: 'brush', r: brushR, pts: [roundPoint(toImage(e.clientX, e.clientY))] })
    } else {
      g.mode = 'pan'
      g.pan = { x: e.clientX, y: e.clientY, view }
    }
  }

  function onPointerMove(e) {
    const g = gesture.current
    if (!g.pointers.has(e.pointerId)) return
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 6) g.moved = true
    if (g.mode === 'pinch' && g.pointers.size >= 2) {
      const [p1, p2] = [...g.pointers.values()]
      const { pinch } = g
      const rect = boxRef.current.getBoundingClientRect()
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y)
      const s = clamp((pinch.view.s * dist) / pinch.dist, fitScale * 0.5, fitScale * 10)
      const sx = pinch.mx - rect.left
      const sy = pinch.my - rect.top
      const mx = (p1.x + p2.x) / 2 - rect.left
      const my = (p1.y + p2.y) / 2 - rect.top
      const px = (sx - pinch.view.tx) / pinch.view.s
      const py = (sy - pinch.view.ty) / pinch.view.s
      setView({ s, tx: mx - px * s, ty: my - py * s })
    } else if (g.mode === 'pan') {
      setView({ ...g.pan.view, tx: g.pan.view.tx + e.clientX - g.pan.x, ty: g.pan.view.ty + e.clientY - g.pan.y })
    } else if (g.mode === 'gridMove' || g.mode === 'gridSize') {
      const rect = boxRef.current.getBoundingClientRect()
      const ix = (e.clientX - rect.left - view.tx) / view.s
      const iy = (e.clientY - rect.top - view.ty) / view.s
      if (g.mode === 'gridMove') {
        const st = g.gridStart
        onGridFrame({ ax: st.ax + (ix - st.ix) / img.nw, ay: st.ay + (iy - st.iy) / img.nw, size: st.size })
      } else {
        // Linke obere Ecke bleibt stehen, die Felder werden so groß wie der aufgezogene Rahmen
        const fx = gridFrame.ax * img.nw
        const fy = gridFrame.ay * img.nw
        const side = Math.max(ix - fx, iy - fy)
        const cell = Math.max(6, side / gridFrame.n)
        onGridFrame({ ax: gridFrame.ax, ay: gridFrame.ay, size: cell / img.nw })
      }
    } else if (g.mode === 'measure') {
      const p = toImage(e.clientX, e.clientY)
      setMeasure((m) => (m ? { ...m, end: p } : m))
    } else if (g.mode === 'draw') {
      const p = toImage(e.clientX, e.clientY)
      setDraft((d) => {
        if (!d) return d
        if (d.t === 'rect') return { ...d, end: p }
        const last = d.pts[d.pts.length - 1]
        const minStep = d.r / 3
        if (Math.hypot((p[0] - last[0]) * img.nw, (p[1] - last[1]) * img.nh) < minStep * img.nw) return d
        return { ...d, pts: [...d.pts, roundPoint(p)] }
      })
    }
  }

  function onPointerUp(e) {
    const g = gesture.current
    if (!g.pointers.has(e.pointerId)) return
    g.pointers.delete(e.pointerId)
    if (g.mode === 'pinch') {
      if (g.pointers.size === 0) g.mode = null
      g.moved = true
      return
    }
    if (g.mode === 'draw' && draft) {
      if (draft.t === 'rect') {
        const [x1, y1] = draft.start
        const [x2, y2] = draft.end
        const shape = { t: 'rect', ...rnd({ x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) }) }
        if (shape.w > 0.004 && shape.h > 0.004) onShape(shape)
      } else if (draft.t === 'brush') {
        onShape({ t: 'brush', r: draft.r, pts: simplifyStroke(draft.pts, draft.r * 0.3) })
      }
      setDraft(null)
    } else if (g.mode === 'pan' && !g.moved && drawing && tool === 'poly') {
      // Vieleck: jeder Tipp setzt eine Ecke, Tipp auf die erste Ecke schließt
      const p = roundPoint(toImage(e.clientX, e.clientY))
      const pts = draft?.t === 'poly' ? draft.pts : []
      if (pts.length >= 3) {
        const [fx, fy] = pts[0]
        const dx = (p[0] - fx) * img.nw * view.s
        const dy = (p[1] - fy) * img.nh * view.s
        if (Math.hypot(dx, dy) < 16) return finishPoly(pts)
      }
      setDraft({ t: 'poly', pts: [...pts, p] })
    }
    if (g.pointers.size === 0) g.mode = null
  }

  function finishPoly(pts = draft?.pts) {
    if (pts?.length >= 3) onShape({ t: 'poly', pts })
    setDraft(null)
  }

  // Werkzeug gewechselt → angefangenes Vieleck verwerfen
  useEffect(() => setDraft(null), [tool])

  const center = () => (box ? [box.cw / 2, box.ch / 2] : [0, 0])

  // Spieler/Tisch: Figuren im Nebel nicht zeigen (Nebel-Pixel an der Figurenmitte prüfen)
  const isVisible =
    fogStyle === 'opaque'
      ? (token) => {
          const a = fogA.current
          if (!a || !ready) return false
          const px = Math.round(margin + token.x * fogW)
          const py = Math.round(margin + token.y * fogH)
          try {
            return a.getContext('2d').getImageData(px, py, 1, 1).data[3] < 140
          } catch {
            return true
          }
        }
      : null

  return (
    <div
      ref={boxRef}
      className={`relative select-none overflow-hidden ${className}`}
      style={{ background: fogStyle === 'none' ? FOG_COLOR : `${FOG_COLOR} url(${cloudTexture().url}) 0 0 / ${CLOUD_TILE}px`, touchAction: 'none', cursor: controlled ? 'default' : drawing || measuring ? 'crosshair' : 'grab' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {!ready && <p className="absolute inset-0 flex items-center justify-center text-stone-500">Lade Karte …</p>}
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: img?.nw ?? 0,
          height: img?.nh ?? 0,
          transform: view ? `translate(${view.tx}px, ${view.ty}px) scale(${view.s})` : 'scale(0)',
          transition: animate ? 'transform 0.9s ease' : 'none',
          opacity: ready ? 1 : 0,
          willChange: 'transform',
        }}
      >
        {img && hideBounds && <EndlessFog img={img} fogW={fogW} fogH={fogH} margin={margin} />}
        <img
          src={imageUrl}
          alt=""
          draggable={false}
          className="pointer-events-none relative block h-full w-full max-w-none"
          onLoad={(e) => {
            setReady(false)
            setImg({ nw: e.currentTarget.naturalWidth, nh: e.currentTarget.naturalHeight })
          }}
        />
        {img && grid && view && <GridLayer grid={grid} img={img} scale={view.s} always={gridAlways} />}
        {img && grid && view && gridFrame && <GridFrame frame={gridFrame} grid={grid} img={img} scale={view.s} />}
        {img &&
          [fogA, fogB].map((ref, i) => {
            const k = img.nw / fogW
            return (
              <canvas
                key={i}
                ref={ref}
                width={fogW + margin * 2}
                height={fogH + margin * 2}
                className="pointer-events-none absolute"
                style={{
                  left: -margin * k,
                  top: -margin * k,
                  width: (fogW + margin * 2) * k,
                  height: (fogH + margin * 2) * k,
                  opacity: i === 1 || fogStyle === 'none' ? 0 : fogStyle === 'gm' ? 0.55 : 1,
                  // Keine Weichzeichnung: sie machte den Rand nach außen durchsichtig und verriet
                  // so ein Stück mehr, als der Spielleiter aufgedeckt hatte (z. B. Geheimtüren)
                }}
              />
            )
          })}
        {img && fogStyle === 'opaque' && fogMask && <FogDrift img={img} fogW={fogW} fogH={fogH} margin={margin} mask={fogMask} />}
        {img && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${img.nw} ${img.nh}`}>
            {showRooms && rooms.map((room) => <RoomOutline key={room.id} room={room} img={img} revealed={isRoomRevealed(ops, room.id)} size={grid ? roomSizeLabel(room, grid, img.nw, img.nh) : null} />)}
            {previewShapes.map((shape, i) => <PreviewShape key={i} shape={shape} img={img} />)}
            {measure && <MeasureLine measure={measure} img={img} scale={view?.s ?? 1} grid={tokenGrid ?? grid} />}
            {draft && <DraftShape draft={draft} img={img} />}
          </svg>
        )}
        {img && view && tokens.length > 0 && (
          <TokenLayer
            tokens={tokens}
            img={img}
            scale={view.s}
            grid={tokenGrid ?? grid}
            canMove={controlled ? () => false : canMoveToken}
            passThrough={measuring}
            onMove={onTokenMove}
            onSelect={onTokenSelect}
            selectedId={selectedTokenId}
            currentId={currentTokenId}
            isVisible={isVisible}
          />
        )}
      </div>

      {!controlled && view && (
        <div className="absolute bottom-2 right-2 flex flex-col gap-1" onPointerDown={(e) => e.stopPropagation()}>
          <MapButton label="Hineinzoomen" onClick={() => zoomAt(1.4, ...center())}>＋</MapButton>
          <MapButton label="Herauszoomen" onClick={() => zoomAt(1 / 1.4, ...center())}>－</MapButton>
          <MapButton label={hideBounds ? 'Zum aufgedeckten Bereich' : 'Ganze Karte'} onClick={() => { setAnimate(true); setView(viewFor(null)) }}>⤢</MapButton>
          <MapButton
            label={measuring ? 'Messen beenden' : 'Entfernung messen'}
            active={measuring}
            onClick={() => {
              setMeasuring(!measuring)
              setMeasure(null)
            }}
          >
            📏
          </MapButton>
        </div>
      )}

      {measuring && !measure && (
        <p className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-stone-950/85 px-3 py-1 text-sm text-amber-200">
          📏 Von A nach B ziehen zum Messen
        </p>
      )}

      {draft?.t === 'poly' && (
        <div className="absolute left-1/2 top-2 flex -translate-x-1/2 gap-2" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" className="btn-primary px-3 py-1.5 text-sm" disabled={draft.pts.length < 3} onClick={() => finishPoly()}>
            ✓ Fertig ({draft.pts.length} Ecken)
          </button>
          <button type="button" className="btn-secondary px-3 py-1.5 text-sm" onClick={() => setDraft(null)}>✕</button>
        </div>
      )}
    </div>
  )
}

const rnd = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 1000) / 1000]))

function MapButton({ label, onClick, active = false, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg shadow-lg hover:border-amber-500 ${active ? 'border-amber-400 bg-amber-500/30 text-amber-100' : 'border-stone-700 bg-stone-950/85 text-stone-200'}`}
    >
      {children}
    </button>
  )
}

const ptsAttr = (pts, img) => pts.map(([x, y]) => `${x * img.nw},${y * img.nh}`).join(' ')

// Raster als feine Linien (SVG-Muster); blendet beim Herauszoomen aus
function GridLayer({ grid, img, scale, always }) {
  const g = normalizeGrid(grid)
  if (g.type === 'world' || !g.size) return null
  const cell = g.size * img.nw
  const opacity = always ? 1 : gridOpacity(cell * scale)
  if (opacity <= 0) return null
  const id = `grid-${Math.round(cell * 100)}-${Math.round(g.ox * 1e5)}-${Math.round(g.oy * 1e5)}`
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${img.nw} ${img.nh}`} style={{ opacity, transition: 'opacity 0.3s' }} aria-hidden>
      <defs>
        <pattern id={id} width={cell} height={cell} patternUnits="userSpaceOnUse" x={g.ox * img.nw} y={g.oy * img.nw}>
          <path d={`M ${cell} 0 L 0 0 0 ${cell}`} fill="none" stroke="rgba(12,10,9,0.55)" strokeWidth={3} vectorEffect="non-scaling-stroke" />
          <path d={`M ${cell} 0 L 0 0 0 ${cell}`} fill="none" stroke="rgba(251,191,36,0.55)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        </pattern>
      </defs>
      <rect width={img.nw} height={img.nh} fill={`url(#${id})`} />
    </svg>
  )
}

// ---------------------------------------------------------------------
// Endloser Nebel (Spieler/Tisch): rund um die Karte geht der Nebel nahtlos weiter,
// damit man den Kartenrand – und damit die Größe der Karte – nicht erkennt.
// Liegt UNTER dem Bild; die Wolken-Kacheln sind genau so ausgerichtet wie im Nebel-Canvas.
// ---------------------------------------------------------------------
const endlessExtent = (img) => 3 * Math.max(img.nw, img.nh)

function fogGeometry(img, fogW, fogH, margin) {
  const k = img.nw / fogW // Canvas-Pixel → Bild-Pixel
  const E = endlessExtent(img)
  const canvasW = fogW + margin * 2
  const tile = CLOUD_TILE * Math.max(0.5, canvasW / 2400) * k // wie in renderFog
  return { k, E, W: img.nw + 2 * E, H: img.nh + 2 * E, ox: E - margin * k, oy: E - margin * k, cw: canvasW * k, ch: (fogH + margin * 2) * k, tile }
}

function EndlessFog({ img, fogW, fogH, margin }) {
  const g = fogGeometry(img, fogW, fogH, margin)
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: -g.E,
        top: -g.E,
        width: g.W,
        height: g.H,
        backgroundColor: FOG_COLOR,
        backgroundImage: `url(${cloudTexture().url})`,
        backgroundSize: `${g.tile}px ${g.tile}px`,
        backgroundPosition: `${g.ox}px ${g.oy}px`,
      }}
    />
  )
}

// Ziehende Schwaden: im Kartenbereich nur über dem Nebel (Maske), außen überall
function FogDrift({ img, fogW, fogH, margin, mask }) {
  const g = fogGeometry(img, fogW, fogH, margin)
  const inset = 2 // kleine Überlappung, damit keine Naht entsteht
  const hole =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${g.W}' height='${g.H}' viewBox='0 0 ${g.W} ${g.H}'>` +
    `<path fill-rule='evenodd' fill='black' d='M0 0H${g.W}V${g.H}H0Z M${g.ox + inset} ${g.oy + inset}h${g.cw - 2 * inset}v${g.ch - 2 * inset}h${-(g.cw - 2 * inset)}Z'/></svg>`
  const masks = `url(${mask}), url("data:image/svg+xml,${encodeURIComponent(hole)}")`
  const sizes = `${g.cw}px ${g.ch}px, 100% 100%`
  const positions = `${g.ox}px ${g.oy}px, 0 0`
  return (
    <div className="pointer-events-none absolute" style={{ left: -g.E, top: -g.E, width: g.W, height: g.H }}>
      <div
        className="fog-drift absolute inset-0"
        style={{
          backgroundImage: `url(${cloudTexture().url})`,
          backgroundSize: `${img.nw * 0.35}px`,
          maskImage: masks,
          WebkitMaskImage: masks,
          maskSize: sizes,
          WebkitMaskSize: sizes,
          maskPosition: positions,
          WebkitMaskPosition: positions,
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskComposite: 'add',
          WebkitMaskComposite: 'source-over',
        }}
      />
    </div>
  )
}

// Ausricht-Rahmen über n×n Felder: im Rahmen ziehen = verschieben, runder Griff unten rechts = Größe
function GridFrame({ frame, grid, img, scale }) {
  const cell = normalizeGrid(grid).size * img.nw
  const x = frame.ax * img.nw
  const y = frame.ay * img.nw
  const side = cell * frame.n
  const r = 14 / scale
  const lines = []
  for (let i = 1; i < frame.n; i++) {
    lines.push(<line key={`v${i}`} x1={x + i * cell} y1={y} x2={x + i * cell} y2={y + side} />)
    lines.push(<line key={`h${i}`} x1={x} y1={y + i * cell} x2={x + side} y2={y + i * cell} />)
  }
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 ${img.nw} ${img.nh}`} aria-hidden>
      <rect x={x} y={y} width={side} height={side} fill="rgba(56,189,248,0.10)" stroke="#0c0a09" strokeWidth={5} vectorEffect="non-scaling-stroke" />
      <rect x={x} y={y} width={side} height={side} fill="none" stroke="#38bdf8" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      <g stroke="#38bdf8" strokeWidth={1.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke">{lines}</g>
      <circle cx={x} cy={y} r={r * 0.45} fill="#38bdf8" stroke="#0c0a09" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <circle cx={x + side} cy={y + side} r={r} fill="#0ea5e9" stroke="#f0f9ff" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      <path d={`M ${x + side - r * 0.45} ${y + side} L ${x + side + r * 0.45} ${y + side} M ${x + side} ${y + side - r * 0.45} L ${x + side} ${y + side + r * 0.45}`} stroke="#f0f9ff" strokeWidth={2} vectorEffect="non-scaling-stroke" transform={`rotate(45 ${x + side} ${y + side})`} />
    </svg>
  )
}

function RoomOutline({ room, img, revealed, size }) {
  const color = revealed ? '#4ade80' : '#f59e0b'
  const [cx, cy] = shapeCenter(room)
  const fontSize = Math.max(14, img.nw * 0.016)
  const common = { fill: revealed ? 'rgba(74,222,128,0.06)' : 'rgba(245,158,11,0.08)', stroke: color, strokeWidth: 2, strokeDasharray: '8 6', vectorEffect: 'non-scaling-stroke' }
  return (
    <g>
      {room.t === 'rect' ? (
        <rect x={room.x * img.nw} y={room.y * img.nh} width={room.w * img.nw} height={room.h * img.nh} {...common} />
      ) : (
        <polygon points={ptsAttr(room.pts, img)} {...common} />
      )}
      <text
        x={cx * img.nw}
        y={cy * img.nh}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={fontSize}
        fontWeight="700"
        fill={color}
        stroke="#0c0a09"
        strokeWidth={fontSize / 5}
        paintOrder="stroke"
      >
        {room.name}
      </text>
      {size && (
        <text
          x={cx * img.nw}
          y={cy * img.nh + fontSize * 1.1}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={fontSize * 0.7}
          fill={color}
          stroke="#0c0a09"
          strokeWidth={fontSize / 6}
          paintOrder="stroke"
        >
          {size}
        </text>
      )}
    </g>
  )
}

// 📏 Messlinie mit Entfernung (Felder nach Spielregel: diagonal zählt wie gerade, dazu die Luftlinie)
function MeasureLine({ measure, img, scale, grid }) {
  const g = grid ? normalizeGrid(grid) : null
  const [x1, y1] = [measure.start[0] * img.nw, measure.start[1] * img.nh]
  const [x2, y2] = [measure.end[0] * img.nw, measure.end[1] * img.nh]
  const hasGrid = g && g.type !== 'world' && g.meters
  let label = 'Kein Raster eingestellt'
  if (hasGrid) {
    const cell = g.size * img.nw
    const cells = Math.round(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / cell)
    const air = (Math.hypot(x2 - x1, y2 - y1) / cell) * g.meters
    const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString('de-DE')
    label = `${fmt(cells * g.meters)} m · ${cells} ${cells === 1 ? 'Feld' : 'Felder'}`
    if (Math.abs(air - cells * g.meters) >= g.meters / 2) label += ` (Luftlinie ${fmt(air)} m)`
  }
  const k = 1 / scale // Text und Punkte immer gleich groß auf dem Bildschirm
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0c0a09" strokeWidth={5} vectorEffect="non-scaling-stroke" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fbbf24" strokeWidth={2.5} strokeDasharray="8 6" vectorEffect="non-scaling-stroke" />
      <circle cx={x1} cy={y1} r={6 * k} fill="#fbbf24" stroke="#0c0a09" strokeWidth={2 * k} />
      <circle cx={x2} cy={y2} r={6 * k} fill="#fbbf24" stroke="#0c0a09" strokeWidth={2 * k} />
      <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 14 * k} textAnchor="middle" fontSize={15 * k} fontWeight="700" fill="#fde68a" stroke="#0c0a09" strokeWidth={4 * k} paintOrder="stroke">
        {label}
      </text>
    </g>
  )
}

// Entwurf (noch nicht freigegeben): grün gestrichelt
function PreviewShape({ shape, img }) {
  const style = { fill: 'rgba(74,222,128,0.14)', stroke: '#4ade80', strokeWidth: 2, strokeDasharray: '6 5', vectorEffect: 'non-scaling-stroke' }
  if (shape.t === 'rect') return <rect x={shape.x * img.nw} y={shape.y * img.nh} width={shape.w * img.nw} height={shape.h * img.nh} {...style} />
  if (shape.t === 'poly') return <polygon points={ptsAttr(shape.pts, img)} {...style} />
  if (shape.t === 'brush') {
    return (
      <polyline points={ptsAttr(shape.pts, img)} fill="none" stroke="rgba(74,222,128,0.35)" strokeWidth={shape.r * 2 * img.nw} strokeLinecap="round" strokeLinejoin="round" />
    )
  }
  return null
}

function DraftShape({ draft, img }) {
  const style = { fill: 'rgba(251,191,36,0.18)', stroke: '#fbbf24', strokeWidth: 2, vectorEffect: 'non-scaling-stroke' }
  if (draft.t === 'rect') {
    const [x1, y1] = draft.start
    const [x2, y2] = draft.end
    return (
      <rect x={Math.min(x1, x2) * img.nw} y={Math.min(y1, y2) * img.nh} width={Math.abs(x2 - x1) * img.nw} height={Math.abs(y2 - y1) * img.nh} {...style} />
    )
  }
  if (draft.t === 'brush') {
    return (
      <polyline points={ptsAttr(draft.pts, img)} fill="none" stroke="rgba(251,191,36,0.45)" strokeWidth={draft.r * 2 * img.nw} strokeLinecap="round" strokeLinejoin="round" />
    )
  }
  return (
    <g>
      <polyline points={ptsAttr(draft.pts, img)} {...style} />
      {draft.pts.map(([x, y], i) => (
        <circle key={i} cx={x * img.nw} cy={y * img.nh} r={Math.max(4, img.nw * 0.004)} fill={i === 0 ? '#fbbf24' : '#fde68a'} stroke="#0c0a09" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  )
}
