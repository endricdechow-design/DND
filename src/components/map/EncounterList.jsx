import { useState } from 'react'
import { monsterTokens, monsterStats } from '../../lib/tokens'
import { ask } from '../../lib/confirm'
import Modal from '../Modal'
import EncounterEditor, { DifficultyBadge } from './EncounterEditor'

/**
 * Spielleiter in der Runde: vorbereitete Begegnungen dieser Karte – mit einem Tipp aufstellen.
 */
export default function EncounterList({ map, tokens, partyLevels, actions, place, combat, onUpdate }) {
  const [editing, setEditing] = useState(false)
  const encounters = map.encounters ?? []
  const onMap = tokens.filter((t) => t.map_id === map.id)

  async function start(enc, hidden) {
    const n = enc.monsters.reduce((s, m) => s + m.count, 0)
    const ok = await ask(
      hidden
        ? `${n} Monster werden versteckt aufgestellt – nur du siehst sie, bis du sie zeigst.`
        : `${n} Monster werden aufgestellt. Die Spieler sehen sie, sobald sie nicht im Nebel stehen.`,
      { title: `„${enc.name}“ aufstellen?`, confirmLabel: hidden ? '👁‍🗨 Versteckt aufstellen' : '▶ Aufstellen' }
    )
    if (!ok) return
    const rows = monsterTokens({ mapId: map.id, monsters: enc.monsters, existing: onMap, hidden, place: { ...place(), taken: onMap.map((t) => [t.x, t.y]) } })
    await actions.add(rows)
    if (!combat?.active && (await ask('Soll der Kampf gleich beginnen?', { title: 'Kampf beginnen?', confirmLabel: '⚔️ Los' }))) actions.startCombat()
  }

  return (
    <section className="space-y-3 rounded-xl border border-stone-800 bg-stone-900/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-amber-200">📋 Begegnungen</h3>
        <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setEditing(true)}>{encounters.length ? '✏️ Bearbeiten' : '＋ Anlegen'}</button>
      </div>
      {encounters.length === 0 ? (
        <p className="text-sm text-stone-500">Noch keine vorbereitet. Tipp: Begegnungen kannst du auch in der Werkstatt bei der Karte anlegen.</p>
      ) : (
        <ul className="space-y-2">
          {encounters.map((enc) => (
            <li key={enc.id} className="rounded-lg border border-stone-800 bg-stone-950/40 p-3">
              <p className="font-semibold text-stone-100">{enc.name}</p>
              <p className="text-xs text-stone-400">
                {enc.monsters.map((m) => `${m.count}× ${monsterStats(m.key)?.name ?? m.key}`).join(', ') || 'keine Monster'}
              </p>
              <DifficultyBadge levels={partyLevels} monsters={enc.monsters} />
              {enc.notes && <p className="mt-1 whitespace-pre-line text-xs text-stone-500">{enc.notes}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn-primary px-3 py-1.5 text-sm" disabled={!enc.monsters.length} onClick={() => start(enc, false)}>▶ Aufstellen</button>
                <button type="button" className="btn-ghost px-3 py-1.5 text-sm" disabled={!enc.monsters.length} onClick={() => start(enc, true)}>👁‍🗨 Versteckt</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <Modal onClose={() => setEditing(false)}>
          <div className="space-y-4">
            <h2 className="title pr-8 text-2xl">📋 Begegnungen bearbeiten</h2>
            <EncounterEditor encounters={encounters} partyLevels={partyLevels} onChange={(next) => onUpdate({ encounters: next })} />
          </div>
        </Modal>
      )}
    </section>
  )
}
