import { useState } from 'react'
import { COINS, splitPrice, toCopper } from '../../lib/money'

/**
 * Preis-Eingabe: Zahl + Münze (GM/SM/KM). value/onChange in Kupfer (null = kein Preis).
 * Ändert sich value von außen (z. B. Vorschlag aus dem Katalog), wird das Feld übernommen.
 */
export default function PriceInput({ id, value, onChange }) {
  const [state, setState] = useState(() => ({ ...splitPrice(value), cp: value ?? null }))
  if ((value ?? null) !== state.cp) setState({ ...splitPrice(value), cp: value ?? null })

  const update = (amount, unit) => {
    const cp = toCopper(amount, unit)
    setState({ amount, unit, cp })
    onChange(cp)
  }

  return (
    <div className="flex gap-2">
      <input
        id={id}
        className="input min-w-0 flex-1"
        inputMode="decimal"
        value={state.amount}
        maxLength={9}
        placeholder="optional"
        onChange={(e) => update(e.target.value.replace(/[^0-9.,]/g, ''), state.unit)}
      />
      <select className="input w-auto" value={state.unit} onChange={(e) => update(state.amount, e.target.value)} aria-label="Münze">
        {COINS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
      </select>
    </div>
  )
}
