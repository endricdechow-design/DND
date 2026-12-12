import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { translateError } from '../../lib/errors'
import { formatKg, itemWeight } from '../../lib/inventory'
import { inventoryChanged, useCamp } from '../../lib/useCamp'
import { ask } from '../../lib/confirm'
import NumberField from '../NumberField'

/**
 * Rastplatz: Spielleiter öffnet/schließt ihn, Spieler sehen, was dort liegt, und nehmen es sich
 * (ohne Bestätigung des Spielleiters). Ablegen geht über den Gegenstand im eigenen Inventar.
 * Spieler sehen den Kasten nur, solange der Rastplatz offen ist.
 */
export default function CampPanel({ gameId, isGM }) {
  const camp = useCamp(gameId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [taking, setTaking] = useState(null) // { entry, count }

  if (!camp.loaded || (!isGM && !camp.open)) return null

  async function toggle() {
    if (camp.open && !(await ask('Rastplatz schließen? Abgelegte Gegenstände bleiben dort liegen, bis ihr wieder rastet.'))) return
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc('set_camp_open', { p_game_id: gameId, p_open: !camp.open })
    setBusy(false)
    if (error) return setError(translateError(error.message))
    camp.reload()
  }

  async function take() {
    setBusy(true)
    setError('')
    const { entry, count } = taking
    const { error } = await supabase.rpc('take_from_camp', { p_camp_item_id: entry.id, p_quantity: count })
    setBusy(false)
    if (error) return setError(translateError(error.message))
    setTaking(null)
    setNotice(`🎒 „${entry.name}“${count > 1 ? ` ×${count}` : ''} ist jetzt in deinem Inventar.`)
    inventoryChanged()
    camp.reload()
  }

  return (
    <section className={`card space-y-3 ${camp.open ? 'border-emerald-800/70' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="title text-xl">🏕️ Rastplatz {camp.open ? <span className="text-sm font-normal text-emerald-300">· offen</span> : <span className="text-sm font-normal text-stone-500">· geschlossen</span>}</h2>
          <p className="text-xs text-stone-500">
            {camp.open
              ? 'Legt Gegenstände ab (im Inventar antippen → „Am Rastplatz ablegen“) oder nehmt euch etwas.'
              : 'Öffne ihn, wenn die Gruppe rastet – dann können alle Gegenstände ablegen und tauschen.'}
          </p>
        </div>
        {isGM && (
          <button type="button" className={camp.open ? 'btn-secondary px-3 py-1.5 text-sm' : 'btn-primary px-3 py-1.5 text-sm'} onClick={toggle} disabled={busy}>
            {camp.open ? '✕ Schließen' : '🏕️ Rastplatz öffnen'}
          </button>
        )}
      </div>
      {error && <p className="alert-error">{error}</p>}
      {notice && <p className="alert-info">{notice}</p>}

      {camp.items.length ? (
        <ul className="divide-y divide-stone-800 overflow-hidden rounded-xl border border-stone-800">
          {camp.items.map((entry) => {
            const used = Math.min(entry.used, entry.quantity)
            return (
              <li key={entry.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-stone-100">
                    {entry.name}{entry.quantity > 1 && <span className="ml-1 text-amber-300">×{entry.quantity}</span>}
                  </p>
                  <p className="truncate text-xs text-stone-500">
                    abgelegt von {entry.dropped_by_name}
                    {itemWeight(entry) > 0 && ` · ⚖️ ${formatKg(itemWeight(entry))}${entry.quantity > 1 ? ' pro Stück' : ''}`}
                    {used > 0 && ` · ✋ ${used} gebraucht`}
                  </p>
                </div>
                {!isGM && camp.open && (
                  taking?.entry.id === entry.id ? (
                    <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                      {entry.quantity > 1 && (
                        <NumberField id={`take-${entry.id}`} aria-label="Anzahl" className="input w-20 py-1.5 text-center" value={taking.count}
                          onChange={(n) => setTaking({ entry, count: n })} min={1} max={entry.quantity} />
                      )}
                      <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setTaking(null)} disabled={busy}>Abbrechen</button>
                      <button type="button" className="btn-primary px-3 py-1.5 text-sm" onClick={take} disabled={busy}>🎒 Nehmen</button>
                    </div>
                  ) : (
                    <button type="button" className="btn-secondary px-3 py-1.5 text-sm" onClick={() => { setNotice(''); setTaking({ entry, count: entry.quantity }) }}>
                      Nehmen
                    </button>
                  )
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-sm text-stone-500">Hier liegt noch nichts.</p>
      )}
    </section>
  )
}
