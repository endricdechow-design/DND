import { useState } from 'react'
import { MONSTER_LIST, TOKEN_SIZES, cellsFor, snapToGrid } from '../../lib/tokens'
import { ask } from '../../lib/confirm'

const norm = (t) => t.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')

/**
 * Spielleiter: Figuren aufstellen (Helden, Monster aus dem Kompendium, eigene NSCs)
 * und die ausgewählte Figur bearbeiten.
 * place(): liefert die Mitte der aktuellen Ansicht { cx, cy } und die Feldbreite (Bildanteil)
 */
export default function FiguresPanel({ map, tokens, heroes, actions, place, selected, onDeselect }) {
  const [monsterQuery, setMonsterQuery] = useState('')
  const [count, setCount] = useState(1)
  const [hiddenNew, setHiddenNew] = useState(false)
  const [npcName, setNpcName] = useState('')

  const onMap = tokens.filter((t) => t.map_id === map.id)
  const missingHeroes = heroes.filter((h) => !onMap.some((t) => t.character_id === h.character_id))
  const results = monsterQuery.trim()
    ? MONSTER_LIST.filter((m) => norm(m.name).includes(norm(monsterQuery.trim()))).slice(0, 6)
    : []

  // Neue Figuren auf freie Felder rund um die Mitte der aktuellen Ansicht stellen (im Raster eingerastet)
  const positions = (n, size = 'medium') => {
    const { cx, cy, cell, aspect, grid } = place()
    const W = 1000
    const H = 1000 * aspect
    const step = cell * Math.max(1, cellsFor(size))
    const taken = onMap.map((t) => [t.x, t.y])
    const free = ([x, y]) => taken.every(([tx, ty]) => Math.abs(tx - x) > cell * 0.6 || Math.abs(ty - y) * aspect > cell * 0.6)
    const result = []
    // Reihen nach unten/oben abwechselnd, in jeder Reihe von der Mitte nach außen
    for (let row = 0; result.length < n && row < 20; row++) {
      const dy = (row % 2 ? -1 : 1) * Math.ceil(row / 2) * step / aspect
      for (let k = 0; result.length < n && k < 30; k++) {
        const dx = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * step
        const [x, y] = snapToGrid(cx + dx, cy + dy, size, grid, W, H)
        if (x < 0.01 || x > 0.99 || y < 0.01 || y > 0.99) continue
        if (free([x, y])) {
          result.push([x, y])
          taken.push([x, y])
        }
      }
    }
    while (result.length < n) result.push([cx, cy])
    return result
  }

  function addHeroes() {
    const pos = positions(missingHeroes.length)
    actions.add(missingHeroes.map((h, i) => ({ map_id: map.id, kind: 'hero', character_id: h.character_id, name: h.name.slice(0, 60), x: pos[i][0], y: pos[i][1] })))
  }

  function addMonster(m) {
    const existing = onMap.filter((t) => t.monster_key === m.key).length
    const pos = positions(count, m.size)
    actions.add(
      Array.from({ length: count }, (_, i) => ({
        map_id: map.id,
        kind: 'monster',
        monster_key: m.key,
        name: count + existing > 1 ? `${m.name} ${existing + i + 1}` : m.name,
        size: m.size,
        hp_current: m.hp,
        hp_max: m.hp,
        ac: m.ac,
        hidden: hiddenNew,
        x: pos[i][0],
        y: pos[i][1],
      }))
    )
    setMonsterQuery('')
  }

  function addNpc(e) {
    e.preventDefault()
    const [[x, y]] = positions(1)
    actions.add([{ map_id: map.id, kind: 'npc', name: npcName.trim().slice(0, 60), hidden: hiddenNew, x, y }])
    setNpcName('')
  }

  if (selected) return <TokenEditor token={selected} actions={actions} onClose={onDeselect} />

  return (
    <section className="space-y-4 rounded-xl border border-stone-800 bg-stone-900/60 p-4">
      <h3 className="font-display text-lg font-bold text-amber-200">＋ Figuren aufstellen</h3>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-stone-300">
          🧝 Helden: {heroes.length - missingHeroes.length} von {heroes.length} auf der Karte
        </p>
        <button type="button" className="btn-secondary px-3 py-1.5 text-sm" disabled={!missingHeroes.length} onClick={addHeroes}>
          {missingHeroes.length ? `${missingHeroes.length} aufstellen` : 'Alle stehen'}
        </button>
      </div>

      <div className="space-y-2">
        <label className="label" htmlFor="monsterSearch">👹 Monster aus dem Kompendium</label>
        <div className="flex gap-2">
          <input id="monsterSearch" className="input" value={monsterQuery} onChange={(e) => setMonsterQuery(e.target.value)} placeholder="z. B. Goblin, Wolf, Oger …" />
          <select className="input w-20" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Anzahl">
            {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n}×</option>)}
          </select>
        </div>
        {results.length > 0 && (
          <ul className="divide-y divide-stone-800 overflow-hidden rounded-lg border border-stone-700">
            {results.map((m) => (
              <li key={m.key}>
                <button type="button" onClick={() => addMonster(m)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-stone-800">
                  <span className="text-stone-100">{count > 1 ? `${count}× ` : ''}{m.name}</span>
                  <span className="text-xs text-stone-500">HG {m.cr} · RK {m.ac} · {m.hp} TP</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={addNpc} className="space-y-2">
        <label className="label" htmlFor="npcName">🧑 Eigener NSC</label>
        <div className="flex gap-2">
          <input id="npcName" className="input" value={npcName} maxLength={60} onChange={(e) => setNpcName(e.target.value)} placeholder="z. B. Wirt Brom" />
          <button type="submit" className="btn-ghost" disabled={!npcName.trim()}>＋</button>
        </div>
      </form>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-stone-300">
        <input type="checkbox" className="accent-amber-500" checked={hiddenNew} onChange={(e) => setHiddenNew(e.target.checked)} />
        👁‍🗨 Neue Monster/NSCs versteckt aufstellen (z. B. für einen Hinterhalt)
      </label>
      <p className="text-xs text-stone-500">Figuren ziehen zum Bewegen, antippen zum Bearbeiten. Spieler sehen nur Figuren außerhalb des Nebels.</p>
    </section>
  )
}

function TokenEditor({ token, actions, onClose }) {
  const [name, setName] = useState(token.name)
  const [hpMax, setHpMax] = useState(token.hp_max ?? '')
  return (
    <section className="space-y-3 rounded-xl border border-amber-700/60 bg-stone-900/80 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-amber-200">✏️ {token.name}</h3>
        <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={onClose}>Fertig</button>
      </div>
      {token.kind !== 'hero' && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="tokName">Name</label>
            <input id="tokName" className="input py-1.5" value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
              onBlur={() => name.trim() && name.trim() !== token.name && actions.update(token, { name: name.trim() })} />
          </div>
          <div>
            <label className="label" htmlFor="tokHp">Max. TP</label>
            <input id="tokHp" className="input py-1.5" inputMode="numeric" value={hpMax} onChange={(e) => setHpMax(e.target.value.replace(/[^0-9]/g, ''))}
              onBlur={() => {
                const v = hpMax === '' ? null : Number(hpMax)
                if (v !== token.hp_max) actions.update(token, { hp_max: v, hp_current: v == null ? null : Math.min(token.hp_current ?? v, v) })
              }} />
          </div>
        </div>
      )}
      <div>
        <label className="label" htmlFor="tokSize">Größe</label>
        <select id="tokSize" className="input py-1.5" value={token.size} onChange={(e) => actions.update(token, { size: e.target.value })}>
          {TOKEN_SIZES.map((s) => <option key={s.key} value={s.key}>{s.label} ({s.cells} {s.cells === 1 ? 'Feld' : 'Felder'})</option>)}
        </select>
      </div>
      {token.kind === 'hero' && <p className="text-xs text-stone-500">Lebenspunkte und Zustände von Helden änderst du auf ihrem Charakterbogen.</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={token.hidden ? 'btn-primary px-3 py-1.5 text-sm' : 'btn-ghost px-3 py-1.5 text-sm'}
          onClick={async () => {
            if (token.hidden && !(await ask(`„${token.name}“ wird für alle Spieler sichtbar (sofern nicht im Nebel).`, { title: 'Figur zeigen?', confirmLabel: '👁️ Zeigen' }))) return
            actions.update(token, { hidden: !token.hidden })
          }}
        >
          {token.hidden ? '👁️ Für Spieler zeigen' : '👁‍🗨 Verstecken'}
        </button>
        <button
          type="button"
          className="btn-danger px-3 py-1.5 text-sm"
          onClick={async () => {
            if (!(await ask(`Figur „${token.name}“ von der Karte entfernen?`))) return
            await actions.remove(token)
            onClose()
          }}
        >
          Entfernen
        </button>
      </div>
    </section>
  )
}
