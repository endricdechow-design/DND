/**
 * Preise in D&D: 1 GM (Gold) = 10 SM (Silber) = 100 KM (Kupfer).
 * Gespeichert wird immer in Kupfer (ganze Zahl) – so lässt sich später einfach rechnen.
 */
export const COINS = [
  { key: 'gm', label: 'GM', name: 'Gold', cp: 100 },
  { key: 'sm', label: 'SM', name: 'Silber', cp: 10 },
  { key: 'km', label: 'KM', name: 'Kupfer', cp: 1 },
]

/** 1500 → "15 GM", 50 → "5 SM", 3 → "3 KM", 125 → "1 GM 2 SM 5 KM" */
export function formatPrice(cp) {
  if (cp == null || cp <= 0) return null
  const parts = []
  let rest = Math.round(cp)
  for (const coin of COINS) {
    const n = Math.floor(rest / coin.cp)
    if (n) parts.push(`${n.toLocaleString('de-DE')} ${coin.label}`)
    rest -= n * coin.cp
  }
  return parts.join(' ')
}

/** Für das Eingabefeld: größte passende Münze wählen ({ amount: '15', unit: 'gm' }) */
export function splitPrice(cp) {
  if (cp == null || cp <= 0) return { amount: '', unit: 'gm' }
  const coin = COINS.find((c) => cp % c.cp === 0) ?? COINS[2]
  return { amount: String(cp / coin.cp), unit: coin.key }
}

/** Eingabe → Kupfer (null = kein Preis) */
export function toCopper(amount, unit) {
  const n = Number(String(amount).replace(',', '.'))
  if (!n || n <= 0) return null
  const coin = COINS.find((c) => c.key === unit) ?? COINS[0]
  return Math.round(n * coin.cp)
}
