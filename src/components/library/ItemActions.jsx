import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import { translateError } from '../../lib/errors'
import { itemUsage } from '../../lib/itemUsage'
import { inventoryChanged, useCamp } from '../../lib/useCamp'
import NumberField from '../NumberField'

/**
 * Knöpfe für einen eigenen Gegenstand: verbrauchen / gebraucht / wieder bereit,
 * einem Mitspieler geben, am Rastplatz ablegen.
 * onDone(text) – nach einer Aktion (Text für eine kurze Erfolgsmeldung)
 */
export default function ItemActions({ item, quantity = 1, used = 0, gameId, onDone }) {
  const { profile } = useAuth()
  const camp = useCamp(gameId)
  const usage = itemUsage(item)
  const usedNow = Math.min(used, quantity)
  const ready = quantity - usedNow
  const [step, setStep] = useState(null) // 'consume' | 'give' | 'camp'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [count, setCount] = useState(1)
  const [mates, setMates] = useState(null) // [{ user_id, name }]
  const [to, setTo] = useState(null)

  useEffect(() => {
    if (step !== 'give' || mates) return
    supabase
      .from('party_cards')
      .select('user_id, name')
      .eq('game_id', gameId)
      .then(({ data }) => setMates((data ?? []).filter((m) => m.user_id !== profile.id).sort((a, b) => a.name.localeCompare(b.name, 'de'))))
  }, [step, mates, gameId, profile.id])

  async function run(fn, args, text) {
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc(fn, args)
    setBusy(false)
    if (error) return setError(translateError(error.message))
    setStep(null)
    inventoryChanged()
    onDone?.(text)
  }

  const open = (s) => {
    setError('')
    setCount(1)
    setStep(s)
  }

  return (
    <div className="space-y-3 border-t border-stone-800 pt-4">
      {error && <p className="alert-error">{error}</p>}

      {/* Zustand bei „gebrauchen“-Gegenständen */}
      {usage === 'use' && (
        <p className={`text-sm ${ready ? 'text-stone-400' : 'text-amber-300'}`}>
          {ready === quantity
            ? '✅ Einsatzbereit.'
            : ready === 0
              ? `✋ ${quantity > 1 ? 'Alle gebraucht' : 'Gebraucht'} – erst nach „Wieder bereit“ (z. B. nach einer Rast) wieder einsetzbar.`
              : `✋ ${usedNow} von ${quantity} gebraucht, ${ready} bereit.`}
        </p>
      )}

      {step === 'consume' ? (
        <Confirm
          text={<>„<b className="text-amber-200">{item.name}</b>“ verbrauchen?</>}
          hint={quantity > 1 ? `Danach hast du noch ${quantity - 1}. Dein Spielleiter bekommt Bescheid.` : 'Er wird aus deinem Inventar entfernt. Dein Spielleiter bekommt Bescheid.'}
          busy={busy}
          onCancel={() => setStep(null)}
          onOk={() => run('use_library_item', { p_item_id: item.id }, `🧪 „${item.name}“ verbraucht.`)}
          okLabel="🧪 Ja, verbrauchen"
        />
      ) : step === 'give' ? (
        <div className="space-y-3 rounded-xl border border-violet-800/60 bg-violet-950/20 p-4">
          <p className="font-semibold text-stone-100">🤝 Wem möchtest du „{item.name}“ geben?</p>
          {mates === null ? (
            <p className="text-sm text-stone-500">Lade Mitspieler …</p>
          ) : mates.length === 0 ? (
            <p className="text-sm text-stone-400">Es gibt noch keine Mitspieler mit Charakter.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {mates.map((m) => (
                <button key={m.user_id} type="button" onClick={() => setTo(m)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${to?.user_id === m.user_id ? 'border-violet-400 bg-violet-500/20 text-violet-100' : 'border-stone-700 text-stone-300 hover:border-stone-500'}`}>
                  {m.name}
                </button>
              ))}
            </div>
          )}
          {quantity > 1 && <Amount id="offerQty" value={count} onChange={setCount} max={quantity} />}
          <p className="text-xs text-stone-500">{to ? `${to.name} muss es annehmen. ` : ''}Bis dahin ist es unterwegs – wird es abgelehnt, kommt es zu dir zurück.</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-ghost" onClick={() => setStep(null)} disabled={busy}>Abbrechen</button>
            <button type="button" className="btn-primary" disabled={!to || busy}
              onClick={() => run('offer_item', { p_item_id: item.id, p_to_user: to.user_id, p_quantity: count }, `🤝 „${item.name}“ an ${to.name} geschickt – wartet auf Annahme.`)}>
              {busy ? 'Sende …' : '🤝 Geben'}
            </button>
          </div>
        </div>
      ) : step === 'camp' ? (
        <div className="space-y-3 rounded-xl border border-emerald-800/60 bg-emerald-950/20 p-4">
          <p className="font-semibold text-stone-100">🏕️ „{item.name}“ am Rastplatz ablegen?</p>
          {quantity > 1 && <Amount id="campQty" value={count} onChange={setCount} max={quantity} />}
          <p className="text-xs text-stone-500">Alle Mitspieler sehen es und können es sich nehmen.</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-ghost" onClick={() => setStep(null)} disabled={busy}>Abbrechen</button>
            <button type="button" className="btn-primary" disabled={busy}
              onClick={() => run('drop_at_camp', { p_item_id: item.id, p_quantity: count }, `🏕️ „${item.name}“ am Rastplatz abgelegt.`)}>
              {busy ? 'Lege ab …' : '🏕️ Ablegen'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {usage === 'consume' && (
            <button type="button" className="btn-secondary" onClick={() => open('consume')}>🧪 Verbrauchen</button>
          )}
          {usage === 'use' && ready > 0 && (
            <button type="button" className="btn-secondary" disabled={busy}
              onClick={() => run('set_item_used', { p_item_id: item.id, p_delta: 1 }, `✋ „${item.name}“ gebraucht – bleibt im Inventar.`)}>
              ✋ Gebraucht
            </button>
          )}
          {usage === 'use' && usedNow > 0 && (
            <button type="button" className="btn-secondary" disabled={busy}
              onClick={() => run('set_item_used', { p_item_id: item.id, p_delta: -1 }, `♻️ „${item.name}“ wieder bereit.`)}>
              ♻️ Wieder bereit
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={() => open('give')}>🤝 Mitspieler geben</button>
          {camp.open && (
            <button type="button" className="btn-secondary" onClick={() => open('camp')}>🏕️ Am Rastplatz ablegen</button>
          )}
        </div>
      )}
    </div>
  )
}

function Amount({ id, value, onChange, max }) {
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="text-sm text-stone-400">Anzahl</label>
      <NumberField id={id} className="input w-24 py-2 text-center" value={value} onChange={onChange} min={1} max={max} />
      <span className="text-sm text-stone-500">von {max}</span>
    </div>
  )
}

function Confirm({ text, hint, busy, onCancel, onOk, okLabel }) {
  return (
    <div className="space-y-3 rounded-xl border border-amber-700/60 bg-amber-950/20 p-4 text-center">
      <p className="text-stone-200">{text}</p>
      <p className="text-sm text-stone-400">{hint}</p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
        <button type="button" className="btn-ghost" onClick={onCancel} disabled={busy}>Abbrechen</button>
        <button type="button" className="btn-primary" onClick={onOk} disabled={busy}>{busy ? 'Moment …' : okLabel}</button>
      </div>
    </div>
  )
}
