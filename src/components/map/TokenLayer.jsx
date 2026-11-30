import { useRef, useState } from 'react'
import { CLASS_ICONS, hpStatus } from '../../lib/party'
import { TOKEN_RING, cellPx, cellsFor, snapToGrid } from '../../lib/tokens'
import { conditionByKey } from '../../data/conditions'

/**
 * Figuren auf der Karte (liegt im Bild-Koordinatensystem, zoomt also mit).
 * Ziehen mit Finger/Maus, beim Loslassen rastet die Figur im Raster ein.
 * isVisible(token): für Spieler – Figuren im Nebel werden nicht gezeigt.
 * passThrough: Figuren nicht greifbar (z. B. beim Messen – man misst durch sie hindurch).
 */
export default function TokenLayer({ tokens, img, scale, grid, canMove, onMove, onSelect, selectedId, currentId, isVisible, passThrough = false }) {
  const drag = useRef(null)
  const [dragPos, setDragPos] = useState(null) // { id, x, y } während des Ziehens
  const cell = cellPx(grid, img.nw)

  return (
    <div className="pointer-events-none absolute inset-0">
      {tokens.map((token) => {
        if (isVisible && !isVisible(token)) return null
        const pos = dragPos?.id === token.id ? dragPos : token
        const d = cellsFor(token.size) * cell * 0.92
        const movable = canMove?.(token)
        const dead = token.hp_percent === 0 && token.kind !== 'hero'
        const hp = token.hp_percent != null ? hpStatus(token.hp_percent) : null
        const ring = token.id === currentId ? '#fbbf24' : TOKEN_RING[token.kind] ?? '#78716c'
        const icon = token.kind === 'hero' ? CLASS_ICONS[token.class] ?? '🧝' : token.kind === 'npc' ? '🧑' : '👹'
        return (
          <div
            key={token.id}
            className={`${passThrough ? 'pointer-events-none' : 'pointer-events-auto'} absolute select-none ${movable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
            style={{
              left: pos.x * img.nw - d / 2,
              top: pos.y * img.nh - d / 2,
              width: d,
              height: d,
              zIndex: dragPos?.id === token.id ? 30 : token.id === currentId ? 20 : 10,
              touchAction: 'none',
              transition: dragPos?.id === token.id ? 'none' : 'left 0.25s, top 0.25s',
            }}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = { id: token.id, sx: e.clientX, sy: e.clientY, ox: token.x, oy: token.y, moved: false }
            }}
            onPointerMove={(e) => {
              const g = drag.current
              if (!g || g.id !== token.id || !movable) return
              const dx = (e.clientX - g.sx) / scale / img.nw
              const dy = (e.clientY - g.sy) / scale / img.nh
              if (Math.abs(e.clientX - g.sx) + Math.abs(e.clientY - g.sy) > 4) g.moved = true
              if (g.moved) setDragPos({ id: token.id, x: Math.min(1, Math.max(0, g.ox + dx)), y: Math.min(1, Math.max(0, g.oy + dy)) })
            }}
            onPointerUp={() => {
              const g = drag.current
              drag.current = null
              if (!g) return
              if (g.moved && movable && dragPos?.id === token.id) {
                const [x, y] = snapToGrid(dragPos.x, dragPos.y, token.size, grid, img.nw, img.nh)
                setDragPos(null)
                onMove?.(token, x, y)
              } else {
                setDragPos(null)
                onSelect?.(token)
              }
            }}
            onPointerCancel={() => {
              drag.current = null
              setDragPos(null)
            }}
            title={token.name}
          >
            {/* Scheibe */}
            <div
              className={`relative h-full w-full overflow-hidden rounded-full bg-stone-900 shadow-[0_2px_8px_rgba(0,0,0,0.7)] ${token.id === currentId ? 'token-turn' : ''}`}
              style={{
                border: `${Math.max(2, d * 0.07)}px solid ${ring}`,
                opacity: token.hidden ? 0.5 : 1,
                filter: dead ? 'grayscale(1) brightness(0.6)' : 'none',
                outline: token.id === selectedId ? `${Math.max(2, d * 0.05)}px solid #fde68a` : 'none',
                outlineOffset: Math.max(1, d * 0.04),
              }}
            >
              {token.image_url ? (
                <img src={token.image_url} alt="" draggable={false} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center" style={{ fontSize: d * 0.5 }} aria-hidden>
                  {icon}
                </span>
              )}
              {dead && (
                <span className="absolute inset-0 flex items-center justify-center" style={{ fontSize: d * 0.5 }} aria-hidden>💀</span>
              )}
            </div>
            {/* Lebensbalken */}
            {hp && (
              <div className="absolute left-[10%] w-[80%] overflow-hidden rounded-full bg-black/80" style={{ bottom: -d * 0.1, height: Math.max(3, d * 0.08) }}>
                <div className={`h-full ${hp.bar}`} style={{ width: `${token.hp_percent}%` }} />
              </div>
            )}
            {/* Zustände */}
            {token.conditions?.length > 0 && (
              <div className="absolute -right-1 -top-1 flex" style={{ fontSize: d * 0.22 }} aria-hidden>
                {token.conditions.slice(0, 2).map((k) => <span key={k}>{conditionByKey(k)?.icon}</span>)}
              </div>
            )}
            {/* Name */}
            <div
              className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/75 px-1 font-semibold text-stone-100"
              style={{ top: d + d * 0.08, fontSize: Math.max(9, d * 0.18), lineHeight: 1.2 }}
            >
              {token.hidden && '👁‍🗨 '}
              {token.name}
            </div>
          </div>
        )
      })}
    </div>
  )
}
