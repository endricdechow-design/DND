import { hpBreakdown, formatMod } from '../../lib/character'

/** Aufschlüsselung der maximalen TP: Trefferwürfel + KON-Modifikator (+ Zwergen-Bonus) je Stufe */
export default function HpBreakdown({ classKey, raceKey, level, conScore, levelUps }) {
  const rows = hpBreakdown({ classKey, raceKey, level, conScore, levelUps })
  if (!rows.length) return null
  const total = rows.reduce((sum, r) => sum + r.total, 0)
  // Viele gleiche Stufen (Durchschnitt) zusammenfassen, damit es kurz bleibt
  const groups = []
  for (const row of rows) {
    const last = groups[groups.length - 1]
    if (last && last.die === row.die && last.total === row.total && row.label !== 'Stufe 1') {
      last.to = row.label.replace('Stufe ', '')
      last.count++
    } else {
      groups.push({ ...row, from: row.label.replace('Stufe ', ''), to: null, count: 1 })
    }
  }
  return (
    <div className="space-y-1 text-xs text-stone-400">
      {groups.map((g) => (
        <p key={g.from}>
          <span className="text-stone-300">{g.to ? `Stufe ${g.from}–${g.to}` : g.label}:</span> {g.die}
          {' '}<span className="text-emerald-300">{formatMod(g.con)} KON</span>
          {g.race > 0 && <span className="text-amber-300"> +{g.race} Zwergenzähigkeit</span>}
          {' '}= {g.total} TP{g.count > 1 ? ` je Stufe (× ${g.count})` : ''}
        </p>
      ))}
      <p className="border-t border-stone-800 pt-1 font-semibold text-stone-200">Maximum: {total} TP</p>
    </div>
  )
}
