import { MONSTERS } from '../data/compendium/monsters'
import { normalizeGrid } from './grid'

/** Größen: wie viele Felder breit (Regelwerk: Mittelgroß = 1 Feld à 1,5 m) */
export const TOKEN_SIZES = [
  { key: 'tiny', label: 'Winzig', cells: 0.5 },
  { key: 'small', label: 'Klein', cells: 1 },
  { key: 'medium', label: 'Mittelgroß', cells: 1 },
  { key: 'large', label: 'Groß', cells: 2 },
  { key: 'huge', label: 'Riesig', cells: 3 },
  { key: 'gargantuan', label: 'Gigantisch', cells: 4 },
]
export const cellsFor = (size) => TOKEN_SIZES.find((s) => s.key === size)?.cells ?? 1

const SIZE_WORDS = [
  ['Winzig', 'tiny'],
  ['Klein', 'small'],
  ['Mittelgroß', 'medium'],
  ['Groß', 'large'],
  ['Riesig', 'huge'],
  ['Gigantisch', 'gargantuan'],
]

/** Werte eines Monsters aus dem Kompendium: Name, TP, RK, Größe, HG, EP */
export function monsterStats(key) {
  const m = MONSTERS.find((e) => e.id === `monster:${key}`)
  if (!m) return null
  const first = (text) => parseInt(String(text), 10) || null
  const sizeWord = SIZE_WORDS.find(([word]) => m.monster.type.startsWith(word))
  return {
    key,
    name: m.title,
    hp: first(m.monster.hp),
    ac: first(m.monster.ac),
    size: sizeWord?.[1] ?? 'medium',
    cr: m.monster.cr,
    xp: m.monster.xp,
  }
}

export const MONSTER_LIST = MONSTERS.map((m) => monsterStats(m.id.replace('monster:', ''))).filter(Boolean)

/** Kantenlänge eines Feldes in Bildpixeln (ohne Raster: 1/24 der Bildbreite) */
export function cellPx(grid, nw) {
  const g = grid ? normalizeGrid(grid) : null
  return g && g.type !== 'world' ? g.size * nw : nw / 24
}

/**
 * Position auf das Raster einrasten (Bildanteile rein und raus).
 * Ungerade Größen (1, 3 Felder) → Feldmitte, gerade (2, 4) → Kreuzungspunkt.
 */
export function snapToGrid(x, y, size, grid, nw, nh) {
  const g = grid ? normalizeGrid(grid) : null
  if (!g || g.type === 'world') return [x, y]
  const cell = g.size * nw
  const ox = g.ox * nw
  const oy = g.oy * nw
  const cells = cellsFor(size)
  const snap = (v, o) => {
    if (cells < 1) return o + (Math.floor((v - o) / (cell / 2)) + 0.5) * (cell / 2)
    if (cells % 2 === 0) return o + Math.round((v - o) / cell) * cell
    return o + (Math.floor((v - o) / cell) + 0.5) * cell
  }
  return [Math.min(1, Math.max(0, snap(x * nw, ox) / nw)), Math.min(1, Math.max(0, snap(y * nh, oy) / nh))]
}

/** Initiative-Reihenfolge: höchster Wert zuerst, bei Gleichstand Helden vor Monstern, dann Name */
export function initiativeOrder(tokens) {
  return tokens
    .filter((t) => t.initiative != null)
    .sort((a, b) => b.initiative - a.initiative || (a.kind === 'hero' ? -1 : 0) - (b.kind === 'hero' ? -1 : 0) || a.name.localeCompare(b.name, 'de'))
}

/** Farben je Art der Figur */
export const TOKEN_RING = {
  hero: '#8b5cf6',
  monster: '#dc2626',
  npc: '#f59e0b',
}

/**
 * Freie Felder für n neue Figuren rund um (cx, cy) – im Raster eingerastet, ohne Doppelbelegung.
 * cell = Feldbreite als Anteil der Bildbreite, aspect = Bildhöhe / Bildbreite, taken = [[x, y], …]
 */
export function freePositions({ n, size = 'medium', cx, cy, cell, aspect = 1, grid, taken = [] }) {
  const W = 1000
  const H = 1000 * aspect
  const step = cell * Math.max(1, cellsFor(size))
  const used = [...taken]
  const free = ([x, y]) => used.every(([tx, ty]) => Math.abs(tx - x) > cell * 0.6 || Math.abs(ty - y) * aspect > cell * 0.6)
  const result = []
  // Reihen nach unten/oben abwechselnd, in jeder Reihe von der Mitte nach außen
  for (let row = 0; result.length < n && row < 20; row++) {
    const dy = ((row % 2 ? -1 : 1) * Math.ceil(row / 2) * step) / aspect
    for (let k = 0; result.length < n && k < 30; k++) {
      const dx = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * step
      const [x, y] = snapToGrid(cx + dx, cy + dy, size, grid, W, H)
      if (x < 0.01 || x > 0.99 || y < 0.01 || y > 0.99) continue
      if (free([x, y])) {
        result.push([x, y])
        used.push([x, y])
      }
    }
  }
  while (result.length < n) result.push([cx, cy])
  return result
}

/** Neue Monster-Figuren (Zeilen für map_tokens) – nummeriert ab den schon vorhandenen */
export function monsterTokens({ mapId, monsters, existing, hidden, place }) {
  const rows = []
  for (const { key, count } of monsters) {
    const m = monsterStats(key)
    if (!m || !count) continue
    const already = existing.filter((t) => t.monster_key === key).length
    const pos = freePositions({ n: count, size: m.size, ...place, taken: [...place.taken, ...rows.map((r) => [r.x, r.y])] })
    for (let i = 0; i < count; i++) {
      rows.push({
        map_id: mapId,
        kind: 'monster',
        monster_key: key,
        name: count + already > 1 ? `${m.name} ${already + i + 1}` : m.name,
        size: m.size,
        hp_current: m.hp,
        hp_max: m.hp,
        ac: m.ac,
        hidden,
        x: pos[i][0],
        y: pos[i][1],
      })
    }
  }
  return rows
}
