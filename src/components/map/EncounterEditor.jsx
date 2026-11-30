import { useState } from 'react'
import { MONSTER_LIST, monsterStats } from '../../lib/tokens'
import { encounterDifficulty } from '../../lib/encounters'
import { ask } from '../../lib/confirm'

const norm = (t) => t.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')

/**
 * Begegnungen einer Karte bearbeiten (Werkstatt und Runde).
 * partyLevels: Stufen der Helden (in der Runde automatisch) – null = Gruppe selbst angeben.
 */
export default function EncounterEditor({ encounters, onChange, partyLevels = null }) {
  const [size, setSize] = useState(4)
  const [level, setLevel] = useState(1)
  const levels = partyLevels ?? Array.from({ length: size }, () => level)

  const addEncounter = () =>
    onChange([...encounters, { id: crypto.randomUUID().slice(0, 8), name: `Begegnung ${encounters.length + 1}`, notes: '', monsters: [] }])
  const updateOne = (id, patch) => onChange(encounters.map((e) => (e.id === id ? { ...e, ...patch } : e)))

  return (
    <div className="space-y-4">
      {partyLevels ? (
        <p className="text-sm text-stone-400">
          Schwierigkeit berechnet für eure Gruppe: {partyLevels.length} {partyLevels.length === 1 ? 'Held' : 'Helden'}
          {partyLevels.length > 0 && ` (Stufe ${[...new Set(partyLevels)].sort((a, b) => a - b).join(', ')})`}.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-800 bg-stone-950/40 p-3 text-sm text-stone-300">
          <span>Schwierigkeit für eine Gruppe aus</span>
          <select className="input w-auto py-1.5" value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label="Anzahl Helden">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <span>Helden der Stufe</span>
          <select className="input w-auto py-1.5" value={level} onChange={(e) => setLevel(Number(e.target.value))} aria-label="Stufe">
            {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      )}

      {encounters.map((enc) => (
        <EncounterCard
          key={enc.id}
          encounter={enc}
          levels={levels}
          onChange={(patch) => updateOne(enc.id, patch)}
          onRemove={async () => (await ask(`Begegnung „${enc.name}“ löschen?`)) && onChange(encounters.filter((e) => e.id !== enc.id))}
        />
      ))}

      <button type="button" className="btn-secondary w-full" onClick={addEncounter}>＋ Neue Begegnung</button>
    </div>
  )
}

export function DifficultyBadge({ levels, monsters }) {
  const d = encounterDifficulty(levels, monsters)
  if (!d.count) return <span className="text-xs text-stone-500">noch keine Monster</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 text-xs">
      <span className={`font-semibold ${d.rating.color}`}>● {d.rating.label}</span>
      <span className="text-stone-500">{d.adjustedXp.toLocaleString('de-DE')} angepasste EP · {d.perHero.toLocaleString('de-DE')} EP pro Held als Belohnung</span>
    </span>
  )
}

function EncounterCard({ encounter, levels, onChange, onRemove }) {
  const [query, setQuery] = useState('')
  const results = query.trim() ? MONSTER_LIST.filter((m) => norm(m.name).includes(norm(query.trim()))).slice(0, 5) : []
  const d = encounterDifficulty(levels, encounter.monsters)
  const setCount = (key, count) =>
    onChange({ monsters: count > 0 ? encounter.monsters.map((m) => (m.key === key ? { ...m, count } : m)) : encounter.monsters.filter((m) => m.key !== key) })
  const add = (key) => {
    const found = encounter.monsters.find((m) => m.key === key)
    onChange({ monsters: found ? encounter.monsters.map((m) => (m.key === key ? { ...m, count: m.count + 1 } : m)) : [...encounter.monsters, { key, count: 1 }] })
    setQuery('')
  }

  return (
    <section className="space-y-3 rounded-xl border border-stone-800 bg-stone-900/60 p-4">
      <div className="flex items-center gap-2">
        <input className="input py-1.5 font-semibold" value={encounter.name} maxLength={60} onChange={(e) => onChange({ name: e.target.value })} aria-label="Name der Begegnung" />
        <button type="button" className="rounded-lg px-2 py-1.5 text-stone-500 hover:bg-red-950/50 hover:text-red-300" onClick={onRemove} title="Begegnung löschen">🗑️</button>
      </div>

      {/* Schwierigkeit */}
      <div className="space-y-1">
        <DifficultyBadge levels={levels} monsters={encounter.monsters} />
        {d.count > 0 && (
          <div className="flex h-1.5 overflow-hidden rounded-full bg-stone-800" title={`Schwellen: leicht ${d.thresholds[0]}, mittel ${d.thresholds[1]}, schwer ${d.thresholds[2]}, tödlich ${d.thresholds[3]}`}>
            <div className={`h-full ${d.rating.bar}`} style={{ width: `${Math.min(100, (d.adjustedXp / (d.thresholds[3] * 1.2 || 1)) * 100)}%` }} />
          </div>
        )}
      </div>

      {/* Monster */}
      {encounter.monsters.length > 0 && (
        <ul className="space-y-1">
          {encounter.monsters.map((m) => {
            const s = monsterStats(m.key)
            return (
              <li key={m.key} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-stone-200">👹 {s?.name ?? m.key} <span className="text-xs text-stone-500">HG {s?.cr} · {s?.xp} EP</span></span>
                <button type="button" className="h-7 w-7 rounded-md border border-stone-700 hover:border-amber-500" onClick={() => setCount(m.key, m.count - 1)} aria-label={`Weniger ${s?.name ?? m.key}`}>－</button>
                <span className="w-6 text-center font-semibold">{m.count}</span>
                <button type="button" className="h-7 w-7 rounded-md border border-stone-700 hover:border-amber-500" onClick={() => setCount(m.key, m.count + 1)} aria-label={`Mehr ${s?.name ?? m.key}`}>＋</button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="relative">
        <input className="input py-1.5" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="＋ Monster hinzufügen (z. B. Goblin)" aria-label="Monster suchen" />
        {results.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 divide-y divide-stone-800 overflow-hidden rounded-lg border border-stone-700 bg-stone-900 shadow-xl">
            {results.map((m) => (
              <li key={m.key}>
                <button type="button" onClick={() => add(m.key)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-stone-800">
                  <span className="text-stone-100">{m.name}</span>
                  <span className="text-xs text-stone-500">HG {m.cr} · {m.xp} EP</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <textarea className="input min-h-16 py-1.5 text-sm" value={encounter.notes ?? ''} maxLength={1000} onChange={(e) => onChange({ notes: e.target.value })}
        placeholder="Notizen: Wo lauern sie? Wie verhalten sie sich? Was haben sie dabei?" aria-label="Notizen zur Begegnung" />
    </section>
  )
}
