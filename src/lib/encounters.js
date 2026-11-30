import { monsterStats } from './tokens'

/**
 * Schwierigkeit einer Begegnung (Spielregel-Zahlen, eigene Umsetzung):
 * EP-Schwellen je Charakterstufe: [leicht, mittel, schwer, tödlich]
 */
const THRESHOLDS = {
  1: [25, 50, 75, 100], 2: [50, 100, 150, 200], 3: [75, 150, 225, 400], 4: [125, 250, 375, 500],
  5: [250, 500, 750, 1100], 6: [300, 600, 900, 1400], 7: [350, 750, 1100, 1700], 8: [450, 900, 1400, 2100],
  9: [550, 1100, 1600, 2400], 10: [600, 1200, 1900, 2800], 11: [800, 1600, 2400, 3600], 12: [1000, 2000, 3000, 4500],
  13: [1100, 2200, 3400, 5100], 14: [1250, 2500, 3800, 5700], 15: [1400, 2800, 4300, 6400], 16: [1600, 3200, 4800, 7200],
  17: [2000, 3900, 5900, 8800], 18: [2100, 4200, 6300, 9500], 19: [2400, 4900, 7300, 10900], 20: [2800, 5700, 8500, 12700],
}

/** Mehr Gegner = gefährlicher: Aufschlag je nach Anzahl */
export function groupMultiplier(count) {
  if (count <= 1) return 1
  if (count === 2) return 1.5
  if (count <= 6) return 2
  if (count <= 10) return 2.5
  if (count <= 14) return 3
  return 4
}

export const RATINGS = [
  { key: 'trivial', label: 'Kinderspiel', color: 'text-stone-400', bar: 'bg-stone-500' },
  { key: 'easy', label: 'Leicht', color: 'text-emerald-300', bar: 'bg-emerald-500' },
  { key: 'medium', label: 'Mittel', color: 'text-lime-300', bar: 'bg-lime-500' },
  { key: 'hard', label: 'Schwer', color: 'text-amber-300', bar: 'bg-amber-500' },
  { key: 'deadly', label: 'Tödlich', color: 'text-red-300', bar: 'bg-red-600' },
]

/**
 * levels = Stufen der Helden, z. B. [3, 3, 2, 3]; monsters = [{ key, count }]
 * → { baseXp, adjustedXp, thresholds: [leicht, mittel, schwer, tödlich], rating, perHero }
 */
export function encounterDifficulty(levels, monsters) {
  const count = monsters.reduce((n, m) => n + (m.count || 0), 0)
  const baseXp = monsters.reduce((sum, m) => sum + (monsterStats(m.key)?.xp ?? 0) * (m.count || 0), 0)
  const adjustedXp = Math.round(baseXp * groupMultiplier(count))
  const thresholds = [0, 1, 2, 3].map((i) => levels.reduce((sum, lvl) => sum + (THRESHOLDS[Math.min(20, Math.max(1, lvl))]?.[i] ?? 0), 0))
  let index = 0
  thresholds.forEach((t, i) => {
    if (adjustedXp >= t && t > 0) index = i + 1
  })
  return {
    count,
    baseXp,
    adjustedXp,
    thresholds,
    rating: RATINGS[levels.length && count ? index : 0],
    perHero: levels.length ? Math.floor(baseXp / levels.length) : 0, // EP-Belohnung pro Held (ohne Aufschlag)
  }
}
