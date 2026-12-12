import { useState } from 'react'

/**
 * Zahlenfeld, in dem man frei tippen und auch alles löschen kann (z. B. „1“ → „5“).
 * Gültige Zahlen gehen sofort an onChange; erst beim Verlassen des Feldes wird ein
 * leeres oder zu kleines/großes Feld auf min … max korrigiert.
 */
export default function NumberField({ value, onChange, min = 1, max = 999, className = 'input', ...rest }) {
  const [text, setText] = useState(String(value ?? ''))
  const [shown, setShown] = useState(value)

  // Wert wurde von außen geändert (z. B. Vorschlag aus dem Katalog) → Feld anpassen
  if (value !== shown) {
    setShown(value)
    setText(String(value ?? ''))
  }

  const clamp = (n) => Math.min(max, Math.max(min, n))
  const commit = (n) => {
    setShown(n)
    onChange(n)
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      className={className}
      value={text}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, String(max).length)
        setText(digits)
        if (digits !== '') commit(clamp(Number(digits)))
      }}
      onBlur={() => {
        const n = text === '' ? min : clamp(Number(text))
        setText(String(n))
        commit(n)
      }}
      {...rest}
    />
  )
}
